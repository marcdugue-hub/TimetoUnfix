//! The catalogue of page templates of a server (change `server-template-catalogue`): the folder
//! `templates_dir` read and checked once at start (design D4, D5) and its entries read by the
//! signed-in owners at `/catalogue` (design D6). Every template is built here, with the codec for
//! the valid ones and by hand for the broken ones, in a fresh folder per test; the server runs as
//! a process so that its log lines can be read.

mod common;

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use board_model::{AssetRef, Document, Shape};
use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::signed_in_text;
use common::links::{Owner, named_page};
use common::process::Process;
use common::{Answer, http};
use serde_json::{Value, json};

const A: &str = "a@example.test";
const NOW: &str = "2026-12-23T10:00:00Z";

/// A fresh templates folder.
fn folder() -> PathBuf {
    let dir = common::fresh_dir("templates");
    std::fs::create_dir_all(&dir).expect("the templates folder");
    dir
}

/// Writes `bytes` as the file `name` of `dir`, its folders made.
fn put(dir: &Path, name: &str, bytes: &[u8]) {
    let file = dir.join(name);
    std::fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
    std::fs::write(file, bytes).expect("the template is written");
}

fn shape(value: Value) -> Shape {
    serde_json::from_value(value).expect("a shape")
}

fn base(id: &str) -> Shape {
    shape(json!({ "id": id, "kind": "baseStronglyAligned", "x": 0, "y": 0, "w": 416, "h": 400 }))
}

fn post_it(id: &str, text: Option<&str>) -> Shape {
    let mut value = json!({ "id": id, "kind": "postIt", "x": 10, "y": 10, "w": 120, "h": 120 });
    if let Some(text) = text {
        value["text"] = json!(text);
    }
    shape(value)
}

/// A one-page document titled `title` whose page `page` holds a Base and a Post-it.
fn one_page(title: &str, page: &str) -> Document {
    let mut doc = Document {
        shapes: vec![base("base-1"), post_it("postIt-2", None)],
        pages: vec![named_page("page-1", page, Vec::new())],
        next_id: 3,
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

/// A valid one-page template titled `title`.
fn valid(title: &str) -> Vec<u8> {
    ttufx(&one_page(title, "Teams"), &[])
}

/// A valid template of two pages titled `title`.
fn two_pages(title: &str) -> Vec<u8> {
    let mut doc = one_page(title, "First");
    doc.pages
        .push(named_page("page-2", "Second", vec![base("base-9")]));
    ttufx(&doc, &[])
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
    let changed: Vec<(String, Vec<u8>)> = entries(file)
        .into_iter()
        .map(|(entry, bytes)| {
            if entry == name {
                let mut value: Value = serde_json::from_slice(&bytes).expect("JSON");
                change(&mut value);
                (entry, serde_json::to_vec(&value).expect("JSON"))
            } else {
                (entry, bytes)
            }
        })
        .collect();
    archive(&changed)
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

/// A one-page template holding an image of `asset` with the bytes `bytes`.
fn pictured(asset: &AssetRef, bytes: &[u8]) -> Vec<u8> {
    let mut doc = one_page("Pictured", "Teams");
    doc.shapes.push(common::image("image-3", 200.0, &asset.id));
    doc.assets = vec![asset.clone()];
    doc.next_id = 4;
    ttufx(&doc, &[(&asset.id, bytes)])
}

/// A server process on the templates folder `dir`, with the `extra` lines of configuration, and
/// its first owner signed in.
struct Server {
    _fake: FakeProvider,
    process: Process,
    owner: Owner,
}

impl Server {
    async fn start(dir: &Path, extra: &str) -> Server {
        Server::start_with(Some(dir), extra).await
    }

    /// A server on the templates folder `dir`, or with no `templates_dir` when `None`.
    async fn start_with(dir: Option<&Path>, extra: &str) -> Server {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let templates = dir.map_or(String::new(), |dir| {
            format!("templates_dir = {:?}\n", dir.display().to_string())
        });
        let text = signed_in_text(&fake, &[A], &format!("{templates}{extra}"));
        let config = Config::parse(&text).expect("a configuration");
        let process = Process::start(&text);
        let owner = Owner::sign_in(process.addr, &fake, &config, A).await;
        Server {
            _fake: fake,
            process,
            owner,
        }
    }

    /// `GET path` by the signed-in owner, with its session, its token and the server's origin.
    async fn get(&self, path: &str) -> Answer {
        let headers = self.owner.headers_with(true, &self.owner.origin);
        let headers: Vec<(&str, &str)> = headers
            .iter()
            .map(|(n, v)| (n.as_str(), v.as_str()))
            .collect();
        http(self.process.addr, "GET", path, &headers, b"").await
    }

    /// The listing of the catalogue, answered 200.
    async fn catalogue(&self) -> Value {
        let answer = self.get("/catalogue").await;
        assert_eq!(
            answer.status,
            200,
            "{}",
            String::from_utf8_lossy(&answer.body)
        );
        answer.json()
    }

    /// The `template-refused` lines, as (file, reason).
    async fn refusals(&self) -> Vec<(String, String)> {
        let mut found: Vec<(String, String)> = self
            .process
            .wait_events("template-refused")
            .await
            .iter()
            .map(|e| {
                (
                    e["file"].as_str().unwrap_or_default().to_owned(),
                    e["reason"].as_str().unwrap_or_default().to_owned(),
                )
            })
            .collect();
        found.sort();
        found
    }
}

/// The ids of a listing, in its order.
fn ids(listing: &Value) -> Vec<String> {
    listing["templates"]
        .as_array()
        .unwrap_or_else(|| panic!("a list of templates in {listing}"))
        .iter()
        .map(|t| t["id"].as_str().expect("an id").to_owned())
        .collect()
}

fn refusal(file: &str, reason: &str) -> (String, String) {
    (file.to_owned(), reason.to_owned())
}

mod each_catalogue_entry_is_checked_at_start {
    use super::*;

    /// Each catalogue entry is checked at start › A valid one-page template is listed
    #[tokio::test]
    async fn a_valid_one_page_template_is_listed() {
        let dir = folder();
        let file = ttufx(&one_page("Team start", "Teams"), &[]);
        put(&dir, "team-start.ttufx", &file);
        let server = Server::start(&dir, "").await;
        let listing = server.catalogue().await;
        assert_eq!(
            listing["templates"],
            json!([{
                "id": "team-start",
                "title": "Team start",
                "page": "Teams",
                "elements": 2,
                "images": 0,
                "sha256": board_file::asset_id(&file),
            }]),
            "{listing}"
        );
    }

    /// Each catalogue entry is checked at start › A template of two pages is left out
    #[tokio::test]
    async fn a_template_of_two_pages_is_left_out() {
        let dir = folder();
        put(&dir, "one.ttufx", &valid("One"));
        put(&dir, "two.ttufx", &two_pages("Hidden title"));
        let server = Server::start(&dir, "").await;
        assert_eq!(ids(&server.catalogue().await), ["one"]);
        assert_eq!(
            server.refusals().await,
            [refusal("two.ttufx", "not-one-page")]
        );
        for line in server.process.lines() {
            assert!(!line.contains("Hidden title"), "{line}");
        }
    }

    /// Each catalogue entry is checked at start › A file that is not a valid document is left out
    #[tokio::test]
    async fn a_file_that_is_not_a_valid_document_is_left_out() {
        let dir = folder();
        put(&dir, "broken.ttufx", b"not an archive");
        let newer = with_json(&valid("Newer"), "manifest.json", |m| {
            m["formatVersion"] = json!(board_file::FORMAT_VERSION + 1);
        });
        put(&dir, "newer.ttufx", &newer);
        let unknown = with_json(&valid("Unknown"), "document.json", |d| {
            d["pages"][0]["shapes"][1]["kind"] = json!("noSuchKind");
        });
        put(&dir, "unknown.ttufx", &unknown);
        let server = Server::start(&dir, "").await;
        assert_eq!(ids(&server.catalogue().await), Vec::<String>::new());
        assert_eq!(
            server.refusals().await,
            [
                refusal("broken.ttufx", "invalid-file"),
                refusal("newer.ttufx", "too-new"),
                refusal("unknown.ttufx", "invalid-file"),
            ]
        );
    }

    /// Each catalogue entry is checked at start › A template over its caps is left out
    #[tokio::test]
    async fn a_template_over_its_caps_is_left_out() {
        let dir = folder();
        let small = valid("Small");
        // A Post-it text that deflates poorly, so that `big` is much larger than `small`.
        let mut seed = 7u64;
        let noise: String = (0..20_000)
            .map(|_| {
                seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1);
                char::from(b'a' + ((seed >> 33) % 26) as u8)
            })
            .collect();
        let mut doc = one_page("Big", "Teams");
        doc.shapes[1] = post_it("postIt-2", Some(&noise));
        let big = ttufx(&doc, &[]);
        assert!(
            big.len() > small.len() + 1000,
            "{} {}",
            big.len(),
            small.len()
        );
        put(&dir, "small.ttufx", &small);
        put(&dir, "big.ttufx", &big);
        let cap = small.len() + (big.len() - small.len()) / 2;
        let server = Server::start(&dir, &format!("max_template_bytes = {cap}")).await;
        assert_eq!(ids(&server.catalogue().await), ["small"]);
        assert_eq!(
            server.refusals().await,
            [refusal("big.ttufx", "file-too-large")]
        );
    }

    /// Each catalogue entry is checked at start › A template whose image does not pass the checks
    /// is left out
    #[tokio::test]
    async fn a_template_whose_image_does_not_pass_the_checks_is_left_out() {
        let dir = folder();
        let (asset, bytes) = prepared_png(1);
        put(&dir, "pictured.ttufx", &pictured(&asset, &bytes));
        let fake_png = b"\x89PNG\r\n\x1a\nnot really an image".to_vec();
        let fake_asset = AssetRef {
            id: board_file::asset_id(&fake_png),
            mime: "image/png".to_owned(),
            size: fake_png.len() as u64,
        };
        put(&dir, "tampered.ttufx", &pictured(&fake_asset, &fake_png));
        let server = Server::start(&dir, "").await;
        let listing = server.catalogue().await;
        assert_eq!(ids(&listing), ["pictured"]);
        assert_eq!(listing["templates"][0]["images"], 1, "{listing}");
        assert_eq!(
            server.refusals().await,
            [refusal("tampered.ttufx", "bad-image")]
        );
    }

    /// Each catalogue entry is checked at start › Only top-level template files of a valid name
    /// are read
    #[tokio::test]
    async fn only_top_level_template_files_of_a_valid_name_are_read() {
        let dir = folder();
        put(&dir, "ok.ttufx", &valid("Ok"));
        put(&dir, "README.md", b"# Templates\n");
        put(&dir, "Bad Name.ttufx", &valid("Bad name"));
        put(&dir, ".hidden.ttufx", &valid("Hidden"));
        put(&dir, "sub/inner.ttufx", &valid("Inner"));
        let elsewhere = folder();
        put(&elsewhere, "target.ttufx", &valid("Target"));
        #[cfg(unix)]
        std::os::unix::fs::symlink(elsewhere.join("target.ttufx"), dir.join("link.ttufx"))
            .expect("a symbolic link");
        let server = Server::start(&dir, "").await;
        assert_eq!(ids(&server.catalogue().await), ["ok"]);
        assert_eq!(
            server.refusals().await,
            [
                refusal("Bad Name.ttufx", "name"),
                refusal("link.ttufx", "not-a-file"),
            ]
        );
    }
}

mod the_catalogue_comes_from_the_configuration {
    use super::*;

    /// The catalogue comes from the configuration › Without a templates directory the catalogue
    /// is empty
    #[tokio::test]
    async fn without_a_templates_directory_the_catalogue_is_empty() {
        let server = Server::start_with(None, "").await;
        let listing = server.catalogue().await;
        assert_eq!(listing["templates"], json!([]), "{listing}");
    }
}

mod the_server_refuses_an_unsafe_catalogue_configuration {
    use super::*;

    /// The server refuses an unsafe catalogue configuration › A missing templates directory
    /// leaves an empty catalogue
    #[tokio::test]
    async fn a_missing_templates_directory_leaves_an_empty_catalogue() {
        let missing = folder().join("not-there");
        let server = Server::start(&missing, "").await;
        let listing = server.catalogue().await;
        assert_eq!(listing["templates"], json!([]), "{listing}");
        let warned = server.process.wait_events("templates-missing").await;
        assert_eq!(warned.len(), 1, "{:?}", server.process.lines());
        assert_eq!(warned[0]["level"], "warn", "{}", warned[0]);
    }
}

mod the_whole_catalogue_stays_within_its_caps {
    use super::*;

    /// The `catalogue-refused` lines, as their reasons.
    async fn catalogue_refusals(server: &Server) -> Vec<String> {
        server
            .process
            .wait_events("catalogue-refused")
            .await
            .iter()
            .map(|e| e["reason"].as_str().unwrap_or_default().to_owned())
            .collect()
    }

    /// The whole catalogue stays within its caps › Too many templates empty the catalogue
    #[tokio::test]
    async fn too_many_templates_empty_the_catalogue() {
        let dir = folder();
        for id in ["a", "b", "c"] {
            put(&dir, &format!("{id}.ttufx"), &valid(id));
        }
        let server = Server::start(&dir, "max_templates = 2").await;
        assert_eq!(ids(&server.catalogue().await), Vec::<String>::new());
        assert_eq!(catalogue_refusals(&server).await, ["too-many"]);
    }

    /// The whole catalogue stays within its caps › A catalogue over its size cap is empty
    #[tokio::test]
    async fn a_catalogue_over_its_size_cap_is_empty() {
        let dir = folder();
        let a = valid("A");
        let b = valid("B");
        put(&dir, "a.ttufx", &a);
        put(&dir, "b.ttufx", &b);
        let cap = a.len().max(b.len()) + 1;
        assert!(cap < a.len() + b.len());
        let server = Server::start(&dir, &format!("max_catalogue_bytes = {cap}")).await;
        assert_eq!(ids(&server.catalogue().await), Vec::<String>::new());
        assert_eq!(catalogue_refusals(&server).await, ["too-large"]);
    }

    /// The whole catalogue stays within its caps › The loading logs what it serves
    #[tokio::test]
    async fn the_loading_logs_what_it_serves() {
        let dir = folder();
        put(&dir, "a.ttufx", &valid("A"));
        put(&dir, "b.ttufx", &valid("B"));
        let server = Server::start(&dir, "").await;
        let loaded = server.process.wait_events("catalogue-loaded").await;
        assert_eq!(loaded.len(), 1, "{:?}", server.process.lines());
        assert_eq!(loaded[0]["templates"], 2, "{}", loaded[0]);
        assert!(server.process.events("catalogue-refused").is_empty());
    }
}

mod the_catalogue_changes_only_with_a_restart {
    use super::*;

    /// The catalogue changes only with a restart › A template added while the server runs is not
    /// listed
    #[tokio::test]
    async fn a_template_added_while_the_server_runs_is_not_listed() {
        let dir = folder();
        put(&dir, "first.ttufx", &valid("First"));
        let server = Server::start(&dir, "").await;
        assert_eq!(ids(&server.catalogue().await), ["first"]);
        put(&dir, "second.ttufx", &valid("Second"));
        assert_eq!(ids(&server.catalogue().await), ["first"]);
        drop(server);
        let restarted = Server::start(&dir, "").await;
        assert_eq!(ids(&restarted.catalogue().await), ["first", "second"]);
    }

    /// The `sha256` of the entry `id` of a listing.
    fn sha_of(listing: &Value, id: &str) -> String {
        listing["templates"]
            .as_array()
            .expect("a list")
            .iter()
            .find(|t| t["id"] == id)
            .and_then(|t| t["sha256"].as_str())
            .unwrap_or_else(|| panic!("{id} in {listing}"))
            .to_owned()
    }

    /// The `version` of a listing.
    fn version_of(listing: &Value) -> Option<String> {
        listing["version"].as_str().map(str::to_owned)
    }

    /// The catalogue changes only with a restart › The catalogue version follows its files
    #[tokio::test]
    async fn the_catalogue_version_follows_its_files() {
        let dir = folder();
        let a = valid("A");
        let b = valid("B");
        put(&dir, "a.ttufx", &a);
        put(&dir, "b.ttufx", &b);
        let expected = board_file::asset_id(
            format!(
                "a {}\nb {}\n",
                board_file::asset_id(&a),
                board_file::asset_id(&b)
            )
            .as_bytes(),
        );
        let first = Server::start(&dir, "").await.catalogue().await;
        assert_eq!(version_of(&first), Some(expected.clone()), "{first}");
        let second = Server::start(&dir, "").await.catalogue().await;
        assert_eq!(version_of(&second), version_of(&first), "{second}");
        put(&dir, "b.ttufx", &two_free_shapes("B again"));
        let third = Server::start(&dir, "").await.catalogue().await;
        assert_ne!(version_of(&third), version_of(&first), "{third}");
        assert_eq!(sha_of(&third, "a"), sha_of(&first, "a"));
        assert_ne!(sha_of(&third, "b"), sha_of(&first, "b"));
        assert_eq!(
            sha_of(&third, "b"),
            board_file::asset_id(&std::fs::read(dir.join("b.ttufx")).expect("b"))
        );
        let empty = Server::start(&folder(), "").await.catalogue().await;
        assert_eq!(
            version_of(&empty),
            Some(board_file::asset_id(b"")),
            "{empty}"
        );
    }

    /// Another valid one-page template: two Post-its on a page `Other`.
    fn two_free_shapes(title: &str) -> Vec<u8> {
        let mut doc = one_page(title, "Other");
        doc.shapes = vec![
            post_it("postIt-1", Some("one")),
            post_it("postIt-2", Some("two")),
        ];
        ttufx(&doc, &[])
    }
}

/// The headers both catalogue routes carry (design D6).
fn assert_catalogue_headers(answer: &Answer, path: &str) {
    assert_eq!(
        answer.header("cache-control"),
        Some("private, no-cache"),
        "{path}"
    );
    assert_eq!(
        answer.header("x-content-type-options"),
        Some("nosniff"),
        "{path}"
    );
    assert_eq!(
        answer.header("referrer-policy"),
        Some("no-referrer"),
        "{path}"
    );
}

mod signed_in_owners_read_the_catalogue {
    use super::*;

    /// Signed-in owners read the catalogue › An owner downloads a template
    #[tokio::test]
    async fn an_owner_downloads_a_template() {
        let dir = folder();
        let file = ttufx(&one_page("Team start", "Teams"), &[]);
        put(&dir, "team-start.ttufx", &file);
        let server = Server::start(&dir, "").await;
        let listing = server.get("/catalogue").await;
        assert_eq!(listing.status, 200);
        assert_catalogue_headers(&listing, "/catalogue");
        let answer = server.get("/catalogue/team-start").await;
        assert_eq!(
            answer.status,
            200,
            "{}",
            String::from_utf8_lossy(&answer.body)
        );
        assert_eq!(answer.body, file);
        assert_eq!(answer.header("content-type"), Some("application/zip"));
        let disposition = answer.header("content-disposition").unwrap_or_default();
        assert!(disposition.contains("team-start.ttufx"), "{disposition}");
        assert_catalogue_headers(&answer, "/catalogue/team-start");
        let opened = board_file::decode(&answer.body).expect("a document");
        assert_eq!(opened.document.pages.len(), 1);
    }

    /// Signed-in owners read the catalogue › The list is ordered by id
    #[tokio::test]
    async fn the_list_is_ordered_by_id() {
        let dir = folder();
        for id in ["zeta", "alpha", "mid"] {
            put(&dir, &format!("{id}.ttufx"), &valid(id));
        }
        let server = Server::start(&dir, "").await;
        assert_eq!(ids(&server.catalogue().await), ["alpha", "mid", "zeta"]);
    }

    /// Signed-in owners read the catalogue › An unknown template is not found
    #[tokio::test]
    async fn an_unknown_template_is_not_found() {
        let dir = folder();
        put(&dir, "team-start.ttufx", &valid("Team start"));
        let web = common::fresh_dir("web");
        std::fs::write(
            web.join("index.html"),
            "<!doctype html><title>TimeToUnfix</title>",
        )
        .expect("the page");
        let server =
            Server::start(&dir, &format!("web_root = {:?}", web.display().to_string())).await;
        for path in [
            "/catalogue/other",
            "/catalogue/Team-Start",
            "/catalogue/..%2Fboard-server.toml",
            "/catalogue/team-start.ttufx",
            "/catalogue/",
        ] {
            let answer = server.get(path).await;
            assert_eq!(
                answer.status,
                404,
                "{path}: {}",
                String::from_utf8_lossy(&answer.body)
            );
            assert!(
                answer.body.is_empty(),
                "{path}: {}",
                String::from_utf8_lossy(&answer.body)
            );
        }
    }
}

mod only_signed_in_owners_read_the_catalogue {
    use super::*;

    /// Only signed-in owners read the catalogue › A request without a session is refused
    #[tokio::test]
    async fn a_request_without_a_session_is_refused() {
        let dir = folder();
        put(&dir, "team-start.ttufx", &valid("Team start"));
        let server = Server::start(&dir, "").await;
        for path in ["/catalogue", "/catalogue/team-start", "/catalogue/other"] {
            let answer = http(server.process.addr, "GET", path, &[], b"").await;
            assert_eq!(answer.status, 403, "{path}: {} bytes", answer.body.len());
        }
    }

    /// Only signed-in owners read the catalogue › A session without its CSRF token is refused
    #[tokio::test]
    async fn a_session_without_its_csrf_token_is_refused() {
        let dir = folder();
        put(&dir, "team-start.ttufx", &valid("Team start"));
        let server = Server::start(&dir, "").await;
        let owner = &server.owner;
        let without = [("Cookie", owner.cookie.as_str())];
        let wrong = [
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", "not-the-token"),
        ];
        for headers in [&without[..], &wrong[..]] {
            let answer = http(server.process.addr, "GET", "/catalogue", headers, b"").await;
            assert_eq!(
                answer.status,
                403,
                "{headers:?}: {}",
                String::from_utf8_lossy(&answer.body)
            );
        }
        // The same session with its token reads the catalogue.
        assert_eq!(ids(&server.catalogue().await), ["team-start"]);
    }
}

mod nothing_publishes_to_the_catalogue {
    use super::*;

    /// Nothing publishes to the catalogue › A write to the catalogue is not allowed
    #[tokio::test]
    async fn a_write_to_the_catalogue_is_not_allowed() {
        let dir = folder();
        put(&dir, "team-start.ttufx", &valid("Team start"));
        let server = Server::start(&dir, "").await;
        let before = server.catalogue().await;
        let owner = &server.owner;
        let headers = [
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", owner.csrf.as_str()),
            ("Origin", owner.origin.as_str()),
            ("Content-Type", "application/zip"),
        ];
        let body = valid("Published");
        for (method, path) in [
            ("POST", "/catalogue"),
            ("PUT", "/catalogue/team-start"),
            ("DELETE", "/catalogue/team-start"),
        ] {
            let answer = http(server.process.addr, method, path, &headers, &body).await;
            assert_eq!(
                answer.status,
                405,
                "{method} {path}: {}",
                String::from_utf8_lossy(&answer.body)
            );
        }
        assert_eq!(server.catalogue().await, before);
    }
}
