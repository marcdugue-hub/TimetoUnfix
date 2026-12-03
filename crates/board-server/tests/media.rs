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
