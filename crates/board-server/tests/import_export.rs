//! The import of a `.ttufx` file as a board and the document of a board for its export, on the
//! server (change `online-import-export`, design D1 to D6). Each test names its requirement and
//! scenario in its doc line. The files are built here with the codec (`board_file::encode`); the
//! server tests never use `board-io` or `board-core` (layering).

mod common;

use std::collections::BTreeMap;

use board_model::{AssetRef, Document};
use common::auth::count;
use common::links::{Owner, named_page, signed_in};
use common::*;
use serde_json::{Value, json};

const A: &str = "a@example.test";
const EVIL: &str = "http://evil.example";
const NOW: &str = "2026-12-06T10:00:00Z";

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

/// A locked Post-it `id` at `x`.
fn locked_post_it(id: &str, x: f64) -> board_model::Shape {
    serde_json::from_value(json!({
        "id": id, "kind": "postIt", "x": x, "y": 0.0, "w": 120.0, "h": 120.0, "locked": true
    }))
    .expect("a locked Post-it")
}

/// A prepared PNG (the bytes the pipeline gives, so that it is idempotent on them).
fn prepared_png(seed: u8) -> (AssetRef, Vec<u8>) {
    let prepared = board_file::image::prepare(&png(&[seed, 2, 3, 4])).expect("a PNG");
    let asset = AssetRef {
        id: board_file::asset_id(&prepared.bytes),
        mime: prepared.mime.to_owned(),
        size: prepared.bytes.len() as u64,
    };
    (asset, prepared.bytes)
}

/// A document of two pages titled `title`: the first holds a locked Post-it and an image of
/// `asset`, the second is empty; the shadows setting off.
fn plan(title: &str, asset: &AssetRef) -> Document {
    let mut doc = Document {
        pages: vec![
            named_page("page-0", "Page 1", Vec::new()),
            named_page("page-1", "Page 2", Vec::new()),
        ],
        shapes: vec![locked_post_it("n1", 0.0), image("i1", 200.0, &asset.id)],
        assets: vec![asset.clone()],
        next_id: 2,
        ..Document::default()
    };
    doc.settings.shadows = false;
    doc.meta.title = Some(title.to_owned());
    doc
}

/// The `.ttufx` bytes of `doc` with the assets `assets`, encoded by the codec.
fn ttufx(doc: &Document, assets: &[(&str, &[u8])]) -> Vec<u8> {
    let assets: BTreeMap<String, Vec<u8>> = assets
        .iter()
        .map(|(id, bytes)| ((*id).to_owned(), bytes.to_vec()))
        .collect();
    board_file::encode(doc, &assets, NOW, "0.0.0-test").expect("an encoded file")
}

/// The file "Plan" of two pages, a locked Post-it and an image, with its image.
fn plan_file() -> (Vec<u8>, AssetRef, Vec<u8>) {
    let (asset, bytes) = prepared_png(1);
    let file = ttufx(&plan("Plan", &asset), &[(&asset.id, &bytes)]);
    (file, asset, bytes)
}

/// The entries of the archive `file`, by name.
fn entries(file: &[u8]) -> BTreeMap<String, Vec<u8>> {
    use std::io::Read;
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(file)).expect("an archive");
    (0..archive.len())
        .map(|i| {
            let mut entry = archive.by_index(i).expect("an entry");
            let mut bytes = Vec::new();
            entry.read_to_end(&mut bytes).expect("the entry's bytes");
            (entry.name().expect("a name").to_string(), bytes)
        })
        .collect()
}

/// An archive of the entries `entries`, deflated.
fn archive(entries: &[(String, Vec<u8>)]) -> Vec<u8> {
    use std::io::Write;
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, bytes) in entries {
        writer
            .start_file(name.as_str(), zip::write::SimpleFileOptions::default())
            .expect("an entry");
        writer.write_all(bytes).expect("the entry's bytes");
    }
    writer.finish().expect("an archive").into_inner()
}

/// `file` with the JSON entry `name` changed by `change`.
fn with_json(file: &[u8], name: &str, change: impl Fn(&mut Value)) -> Vec<u8> {
    let entries: Vec<(String, Vec<u8>)> = entries(file)
        .into_iter()
        .map(|(entry, bytes)| {
            if entry == name {
                let mut value: Value = serde_json::from_slice(&bytes).expect("a JSON entry");
                change(&mut value);
                (entry, serde_json::to_vec_pretty(&value).expect("JSON"))
            } else {
                (entry, bytes)
            }
        })
        .collect();
    archive(&entries)
}

/// `POST /documents/import` of `bytes` with `headers`.
async fn import_with(
    owner: &Owner,
    path: &str,
    headers: &[(String, String)],
    bytes: &[u8],
) -> Answer {
    let mut headers: Vec<(&str, &str)> = headers
        .iter()
        .filter(|(n, _)| n != "Content-Type")
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    headers.push(("Content-Type", "application/octet-stream"));
    http(owner.addr, "POST", path, &headers, bytes).await
}

/// `POST /documents/import` of `bytes` by `owner` with its session, its token and the origin.
async fn import(owner: &Owner, bytes: &[u8]) -> Answer {
    import_with(
        owner,
        "/documents/import",
        &owner.headers_with(true, &owner.origin),
        bytes,
    )
    .await
}

fn boards(config: &board_server::Config) -> i64 {
    count(config, "SELECT COUNT(*) FROM document_owners")
}

/// An owner imports a .ttufx file as a new board › The import route needs the session, its token and the server's origin
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_import_route_needs_the_session_its_token_and_the_servers_origin()
 {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (_socket, _) = a.join("a").await;
    let token = a.token("a", "guest", &["page-0"]).await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let none = import_with(&a, "/documents/import", &[], &file).await;
    assert_refused(&none, 403, "forbidden");
    let guest = import_with(&a, &format!("/documents/import?link={token}"), &[], &file).await;
    assert_refused(&guest, 403, "forbidden");
    let without_token = import_with(
        &a,
        "/documents/import",
        &a.headers_with(false, &a.origin),
        &file,
    )
    .await;
    assert_refused(&without_token, 403, "forbidden");
    let other_origin =
        import_with(&a, "/documents/import", &a.headers_with(true, EVIL), &file).await;
    assert_refused(&other_origin, 403, "forbidden");
    assert_eq!(boards(&config), stored, "no board stored");
}

/// The bytes of images counted against the owner `id` (the images of its own boards).
fn usage_of(config: &board_server::Config, id: i64) -> i64 {
    count(
        config,
        &format!(
            "SELECT COALESCE(SUM(size), 0) FROM media WHERE id IN (
               SELECT dm.media FROM document_media dm JOIN document_owners o
               ON o.document = dm.document AND o.rank = 0 WHERE o.owner_id = {id})"
        ),
    )
}

/// The account id of the only signed-in owner of a server of one whitelisted address.
fn only_owner(config: &board_server::Config) -> i64 {
    count(config, "SELECT MIN(id) FROM owners")
}

/// An owner imports a .ttufx file as a new board › The server imports a file as a board of the caller
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_imports_a_file_as_a_board_of_the_caller()
 {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (file, asset, bytes) = plan_file();
    let owner = only_owner(&config);
    let before = usage_of(&config, owner);
    let answer = import(&a, &file).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let name = answer.json()["name"].as_str().expect("a name").to_owned();
    assert_eq!(name.len(), 22, "a new name of 22 characters: {name}");
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM documents WHERE name = '{name}' AND title = 'Plan'")
        ),
        1,
        "the board is stored titled Plan"
    );
    assert_eq!(
        count(
            &config,
            &format!(
                "SELECT COUNT(*) FROM document_owners
                 WHERE document = '{name}' AND owner_id = {owner} AND rank = 0"
            )
        ),
        1,
        "A first in the owner list"
    );
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM document_owners WHERE document = '{name}'")
        ),
        1,
        "A alone in the owner list"
    );
    assert_eq!(
        count(
            &config,
            &format!(
                "SELECT COUNT(*) FROM document_media WHERE document = '{name}' AND media = '{}'",
                asset.id
            )
        ),
        1,
        "the image linked to the board"
    );
    assert_eq!(
        usage_of(&config, owner),
        before + bytes.len() as i64,
        "A's usage grew by the size of the image"
    );
    let (_socket, welcome) = a.join(&name).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    let doc = document_of(&welcome);
    assert_eq!(doc.pages.len(), 2, "two pages");
    let post_it = doc
        .all_shapes()
        .find(|s| s.id.0 == "n1")
        .expect("the Post-it");
    assert!(post_it.locked, "the Post-it is locked");
    let shown = doc
        .all_shapes()
        .find(|s| s.id.0 == "i1")
        .expect("the image");
    assert_eq!(shown.asset.as_deref(), Some(asset.id.as_str()));
    assert_eq!(
        media_status(a.addr, &asset.id).await,
        200,
        "the image is served"
    );
}

/// An owner imports a .ttufx file as a new board › The server refuses a file the codec refuses
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_a_file_the_codec_refuses()
{
    let (_fake, config, a) = signed_in(&[A]).await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let not_an_archive = import(&a, b"these are not the bytes of an archive").await;
    assert_refused(&not_an_archive, 400, "invalid-file");
    let undeclared = with_json(&file, "document.json", |doc| doc["assets"] = json!([]));
    assert_refused(&import(&a, &undeclared).await, 400, "invalid-file");
    let newer = with_json(&file, "manifest.json", |manifest| {
        manifest["formatVersion"] = json!(board_file::FORMAT_VERSION + 1)
    });
    assert_refused(&import(&a, &newer).await, 400, "too-new");
    assert_eq!(boards(&config), stored, "A owns no new board");
}

/// A server of the configuration lines `extra` with the whitelist of A alone, and A signed in.
async fn signed_in_with(
    extra: &str,
) -> (board_oidc_fake::FakeProvider, board_server::Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = board_server::Config::parse(&common::auth::signed_in_text(&fake, &[A], extra))
        .expect("a signed-in configuration");
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, A).await;
    (fake, config, owner)
}

/// An owner imports a .ttufx file as a new board › The server refuses a file beyond its limits
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_a_file_beyond_its_limits()
{
    let (_fake, config, a) = signed_in_with(
        "max_import_bytes = 20000\nmax_shapes_per_document = 3\nadmin_quota_bytes = 1000",
    )
    .await;
    let owner = only_owner(&config);
    let stored = boards(&config);
    let before = usage_of(&config, owner);
    assert_refused(&import(&a, &vec![7u8; 30_000]).await, 413, "too-large");
    let four = Document {
        shapes: (0..4)
            .map(|i| post_it(&format!("n{i}"), f64::from(i) * 200.0))
            .collect(),
        next_id: 4,
        ..Document::default()
    };
    assert_refused(
        &import(&a, &ttufx(&four, &[])).await,
        400,
        "too-many-shapes",
    );
    let prepared = board_file::image::prepare(&png_of_size(2000, 9)).expect("a PNG");
    let asset = AssetRef {
        id: board_file::asset_id(&prepared.bytes),
        mime: prepared.mime.to_owned(),
        size: prepared.bytes.len() as u64,
    };
    assert!(asset.size > 1000, "an image beyond the quota");
    let heavy = ttufx(&plan("Heavy", &asset), &[(&asset.id, &prepared.bytes)]);
    assert_refused(&import(&a, &heavy).await, 400, "quota-exceeded");
    assert_eq!(boards(&config), stored, "A owns no new board");
    assert_eq!(usage_of(&config, owner), before, "A's usage is unchanged");
    assert_eq!(media_rows(&config), 0, "no image stored");
}

/// An owner imports a .ttufx file as a new board › The server refuses an image the pipeline would change
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_an_image_the_pipeline_would_change()
 {
    let (_fake, config, a) = signed_in(&[A]).await;
    let raw = png_with(&[5, 6, 7, 8], &[(b"tEXt", b"Comment\0kept by no pipeline")]);
    let asset = AssetRef {
        id: board_file::asset_id(&raw),
        mime: "image/png".to_owned(),
        size: raw.len() as u64,
    };
    assert_ne!(
        prepared_id(&raw),
        asset.id,
        "the pipeline changes these bytes"
    );
    let file = ttufx(&plan("Plan", &asset), &[(&asset.id, &raw)]);
    let stored = boards(&config);
    assert_refused(&import(&a, &file).await, 400, "bad-image");
    assert_eq!(boards(&config), stored, "no board stored");
    assert_eq!(media_rows(&config), 0, "no image stored");
}

/// `file` with the entry `name` replaced by `bytes`.
fn with_entry(file: &[u8], name: &str, bytes: Vec<u8>) -> Vec<u8> {
    let entries: Vec<(String, Vec<u8>)> = entries(file)
        .into_iter()
        .map(|(entry, old)| {
            if entry == name {
                (entry, bytes.clone())
            } else {
                (entry, old)
            }
        })
        .collect();
    archive(&entries)
}

/// An owner imports a .ttufx file as a new board › The server refuses an archive that unpacks beyond its limits
#[tokio::test]
async fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_an_archive_that_unpacks_beyond_its_limits()
 {
    let (_fake, config, a) =
        signed_in_with("max_import_entries = 50\nmax_import_unpacked_bytes = 1000000").await;
    let owner = only_owner(&config);
    let stored = boards(&config);
    let before = usage_of(&config, owner);
    let (file, asset, _) = plan_file();
    // An archive of 60 entries: the file's own and junk ones.
    let mut many: Vec<(String, Vec<u8>)> = entries(&file).into_iter().collect();
    many.extend((many.len()..60).map(|i| (format!("junk/{i}.txt"), vec![b'x'; 10])));
    assert_eq!(many.len(), 60);
    assert_refused(
        &import(&a, &archive(&many)).await,
        400,
        "too-large-unpacked",
    );
    // A document.json that unpacks to 2 000 000 bytes.
    let mut document = entries(&file)["document.json"].clone();
    document.resize(2_000_000, b' ');
    let padded = with_entry(&file, "document.json", document);
    assert_refused(&import(&a, &padded).await, 400, "too-large-unpacked");
    // An asset that declares 100 bytes but unpacks to 2 000 000 bytes.
    let small = with_json(&file, "document.json", |doc| {
        doc["assets"][0]["size"] = json!(100)
    });
    let entry = format!("assets/{}.png", asset.id);
    let lying = with_entry(&small, &entry, vec![0u8; 2_000_000]);
    assert_refused(&import(&a, &lying).await, 400, "too-large-unpacked");
    assert_eq!(boards(&config), stored, "A owns no new board");
    assert_eq!(usage_of(&config, owner), before, "A's usage is unchanged");
}

const B: &str = "b@example.test";
const C: &str = "c@example.test";

/// `method` on `path` with `headers` and the JSON `body`.
async fn call(
    owner: &Owner,
    method: &str,
    path: &str,
    headers: &[(String, String)],
    body: &str,
) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, body.as_bytes()).await
}

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str, body: &str) -> Answer {
    call(
        owner,
        method,
        path,
        &owner.headers_with(true, &owner.origin),
        body,
    )
    .await
}

/// An owner downloads a board as a .ttufx file from the documents page › The server gives the document of a board to its owners
#[tokio::test]
async fn an_owner_downloads_a_board_as_a_ttufx_file_from_the_documents_page_the_server_gives_the_document_of_a_board_to_its_owners()
 {
    let (fake, config, a) = signed_in(&[A, B]).await;
    let (_a, _) = a.join("a").await;
    assert_eq!(
        by(&a, "PUT", "/board/a/title", r#"{"title":"Plan"}"#)
            .await
            .status,
        200
    );
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let (mut b_socket, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    apply(&mut b_socket, vec![put("n-b", 40.0)]).await;
    let answer = by(&a, "GET", "/board/a/document", "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    let body = answer.json();
    assert_eq!(body["title"], "Plan", "{body}");
    let doc: Document = serde_json::from_value(body["document"].clone()).expect("a document");
    assert!(
        doc.all_shapes().any(|s| s.id.0 == "n-b"),
        "the document holds B's Post-it: {body}"
    );
}

/// An owner downloads a board as a .ttufx file from the documents page › The document of a board is refused outside its owners
#[tokio::test]
async fn an_owner_downloads_a_board_as_a_ttufx_file_from_the_documents_page_the_document_of_a_board_is_refused_outside_its_owners()
 {
    let (fake, config, a) = signed_in(&[A, C]).await;
    let (_a, _) = a.join("a").await;
    let guest = a.token("a", "guest", &["page-0"]).await;
    let reader = a.token("a", "reader", &["page-0"]).await;
    let (_t, _) = a.join("t").await;
    assert_eq!(by(&a, "DELETE", "/board/t", "").await.status, 204);
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let none = http(a.addr, "GET", "/board/a/document", &[], b"").await;
    assert_refused(&none, 403, "forbidden");
    let by_guest = http(
        a.addr,
        "GET",
        &format!("/board/a/document?link={guest}"),
        &[],
        b"",
    )
    .await;
    assert_refused(&by_guest, 403, "forbidden");
    let by_reader = http(
        a.addr,
        "GET",
        &format!("/board/a/document?link={reader}"),
        &[],
        b"",
    )
    .await;
    assert_refused(&by_reader, 403, "forbidden");
    let without_token = call(
        &a,
        "GET",
        "/board/a/document",
        &a.headers_with(false, &a.origin),
        "",
    )
    .await;
    assert_refused(&without_token, 403, "forbidden");
    assert_refused(
        &by(&c, "GET", "/board/a/document", "").await,
        403,
        "forbidden",
    );
    assert_refused(
        &by(&a, "GET", "/board/t/document", "").await,
        400,
        "in-trash",
    );
}

/// The index of the first byte where `a` and `b` differ, if any.
fn first_difference(a: &[u8], b: &[u8]) -> Option<usize> {
    a.iter()
        .zip(b)
        .position(|(x, y)| x != y)
        .or_else(|| (a.len() != b.len()).then(|| a.len().min(b.len())))
}

/// A board survives a round trip through the server › The server keeps the document of an imported file unchanged
#[tokio::test]
async fn a_board_survives_a_round_trip_through_the_server_the_server_keeps_the_document_of_an_imported_file_unchanged()
 {
    let (_fake, _config, a) = signed_in(&[A]).await;
    let (file, asset, bytes) = plan_file();
    let answer = import(&a, &file).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let name = answer.json()["name"].as_str().expect("a name").to_owned();
    let answer = by(&a, "GET", &format!("/board/{name}/document"), "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let body = answer.json();
    let mut doc: Document = serde_json::from_value(body["document"].clone()).expect("a document");
    doc.meta.title = body["title"].as_str().map(str::to_owned);
    let again = ttufx(&doc, &[(&asset.id, &bytes)]);
    let (before, after) = (entries(&file), entries(&again));
    for entry in [
        "document.json".to_owned(),
        format!("assets/{}.png", asset.id),
    ] {
        let (x, y) = (&before[&entry], &after[&entry]);
        assert!(
            first_difference(x, y).is_none(),
            "{entry} differs at byte {:?}:\n{}\n---\n{}",
            first_difference(x, y),
            String::from_utf8_lossy(x),
            String::from_utf8_lossy(y)
        );
    }
}

/// An import of `owner` held open (design D5): its head and the first half of its body are sent,
/// the rest waits in `rest`.
struct Held {
    tcp: tokio::net::TcpStream,
    rest: Vec<u8>,
}

impl Held {
    /// Sends the rest of the body and reads the answer.
    async fn finish(mut self) -> Answer {
        use tokio::io::AsyncWriteExt;
        let _ = self.tcp.write_all(&self.rest).await;
        read_answer(self.tcp).await
    }
}

/// Sends the head of an import of `owner` declaring `declared` bytes, then `sent`, over a raw
/// connection, and returns it.
async fn send_import(owner: &Owner, declared: usize, sent: &[u8]) -> tokio::net::TcpStream {
    use tokio::io::AsyncWriteExt;
    let mut tcp = tokio::net::TcpStream::connect(owner.addr)
        .await
        .expect("a connection");
    let mut head = format!(
        "POST /documents/import HTTP/1.1\r\nHost: {}\r\nConnection: close\r\nContent-Length: {declared}\r\nContent-Type: application/octet-stream\r\n",
        owner.addr
    );
    for (name, value) in owner.headers_with(true, &owner.origin) {
        if name != "Content-Type" {
            head.push_str(&format!("{name}: {value}\r\n"));
        }
    }
    head.push_str("\r\n");
    tcp.write_all(head.as_bytes())
        .await
        .expect("the head is sent");
    tcp.write_all(sent).await.expect("the bytes are sent");
    tcp.flush().await.expect("the bytes are flushed");
    tcp
}

/// Starts an import of `bytes` by `owner` and sends only the first half of its body (design D5).
/// It waits a moment so that the server has taken the request before the test goes on.
async fn hold_import(owner: &Owner, bytes: &[u8]) -> Held {
    let half = bytes.len() / 2;
    let tcp = send_import(owner, bytes.len(), &bytes[..half]).await;
    tokio::time::sleep(std::time::Duration::from_millis(300)).await;
    Held {
        tcp,
        rest: bytes[half..].to_vec(),
    }
}

/// An import of `bytes` by `owner` that declares `declared` bytes but sends only `bytes`, then
/// closes its side, and its answer.
async fn import_declaring(owner: &Owner, declared: usize, bytes: &[u8]) -> Answer {
    let mut tcp = send_import(owner, declared, bytes).await;
    let _ = tokio::io::AsyncWriteExt::shutdown(&mut tcp).await;
    read_answer(tcp).await
}

/// The boards of the owner `id`.
fn boards_of(config: &board_server::Config, id: i64) -> i64 {
    count(
        config,
        &format!("SELECT COUNT(*) FROM document_owners WHERE owner_id = {id}"),
    )
}

/// Asserts that `answer` is a 200 with a board name.
fn assert_imported(answer: &Answer) {
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert!(answer.json()["name"].is_string(), "a board name");
}

/// An owner runs one import at a time › A second import of the same owner is refused while the first runs
#[tokio::test]
async fn an_owner_runs_one_import_at_a_time_a_second_import_of_the_same_owner_is_refused_while_the_first_runs()
 {
    let (fake, config, a) = signed_in(&[A, B]).await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let a_id = count(&config, "SELECT MIN(id) FROM owners");
    let b_id = count(&config, "SELECT MAX(id) FROM owners");
    let (file, _, _) = plan_file();
    let (a_before, b_before) = (boards_of(&config, a_id), boards_of(&config, b_id));
    let _held = hold_import(&a, &file).await;
    let second = import_declaring(&a, config.max_import_bytes + 1, &file).await;
    assert_refused(&second, 429, "import-running");
    assert_eq!(boards_of(&config, a_id), a_before, "A owns no new board");
    assert_imported(&import(&b, &file).await);
    assert_eq!(boards_of(&config, b_id), b_before + 1, "a new board of B");
}

/// An owner runs one import at a time › The number of running imports follows the configuration
#[tokio::test]
async fn an_owner_runs_one_import_at_a_time_the_number_of_running_imports_follows_the_configuration()
 {
    let (_fake, config, a) = signed_in_with("max_running_imports_per_owner = 2").await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let _first = hold_import(&a, &file).await;
    let _second = hold_import(&a, &file).await;
    assert_refused(&import(&a, &file).await, 429, "import-running");
    assert_eq!(boards(&config), stored, "A owns no new board");
}

/// An owner runs one import at a time › The import slot is freed when the import succeeds
#[tokio::test]
async fn an_owner_runs_one_import_at_a_time_the_import_slot_is_freed_when_the_import_succeeds() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let held = hold_import(&a, &file).await;
    assert_refused(&import(&a, &file).await, 429, "import-running");
    assert_imported(&held.finish().await);
    assert_imported(&import(&a, &file).await);
    assert_eq!(boards(&config), stored + 2, "a second new board of A");
}

/// An owner runs one import at a time › The import slot is freed when the import is refused
#[tokio::test]
async fn an_owner_runs_one_import_at_a_time_the_import_slot_is_freed_when_the_import_is_refused() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let held = hold_import(&a, &[7u8; 1000]).await;
    assert_refused(&import(&a, &file).await, 429, "import-running");
    assert_refused(&held.finish().await, 400, "invalid-file");
    assert_imported(&import(&a, &file).await);
    assert_eq!(boards(&config), stored + 1, "a new board of A");
}

/// An owner runs one import at a time › The import slot is freed when the client goes away
#[tokio::test]
async fn an_owner_runs_one_import_at_a_time_the_import_slot_is_freed_when_the_client_goes_away() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (file, _, _) = plan_file();
    let stored = boards(&config);
    let held = hold_import(&a, &file).await;
    assert_refused(&import(&a, &file).await, 429, "import-running");
    drop(held);
    // The server notices the closed connection asynchronously: poll for at most five seconds.
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(5);
    let answer = loop {
        let answer = import(&a, &file).await;
        if answer.status == 200 || std::time::Instant::now() > deadline {
            break answer;
        }
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
    };
    assert_imported(&answer);
    assert_eq!(boards(&config), stored + 1, "a new board of A");
}
