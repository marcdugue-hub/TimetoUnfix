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
