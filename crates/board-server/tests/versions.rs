//! The versions of an online document on the server (change `document-versions`, design D1 to
//! D8). Each test names its requirement and scenario in its doc line.

mod common;

use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::{count, signed_in_text};
use common::links::Owner;
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const C: &str = "c@example.test";
const EVIL: &str = "http://evil.example";

/// A server signed in through a new fake provider with the whitelist `owners` (the first the
/// admin) and the configuration lines `extra`, and the first owner signed in.
async fn signed_in_with(owners: &[&str], extra: &str) -> (FakeProvider, Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = Config::parse(&signed_in_text(&fake, owners, extra)).expect("a configuration");
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, owners[0]).await;
    (fake, config, owner)
}

/// The code of a refused answer.
fn code_of(answer: &Answer) -> Value {
    serde_json::from_slice::<Value>(&answer.body).map_or(Value::Null, |v| v["code"].clone())
}

/// Asserts that `answer` has the status `status` and the code `code`.
fn assert_refused(answer: &Answer, status: u16, code: &str) {
    assert_eq!(
        (answer.status, code_of(answer)),
        (status, Value::from(code)),
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

/// `method` on `path` with `headers`.
async fn call(owner: &Owner, method: &str, path: &str, headers: &[(String, String)]) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, b"").await
}

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str) -> Answer {
    call(
        owner,
        method,
        path,
        &owner.headers_with(true, &owner.origin),
    )
    .await
}

/// `GET /board/<board>/versions` by `owner`.
async fn versions(owner: &Owner, board: &str) -> Answer {
    by(owner, "GET", &format!("/board/{board}/versions")).await
}

/// An owner lists the versions of a board › The versions are refused outside the owners
#[tokio::test]
async fn an_owner_lists_the_versions_of_a_board_the_versions_are_refused_outside_the_owners() {
    let (fake, config, a) = signed_in_with(&[A, C], "").await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let (_socket, _) = a.join("a").await;
    let guest = a.token("a", "guest", &["page-0"]).await;
    let reader = a.token("a", "reader", &["page-0"]).await;
    let (socket_t, _) = a.join("t").await;
    drop(socket_t);
    assert_eq!(by(&a, "DELETE", "/board/t").await.status, 204);
    let path = "/board/a/versions";
    assert_refused(&http(a.addr, "GET", path, &[], b"").await, 403, "forbidden");
    let with_guest = http(a.addr, "GET", &format!("{path}?link={guest}"), &[], b"").await;
    assert_refused(&with_guest, 403, "forbidden");
    let with_reader = http(a.addr, "GET", &format!("{path}?link={reader}"), &[], b"").await;
    assert_refused(&with_reader, 403, "forbidden");
    let without_token = call(&a, "GET", path, &a.headers_with(false, &a.origin)).await;
    assert_refused(&without_token, 403, "forbidden");
    assert_refused(&versions(&c, "a").await, 403, "forbidden");
    assert_refused(&versions(&a, "t").await, 400, "in-trash");
}

/// A version row read from the database: its id, kind, time, taken time and document.
struct Row {
    id: i64,
    kind: String,
    time: i64,
    taken: i64,
    content: Vec<u8>,
}

impl std::fmt::Debug for Row {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "{} {} time {} taken {} {:?}",
            self.id,
            self.kind,
            self.time,
            self.taken,
            shape_ids(&self.doc())
        )
    }
}

impl Row {
    /// The document the version holds, decoded from its zstd frame.
    fn doc(&self) -> board_model::Document {
        let text = zstd::decode_all(self.content.as_slice()).expect("a zstd frame");
        serde_json::from_slice(&text).expect("the JSON of a document")
    }
}

/// The versions of `board` in the database of `config`, oldest taken first.
fn rows(config: &Config, board: &str) -> Vec<Row> {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    let mut statement = conn
        .prepare(
            "SELECT id, kind, time, taken, content FROM versions WHERE document = ?1
             ORDER BY taken, id",
        )
        .expect("the versions table");
    statement
        .query_map([board], |row| {
            Ok(Row {
                id: row.get(0)?,
                kind: row.get(1)?,
                time: row.get(2)?,
                taken: row.get(3)?,
                content: row.get(4)?,
            })
        })
        .expect("the rows")
        .collect::<Result<_, _>>()
        .expect("the rows")
}

/// The ids of the shapes of every page of `doc`, sorted.
fn shape_ids(doc: &board_model::Document) -> Vec<String> {
    let mut ids: Vec<String> = doc
        .shapes
        .iter()
        .chain(doc.pages.iter().flat_map(|p| p.shapes.iter()))
        .map(|s| s.id.0.clone())
        .collect();
    ids.sort();
    ids
}

fn ids(names: &[&str]) -> Vec<String> {
    names.iter().map(|n| (*n).to_owned()).collect()
}

async fn wait_ms(ms: u64) {
    tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
}

/// A changed document gets one version per rhythm › A change after the rhythm keeps the state before it as a version
#[tokio::test]
async fn a_changed_document_gets_one_version_per_rhythm_a_change_after_the_rhythm_keeps_the_state_before_it_as_a_version()
 {
    let (_fake, config, a) =
        signed_in_with(&[A], "version_interval_seconds = 1\nsnapshot_seconds = 1").await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    wait_ms(1500).await;
    apply(&mut socket, vec![put("B", 200.0)]).await;
    wait_ms(2000).await;
    apply(&mut socket, vec![put("C", 400.0)]).await;
    wait_ms(2000).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 2, "{versions:?}");
    assert!(versions.iter().all(|v| v.kind == "daily"), "{versions:?}");
    assert_eq!(shape_ids(&versions[0].doc()), ids(&["A"]));
    assert_eq!(shape_ids(&versions[1].doc()), ids(&["A", "B"]));
}

/// A changed document gets one version per rhythm › Changes within the rhythm give one version
#[tokio::test]
async fn a_changed_document_gets_one_version_per_rhythm_changes_within_the_rhythm_give_one_version()
{
    let (_fake, config, a) = signed_in_with(
        &[A],
        "version_interval_seconds = 3600\nsnapshot_seconds = 1",
    )
    .await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    wait_ms(1500).await;
    for (i, id) in ["B", "C", "D"].into_iter().enumerate() {
        apply(&mut socket, vec![put(id, 200.0 * (i as f64 + 1.0))]).await;
        wait_ms(1500).await;
    }
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
}

/// A changed document gets one version per rhythm › A document that does not change gets no version
#[tokio::test]
async fn a_changed_document_gets_one_version_per_rhythm_a_document_that_does_not_change_gets_no_version()
 {
    let (_fake, config, a) = signed_in_with(
        &[A],
        "version_interval_seconds = 1\nsnapshot_seconds = 1\nidle_unload_seconds = 1",
    )
    .await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    drop(socket);
    wait_ms(3000).await;
    assert_eq!(stored_documents(&config.data_dir, "a"), 1, "a is stored");
    let (socket, welcome) = a.join("a").await;
    assert_eq!(shape_ids(&document_of(&welcome)), ids(&["A"]));
    drop(socket);
    wait_ms(3000).await;
    let versions = rows(&config, "a");
    assert!(versions.is_empty(), "{versions:?}");
}

/// A changed document gets one version per rhythm › A version is a compressed document without images
#[tokio::test]
async fn a_changed_document_gets_one_version_per_rhythm_a_version_is_a_compressed_document_without_images()
 {
    let (_fake, config, a) =
        signed_in_with(&[A], "version_interval_seconds = 1\nsnapshot_seconds = 1").await;
    let (mut socket, welcome) = a.join("a").await;
    let file = png(&[5, 6, 7]);
    let answer = upload(a.addr, "a", Some(&key_of(&welcome)), &file).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    apply(
        &mut socket,
        vec![put_on(&first_page(), image("I", 0.0, &id))],
    )
    .await;
    wait_ms(2500).await;
    apply(&mut socket, vec![put("P", 200.0)]).await;
    wait_ms(1500).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
    let content = &versions[0].content;
    assert_eq!(&content[..4], &[0x28, 0xb5, 0x2f, 0xfd], "a zstd frame");
    let text =
        String::from_utf8(zstd::decode_all(content.as_slice()).expect("zstd")).expect("a text");
    assert!(text.contains(&id), "the JSON names the image: {text}");
    let doc = versions[0].doc();
    assert!(doc.assets.is_empty(), "no image copied in the version");
    assert_eq!(shape_ids(&doc), ids(&["I"]));
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM media WHERE id = '{id}'")
        ),
        1
    );
}

/// The configuration lines of a server whose versions come after two writes a second apart.
const QUICK: &str = "version_interval_seconds = 1\nsnapshot_seconds = 1";

/// Gives `board` of `owner` one daily version holding the Post-its `before`, its current document
/// holding `before` and `after` (on the first page); the owner's socket stays open.
async fn with_version(owner: &Owner, board: &str, before: &[&str], after: &[&str]) -> Socket {
    let (mut socket, _) = owner.join(board).await;
    for (i, id) in before.iter().enumerate() {
        apply(&mut socket, vec![put(id, 150.0 * i as f64)]).await;
    }
    wait_ms(1500).await;
    for (i, id) in after.iter().enumerate() {
        apply(
            &mut socket,
            vec![put(id, 150.0 * (before.len() + i) as f64)],
        )
        .await;
    }
    wait_ms(1500).await;
    socket
}

/// `POST /board/<board>/versions/<id>/restore` by `owner`.
async fn restore(owner: &Owner, board: &str, id: i64) -> Answer {
    by(
        owner,
        "POST",
        &format!("/board/{board}/versions/{id}/restore"),
    )
    .await
}

/// The document of `board` as `owner` downloads it now, folded.
async fn downloaded(owner: &Owner, board: &str) -> board_model::Document {
    let answer = by(owner, "GET", &format!("/board/{board}/document")).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let doc: board_model::Document =
        serde_json::from_value(answer.json()["document"].clone()).expect("a document");
    board_model::patch::fold(doc)
}

/// The shapes of the document of `board` as `owner` downloads it now.
async fn current_of(owner: &Owner, board: &str) -> Vec<String> {
    shape_ids(&downloaded(owner, board).await)
}

/// An owner restores a version › A restore outside the owners is refused
#[tokio::test]
async fn an_owner_restores_a_version_a_restore_outside_the_owners_is_refused() {
    let (fake, config, a) = signed_in_with(&[A, C], QUICK).await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let guest = a.token("a", "guest", &["page-0"]).await;
    let reader = a.token("a", "reader", &["page-0"]).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
    let path = format!("/board/a/versions/{}/restore", versions[0].id);
    let refused = [
        http(a.addr, "POST", &path, &[], b"").await,
        http(a.addr, "POST", &format!("{path}?link={guest}"), &[], b"").await,
        http(a.addr, "POST", &format!("{path}?link={reader}"), &[], b"").await,
        call(&a, "POST", &path, &a.headers_with(false, &a.origin)).await,
        call(&a, "POST", &path, &a.headers_with(true, EVIL)).await,
        by(&c, "POST", &path).await,
    ];
    for answer in &refused {
        assert_refused(answer, 403, "forbidden");
    }
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B"]));
    assert_eq!(rows(&config, "a").len(), 1);
}

/// An owner restores a version › A version of another board is not found
#[tokio::test]
async fn an_owner_restores_a_version_a_version_of_another_board_is_not_found() {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let _a = with_version(&a, "a", &["A"], &[]).await;
    let _b = with_version(&a, "b", &["X"], &["Y"]).await;
    let of_b = rows(&config, "b");
    assert_eq!(of_b.len(), 1, "{of_b:?}");
    assert_refused(&restore(&a, "a", of_b[0].id).await, 404, "no-version");
    assert_refused(&restore(&a, "a", 999_999).await, 404, "no-version");
    assert_eq!(current_of(&a, "a").await, ids(&["A"]));
    assert!(rows(&config, "a").is_empty());
}

/// The title of `board` in the documents list of `owner`.
async fn title_of(owner: &Owner, board: &str) -> Value {
    let list = by(owner, "GET", "/documents").await.json();
    list["mine"]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == board))
        .unwrap_or_else(|| panic!("{board} in {list}"))["title"]
        .clone()
}

/// An owner restores a version › A restore reaches every participant as one patch
#[tokio::test]
async fn an_owner_restores_a_version_a_restore_reaches_every_participant_as_one_patch() {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let (mut owner, _) = a.join("a").await;
    apply(&mut owner, vec![put("A", 0.0)]).await;
    let body = br#"{"title":"Plan"}"#;
    let headers = a.headers_with(true, &a.origin);
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    assert_eq!(
        http(a.addr, "PUT", "/board/a/title", &headers, body)
            .await
            .status,
        200
    );
    wait_ms(2000).await;
    let mut second = page("p2");
    second.shapes.push(post_it("B", 0.0));
    apply(
        &mut owner,
        vec![board_model::PatchOp::PageCreate {
            page: second,
            index: 1,
        }],
    )
    .await;
    wait_ms(1500).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
    let token = a.token("a", "guest", &["page-0", "p2"]).await;
    let (mut guest, _) = welcomed(a.addr, "a", &format!("link={token}&name=G")).await;
    frames_of_any(&mut owner).await;
    frames_of_any(&mut guest).await;
    let answer = restore(&a, "a", versions[0].id).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(
        frames_of(&mut owner, "patch").await.len(),
        1,
        "one patch to A"
    );
    assert_eq!(
        frames_of(&mut guest, "patch").await.len(),
        1,
        "one patch to G"
    );
    let doc = downloaded(&a, "a").await;
    assert_eq!(doc.pages.len(), 1);
    assert_eq!(shape_ids(&doc), ids(&["A"]));
    assert_eq!(title_of(&a, "a").await, "Plan");
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 2, "{versions:?}");
    assert_eq!(versions[1].kind, "before-restore");
    assert_eq!(shape_ids(&versions[1].doc()), ids(&["A", "B"]));
}

/// An owner restores a version › A board nobody has open is restored in storage
#[tokio::test]
async fn an_owner_restores_a_version_a_board_nobody_has_open_is_restored_in_storage() {
    let (_fake, config, a) =
        signed_in_with(&[A], &format!("{QUICK}\nidle_unload_seconds = 1")).await;
    let socket = with_version(&a, "a", &["A"], &["B"]).await;
    drop(socket);
    wait_ms(2500).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
    let answer = restore(&a, "a", versions[0].id).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let (_socket, welcome) = a.join("a").await;
    assert_eq!(shape_ids(&document_of(&welcome)), ids(&["A"]));
}

/// A restore is not an undo step › The before-restore version gives back the state before the restore
#[tokio::test]
async fn a_restore_is_not_an_undo_step_the_before_restore_version_gives_back_the_state_before_the_restore()
 {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    assert_eq!(restore(&a, "a", daily[0].id).await.status, 200);
    assert_eq!(current_of(&a, "a").await, ids(&["A"]));
    let before: Vec<Row> = rows(&config, "a")
        .into_iter()
        .filter(|v| v.kind == "before-restore")
        .collect();
    assert_eq!(before.len(), 1, "{before:?}");
    assert_eq!(restore(&a, "a", before[0].id).await.status, 200);
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B"]));
    let before: Vec<Row> = rows(&config, "a")
        .into_iter()
        .filter(|v| v.kind == "before-restore")
        .collect();
    assert_eq!(before.len(), 2, "{before:?}");
    assert_eq!(shape_ids(&before[1].doc()), ids(&["A"]));
}

/// An owner lists the versions of a board › An owner receives the versions of its board
#[tokio::test]
async fn an_owner_lists_the_versions_of_a_board_an_owner_receives_the_versions_of_its_board() {
    let (fake, config, a) = signed_in_with(&[A, B], QUICK).await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    assert_eq!(restore(&a, "a", daily[0].id).await.status, 200);
    let answer = versions(&b, "a").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    let listed = answer.json()["versions"].clone();
    let listed = listed.as_array().expect("a list of versions");
    assert_eq!(listed.len(), 2, "{listed:?}");
    assert_eq!(listed[0]["kind"], "before-restore");
    assert_eq!(listed[1]["kind"], "daily");
    assert_eq!(listed[1]["id"], daily[0].id);
    assert_eq!(listed[1]["time"], daily[0].time);
    assert!(
        listed
            .iter()
            .all(|v| v["id"].is_i64() && v["time"].is_i64())
    );
}

/// The version routes are rate-limited per owner › Version requests beyond the rate are refused
#[tokio::test]
async fn the_version_routes_are_rate_limited_per_owner_version_requests_beyond_the_rate_are_refused()
 {
    let (_fake, _config, a) = signed_in_with(&[A], "max_version_requests_per_minute = 3").await;
    let (_socket, _) = a.join("a").await;
    for _ in 0..3 {
        assert_eq!(versions(&a, "a").await.status, 200);
    }
    assert_refused(&versions(&a, "a").await, 429, "rate-limited");
}

/// The version routes are rate-limited per owner › A restore beyond the rate is refused
#[tokio::test]
async fn the_version_routes_are_rate_limited_per_owner_a_restore_beyond_the_rate_is_refused() {
    let (_fake, config, a) = signed_in_with(
        &[A],
        &format!("{QUICK}\nmax_version_requests_per_minute = 3"),
    )
    .await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    for _ in 0..3 {
        assert_eq!(versions(&a, "a").await.status, 200);
    }
    assert_refused(&restore(&a, "a", daily[0].id).await, 429, "rate-limited");
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B"]));
    assert_eq!(rows(&config, "a").len(), 1);
}

/// An owner restores a version › A restore below the minimum free disk is refused
#[tokio::test]
async fn an_owner_restores_a_version_a_restore_below_the_minimum_free_disk_is_refused() {
    let (_fake, config, a) =
        signed_in_with(&[A], &format!("{QUICK}\nmin_free_disk_gb = 1000000000")).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    assert_refused(&restore(&a, "a", daily[0].id).await, 507, "disk-low");
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B"]));
    assert_eq!(rows(&config, "a").len(), 1);
}

/// An owner restores a version › A version beyond the shape limit is refused
#[tokio::test]
async fn an_owner_restores_a_version_a_version_beyond_the_shape_limit_is_refused() {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let socket = with_version(&a, "a", &["A", "B", "C"], &["D"]).await;
    drop(socket);
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    assert_eq!(shape_ids(&daily[0].doc()), ids(&["A", "B", "C"]));
    // The server restarted on the same data directory with a lower shape limit.
    let port = common::auth::free_port();
    let again = Config {
        listen: format!("127.0.0.1:{port}"),
        public_url: Some(format!("http://127.0.0.1:{port}")),
        max_shapes_per_document: 2,
        ..config.clone()
    };
    let addr = start(again.clone()).await;
    let a = Owner {
        addr,
        origin: format!("http://127.0.0.1:{port}"),
        ..a
    };
    assert_refused(&restore(&a, "a", daily[0].id).await, 400, "too-many-shapes");
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B", "C", "D"]));
    assert_eq!(rows(&config, "a").len(), 1);
}

/// Versions are kept for the retention delay and within a count › A version older than the retention is removed
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_a_version_older_than_the_retention_is_removed()
 {
    // A retention of 2 seconds rather than 1, so that the version is seen before it expires.
    let (_fake, config, a) = signed_in_with(
        &[A],
        &format!("{QUICK}\nversion_retention_seconds = 2\nmedia_gc_seconds = 1"),
    )
    .await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    assert_eq!(rows(&config, "a").len(), 1);
    wait_ms(4000).await;
    let versions = rows(&config, "a");
    assert!(versions.is_empty(), "{versions:?}");
}

/// A changed document gets one version per rhythm › A version of an old state counts from when it was taken
#[tokio::test]
async fn a_changed_document_gets_one_version_per_rhythm_a_version_of_an_old_state_counts_from_when_it_was_taken()
 {
    let (_fake, config, a) = signed_in_with(
        &[A],
        "version_interval_seconds = 2\nversion_retention_seconds = 3\nmedia_gc_seconds = 1\n\
         snapshot_seconds = 1",
    )
    .await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    wait_ms(4000).await;
    apply(&mut socket, vec![put("B", 200.0)]).await;
    wait_ms(1500).await;
    apply(&mut socket, vec![put("C", 400.0)]).await;
    wait_ms(1200).await;
    let versions = rows(&config, "a");
    assert_eq!(versions.len(), 1, "{versions:?}");
    assert_eq!(shape_ids(&versions[0].doc()), ids(&["A"]));
    assert!(
        versions[0].taken - versions[0].time >= 3500,
        "dated about 4 seconds before it was taken: {versions:?}"
    );
}

/// Versions are kept for the retention delay and within a count › A document keeps at most the configured number of versions
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_a_document_keeps_at_most_the_configured_number_of_versions()
 {
    let (_fake, config, a) =
        signed_in_with(&[A], &format!("{QUICK}\nmax_versions_per_document = 2")).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    for _ in 0..3 {
        let listed = versions(&a, "a").await.json();
        let newest = listed["versions"][0]["id"].as_i64().expect("a version");
        assert_eq!(restore(&a, "a", newest).await.status, 200);
    }
    let kept = rows(&config, "a");
    assert_eq!(kept.len(), 2, "{kept:?}");
    assert_eq!(kept[0].id, daily[0].id, "the daily version stays");
    assert_eq!(kept[1].kind, "before-restore");
    let newest = versions(&a, "a").await.json()["versions"][0]["id"].clone();
    assert_eq!(newest, kept[1].id);
}

/// Versions are kept for the retention delay and within a count › A board deleted for good loses its versions
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_a_board_deleted_for_good_loses_its_versions()
 {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    assert_eq!(rows(&config, "a").len(), 1);
    assert_eq!(by(&a, "DELETE", "/board/a").await.status, 204);
    assert_eq!(rows(&config, "a").len(), 1, "the trash keeps the versions");
    assert_eq!(by(&a, "DELETE", "/board/a/forever").await.status, 204);
    let versions = rows(&config, "a");
    assert!(versions.is_empty(), "{versions:?}");
}

/// Versions are kept for the retention delay and within a count › A duplicated board starts without versions
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_a_duplicated_board_starts_without_versions()
 {
    let (_fake, config, a) = signed_in_with(&[A], QUICK).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    assert_eq!(rows(&config, "a").len(), 1);
    let headers = a.headers_with(true, &a.origin);
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    let copy = http(
        a.addr,
        "POST",
        "/board/a/duplicate",
        &headers,
        br#"{"title":"Copy"}"#,
    )
    .await;
    assert_eq!(copy.status, 200, "{}", String::from_utf8_lossy(&copy.body));
    let name = copy.json()["name"].as_str().expect("a name").to_owned();
    assert!(rows(&config, &name).is_empty());
    assert_eq!(rows(&config, "a").len(), 1);
}

/// `POST /board/<board>/versions` with `headers` (change `manual-version`, design D2).
async fn create_with(owner: &Owner, board: &str, headers: &[(String, String)]) -> Answer {
    call(owner, "POST", &format!("/board/{board}/versions"), headers).await
}

/// `POST /board/<board>/versions` by `owner` with its session, its token and the server's origin.
async fn create(owner: &Owner, board: &str) -> Answer {
    create_with(owner, board, &owner.headers_with(true, &owner.origin)).await
}

/// An owner creates a version by hand › Creating a version outside the owners is refused
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_creating_a_version_outside_the_owners_is_refused() {
    let (fake, config, a) = signed_in_with(&[A, C], "").await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let (_socket, _) = a.join("a").await;
    let guest = a.token("a", "guest", &["page-0"]).await;
    let reader = a.token("a", "reader", &["page-0"]).await;
    let (socket_t, _) = a.join("t").await;
    drop(socket_t);
    assert_eq!(by(&a, "DELETE", "/board/t").await.status, 204);
    let path = "/board/a/versions";
    let without_origin: Vec<(String, String)> = a
        .headers_with(true, &a.origin)
        .into_iter()
        .filter(|(name, _)| name != "Origin")
        .collect();
    let refused = [
        http(a.addr, "POST", path, &[], b"").await,
        http(a.addr, "POST", &format!("{path}?link={guest}"), &[], b"").await,
        http(a.addr, "POST", &format!("{path}?link={reader}"), &[], b"").await,
        create_with(&a, "a", &a.headers_with(false, &a.origin)).await,
        create_with(&a, "a", &without_origin).await,
        create_with(&a, "a", &a.headers_with(true, EVIL)).await,
        create(&c, "a").await,
    ];
    for answer in &refused {
        assert_refused(answer, 403, "forbidden");
    }
    assert_refused(&create(&a, "t").await, 400, "in-trash");
    let of_a = rows(&config, "a");
    assert!(of_a.is_empty(), "{of_a:?}");
    let of_t = rows(&config, "t");
    assert!(of_t.is_empty(), "{of_t:?}");
}

/// An owner creates a version by hand › Creating a version below the minimum free disk is refused
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_creating_a_version_below_the_minimum_free_disk_is_refused()
 {
    let (_fake, config, a) = signed_in_with(&[A], "min_free_disk_gb = 1000000000").await;
    let (_socket, _) = a.join("a").await;
    assert_refused(&create(&a, "a").await, 507, "disk-low");
    let versions = rows(&config, "a");
    assert!(versions.is_empty(), "{versions:?}");
}

/// An owner creates a version by hand › An owner keeps the current state as a version
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_an_owner_keeps_the_current_state_as_a_version() {
    let (_fake, config, a) =
        signed_in_with(&[A], "snapshot_seconds = 1\nidle_unload_seconds = 1").await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    drop(socket);
    wait_ms(2500).await;
    assert_eq!(stored_documents(&config.data_dir, "a"), 1, "a is stored");
    let answer = create(&a, "a").await;
    assert_eq!(
        answer.status,
        201,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    let body = answer.json();
    assert_eq!(body["kind"], "manual", "{body}");
    assert!(body["id"].is_i64() && body["time"].is_i64(), "{body}");
    let stored = rows(&config, "a");
    assert_eq!(stored.len(), 1, "{stored:?}");
    assert_eq!(stored[0].kind, "manual");
    assert_eq!(body["id"], stored[0].id);
    assert_eq!(body["time"], stored[0].time);
    assert_eq!(shape_ids(&stored[0].doc()), ids(&["A"]));
    let listed = versions(&a, "a").await.json()["versions"].clone();
    assert_eq!(listed[0]["kind"], "manual", "{listed}");
    assert_eq!(listed[0]["id"], stored[0].id, "{listed}");
    assert_eq!(current_of(&a, "a").await, ids(&["A"]));
}

/// An owner creates a version by hand › A co-owner keeps the unwritten state of an open board
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_a_co_owner_keeps_the_unwritten_state_of_an_open_board()
{
    let (fake, config, a) = signed_in_with(&[A, B], "snapshot_seconds = 3600").await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    frames_of_any(&mut socket).await;
    let answer = create(&b, "a").await;
    assert_eq!(
        answer.status,
        201,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let manual: Vec<Row> = rows(&config, "a")
        .into_iter()
        .filter(|v| v.kind == "manual")
        .collect();
    assert_eq!(manual.len(), 1, "{manual:?}");
    assert_eq!(shape_ids(&manual[0].doc()), ids(&["A"]));
    let patches = frames_of(&mut socket, "patch").await;
    assert!(patches.is_empty(), "A receives no patch: {patches:?}");
}

/// The version routes are rate-limited per owner › Creating a version beyond the rate is refused
#[tokio::test]
async fn the_version_routes_are_rate_limited_per_owner_creating_a_version_beyond_the_rate_is_refused()
 {
    let (_fake, config, a) = signed_in_with(&[A], "max_version_requests_per_minute = 3").await;
    let (_socket, _) = a.join("a").await;
    for _ in 0..3 {
        assert_eq!(versions(&a, "a").await.status, 200);
    }
    assert_refused(&create(&a, "a").await, 429, "rate-limited");
    let stored = rows(&config, "a");
    assert!(stored.is_empty(), "{stored:?}");
}

/// Versions are kept for the retention delay and within a count › Versions made by hand follow the cap
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_versions_made_by_hand_follow_the_cap()
 {
    let (_fake, config, a) =
        signed_in_with(&[A], &format!("{QUICK}\nmax_versions_per_document = 2")).await;
    let _socket = with_version(&a, "a", &["A"], &["B"]).await;
    let daily = rows(&config, "a");
    assert_eq!(daily.len(), 1, "{daily:?}");
    assert_eq!(restore(&a, "a", daily[0].id).await.status, 200);
    let first = create(&a, "a").await;
    assert_eq!(first.status, 201);
    let kinds: Vec<String> = rows(&config, "a").into_iter().map(|v| v.kind).collect();
    assert_eq!(
        kinds,
        ["daily", "manual"],
        "the before-restore version goes first"
    );
    let second = create(&a, "a").await;
    assert_eq!(second.status, 201);
    let kept = rows(&config, "a");
    assert_eq!(kept.len(), 2, "{kept:?}");
    assert!(kept.iter().all(|v| v.kind == "manual"), "{kept:?}");
    assert_eq!(kept[0].id, first.json()["id"]);
    assert_eq!(kept[1].id, second.json()["id"]);
}

/// Versions are kept for the retention delay and within a count › A version made by hand older than the retention is removed
#[tokio::test]
async fn versions_are_kept_for_the_retention_delay_and_within_a_count_a_version_made_by_hand_older_than_the_retention_is_removed()
 {
    // A retention of 2 seconds rather than 1, so that the version is seen before it expires.
    let (_fake, config, a) =
        signed_in_with(&[A], "version_retention_seconds = 2\nmedia_gc_seconds = 1").await;
    let (_socket, _) = a.join("a").await;
    assert_eq!(create(&a, "a").await.status, 201);
    assert_eq!(rows(&config, "a").len(), 1);
    wait_ms(4000).await;
    let versions = rows(&config, "a");
    assert!(versions.is_empty(), "{versions:?}");
}

/// An owner creates a version by hand › A version made by hand counts in the rhythm
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_a_version_made_by_hand_counts_in_the_rhythm() {
    let (_fake, config, a) = signed_in_with(
        &[A],
        "version_interval_seconds = 3600\nsnapshot_seconds = 1",
    )
    .await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    wait_ms(1500).await;
    let created = create(&a, "a").await;
    assert_eq!(created.status, 201);
    apply(&mut socket, vec![put("B", 200.0)]).await;
    wait_ms(1500).await;
    assert_eq!(current_of(&a, "a").await, ids(&["A", "B"]), "B is written");
    let versions = rows(&config, "a");
    let newest = versions.last().expect("a version");
    assert_eq!(newest.kind, "manual", "{versions:?}");
    assert_eq!(newest.id, created.json()["id"], "{versions:?}");
    assert_eq!(shape_ids(&newest.doc()), ids(&["A"]));
}

/// An owner creates a version by hand › A version made by hand is restored like the others
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_a_version_made_by_hand_is_restored_like_the_others() {
    let (_fake, config, a) = signed_in_with(&[A], "").await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    let created = create(&a, "a").await;
    assert_eq!(created.status, 201);
    let id = created.json()["id"].as_i64().expect("an id");
    apply(&mut socket, vec![put("B", 200.0)]).await;
    assert_eq!(restore(&a, "a", id).await.status, 200);
    assert_eq!(current_of(&a, "a").await, ids(&["A"]));
    let versions = rows(&config, "a");
    let kinds: Vec<&str> = versions.iter().map(|v| v.kind.as_str()).collect();
    assert_eq!(kinds, ["manual", "before-restore"], "{versions:?}");
    assert_eq!(shape_ids(&versions[0].doc()), ids(&["A"]));
    assert_eq!(shape_ids(&versions[1].doc()), ids(&["A", "B"]));
}
