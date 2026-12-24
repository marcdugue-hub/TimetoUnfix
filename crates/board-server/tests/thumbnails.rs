//! The previews of the boards on the documents page (change `board-thumbnails`, design D3, D4).
//! Each test names its requirement and scenario in its doc line.

mod common;

use common::auth::count;
use common::links::{Owner, signed_in};
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";

/// The 8-byte signature of a PNG.
const SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

/// A test PNG: the signature followed by `len` filler bytes `fill` (the server does not decode it).
fn test_png(fill: u8, len: usize) -> Vec<u8> {
    let mut bytes = SIGNATURE.to_vec();
    bytes.extend(std::iter::repeat_n(fill, len));
    bytes
}

/// The headers of `owner` with its session, its token and the server's origin.
fn headers_of(owner: &Owner) -> Vec<(String, String)> {
    owner.headers_with(true, &owner.origin)
}

/// `method` on `path` with `headers` and the body `body`.
async fn call(
    owner: &Owner,
    method: &str,
    path: &str,
    headers: &[(String, String)],
    body: &[u8],
) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, body).await
}

/// `PUT /board/<board>/thumbnail?rev=<rev>` of `owner` with the body `body`.
async fn put_thumbnail(owner: &Owner, board: &str, rev: &str, body: &[u8]) -> Answer {
    let mut headers = headers_of(owner);
    headers.retain(|(n, _)| !n.eq_ignore_ascii_case("content-type"));
    headers.push(("Content-Type".to_owned(), "image/png".to_owned()));
    call(
        owner,
        "PUT",
        &format!("/board/{board}/thumbnail?rev={rev}"),
        &headers,
        body,
    )
    .await
}

/// `GET /board/<board>/thumbnail?rev=<rev>` of `owner`.
async fn get_thumbnail(owner: &Owner, board: &str, rev: &str) -> Answer {
    call(
        owner,
        "GET",
        &format!("/board/{board}/thumbnail?rev={rev}"),
        &headers_of(owner),
        b"",
    )
    .await
}

/// `GET /documents` of `owner`.
async fn documents(owner: &Owner) -> Value {
    let answer = call(owner, "GET", "/documents", &headers_of(owner), b"").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()
}

/// The entry of board `name` in section `section` of a listing.
fn entry(list: &Value, section: &str, name: &str) -> Value {
    list[section]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == name))
        .unwrap_or_else(|| panic!("{name} under {section} in {list}"))
        .clone()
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

/// Asserts that `answer` is 204.
fn assert_stored(answer: &Answer) {
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

/// Joins `board` as `owner` and applies `patches` one-shape patches: the open socket, so that the
/// board is at revision `patches`.
async fn board_at(owner: &Owner, board: &str, patches: u64) -> Socket {
    let (mut socket, welcome) = owner.join(board).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    let mut seq = 0;
    for n in 0..patches {
        seq = apply(
            &mut socket,
            vec![put(&format!("{board}-{n}"), n as f64 * 10.0)],
        )
        .await;
    }
    assert_eq!(seq, patches, "the board {board} at revision {patches}");
    socket
}

/// A server signed in through a new fake provider with the whitelist `owners` and the `extra`
/// lines of configuration, and the first owner signed in.
async fn signed_in_with(
    owners: &[&str],
    extra: &str,
) -> (board_oidc_fake::FakeProvider, board_server::Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = board_server::Config::parse(&common::auth::signed_in_text(&fake, owners, extra))
        .expect("a signed-in configuration");
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, owners[0]).await;
    (fake, config, owner)
}

/// `method` on `path` by `owner` with its session, its token and the server's origin, no body.
async fn by(owner: &Owner, method: &str, path: &str) -> Answer {
    call(owner, method, path, &headers_of(owner), b"").await
}

/// Waits `ms` milliseconds.
async fn wait_ms(ms: u64) {
    tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
}

mod the_server_keeps_one_preview_per_board_by_revision {
    use super::*;

    /// The server keeps one preview per board, by revision › The listing gives the revision of a preview and no board contents
    #[tokio::test]
    async fn the_listing_gives_the_revision_of_a_preview_and_no_board_contents() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let _sa = board_at(&a, "a", 2).await;
        let _sb = board_at(&a, "b", 0).await;
        let png = test_png(0xab, 64);
        assert_stored(&put_thumbnail(&a, "a", "2", &png).await);
        let list = documents(&a).await;
        assert_eq!(entry(&list, "mine", "a")["thumbnail"], 2, "{list}");
        assert_eq!(
            entry(&list, "mine", "b")["thumbnail"],
            Value::Null,
            "{list}"
        );
        let text = list.to_string();
        for word in ["shapes", "pages", "a-0", "a-1", "png"] {
            assert!(!text.contains(word), "{word} in {text}");
        }
    }

    /// The server keeps one preview per board, by revision › A preview is served for its revision only
    #[tokio::test]
    async fn a_preview_is_served_for_its_revision_only() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let _sa = board_at(&a, "a", 3).await;
        assert_stored(&put_thumbnail(&a, "a", "1", &test_png(1, 32)).await);
        let third = test_png(3, 32);
        assert_stored(&put_thumbnail(&a, "a", "3", &third).await);
        assert_refused(&get_thumbnail(&a, "a", "1").await, 404, "not-found");
        let got = get_thumbnail(&a, "a", "3").await;
        assert_eq!(got.status, 200);
        assert_eq!(got.body, third);
        assert_eq!(got.header("content-type"), Some("image/png"));
        assert_eq!(got.header("x-content-type-options"), Some("nosniff"));
        let cache = got.header("cache-control").unwrap_or_default();
        assert!(cache.contains("private"), "{cache}");
    }

    /// The server keeps one preview per board, by revision › A blank preview takes the place of a picture
    #[tokio::test]
    async fn a_blank_preview_takes_the_place_of_a_picture() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let _sa = board_at(&a, "a", 2).await;
        assert_stored(&put_thumbnail(&a, "a", "1", &test_png(1, 32)).await);
        assert_stored(&put_thumbnail(&a, "a", "2", b"").await);
        let list = documents(&a).await;
        assert_eq!(
            entry(&list, "mine", "a")["thumbnail"],
            Value::Null,
            "{list}"
        );
        assert_refused(&get_thumbnail(&a, "a", "1").await, 404, "not-found");
    }

    /// The server keeps one preview per board, by revision › An older or a future revision is refused
    #[tokio::test]
    async fn an_older_or_a_future_revision_is_refused() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let _sa = board_at(&a, "a", 3).await;
        assert_stored(&put_thumbnail(&a, "a", "3", &test_png(1, 32)).await);
        assert_refused(
            &put_thumbnail(&a, "a", "2", &test_png(2, 32)).await,
            409,
            "stale",
        );
        assert_refused(
            &put_thumbnail(&a, "a", "9", &test_png(9, 32)).await,
            409,
            "stale",
        );
        let third = test_png(3, 32);
        assert_stored(&put_thumbnail(&a, "a", "3", &third).await);
        // Storing did not move the board's revision: revision 4 is still in the future.
        assert_refused(
            &put_thumbnail(&a, "a", "4", &test_png(4, 32)).await,
            409,
            "stale",
        );
        let got = get_thumbnail(&a, "a", "3").await;
        assert_eq!(got.status, 200);
        assert_eq!(got.body, third);
    }

    /// The server keeps one preview per board, by revision › A preview that is not a small PNG is refused
    #[tokio::test]
    async fn a_preview_that_is_not_a_small_png_is_refused() {
        let (_fake, _config, a) = signed_in_with(&[A], "max_thumbnail_bytes = 1024").await;
        let _sa = board_at(&a, "a", 0).await;
        let mut jpeg = vec![
            0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
        ];
        jpeg.extend(std::iter::repeat_n(7u8, 64));
        assert_refused(
            &put_thumbnail(&a, "a", "0", &jpeg).await,
            400,
            "bad-thumbnail",
        );
        let big = test_png(5, 2048 - SIGNATURE.len());
        assert_eq!(big.len(), 2048);
        assert_refused(
            &put_thumbnail(&a, "a", "0", &big).await,
            400,
            "bad-thumbnail",
        );
        let list = documents(&a).await;
        assert_eq!(
            entry(&list, "mine", "a")["thumbnail"],
            Value::Null,
            "{list}"
        );
    }

    /// The server keeps one preview per board, by revision › A restore and Delete forever remove the preview
    #[tokio::test]
    async fn a_restore_and_delete_forever_remove_the_preview() {
        let (fake, config, a) = signed_in_with(
            &[A, B],
            "version_interval_seconds = 1\nsnapshot_seconds = 1\nidle_unload_seconds = 1",
        )
        .await;
        let b = Owner::sign_in(a.addr, &fake, &config, B).await;
        // "a" gets one version: a Post-it, a write, then a second Post-it written a second later.
        let (mut socket_a, _) = a.join("a").await;
        apply(&mut socket_a, vec![put("A", 0.0)]).await;
        wait_ms(1500).await;
        apply(&mut socket_a, vec![put("B", 150.0)]).await;
        wait_ms(1500).await;
        let socket_b = board_at(&a, "b", 0).await;
        let socket_c = board_at(&b, "c", 0).await;
        assert_stored(&put_thumbnail(&a, "a", "2", &test_png(1, 32)).await);
        assert_stored(&put_thumbnail(&a, "b", "0", &test_png(2, 32)).await);
        assert_stored(&put_thumbnail(&b, "c", "0", &test_png(3, 32)).await);
        drop((socket_a, socket_b, socket_c));
        wait_ms(2500).await;
        let version = count(&config, "SELECT MAX(id) FROM versions WHERE document = 'a'");
        let restored = by(&a, "POST", &format!("/board/a/versions/{version}/restore")).await;
        assert_eq!(
            restored.status,
            200,
            "{}",
            String::from_utf8_lossy(&restored.body)
        );
        assert_eq!(by(&a, "DELETE", "/board/b").await.status, 204);
        assert_eq!(by(&a, "DELETE", "/board/b/forever").await.status, 204);
        assert_eq!(by(&b, "DELETE", "/auth/account").await.status, 204);
        let list = documents(&a).await;
        assert_eq!(
            entry(&list, "mine", "a")["thumbnail"],
            Value::Null,
            "{list}"
        );
        assert_eq!(
            count(
                &config,
                "SELECT COUNT(*) FROM thumbnails WHERE document IN ('b', 'c')"
            ),
            0,
            "no preview naming b or c"
        );
    }

    /// The server keeps one preview per board, by revision › A server restarted keeps its previews
    #[tokio::test]
    async fn a_server_restarted_keeps_its_previews() {
        let (fake, config, a) = signed_in_with(&[A], "").await;
        let socket = board_at(&a, "a", 0).await;
        let png = test_png(7, 48);
        assert_stored(&put_thumbnail(&a, "a", "0", &png).await);
        drop(socket);
        // The server started again on the same data directory.
        let port = common::auth::free_port();
        let again = board_server::Config {
            listen: format!("127.0.0.1:{port}"),
            public_url: Some(format!("http://127.0.0.1:{port}")),
            ..config.clone()
        };
        let addr = start(again.clone()).await;
        let a = Owner::sign_in(addr, &fake, &again, A).await;
        let got = get_thumbnail(&a, "a", "0").await;
        assert_eq!(got.status, 200, "{}", String::from_utf8_lossy(&got.body));
        assert_eq!(got.body, png);
        assert_eq!(count(&config, "PRAGMA user_version"), 11);
    }
}

mod only_an_owner_of_a_board_reads_and_writes_its_preview {
    use super::*;

    /// Only an owner of a board reads and writes its preview › The preview routes need the session, its token and the server's origin
    #[tokio::test]
    async fn the_preview_routes_need_the_session_its_token_and_the_servers_origin() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let _socket = board_at(&a, "a", 0).await;
        let png = test_png(0x5a, 40);
        assert_stored(&put_thumbnail(&a, "a", "0", &png).await);
        let guest = a.token("a", "guest", &["page-0"]).await;
        let path = "/board/a/thumbnail?rev=0";
        assert_refused(&http(a.addr, "GET", path, &[], b"").await, 403, "forbidden");
        let no_token = a.headers_with(false, &a.origin);
        assert_refused(
            &call(&a, "GET", path, &no_token, b"").await,
            403,
            "forbidden",
        );
        assert_refused(
            &http(a.addr, "GET", &format!("{path}&guest={guest}"), &[], b"").await,
            403,
            "forbidden",
        );
        let evil = a.headers_with(true, "http://evil.example");
        assert_refused(
            &call(&a, "PUT", path, &evil, &test_png(0x11, 40)).await,
            403,
            "forbidden",
        );
        let got = get_thumbnail(&a, "a", "0").await;
        assert_eq!(got.status, 200);
        assert_eq!(got.body, png, "the stored preview is unchanged");
    }

    /// The owner entries of an answer of the owner routes.
    fn owners_of(answer: &Answer) -> Vec<Value> {
        answer.json()["owners"]
            .as_array()
            .expect("a list of owners")
            .clone()
    }

    /// Only an owner of a board reads and writes its preview › A co-owner reads the preview
    #[tokio::test]
    async fn a_co_owner_reads_the_preview() {
        let (fake, config, a) = signed_in_with(&[A, B], "").await;
        let b = Owner::sign_in(a.addr, &fake, &config, B).await;
        let _socket = board_at(&a, "a", 0).await;
        let png = test_png(0x42, 40);
        assert_stored(&put_thumbnail(&a, "a", "0", &png).await);
        assert_eq!(a.add_owner("a", B).await.status, 200);
        let got = get_thumbnail(&b, "a", "0").await;
        assert_eq!(got.status, 200);
        assert_eq!(got.body, png);
        let b_id = owners_of(&a.read_owners("a").await)
            .iter()
            .find(|o| o["you"] != true)
            .and_then(|o| o["id"].as_i64())
            .expect("B in the list");
        assert_eq!(a.remove_owner("a", b_id).await.status, 200);
        assert_refused(&get_thumbnail(&b, "a", "0").await, 403, "forbidden");
    }

    /// Only an owner of a board reads and writes its preview › An owner outside the list neither reads nor writes a preview
    #[tokio::test]
    async fn an_owner_outside_the_list_neither_reads_nor_writes_a_preview() {
        const C: &str = "c@example.test";
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let text = common::auth::signed_in_text(&fake, &[A, C], "");
        let config = board_server::Config::parse(&text).expect("a configuration");
        let mut server = common::process::Process::start(&text);
        let a = Owner::sign_in(server.addr, &fake, &config, A).await;
        let c = Owner::sign_in(server.addr, &fake, &config, C).await;
        let _socket = board_at(&a, "a", 0).await;
        // A filler that no log line holds by chance.
        let png = test_png(b'Q', 40);
        assert_stored(&put_thumbnail(&a, "a", "0", &png).await);
        assert_refused(&get_thumbnail(&c, "a", "0").await, 403, "forbidden");
        let other = test_png(b'Z', 40);
        assert_refused(&put_thumbnail(&c, "a", "0", &other).await, 403, "forbidden");
        let got = get_thumbnail(&a, "a", "0").await;
        assert_eq!(got.status, 200);
        assert_eq!(got.body, png, "the stored preview is unchanged");
        let _ = server.wait_events("thumbnail-stored").await;
        server.stop();
        let lines = server.lines();
        assert!(!lines.is_empty(), "the server logged");
        for line in lines {
            assert!(
                !line.contains(&"Q".repeat(16)) && !line.contains(&"Z".repeat(16)),
                "a log line holds the bytes of a preview: {line}"
            );
        }
    }
}
