//! The personal templates of the signed-in owners (change `personal-page-templates`, design D1 to
//! D7): their routes under `/templates`, the checks of their files, their authorization, caps,
//! logs and erasure. Each test names its requirement and scenario in its doc line. The files are
//! built here with the codec (`board_file::encode`); the server tests never use `board-io` or
//! `board-core` (layering).

mod common;

use std::collections::BTreeMap;

use board_model::{AssetRef, Document, Shape};
use common::auth::count;
use common::links::{Owner, named_page, signed_in};
use common::{Answer, http};
use serde_json::{Value, json};

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const NOW: &str = "2026-12-23T10:00:00Z";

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

/// Asserts that `answer` has the status `status`, its body shown otherwise.
fn assert_status(answer: &Answer, status: u16) {
    assert_eq!(
        answer.status,
        status,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

fn shape(value: Value) -> Shape {
    serde_json::from_value(value).expect("a shape")
}

fn base(id: &str) -> Shape {
    shape(json!({ "id": id, "kind": "baseStronglyAligned", "x": 0, "y": 0, "w": 416, "h": 400 }))
}

fn post_it(id: &str, x: f64) -> Shape {
    common::post_it(id, x)
}

/// A one-page document titled `title` whose page `page` holds `shapes`.
fn one_page(title: &str, page: &str, shapes: Vec<Shape>) -> Document {
    let mut doc = Document {
        next_id: shapes.len() as u64 + 1,
        shapes,
        pages: vec![named_page("page-1", page, Vec::new())],
        ..Document::default()
    };
    doc.meta.title = Some(title.to_owned());
    doc
}

/// The `.ttufx` bytes of `doc` with `assets`, encoded by the codec.
fn ttufx(doc: &Document, assets: &[(&str, &[u8])]) -> Vec<u8> {
    let assets: BTreeMap<String, Vec<u8>> = assets
        .iter()
        .map(|(id, bytes)| ((*id).to_owned(), bytes.to_vec()))
        .collect();
    board_file::encode(doc, &assets, NOW, "0.0.0-test").expect("an encoded file")
}

/// A valid one-page file titled `title` whose page "Teams" holds `posts` Post-its.
fn posts(title: &str, posts: usize) -> Vec<u8> {
    let shapes = (0..posts)
        .map(|i| post_it(&format!("postIt-{i}"), i as f64 * 200.0))
        .collect();
    ttufx(&one_page(title, "Teams", shapes), &[])
}

/// A prepared PNG (the bytes the pipeline gives, so that it keeps them unchanged).
fn prepared_png(seed: u8) -> (AssetRef, Vec<u8>) {
    let prepared = board_file::image::prepare(&common::png(&[seed, 2, 3, 4])).expect("a PNG");
    let asset = AssetRef {
        id: board_file::asset_id(&prepared.bytes),
        mime: prepared.mime.to_owned(),
        size: prepared.bytes.len() as u64,
    };
    (asset, prepared.bytes)
}

/// `method` on `path` by `owner` with `headers` and `body`.
async fn call_with(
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

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str, body: &[u8]) -> Answer {
    call_with(
        owner,
        method,
        path,
        &owner.headers_with(true, &owner.origin),
        body,
    )
    .await
}

/// `POST /templates/import` of `bytes` by `owner`.
async fn import(owner: &Owner, bytes: &[u8]) -> Answer {
    by(owner, "POST", "/templates/import", bytes).await
}

/// The id of a template of `owner` made from `bytes`, answered 200.
async fn imported(owner: &Owner, bytes: &[u8]) -> String {
    let answer = import(owner, bytes).await;
    assert_status(&answer, 200);
    answer.json()["id"].as_str().expect("an id").to_owned()
}

/// The templates of `owner` as `GET /templates` lists them, answered 200.
async fn list(owner: &Owner) -> Vec<Value> {
    let answer = by(owner, "GET", "/templates", b"").await;
    assert_status(&answer, 200);
    answer.json()["templates"]
        .as_array()
        .expect("a list of templates")
        .clone()
}

/// The titles of the templates of `owner`, in the order of the list.
async fn titles(owner: &Owner) -> Vec<String> {
    list(owner)
        .await
        .iter()
        .map(|t| t["title"].as_str().expect("a title").to_owned())
        .collect()
}

/// The entry of the template `id` in the list of `owner`.
async fn entry(owner: &Owner, id: &str) -> Value {
    list(owner)
        .await
        .into_iter()
        .find(|t| t["id"] == id)
        .unwrap_or_else(|| panic!("the template {id} is listed"))
}

/// A server of the configuration lines `extra` with the whitelist `owners` (the first the admin),
/// and the first owner signed in.
async fn signed_in_with(
    owners: &[&str],
    extra: &str,
) -> (board_oidc_fake::FakeProvider, board_server::Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = board_server::Config::parse(&common::auth::signed_in_text(&fake, owners, extra))
        .expect("a signed-in configuration");
    let addr = common::start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, owners[0]).await;
    (fake, config, owner)
}

mod an_owner_creates_an_empty_personal_template {
    use super::*;

    /// An owner creates an empty personal template › The server creates an empty template of the
    /// caller
    #[tokio::test]
    async fn the_server_creates_an_empty_template_of_the_caller() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let answer = by(&a, "POST", "/templates", b"").await;
        assert_status(&answer, 200);
        let id = answer.json()["id"].as_str().expect("an id").to_owned();
        assert_eq!(id.chars().count(), 22, "{id}");
        let listed = entry(&a, &id).await;
        assert_eq!(listed["title"], "");
        assert_eq!(listed["page"], "Page 1");
        assert_eq!(listed["elements"], 0);
    }
}

mod an_owner_lists_its_personal_templates {
    use super::*;

    /// An owner lists its personal templates › The list holds the caller's templates only
    #[tokio::test]
    async fn the_list_holds_the_callers_templates_only() {
        let (fake, config, a) = signed_in(&[A, B]).await;
        let b = Owner::sign_in(a.addr, &fake, &config, B).await;
        imported(&a, &posts("Teams", 1)).await;
        // `updated` is in milliseconds: the second template is changed later.
        tokio::time::sleep(std::time::Duration::from_millis(5)).await;
        imported(&a, &posts("Flow", 1)).await;
        imported(&b, &posts("Other", 1)).await;
        assert_eq!(
            titles(&a).await,
            ["Flow", "Teams"],
            "the last changed first"
        );
        let answer = by(&a, "GET", "/templates", b"").await;
        assert_eq!(answer.header("cache-control"), Some("private, no-cache"));
        assert_eq!(answer.header("x-content-type-options"), Some("nosniff"));
    }

    /// An owner lists its personal templates › The list gives the fields of each template
    #[tokio::test]
    async fn the_list_gives_the_fields_of_each_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let (asset, bytes) = prepared_png(1);
        let mut doc = one_page(
            "Teams",
            "Crews",
            vec![
                base("base-1"),
                post_it("postIt-2", 500.0),
                common::image("image-3", 700.0, &asset.id),
            ],
        );
        doc.assets = vec![asset.clone()];
        let file = ttufx(&doc, &[(&asset.id, &bytes)]);
        let id = imported(&a, &file).await;
        let listed = entry(&a, &id).await;
        assert_eq!(id.chars().count(), 22, "{id}");
        assert_eq!(listed["title"], "Teams");
        assert_eq!(listed["page"], "Crews");
        assert_eq!(listed["elements"], 3);
        assert_eq!(listed["images"], 1);
        // The stored bytes are the bytes sent (`/templates/<id>` gives them back: the read
        // requirement).
        assert_eq!(listed["sha256"], board_file::asset_id(&file));
        assert!(
            listed["updated"].as_i64().is_some_and(|t| t > 0),
            "{listed}"
        );
    }
}

/// The entries of the archive `file`, by name, in their order.
fn entries(file: &[u8]) -> Vec<(String, Vec<u8>)> {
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

/// `file` with the entry `name` changed by `change`, deflated again.
fn with_entry(file: &[u8], name: &str, change: impl Fn(Vec<u8>) -> Vec<u8>) -> Vec<u8> {
    use std::io::Write;
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (entry, bytes) in entries(file) {
        let bytes = if entry == name { change(bytes) } else { bytes };
        writer
            .start_file(entry.as_str(), zip::write::SimpleFileOptions::default())
            .expect("an entry");
        writer.write_all(&bytes).expect("the entry's bytes");
    }
    writer.finish().expect("an archive").into_inner()
}

/// A valid file of two pages.
fn two_pages() -> Vec<u8> {
    let mut doc = one_page("Two", "First", vec![post_it("postIt-1", 0.0)]);
    doc.pages
        .push(named_page("page-2", "Second", vec![base("base-9")]));
    doc.next_id = 10;
    ttufx(&doc, &[])
}

mod a_personal_template_file_is_checked_like_an_import {
    use super::*;

    /// A personal template file is checked like an import › A file holding a frame is not a
    /// personal template
    #[tokio::test]
    async fn a_file_holding_a_frame_is_not_a_personal_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let mut doc = one_page(
            "Framed",
            "Crews",
            vec![
                common::links::frame_at("frame-1", 0.0),
                post_it("postIt-2", 40.0),
            ],
        );
        doc.presentation = vec![board_model::ShapeId::new("frame-1")];
        assert_refused(&import(&a, &ttufx(&doc, &[])).await, 400, "has-frames");
        assert!(list(&a).await.is_empty(), "A has no template");
    }

    /// A personal template file is checked like an import › A file of two pages is not a
    /// personal template
    #[tokio::test]
    async fn a_file_of_two_pages_is_not_a_personal_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        assert_refused(&import(&a, &two_pages()).await, 400, "not-one-page");
        assert!(list(&a).await.is_empty(), "A has no template");
    }

    /// A personal template file is checked like an import › A template file the codec refuses is
    /// refused
    #[tokio::test]
    async fn a_template_file_the_codec_refuses_is_refused() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        assert_refused(
            &import(&a, b"not an archive at all").await,
            400,
            "invalid-file",
        );
        let newer = with_entry(&posts("Newer", 1), "manifest.json", |bytes| {
            let mut manifest: Value = serde_json::from_slice(&bytes).expect("JSON");
            manifest["formatVersion"] = json!(board_file::FORMAT_VERSION + 1);
            serde_json::to_vec(&manifest).expect("JSON")
        });
        assert_refused(&import(&a, &newer).await, 400, "too-new");
        assert!(list(&a).await.is_empty(), "A has no template");
    }

    /// A personal template file is checked like an import › A template file beyond its limits is
    /// refused
    #[tokio::test]
    async fn a_template_file_beyond_its_limits_is_refused() {
        let (_fake, _config, a) = signed_in_with(
            &[A],
            "max_personal_template_bytes = 20000\nmax_shapes_per_document = 3\n\
             max_import_unpacked_bytes = 1000000",
        )
        .await;
        assert_refused(&import(&a, &vec![7u8; 30_000]).await, 413, "too-large");
        assert_refused(&import(&a, &posts("Four", 4)).await, 400, "too-many-shapes");
        let padded = with_entry(&posts("Padded", 1), "document.json", |mut bytes| {
            bytes.resize(2_000_000, b' ');
            bytes
        });
        assert!(padded.len() < 20_000, "a small archive that unpacks large");
        assert_refused(&import(&a, &padded).await, 400, "too-large-unpacked");
        let raw = common::png_with(&[5, 6, 7, 8], &[(b"tEXt", b"Comment\0kept by no pipeline")]);
        let asset = AssetRef {
            id: board_file::asset_id(&raw),
            mime: "image/png".to_owned(),
            size: raw.len() as u64,
        };
        let mut doc = one_page(
            "Pictured",
            "Teams",
            vec![common::image("image-1", 0.0, &asset.id)],
        );
        doc.assets = vec![asset.clone()];
        assert_refused(
            &import(&a, &ttufx(&doc, &[(&asset.id, &raw)])).await,
            400,
            "bad-image",
        );
        assert!(list(&a).await.is_empty(), "A has no template");
    }
}
mod an_owner_makes_a_personal_template_from_a_file {
    use super::*;

    /// An owner makes a personal template from a file › A one-page file becomes a personal
    /// template
    #[tokio::test]
    async fn a_one_page_file_becomes_a_personal_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let file = ttufx(
            &one_page(
                "  Teams  ",
                "Crews",
                vec![base("base-1"), post_it("postIt-2", 500.0)],
            ),
            &[],
        );
        let id = imported(&a, &file).await;
        let listed = entry(&a, &id).await;
        assert_eq!(listed["title"], "Teams");
        assert_eq!(listed["page"], "Crews");
        assert_eq!(listed["elements"], 2);
        let download = by(&a, "GET", &format!("/templates/{id}"), b"").await;
        assert_status(&download, 200);
        assert_eq!(download.body, file, "the bytes that were sent");
    }
}

/// `PUT /templates/<id>/title` of `title` by `owner`.
async fn rename(owner: &Owner, id: &str, title: &str) -> Answer {
    let body = json!({ "title": title }).to_string();
    by(
        owner,
        "PUT",
        &format!("/templates/{id}/title"),
        body.as_bytes(),
    )
    .await
}

/// `POST /templates/<id>/duplicate` titled `title` by `owner`.
async fn duplicate(owner: &Owner, id: &str, title: &str) -> Answer {
    let body = json!({ "title": title }).to_string();
    by(
        owner,
        "POST",
        &format!("/templates/{id}/duplicate"),
        body.as_bytes(),
    )
    .await
}

/// `PUT /templates/<id>` of `bytes` by `owner`.
async fn save(owner: &Owner, id: &str, bytes: &[u8]) -> Answer {
    by(owner, "PUT", &format!("/templates/{id}"), bytes).await
}

/// The bytes `GET /templates/<id>` gives `owner`, answered 200.
async fn download(owner: &Owner, id: &str) -> Vec<u8> {
    let answer = by(owner, "GET", &format!("/templates/{id}"), b"").await;
    assert_status(&answer, 200);
    answer.body
}

/// The bounds of a test decode of a template file.
fn bounds() -> board_file::Bounds {
    board_file::Bounds {
        entries: 10_000,
        unpacked: 268_435_456,
    }
}

mod an_owner_reads_and_saves_its_personal_template {
    use super::*;

    /// An owner reads and saves its personal template › An owner downloads its template
    #[tokio::test]
    async fn an_owner_downloads_its_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let file = posts("Teams", 1);
        let id = imported(&a, &file).await;
        let answer = by(&a, "GET", &format!("/templates/{id}"), b"").await;
        assert_status(&answer, 200);
        assert_eq!(answer.body, file);
        assert_eq!(answer.header("content-type"), Some("application/zip"));
        assert_eq!(
            answer.header("content-disposition"),
            Some(format!("attachment; filename=\"{id}.ttufx\"").as_str())
        );
        assert_eq!(answer.header("cache-control"), Some("private, no-cache"));
        assert_eq!(answer.header("x-content-type-options"), Some("nosniff"));
        let opened = board_file::decode_template(&answer.body, bounds()).expect("one page");
        assert_eq!(opened.document.pages.len(), 1);
    }

    /// An owner reads and saves its personal template › An owner saves its template
    #[tokio::test]
    async fn an_owner_saves_its_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let id = imported(&a, &posts("Teams", 1)).await;
        let before = entry(&a, &id).await["updated"].as_i64().expect("a time");
        tokio::time::sleep(std::time::Duration::from_millis(5)).await;
        let file = posts("Other", 2);
        assert_status(&save(&a, &id, &file).await, 204);
        assert_eq!(download(&a, &id).await, file);
        let listed = entry(&a, &id).await;
        assert_eq!(listed["title"], "Teams", "the title is kept");
        assert_eq!(listed["elements"], 2);
        assert!(
            listed["updated"].as_i64().expect("a time") > before,
            "a later update: {listed}"
        );
    }

    /// An owner reads and saves its personal template › A refused save keeps the template
    #[tokio::test]
    async fn a_refused_save_keeps_the_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let file = posts("Teams", 1);
        let id = imported(&a, &file).await;
        assert_refused(&save(&a, &id, &two_pages()).await, 400, "not-one-page");
        assert_eq!(download(&a, &id).await, file);
    }
}

mod an_owner_renames_duplicates_and_deletes_its_personal_templates {
    use super::*;

    /// An owner renames, duplicates and deletes its personal templates › The server renames a
    /// template
    #[tokio::test]
    async fn the_server_renames_a_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let id = imported(&a, &posts("Teams", 1)).await;
        assert_status(&rename(&a, &id, "  Crews  ").await, 204);
        assert_eq!(titles(&a).await, ["Crews"]);
        assert_refused(&rename(&a, &id, "   ").await, 400, "bad-title");
        assert_eq!(titles(&a).await, ["Crews"]);
    }

    /// An owner renames, duplicates and deletes its personal templates › A duplicate is an
    /// independent template
    #[tokio::test]
    async fn a_duplicate_is_an_independent_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let id = imported(&a, &posts("Teams", 1)).await;
        let answer = duplicate(&a, &id, "Copy of Teams").await;
        assert_status(&answer, 200);
        let copy = answer.json()["id"].as_str().expect("an id").to_owned();
        assert_ne!(copy, id);
        assert_eq!(copy.chars().count(), 22, "{copy}");
        assert_status(&save(&a, &copy, &posts("Two", 2)).await, 204);
        let copied = entry(&a, &copy).await;
        assert_eq!(copied["title"], "Copy of Teams");
        assert_eq!(copied["elements"], 2);
        let first = entry(&a, &id).await;
        assert_eq!(first["title"], "Teams");
        assert_eq!(first["elements"], 1);
    }

    /// An owner renames, duplicates and deletes its personal templates › The server deletes a
    /// template for good
    #[tokio::test]
    async fn the_server_deletes_a_template_for_good() {
        let web = common::fresh_dir("web");
        std::fs::write(
            web.join("index.html"),
            "<!doctype html><title>TimeToUnfix</title>",
        )
        .expect("the page");
        let (_fake, config, a) =
            signed_in_with(&[A], &format!("web_root = {:?}", web.display().to_string())).await;
        let id = imported(&a, &posts("Teams", 1)).await;
        assert_status(
            &by(&a, "DELETE", &format!("/templates/{id}"), b"").await,
            204,
        );
        assert!(list(&a).await.is_empty(), "the list no longer holds it");
        assert_refused(
            &by(&a, "GET", &format!("/templates/{id}"), b"").await,
            404,
            "not-found",
        );
        assert_eq!(
            count(
                &config,
                &format!("SELECT COUNT(*) FROM personal_templates WHERE id = '{id}'")
            ),
            0,
            "no row of it"
        );
        // The bare route names no template and is never the page (design D3).
        let bare = by(&a, "GET", "/templates/", b"").await;
        assert_eq!(bare.status, 404, "{}", String::from_utf8_lossy(&bare.body));
        assert!(
            bare.body.is_empty(),
            "{}",
            String::from_utf8_lossy(&bare.body)
        );
    }
}

const C: &str = "c@example.test";
const EVIL: &str = "http://evil.example";

/// Every call of the template routes on the template `id`: its method, path and body, and
/// whether it writes.
fn template_calls(id: &str) -> Vec<(&'static str, String, Vec<u8>, bool)> {
    let title = json!({ "title": "Changed" }).to_string().into_bytes();
    vec![
        ("GET", "/templates".to_owned(), Vec::new(), false),
        ("GET", format!("/templates/{id}"), Vec::new(), false),
        ("PUT", format!("/templates/{id}"), posts("Saved", 3), true),
        ("PUT", format!("/templates/{id}/title"), title.clone(), true),
        ("POST", format!("/templates/{id}/duplicate"), title, true),
        ("DELETE", format!("/templates/{id}"), Vec::new(), true),
        ("POST", "/templates".to_owned(), Vec::new(), true),
    ]
}

mod only_the_owning_account_reaches_a_personal_template {
    use super::*;

    /// Only the owning account reaches a personal template › The template routes need the
    /// session, its token and the server's origin
    #[tokio::test]
    async fn the_template_routes_need_the_session_its_token_and_the_servers_origin() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let file = posts("Teams", 1);
        let id = imported(&a, &file).await;
        let board = by(&a, "POST", "/documents", b"").await.json()["name"]
            .as_str()
            .expect("a board")
            .to_owned();
        let guest = a
            .token(&board, "guest", &[board_model::DEFAULT_PAGE_ID])
            .await;
        for (method, path, body, writes) in template_calls(&id) {
            let anonymous = call_with(&a, method, &path, &[], &body).await;
            assert_refused(&anonymous, 403, "forbidden");
            let separator = if path.contains('?') { '&' } else { '?' };
            let linked = format!("{path}{separator}link={guest}");
            let by_link = call_with(&a, method, &linked, &[], &body).await;
            assert_refused(&by_link, 403, "forbidden");
            let tokenless = a.headers_with(false, &a.origin);
            let answer = call_with(&a, method, &path, &tokenless, &body).await;
            assert_refused(&answer, 403, "forbidden");
            if writes {
                let foreign = a.headers_with(true, EVIL);
                let answer = call_with(&a, method, &path, &foreign, &body).await;
                assert_refused(&answer, 403, "forbidden");
            }
        }
        assert_eq!(download(&a, &id).await, file, "Teams is unchanged");
        assert_eq!(titles(&a).await, ["Teams"], "A has one template");
    }

    /// Only the owning account reaches a personal template › A template route refuses before
    /// reading a body
    #[tokio::test]
    async fn a_template_route_refuses_before_reading_a_body() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let (_fake, _config, a) = signed_in(&[A]).await;
        let id = imported(&a, &posts("Teams", 1)).await;
        for (method, path) in [
            ("PUT", format!("/templates/{id}/title")),
            ("POST", format!("/templates/{id}/duplicate")),
            ("PUT", format!("/templates/{id}")),
            ("POST", "/templates/import".to_owned()),
        ] {
            let mut tcp = tokio::net::TcpStream::connect(a.addr)
                .await
                .expect("a connection");
            // A body announced but only begun: a route that waits for it never answers.
            let head = format!(
                "{method} {path} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\nContent-Length: 1000\r\nOrigin: {}\r\n\r\n{{\"title\":",
                a.addr, a.origin
            );
            tcp.write_all(head.as_bytes())
                .await
                .expect("the head is sent");
            tcp.flush().await.expect("the head is flushed");
            let mut answer = [0u8; 12];
            let read = tokio::time::timeout(
                std::time::Duration::from_secs(3),
                tcp.read_exact(&mut answer),
            )
            .await;
            assert!(
                read.is_ok(),
                "{method} {path} answers without waiting for its body"
            );
            assert_eq!(&answer, b"HTTP/1.1 403", "{method} {path} is refused 403");
        }
        assert_eq!(titles(&a).await, ["Teams"], "A has one template");
    }

    /// Only the owning account reaches a personal template › Another owner's template is not
    /// found
    #[tokio::test]
    async fn another_owners_template_is_not_found() {
        let (fake, config, a) = signed_in(&[A, C]).await;
        let c = Owner::sign_in(a.addr, &fake, &config, C).await;
        let file = posts("Teams", 1);
        let id = imported(&a, &file).await;
        for target in [id.as_str(), "AAAAAAAAAAAAAAAAAAAAAA"] {
            for (method, path, body, _) in template_calls(target) {
                if !path.contains(target) {
                    continue;
                }
                let answer = by(&c, method, &path, &body).await;
                assert_refused(&answer, 404, "not-found");
            }
        }
        assert_eq!(download(&a, &id).await, file, "Teams is unchanged");
        assert_eq!(titles(&a).await, ["Teams"], "Teams keeps its title");
        assert!(list(&c).await.is_empty(), "C has no template");
    }
}

/// An import of a board held open: its head and the first half of its body are sent, the rest
/// never is; the connection is kept until it is dropped.
struct Held {
    _tcp: tokio::net::TcpStream,
}

/// Starts `POST /documents/import` of `bytes` by `owner` and sends only the first half of its
/// body, then waits a moment so that the server has taken the request.
async fn hold_import(owner: &Owner, bytes: &[u8]) -> Held {
    use tokio::io::AsyncWriteExt;
    let mut tcp = tokio::net::TcpStream::connect(owner.addr)
        .await
        .expect("a connection");
    let mut head = format!(
        "POST /documents/import HTTP/1.1\r\nHost: {}\r\nConnection: close\r\nContent-Length: {}\r\nContent-Type: application/octet-stream\r\n",
        owner.addr,
        bytes.len()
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
    tcp.write_all(&bytes[..bytes.len() / 2])
        .await
        .expect("the bytes are sent");
    tcp.flush().await.expect("the bytes are flushed");
    tokio::time::sleep(std::time::Duration::from_millis(300)).await;
    Held { _tcp: tcp }
}

mod an_owner_keeps_a_bounded_number_of_personal_templates {
    use super::*;

    /// An owner keeps a bounded number of personal templates › A template beyond the count cap
    /// is refused
    #[tokio::test]
    async fn a_template_beyond_the_count_cap_is_refused() {
        let (_fake, _config, a) = signed_in_with(&[A], "max_personal_templates = 2").await;
        let first = imported(&a, &posts("Teams", 1)).await;
        imported(&a, &posts("Flow", 1)).await;
        assert_refused(
            &by(&a, "POST", "/templates", b"").await,
            400,
            "too-many-templates",
        );
        assert_refused(
            &import(&a, &posts("Third", 1)).await,
            400,
            "too-many-templates",
        );
        assert_refused(
            &duplicate(&a, &first, "Copy of Teams").await,
            400,
            "too-many-templates",
        );
        assert_eq!(list(&a).await.len(), 2, "A still has two templates");
    }

    /// An owner keeps a bounded number of personal templates › A template write while an import
    /// runs is refused
    #[tokio::test]
    async fn a_template_write_while_an_import_runs_is_refused() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let file = posts("Teams", 1);
        let id = imported(&a, &file).await;
        let _held = hold_import(&a, &posts("Board", 40)).await;
        assert_refused(
            &save(&a, &id, &posts("Saved", 2)).await,
            429,
            "import-running",
        );
        drop(_held);
        assert_eq!(download(&a, &id).await, file, "the template is unchanged");
    }

    /// An owner keeps a bounded number of personal templates › A template write below the
    /// free-disk floor is refused
    #[tokio::test]
    async fn a_template_write_below_the_free_disk_floor_is_refused() {
        let (_fake, _config, a) = signed_in_with(&[A], "min_free_disk_gb = 1000000000").await;
        assert_refused(&import(&a, &posts("Teams", 1)).await, 507, "disk-full");
        assert!(list(&a).await.is_empty(), "A has no template");
    }

    /// An owner keeps a bounded number of personal templates › A duplicate below the free-disk
    /// floor is refused
    #[tokio::test]
    async fn a_duplicate_below_the_free_disk_floor_is_refused() {
        let (_fake, _config, a) = signed_in_with(&[A], "min_free_disk_gb = 1000000000").await;
        // An empty template carries no file of the owner: it is made below the floor.
        let made = by(&a, "POST", "/templates", b"").await;
        assert_status(&made, 200);
        let id = made.json()["id"].as_str().expect("an id").to_owned();
        assert_refused(&duplicate(&a, &id, "Copy").await, 507, "disk-full");
        assert_eq!(list(&a).await.len(), 1, "A has one template");
    }
}

/// True when `value` holds, at any depth, the number `id` or the string of it.
fn names_id(value: &Value, id: i64) -> bool {
    match value {
        Value::Number(n) => n.as_i64() == Some(id),
        Value::String(s) => s == &id.to_string(),
        Value::Array(items) => items.iter().any(|v| names_id(v, id)),
        Value::Object(fields) => fields.values().any(|v| names_id(v, id)),
        _ => false,
    }
}

mod the_logs_of_personal_templates_hold_no_content {
    use super::*;

    /// The logs of personal templates hold no content › A refused template write is logged
    /// without its content
    #[tokio::test]
    async fn a_refused_template_write_is_logged_without_its_content() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        // Four accounts made before A, so that A's id is not a small count in the lines.
        let others = ["o1@example.test", "o2@example.test", "o3@example.test", B];
        let mut whitelist = others.to_vec();
        whitelist.push(A);
        let text = common::auth::signed_in_text(&fake, &whitelist, "");
        let config = board_server::Config::parse(&text).expect("a configuration");
        let server = common::process::Process::start(&text);
        let addr = server.addr;
        for email in others {
            common::auth::sign_in(addr, &fake, email, "google").await;
        }
        let identity = board_oidc_fake::Identity {
            name: "Ada Example".to_owned(),
            ..board_oidc_fake::Identity::of(A)
        };
        let signed = common::auth::sign_in_identity(addr, &fake, "google", &identity).await;
        let a = Owner {
            addr,
            cookie: signed.cookie,
            csrf: signed.csrf,
            origin: common::auth::origin(&config),
        };
        let id = count(&config, "SELECT MAX(id) FROM owners");
        assert!(id > 4, "A's id {id}");
        let before = server.lines().len();
        let mut secret = one_page("Secret plan", "Hidden page", vec![post_it("postIt-1", 0.0)]);
        secret
            .pages
            .push(named_page("page-2", "Other", vec![base("base-9")]));
        secret.next_id = 10;
        assert_refused(&import(&a, &ttufx(&secret, &[])).await, 400, "not-one-page");
        let made = imported(
            &a,
            &ttufx(
                &one_page("Secret plan", "Hidden page", vec![post_it("postIt-1", 0.0)]),
                &[],
            ),
        )
        .await;
        let refused = server.wait_events("personal-template-refused").await;
        assert_eq!(refused.len(), 1, "{:?}", server.lines());
        assert_eq!(refused[0]["reason"], "not-one-page", "{}", refused[0]);
        let created = server.wait_events("personal-template-created").await;
        assert_eq!(created.len(), 1, "{:?}", server.lines());
        assert_eq!(created[0]["id"], made.as_str(), "{}", created[0]);
        for line in &server.lines()[before..] {
            let lower = line.to_lowercase();
            for secret in ["secret plan", "hidden page", "ada example", A] {
                assert!(!lower.contains(secret), "{secret} in {line}");
            }
            let value: Value = serde_json::from_str(line).expect("a JSON line");
            assert!(!names_id(&value, id), "A's id {id} in {line}");
        }
    }
}

mod deleting_an_account_erases_its_personal_templates {
    use super::*;

    /// Deleting an account erases its personal templates › The templates of a deleted account are
    /// erased
    #[tokio::test]
    async fn the_templates_of_a_deleted_account_are_erased() {
        let (fake, config, a) = signed_in(&[A, B]).await;
        let b = Owner::sign_in(a.addr, &fake, &config, B).await;
        imported(&a, &posts("Teams", 1)).await;
        imported(&a, &posts("Flow", 1)).await;
        imported(&b, &posts("Other", 1)).await;
        let id = count(&config, "SELECT MIN(id) FROM owners");
        assert_eq!(
            count(
                &config,
                &format!("SELECT COUNT(*) FROM personal_templates WHERE owner_id = {id}")
            ),
            2,
            "A's two templates are stored"
        );
        let deleted = http(
            a.addr,
            "DELETE",
            "/auth/account",
            &[
                ("Cookie", a.cookie.as_str()),
                ("X-CSRF-Token", a.csrf.as_str()),
                ("Origin", a.origin.as_str()),
            ],
            b"",
        )
        .await;
        assert_status(&deleted, 204);
        assert_eq!(
            count(
                &config,
                &format!("SELECT COUNT(*) FROM personal_templates WHERE owner_id = {id}")
            ),
            0,
            "no template row of A"
        );
        assert_eq!(titles(&b).await, ["Other"]);
        let again = Owner::sign_in(a.addr, &fake, &config, A).await;
        assert!(
            list(&again).await.is_empty(),
            "A's new account has no template"
        );
    }
}

mod personal_templates_stay_apart_from_the_catalogue {
    use super::*;

    /// Personal templates stay apart from the catalogue › An exported template does not reach
    /// the catalogue
    #[tokio::test]
    async fn an_exported_template_does_not_reach_the_catalogue() {
        let dir = common::fresh_dir("templates");
        std::fs::write(
            dir.join("team-start.ttufx"),
            ttufx(
                &one_page("Team start", "Teams", vec![post_it("postIt-1", 0.0)]),
                &[],
            ),
        )
        .expect("the catalogue template");
        let (_fake, _config, a) = signed_in_with(
            &[A],
            &format!("templates_dir = {:?}", dir.display().to_string()),
        )
        .await;
        let before = by(&a, "GET", "/catalogue", b"").await.json();
        let id = imported(&a, &posts("Crews", 1)).await;
        let catalogue = by(&a, "GET", "/catalogue", b"").await.json();
        let ids: Vec<&str> = catalogue["templates"]
            .as_array()
            .expect("the catalogue")
            .iter()
            .map(|t| t["id"].as_str().expect("an id"))
            .collect();
        assert_eq!(ids, ["team-start"]);
        assert_eq!(catalogue["version"], before["version"]);
        let mine = by(&a, "GET", &format!("/catalogue/{id}"), b"").await;
        assert_eq!(mine.status, 404, "{}", String::from_utf8_lossy(&mine.body));
        assert_refused(
            &by(&a, "GET", "/templates/team-start", b"").await,
            404,
            "not-found",
        );
    }
}

mod a_personal_template_is_a_copy_independent_of_its_source {
    use super::*;

    /// A personal template is a copy independent of its source › Deleting the source board keeps
    /// the template
    #[tokio::test]
    async fn deleting_the_source_board_keeps_the_template() {
        let (_fake, _config, a) = signed_in(&[A]).await;
        let (asset, bytes) = prepared_png(3);
        let mut plan = one_page(
            "Plan",
            "Crews",
            vec![common::image("image-1", 0.0, &asset.id)],
        );
        plan.assets = vec![asset.clone()];
        let file = ttufx(&plan, &[(&asset.id, &bytes)]);
        let board = by(&a, "POST", "/documents/import", &file).await;
        assert_status(&board, 200);
        let board = board.json()["name"].as_str().expect("a board").to_owned();
        let id = imported(&a, &file).await;
        assert_status(
            &by(&a, "DELETE", &format!("/board/{board}"), b"").await,
            204,
        );
        let forever = by(&a, "DELETE", &format!("/board/{board}/forever"), b"").await;
        assert_status(&forever, 204);
        assert_eq!(list(&a).await.len(), 1, "the template is still listed");
        assert_eq!(download(&a, &id).await, file, "the bytes it gave before");
    }
}
