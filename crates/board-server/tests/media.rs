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
