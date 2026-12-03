//! The images of the online documents (change `online-images`, design D2 to D7): the upload of a
//! joined owner or guest, prepared again by the pipeline of the desktop and stored once.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use board_file::image::ImageError;

use crate::Hub;
use crate::store::Media;

/// An answer of the media routes: a status and a JSON body.
fn answer(status: StatusCode, body: serde_json::Value) -> Response {
    (
        status,
        [(axum::http::header::CONTENT_TYPE, "application/json")],
        body.to_string(),
    )
        .into_response()
}

fn refused(status: StatusCode, code: &str) -> Response {
    answer(status, json!({ "code": code }))
}

/// True when `key` is the upload key of a participant joined to board `name` now (design D2).
async fn authorised(hub: &Hub, name: &str, key: Option<&str>) -> bool {
    let Some(key) = key else {
        return false;
    };
    let room = {
        let boards = hub.boards.lock().await;
        match boards.get(name) {
            Some(room) => Arc::clone(room),
            None => return false,
        }
    };
    let room = room.lock().await;
    room.participants
        .values()
        .any(|p| p.upload.as_deref() == Some(key))
}

/// `POST /board/{name}/media` (design D3).
pub(crate) async fn upload(
    Path(name): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: Result<Bytes, axum::extract::rejection::BytesRejection>,
) -> Response {
    let key = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "));
    if !authorised(&hub, &name, key).await {
        return refused(StatusCode::FORBIDDEN, "forbidden");
    }
    // A body beyond the limit of the route is refused before any parsing (design D3).
    let body = match body {
        Ok(body) if body.len() <= board_file::image::MAX_BYTES => body,
        _ => return refused(StatusCode::PAYLOAD_TOO_LARGE, "too-large"),
    };
    let prepared = match tokio::task::spawn_blocking(move || board_file::image::prepare(&body))
        .await
    {
        Ok(Ok(prepared)) => prepared,
        Ok(Err(ImageError::TooLarge)) => {
            return refused(StatusCode::PAYLOAD_TOO_LARGE, "too-large");
        }
        Ok(Err(ImageError::Unsafe)) => return refused(StatusCode::UNPROCESSABLE_ENTITY, "unsafe"),
        _ => return refused(StatusCode::UNSUPPORTED_MEDIA_TYPE, "unsupported"),
    };
    let media = Media {
        id: board_file::asset_id(&prepared.bytes),
        mime: prepared.mime,
        bytes: prepared.bytes,
    };
    let store = Arc::clone(&hub.store);
    let board = name.clone();
    let stored = tokio::task::spawn_blocking(move || {
        let new = store.put_media(&board, &media)?;
        Ok::<_, std::io::Error>((media, new))
    })
    .await;
    match stored {
        Ok(Ok((media, new))) => answer(
            if new {
                StatusCode::CREATED
            } else {
                StatusCode::OK
            },
            json!({ "id": media.id, "mime": media.mime, "size": media.bytes.len() }),
        ),
        _ => refused(StatusCode::SERVICE_UNAVAILABLE, "unavailable"),
    }
}

/// `GET /media/{id}` (design D3): the stored bytes of image `id`, 404 when it is not held.
pub(crate) async fn serve(Path(id): Path<String>, State(hub): State<Arc<Hub>>) -> Response {
    let store = Arc::clone(&hub.store);
    match tokio::task::spawn_blocking(move || store.media(&id)).await {
        Ok(Ok(Some((mime, bytes)))) => (
            StatusCode::OK,
            [(axum::http::header::CONTENT_TYPE, mime)],
            bytes,
        )
            .into_response(),
        _ => StatusCode::NOT_FOUND.into_response(),
    }
}
