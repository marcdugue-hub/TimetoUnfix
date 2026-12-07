//! The images of the online documents (change `online-images`, design D2 to D7): the upload of a
//! joined owner or guest, prepared again by the pipeline of the desktop and stored once.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, HeaderName, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use board_file::image::ImageError;

use crate::store::Media;
use crate::{Hub, log};

/// The policy of a served image (design D3): an SVG opened in a tab runs no script, loads
/// nothing, and is sandboxed.
pub(crate) const MEDIA_POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

/// The CORS headers of both media routes (design D3): any origin, never credentials.
const CORS: [(HeaderName, &str); 3] = [
    (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
    (header::ACCESS_CONTROL_ALLOW_METHODS, "GET, POST"),
    (
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        "authorization, content-type",
    ),
];

/// An answer of the media routes: a status and a JSON body.
fn answer(status: StatusCode, body: serde_json::Value) -> Response {
    (
        status,
        CORS,
        [(header::CONTENT_TYPE, "application/json")],
        body.to_string(),
    )
        .into_response()
}

/// The CORS preflight of both media routes.
pub(crate) async fn preflight() -> Response {
    (StatusCode::NO_CONTENT, CORS).into_response()
}

/// True for 64 lowercase hexadecimal digits, the only form of an image id.
fn is_id(id: &str) -> bool {
    id.len() == 64 && id.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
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
    let shared = Arc::clone(&hub);
    let board = name.clone();
    let stored = tokio::task::spawn_blocking(move || {
        let config = &shared.config;
        let put = store.put_media(
            &board,
            &media,
            |owner, hash| {
                // The quota of the whitelist entry (change `owner-auth`), else of the account.
                hash.and_then(|h| shared.whitelist.quota(config, h))
                    .or_else(|| {
                        owner
                            .is_empty()
                            .then(|| shared.whitelist.admin_quota(config))
                    })
                    .unwrap_or_else(|| quota_of(config, owner))
            },
            |size| room_for(config, size),
        )?;
        Ok::<_, std::io::Error>((media, put))
    })
    .await;
    match stored {
        Ok(Ok((media, Ok(put)))) => {
            let size = media.bytes.len();
            log::info(
                "upload",
                json!({ "board": name, "id": media.id, "size": size, "new": put.new }),
            );
            if put.usage as f64 >= hub.config.warn_ratio * put.quota as f64 {
                log::warn(
                    "quota-high",
                    json!({ "owner": put.owner, "usage": put.usage, "quota": put.quota }),
                );
            }
            answer(
                if put.new {
                    StatusCode::CREATED
                } else {
                    StatusCode::OK
                },
                json!({ "id": media.id, "mime": media.mime, "size": size }),
            )
        }
        // The board was removed for good meanwhile, as a board deleted forever is gone.
        Ok(Ok((_, Err("removed")))) => refused(StatusCode::GONE, "removed"),
        Ok(Ok((_, Err(code)))) => {
            log::warn("upload-refused", json!({ "board": name, "code": code }));
            refused(StatusCode::INSUFFICIENT_STORAGE, code)
        }
        _ => refused(StatusCode::SERVICE_UNAVAILABLE, "unavailable"),
    }
}

/// `GET /media/{id}` (design D3): the stored bytes of image `id`, 404 when it is not held.
pub(crate) async fn serve(Path(id): Path<String>, State(hub): State<Arc<Hub>>) -> Response {
    if !is_id(&id) {
        return (StatusCode::NOT_FOUND, CORS).into_response();
    }
    let store = Arc::clone(&hub.store);
    let etag = format!("\"{id}\"");
    match tokio::task::spawn_blocking(move || store.media(&id)).await {
        Ok(Ok(Some((mime, bytes)))) => (
            StatusCode::OK,
            CORS,
            [
                (header::CONTENT_TYPE, mime),
                (
                    header::CACHE_CONTROL,
                    "public, max-age=31536000, immutable".to_owned(),
                ),
                (header::ETAG, etag),
                (header::X_CONTENT_TYPE_OPTIONS, "nosniff".to_owned()),
                (header::CONTENT_SECURITY_POLICY, MEDIA_POLICY.to_owned()),
                (
                    HeaderName::from_static("cross-origin-resource-policy"),
                    "cross-origin".to_owned(),
                ),
            ],
            bytes,
        )
            .into_response(),
        _ => (StatusCode::NOT_FOUND, CORS).into_response(),
    }
}

/// True when `size` new bytes leave at least the minimum free disk of the data directory
/// (design D6); a free space that cannot be read does not refuse.
pub(crate) fn room_for(config: &crate::Config, size: u64) -> bool {
    let minimum = config.min_free_disk_gb.saturating_mul(1_000_000_000);
    fs4::available_space(&config.data_dir).map_or(true, |free| free.saturating_sub(size) >= minimum)
}

/// The collection of unused images (design D7): every `media_gc_seconds`, the assets named by
/// every stored document and every room in memory, then one pass of the store.
pub(crate) async fn collect_unused(hub: Arc<Hub>) {
    let interval = std::time::Duration::from_secs(hub.config.media_gc_seconds.max(1));
    loop {
        tokio::time::sleep(interval).await;
        // The ended sessions go with the same task (change `owner-auth`, design D4).
        let store = Arc::clone(&hub.store);
        let _ = tokio::task::spawn_blocking(move || store.remove_expired_sessions()).await;
        // The boards past their time in the trash go for good (change `documents-page`, D7).
        crate::documents::purge(&hub).await;
        // The versions past their retention go before the images are read (change
        // `document-versions`, design D3).
        let retention = i64::try_from(hub.config.version_retention_seconds.saturating_mul(1000))
            .unwrap_or(i64::MAX);
        let before = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_millis() as i64)
            .saturating_sub(retention);
        let store = Arc::clone(&hub.store);
        if let Ok(Ok(expired)) =
            tokio::task::spawn_blocking(move || store.remove_versions_taken_before(before)).await
        {
            for (board, count) in expired {
                log::info(
                    "versions-expired",
                    json!({ "board": board, "count": count }),
                );
            }
        }
        let store = Arc::clone(&hub.store);
        let Ok(Ok(stored)) = tokio::task::spawn_blocking(move || store.stored_assets()).await
        else {
            continue;
        };
        let mut named: std::collections::BTreeMap<_, _> = stored.into_iter().collect();
        let rooms: Vec<_> = hub
            .boards
            .lock()
            .await
            .iter()
            .map(|(name, room)| (name.clone(), Arc::clone(room)))
            .collect();
        for (name, room) in rooms {
            let assets = crate::store::named_assets(&room.lock().await.doc);
            named.insert(name, assets);
        }
        // The images a version names stay, counted against its document (design D3).
        let store = Arc::clone(&hub.store);
        let Ok(Ok(versions)) = tokio::task::spawn_blocking(move || store.version_assets()).await
        else {
            continue;
        };
        for (name, assets) in versions {
            named.entry(name).or_default().extend(assets);
        }
        let grace =
            i64::try_from(hub.config.media_grace_seconds.saturating_mul(1000)).unwrap_or(i64::MAX);
        let store = Arc::clone(&hub.store);
        if let Ok(Ok(removed)) =
            tokio::task::spawn_blocking(move || store.collect(&named, grace)).await
        {
            for (id, size) in removed {
                log::info("media-collected", json!({ "id": id, "size": size }));
            }
        }
    }
}

/// The quota of owner account `owner` (design D6): `''` is the server's admin account.
pub(crate) fn quota_of(config: &crate::Config, owner: &str) -> u64 {
    if owner.is_empty() {
        config.admin_quota_bytes
    } else {
        config.owner_quota_bytes
    }
}

#[cfg(test)]
mod tests {
    use super::quota_of;

    #[test]
    fn the_admin_account_and_another_owner_have_their_own_quota() {
        let config = crate::Config {
            admin_quota_bytes: 50,
            owner_quota_bytes: 7,
            ..crate::Config::default()
        };
        assert_eq!(quota_of(&config, ""), 50);
        assert_eq!(quota_of(&config, "owner-1"), 7);
    }
}
