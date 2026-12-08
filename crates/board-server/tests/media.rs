//! `online-images`: the images of the online documents (sync-server, design D2 to D7): upload by
//! a joined owner or guest, checks of the content, serving, quotas and collection. Real HTTP
//! requests against an in-process server.

mod common;

use common::*;

// ------------------------------------------- Only a joined owner or guest uploads an image

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_an_owner_uploads_a_png() {
    let addr = start(config()).await;
    let (_owner, welcome) = welcomed(addr, "a", "").await;
    let file = png(&[1, 2, 3]);
    let answer = upload(addr, "a", Some(&key_of(&welcome)), &file).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    assert_eq!(id, prepared_id(&file));
    assert_eq!(id.len(), 64);
    assert!(
        id.chars().all(|c| matches!(c, '0'..='9' | 'a'..='f')),
        "{id}"
    );
}

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_a_guest_uploads_an_image() {
    let addr = start(config()).await;
    let _owner = joined_with(addr, "a", "").await;
    let (_guest, welcome) = welcomed(addr, "a", "role=guest").await;
    let file = png(&[4, 5, 6]);
    let answer = upload(addr, "a", Some(&key_of(&welcome)), &file).await;
    assert_eq!(answer.status, 201);
    assert_eq!(answer.json()["id"], prepared_id(&file));
}

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_a_readers_welcome_carries_no_upload_key() {
    let addr = start(config()).await;
    let (_owner, owner) = welcomed(addr, "a", "").await;
    assert!(owner["upload"].is_string(), "{owner}");
    let (_reader, welcome) = welcomed(addr, "a", "role=reader").await;
    assert!(welcome.get("upload").is_none(), "{welcome}");
}

fn assert_forbidden(answer: &Answer) {
    assert_eq!(answer.status, 403);
    assert_eq!(answer.json()["code"], "forbidden");
}

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_an_upload_without_a_key_is_refused() {
    let addr = start(config()).await;
    let _owner = joined_with(addr, "a", "").await;
    let file = png(&[7, 7, 7]);
    assert_forbidden(&upload(addr, "a", None, &file).await);
    assert_forbidden(&upload(addr, "a", Some(&"0".repeat(64)), &file).await);
    let served = http(
        addr,
        "GET",
        &format!("/media/{}", prepared_id(&file)),
        &[],
        &[],
    )
    .await;
    assert_eq!(served.status, 404);
}

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_the_key_of_another_board_is_refused() {
    let addr = start(config()).await;
    let (_a, welcome) = welcomed(addr, "a", "").await;
    let _b = joined_with(addr, "b", "").await;
    assert_forbidden(&upload(addr, "b", Some(&key_of(&welcome)), &png(&[8])).await);
}

#[tokio::test]
async fn only_a_joined_owner_or_guest_uploads_an_image_the_key_of_a_participant_who_left_is_refused()
 {
    let addr = start(config()).await;
    let (mut owner, welcome) = welcomed(addr, "a", "").await;
    let _other = joined_with(addr, "a", "").await;
    let key = key_of(&welcome);
    owner.close(None).await.expect("the owner leaves");
    // The leave is taken once the server saw the close: wait until the key stops working.
    let mut answer = upload(addr, "a", Some(&key), &png(&[9])).await;
    for _ in 0..50 {
        if answer.status == 403 {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(20)).await;
        answer = upload(addr, "a", Some(&key), &png(&[9])).await;
    }
    assert_forbidden(&answer);
}

// ------------------------------------------- The server checks every uploaded image by its content

/// An owner joined to `board`, and its upload key.
async fn owner_key(addr: std::net::SocketAddr, board: &str) -> (Socket, String) {
    let (socket, welcome) = welcomed(addr, board, "").await;
    (socket, key_of(&welcome))
}

fn assert_refused(answer: &Answer, status: u16, code: &str) {
    assert_eq!(
        answer.status,
        status,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.json()["code"], code);
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_the_text_chunks_of_an_uploaded_png_are_stripped()
 {
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let file = png_with(
        &[1, 2, 3, 4],
        &[
            (b"tEXt", b"Author\0someone"),
            (b"eXIf", b"MM\0*"),
            (b"tIME", &[7, 234, 1, 2, 3, 4, 5]),
        ],
    );
    let answer = upload(addr, "a", Some(&key), &file).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    assert_eq!(served.status, 200);
    assert_eq!(png_chunks(&served.body), ["IHDR", "IDAT", "IEND"]);
    assert_eq!(served.body, png(&[1, 2, 3, 4]));
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_a_text_declared_as_a_png_is_refused()
{
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let bearer = format!("Bearer {key}");
    let answer = http(
        addr,
        "POST",
        "/board/a/media",
        &[("Content-Type", "image/png"), ("Authorization", &bearer)],
        b"just some text, not a picture",
    )
    .await;
    assert_refused(&answer, 415, "unsupported");
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_a_gif_is_refused() {
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let gif = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;";
    assert_refused(
        &upload(addr, "a", Some(&key), gif).await,
        415,
        "unsupported",
    );
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_an_upload_over_20_mib_is_refused() {
    let config = config();
    let addr = start(config.clone()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let file = png_of_size(board_file::image::MAX_BYTES + 1, 3);
    assert_refused(
        &upload(addr, "a", Some(&key), &file).await,
        413,
        "too-large",
    );
    assert_eq!(media_rows(&config), 0);
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_an_uploaded_svg_is_sanitized_by_the_allow_list()
 {
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let file = svg(concat!(
        r#"<rect width="10" height="10" fill="red"/>"#,
        r#"<script>alert(1)</script>"#,
        r#"<circle r="5" onload="alert(2)"/>"#,
        r#"<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>"#,
        r#"<image href="https://example.com/a.png" width="5" height="5"/>"#,
        r#"<a href="https://example.com"><text>link</text></a>"#,
        r#"<metadata>secret</metadata>"#,
    ));
    let answer = upload(addr, "a", Some(&key), &file).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    let text = String::from_utf8(served.body).expect("utf-8");
    assert!(text.contains("<rect") && text.contains("<circle"), "{text}");
    for banned in [
        "script",
        " on",
        "foreignObject",
        "http://example",
        "https://",
        "<a",
        "metadata",
        "secret",
    ] {
        assert!(!text.contains(banned), "{banned} in {text}");
    }
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_an_svg_whose_style_loads_an_outside_resource_is_refused()
 {
    let config = config();
    let addr = start(config.clone()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let file = svg(
        "<style>@import url(https://example.com/a.css);</style><rect width=\"1\" height=\"1\"/>",
    );
    assert_refused(&upload(addr, "a", Some(&key), &file).await, 422, "unsafe");
    assert_eq!(media_rows(&config), 0);
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_an_svg_that_declares_an_entity_is_refused()
 {
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let file = br#"<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "boom">]><svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><text>&x;</text></svg>"#;
    assert_refused(&upload(addr, "a", Some(&key), file).await, 422, "unsafe");
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_the_same_bytes_are_stored_once() {
    let config = config();
    let addr = start(config.clone()).await;
    let (_a, key_a) = owner_key(addr, "a").await;
    let (_b, key_b) = owner_key(addr, "b").await;
    let file = png(&[5, 5, 5, 5]);
    let first = upload(addr, "a", Some(&key_a), &file).await;
    let second = upload(addr, "b", Some(&key_b), &file).await;
    assert_eq!(first.status, 201);
    assert!(
        second.status == 200 || second.status == 201,
        "{}",
        second.status
    );
    assert_eq!(first.json()["id"], second.json()["id"]);
    assert_eq!(media_rows(&config), 1);
}

#[tokio::test]
async fn the_server_checks_every_uploaded_image_by_its_content_a_prepared_image_uploaded_again_keeps_its_id()
 {
    let addr = start(config()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let first = upload(addr, "a", Some(&key), &jpeg_with_exif()).await;
    assert_eq!(first.status, 201);
    let id = first.json()["id"].as_str().expect("an id").to_owned();
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    let again = upload(addr, "a", Some(&key), &served.body).await;
    assert_eq!(again.json()["id"], id.as_str());
}

// ------------------------------------------- Images are served with their checked type and a long cache

/// Uploads `file` to "a" as a fresh owner and returns its id.
async fn uploaded(addr: std::net::SocketAddr, file: &[u8]) -> (Socket, String) {
    let (owner, key) = owner_key(addr, "a").await;
    let answer = upload(addr, "a", Some(&key), file).await;
    assert!(
        answer.status == 201 || answer.status == 200,
        "{}",
        answer.status
    );
    (
        owner,
        answer.json()["id"].as_str().expect("an id").to_owned(),
    )
}

const MEDIA_POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

#[tokio::test]
async fn images_are_served_with_their_checked_type_and_a_long_cache_a_stored_jpeg_is_served_as_a_jpeg_with_a_long_cache()
 {
    let addr = start(config()).await;
    let (owner, key) = owner_key(addr, "a").await;
    let bearer = format!("Bearer {key}");
    // A JPEG sent as a file named `.png` with the type of a PNG: the content decides.
    let answer = http(
        addr,
        "POST",
        "/board/a/media",
        &[
            ("Authorization", &bearer),
            ("Content-Type", "image/png"),
            ("Content-Disposition", "attachment; filename=\"photo.png\""),
        ],
        &jpeg_with_exif(),
    )
    .await;
    drop(owner);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    assert_eq!(served.status, 200);
    assert_eq!(served.header("content-type"), Some("image/jpeg"));
    assert_eq!(
        served.header("cache-control"),
        Some("public, max-age=31536000, immutable")
    );
    assert_eq!(served.header("x-content-type-options"), Some("nosniff"));
    assert_eq!(served.header("etag"), Some(format!("\"{id}\"").as_str()));
}

#[tokio::test]
async fn images_are_served_with_their_checked_type_and_a_long_cache_a_stored_svg_is_served_under_a_restrictive_policy()
 {
    let addr = start(config()).await;
    let (_owner, id) = uploaded(addr, &svg(r#"<rect width="1" height="1"/>"#)).await;
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    assert_eq!(served.header("content-type"), Some("image/svg+xml"));
    assert_eq!(served.header("content-security-policy"), Some(MEDIA_POLICY));
}

#[tokio::test]
async fn images_are_served_with_their_checked_type_and_a_long_cache_an_unknown_image_is_not_found()
{
    let mut config = config();
    // The policy of the web page must not reach the media routes, even with a web root.
    let web = fresh_dir("web");
    std::fs::write(web.join("index.html"), "<!doctype html><title>page</title>").expect("a page");
    config.web_root = Some(web.display().to_string());
    let addr = start(config).await;
    let unknown = http(
        addr,
        "GET",
        &format!("/media/{}", "ab".repeat(32)),
        &[],
        &[],
    )
    .await;
    assert_eq!(unknown.status, 404);
    let walk = http(addr, "GET", "/media/..%2Fboard-server.sqlite", &[], &[]).await;
    assert_eq!(walk.status, 404);
    let upper = http(
        addr,
        "GET",
        &format!("/media/{}", "AB".repeat(32)),
        &[],
        &[],
    )
    .await;
    assert_eq!(upper.status, 404);
    let (_owner, id) = uploaded(addr, &png(&[3, 1, 4])).await;
    let served = http(addr, "GET", &format!("/media/{id}"), &[], &[]).await;
    assert_eq!(served.header("content-security-policy"), Some(MEDIA_POLICY));
}

#[tokio::test]
async fn images_are_served_with_their_checked_type_and_a_long_cache_a_page_of_another_origin_reads_an_image()
 {
    let addr = start(config()).await;
    let (_owner, id) = uploaded(addr, &png(&[2, 7, 1])).await;
    let origin = [("Origin", "http://localhost:5173")];
    let served = http(addr, "GET", &format!("/media/{id}"), &origin, &[]).await;
    assert_eq!(served.header("access-control-allow-origin"), Some("*"));
    assert_eq!(served.header("access-control-allow-credentials"), None);
    assert_eq!(
        served.header("cross-origin-resource-policy"),
        Some("cross-origin")
    );
    let preflight = http(
        addr,
        "OPTIONS",
        "/board/a/media",
        &[
            ("Origin", "http://localhost:5173"),
            ("Access-Control-Request-Method", "POST"),
            (
                "Access-Control-Request-Headers",
                "authorization, content-type",
            ),
        ],
        &[],
    )
    .await;
    assert!(preflight.status < 300, "{}", preflight.status);
    assert_eq!(preflight.header("access-control-allow-origin"), Some("*"));
    let methods = preflight
        .header("access-control-allow-methods")
        .unwrap_or_default();
    assert!(methods.contains("POST"), "{methods}");
    let allowed = preflight
        .header("access-control-allow-headers")
        .unwrap_or_default()
        .to_ascii_lowercase();
    assert!(allowed.contains("authorization"), "{allowed}");
}

// ------------------------------------------- Uploads stay within the quota of the document's owner and the free disk

fn small_quota() -> board_server::Config {
    board_server::Config {
        admin_quota_bytes: 1000,
        ..config()
    }
}

#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_an_upload_beyond_the_quota_is_refused()
 {
    let addr = start(small_quota()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    assert_eq!(
        upload(addr, "a", Some(&key), &png_of_size(800, 1))
            .await
            .status,
        201
    );
    let second = png_of_size(300, 2);
    assert_refused(
        &upload(addr, "a", Some(&key), &second).await,
        507,
        "quota-exceeded",
    );
    let served = http(
        addr,
        "GET",
        &format!("/media/{}", prepared_id(&second)),
        &[],
        &[],
    )
    .await;
    assert_eq!(served.status, 404);
}

#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_an_image_already_counted_is_not_counted_twice()
 {
    let addr = start(small_quota()).await;
    let (_a, key_a) = owner_key(addr, "a").await;
    let (_b, key_b) = owner_key(addr, "b").await;
    let file = png_of_size(800, 1);
    assert_eq!(upload(addr, "a", Some(&key_a), &file).await.status, 201);
    let again = upload(addr, "b", Some(&key_b), &file).await;
    assert!(
        again.status == 201 || again.status == 200,
        "{}",
        again.status
    );
}

#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_a_guests_upload_counts_against_the_owner_of_the_document()
 {
    let addr = start(small_quota()).await;
    let (_owner, key) = owner_key(addr, "a").await;
    let (_guest, guest) = welcomed(addr, "a", "role=guest").await;
    assert_eq!(
        upload(addr, "a", Some(&key), &png_of_size(800, 1))
            .await
            .status,
        201
    );
    let answer = upload(addr, "a", Some(&key_of(&guest)), &png_of_size(300, 2)).await;
    assert_refused(&answer, 507, "quota-exceeded");
}

/// A server signed in through `fake` whose whitelist gives A 1000 bytes and B 5000 bytes, and the
/// session cookies of A and B (change `owner-auth`).
async fn owners_with_quotas(
    fake: &board_oidc_fake::FakeProvider,
) -> (board_server::Config, std::net::SocketAddr, String, String) {
    use common::auth::*;
    let text = format!(
        "{}[[owners]]\nemail = \"a@example.test\"\nquota_bytes = 1000\n\
         [[owners]]\nemail = \"b@example.test\"\nquota_bytes = 5000\n",
        signed_in_text(fake, &[], "")
    );
    let config = board_server::Config::parse(&text).expect("a whitelist with quotas");
    let addr = start(config.clone()).await;
    let a = sign_in(addr, fake, "a@example.test", "google").await;
    let b = sign_in(addr, fake, "b@example.test", "google").await;
    (config, addr, a, b)
}

/// Uploads stay within the quota of the document's owner and the free disk › Each owner has the quota of its whitelist entry
#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_each_owner_has_the_quota_of_its_whitelist_entry()
 {
    use common::auth::*;
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let (config, addr, a, b) = owners_with_quotas(&fake).await;
    let origin = origin(&config);
    let (_a, welcome_a) = owner_join(addr, "a", &a, &origin).await;
    let (_b, welcome_b) = owner_join(addr, "b", &b, &origin).await;
    let (key_a, key_b) = (key_of(&welcome_a), key_of(&welcome_b));
    assert_eq!(
        upload(addr, "a", Some(&key_a), &png_of_size(800, 1))
            .await
            .status,
        201
    );
    assert_eq!(
        upload(addr, "b", Some(&key_b), &png_of_size(800, 2))
            .await
            .status,
        201
    );
    assert_refused(
        &upload(addr, "a", Some(&key_a), &png_of_size(300, 3)).await,
        507,
        "quota-exceeded",
    );
    assert_eq!(
        upload(addr, "b", Some(&key_b), &png_of_size(300, 4))
            .await
            .status,
        201
    );
}

/// Uploads stay within the quota of the document's owner and the free disk › The quota of a shared board counts for its creator
#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_the_quota_of_a_shared_board_counts_for_its_creator()
 {
    use common::auth::*;
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let (config, addr, a, b) = owners_with_quotas(&fake).await;
    let origin = origin(&config);
    let (_a, welcome_a) = owner_join(addr, "a", &a, &origin).await;
    // B is added to the list of a in the database (no screen edits the list yet).
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.execute(
        "INSERT INTO document_owners (document, owner_id, rank)
         SELECT 'a', id, 1 FROM owners WHERE id NOT IN
           (SELECT owner_id FROM document_owners WHERE document = 'a')",
        [],
    )
    .expect("B added to the list of a");
    let (_b, welcome_b) = owner_join(addr, "a", &b, &origin).await;
    assert_eq!(welcome_b["role"], "owner", "{welcome_b}");
    assert_eq!(
        upload(addr, "a", Some(&key_of(&welcome_a)), &png_of_size(800, 1))
            .await
            .status,
        201
    );
    assert_refused(
        &upload(addr, "a", Some(&key_of(&welcome_b)), &png_of_size(300, 2)).await,
        507,
        "quota-exceeded",
    );
}

/// A server that collects every second, and takes a version of a document written two seconds
/// apart (change `document-versions`), the versions kept `retention` seconds. The grace delay is
/// 2 seconds rather than 0: with none, a pass that falls between the delete of the image and its
/// write (the room no longer names it, the version is not taken yet) would collect it at once.
fn versioned(retention: u64) -> board_server::Config {
    board_server::Config {
        media_gc_seconds: 1,
        media_grace_seconds: 2,
        version_interval_seconds: 1,
        version_retention_seconds: retention,
        snapshot_seconds: 1,
        ..config()
    }
}

/// An owner on "a" of the server at `addr` who uploaded a PNG and placed an image of it, written,
/// and 2 seconds later deleted that image, written, so that a version of "a" names the PNG: its
/// socket and the id of the PNG.
async fn named_by_a_version(addr: std::net::SocketAddr) -> (Socket, String) {
    let (mut owner, welcome) = welcomed(addr, "a", "").await;
    let answer = upload(addr, "a", Some(&key_of(&welcome)), &png(&[6, 6, 6])).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    apply(
        &mut owner,
        vec![put_on(&first_page(), image("i1", 0.0, &id))],
    )
    .await;
    tokio::time::sleep(std::time::Duration::from_millis(2000)).await;
    apply(
        &mut owner,
        vec![board_model::PatchOp::Delete {
            page: first_page(),
            id: board_model::ShapeId::new("i1"),
        }],
    )
    .await;
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    (owner, id)
}

/// Unused images are collected › An image a version names is kept
#[tokio::test]
async fn unused_images_are_collected_an_image_a_version_names_is_kept() {
    let addr = start(versioned(604_800)).await;
    let (_owner, id) = named_by_a_version(addr).await;
    tokio::time::sleep(std::time::Duration::from_millis(3000)).await;
    assert_eq!(media_status(addr, &id).await, 200);
}

/// Unused images are collected › The image of an expired version is collected
#[tokio::test]
async fn unused_images_are_collected_the_image_of_an_expired_version_is_collected() {
    let config = versioned(1);
    let addr = start(config.clone()).await;
    let (_owner, id) = named_by_a_version(addr).await;
    tokio::time::sleep(std::time::Duration::from_millis(4000)).await;
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    let versions: i64 = conn
        .query_row("SELECT COUNT(*) FROM versions", [], |row| row.get(0))
        .expect("the versions");
    assert_eq!(versions, 0, "the version is removed");
    assert_eq!(media_status(addr, &id).await, 404);
}

/// An owner creates a version by hand › A version made by hand keeps the images it names
#[tokio::test]
async fn an_owner_creates_a_version_by_hand_a_version_made_by_hand_keeps_the_images_it_names() {
    use common::auth::*;
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = signed_in_text(
        &fake,
        &["a@example.test"],
        "media_gc_seconds = 1\nmedia_grace_seconds = 1\nsnapshot_seconds = 1",
    );
    let config = board_server::Config::parse(&text).expect("a configuration");
    let addr = start(config.clone()).await;
    let a = common::links::Owner::sign_in(addr, &fake, &config, "a@example.test").await;
    let (mut socket, welcome) = a.join("a").await;
    let answer = upload(addr, "a", Some(&key_of(&welcome)), &png(&[8, 8, 8])).await;
    assert_eq!(answer.status, 201);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    apply(
        &mut socket,
        vec![put_on(&first_page(), image("i1", 0.0, &id))],
    )
    .await;
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    let headers = a.headers_with(true, &a.origin);
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    let created = http(addr, "POST", "/board/a/versions", &headers, b"").await;
    assert_eq!(created.status, 201);
    apply(
        &mut socket,
        vec![board_model::PatchOp::Delete {
            page: first_page(),
            id: board_model::ShapeId::new("i1"),
        }],
    )
    .await;
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    tokio::time::sleep(std::time::Duration::from_millis(3000)).await;
    assert_eq!(
        count(
            &config,
            "SELECT COUNT(*) FROM versions WHERE kind <> 'manual'"
        ),
        0,
        "only the version made by hand names the PNG"
    );
    assert_eq!(media_status(addr, &id).await, 200);
}
