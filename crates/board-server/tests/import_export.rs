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
