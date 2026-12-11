//! The theme of the server (change `server-theme`): the files of its theme directory served at
//! `/theme/<name>` (design D2, D4).

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};

use crate::Hub;
use crate::media::MEDIA_POLICY;

/// The allowed extensions and their content types (design D2).
const TYPES: [(&str, &str); 7] = [
    ("css", "text/css; charset=utf-8"),
    ("json", "application/json"),
    ("woff2", "font/woff2"),
    ("svg", "image/svg+xml"),
    ("png", "image/png"),
    ("webp", "image/webp"),
    ("ico", "image/x-icon"),
];

/// True when `name` is one path segment of letters, digits, dots, hyphens and underscores that
/// starts with a letter or a digit, at most 100 characters (design D2).
fn is_name(name: &str) -> bool {
    let mut bytes = name.bytes();
    bytes.next().is_some_and(|b| b.is_ascii_alphanumeric())
        && name.len() <= 100
        && bytes.all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
}

/// The content type of `name` by its lowercase extension, if it is allowed (design D2).
fn content_type(name: &str) -> Option<&'static str> {
    let (_, extension) = name.rsplit_once('.')?;
    let extension = extension.to_ascii_lowercase();
    TYPES
        .iter()
        .find(|(allowed, _)| *allowed == extension)
        .map(|(_, kind)| *kind)
}

/// The answer to every refused or missing theme file: 404 with an empty body (design D2).
fn not_found() -> Response {
    StatusCode::NOT_FOUND.into_response()
}

/// `GET`/`HEAD /theme/{*name}` (design D2, D4): the file `name` of the theme directory, read at
/// each request.
pub(crate) async fn serve(Path(name): Path<String>, State(hub): State<Arc<Hub>>) -> Response {
    let Some(dir) = &hub.config.theme_dir else {
        return not_found();
    };
    if !is_name(&name) {
        return not_found();
    }
    let Some(kind) = content_type(&name) else {
        return not_found();
    };
    let path = std::path::Path::new(dir).join(&name);
    match tokio::task::spawn_blocking(move || read_regular(&path)).await {
        Ok(Some(bytes)) => (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, kind),
                (header::CACHE_CONTROL, "no-cache"),
                (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
                (header::REFERRER_POLICY, "no-referrer"),
                (header::CONTENT_SECURITY_POLICY, MEDIA_POLICY),
            ],
            bytes,
        )
            .into_response(),
        _ => not_found(),
    }
}

/// `GET`/`HEAD /theme/`: the theme directory is never listed (design D2).
pub(crate) async fn listing() -> Response {
    not_found()
}

/// The bytes of `path` when it is a regular file and not a symbolic link (design D2), else
/// `None`. The file opened is checked to be the one inspected, so that a link put in its place
/// between the two is not followed.
fn read_regular(path: &std::path::Path) -> Option<Vec<u8>> {
    use std::io::Read;
    let inspected = std::fs::symlink_metadata(path).ok()?;
    if !inspected.file_type().is_file() {
        return None;
    }
    let mut file = std::fs::File::open(path).ok()?;
    let opened = file.metadata().ok()?;
    if !same_file(&inspected, &opened) {
        return None;
    }
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).ok()?;
    Some(bytes)
}

#[cfg(unix)]
fn same_file(a: &std::fs::Metadata, b: &std::fs::Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    a.dev() == b.dev() && a.ino() == b.ino()
}

#[cfg(not(unix))]
fn same_file(a: &std::fs::Metadata, b: &std::fs::Metadata) -> bool {
    b.is_file() && a.len() == b.len()
}
