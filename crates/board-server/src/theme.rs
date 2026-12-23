//! The theme of the server (change `server-theme`): the files of its theme directory served at
//! `/theme/<name>` (design D2, D4).

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};

use crate::media::MEDIA_POLICY;
use crate::{Hub, log};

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
    match tokio::task::spawn_blocking(move || theme_file(&hub.config, &name)).await {
        Ok(Some((kind, bytes))) => (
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

/// The description of the theme (design D5).
#[derive(Serialize)]
struct Description {
    stylesheet: Option<&'static str>,
    logo: Option<Logo>,
}

/// The logo of the description (design D5).
#[derive(Serialize)]
struct Logo {
    src: String,
    alt: String,
    link: Option<String>,
}

/// The fields of `theme.json` (design D5); an unknown field refuses the file.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ThemeJson {
    logo: String,
    #[serde(rename = "logoAlt")]
    logo_alt: String,
    #[serde(rename = "logoLink")]
    logo_link: Option<String>,
}

/// `GET /theme` (design D5): what the theme holds, checked once, for the page.
pub(crate) async fn describe(State(hub): State<Arc<Hub>>) -> Response {
    let described = tokio::task::spawn_blocking(move || Description {
        stylesheet: theme_file(&hub.config, "theme.css").map(|_| "/theme/theme.css"),
        logo: logo(&hub.config),
    })
    .await
    .unwrap_or(Description {
        stylesheet: None,
        logo: None,
    });
    // Serialised by `serde_json`: the binary builds `axum` without its `json` feature (only the
    // fake provider of the tests enables it).
    let body = serde_json::to_string(&described).unwrap_or_default();
    (
        [
            (header::CONTENT_TYPE, "application/json"),
            (header::CACHE_CONTROL, "no-cache"),
        ],
        body,
    )
        .into_response()
}

/// The logo named by `theme.json`, when that file is served and valid (design D5); an invalid
/// `theme.json` is logged and drops the logo only.
fn logo(config: &crate::Config) -> Option<Logo> {
    let (_, bytes) = theme_file(config, "theme.json")?;
    match valid_logo(config, &bytes) {
        Ok(logo) => Some(logo),
        Err(reason) => {
            refused("theme.json", reason);
            None
        }
    }
}

/// The logo of the `theme.json` holding `bytes`, or why it is refused (design D5).
fn valid_logo(config: &crate::Config, bytes: &[u8]) -> Result<Logo, &'static str> {
    let json: ThemeJson = serde_json::from_slice(bytes).map_err(|_| "invalid")?;
    let alt = json.logo_alt.trim();
    if alt.is_empty() || alt.chars().count() > 200 {
        return Err("logo-alt");
    }
    if let Some(link) = &json.logo_link
        && !is_secure_link(link)
    {
        return Err("logo-link");
    }
    let image = json.logo.rsplit_once('.').is_some_and(|(_, ext)| {
        matches!(ext.to_ascii_lowercase().as_str(), "svg" | "png" | "webp")
    });
    if !image || !is_name(&json.logo) {
        return Err("logo-name");
    }
    if theme_file(config, &json.logo).is_none() {
        return Err("logo-missing");
    }
    Ok(Logo {
        src: format!("/theme/{}", json.logo),
        alt: alt.to_owned(),
        link: json.logo_link,
    })
}

/// True when `link` is an absolute `https` address with a host and no credentials, without
/// spaces, control characters or backslashes (design D5).
fn is_secure_link(link: &str) -> bool {
    let Some(rest) = link.strip_prefix("https://") else {
        return false;
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    let host = authority.split(':').next().unwrap_or_default();
    !host.is_empty()
        && !authority.contains('@')
        && !link
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || c == '\\')
}

/// Logs the refusal of the theme file `name` for `reason` (design D2).
fn refused(name: &str, reason: &str) {
    log::warn(
        "theme-refused",
        serde_json::json!({ "name": name, "reason": reason }),
    );
}

/// The theme file `name` of the configuration (design D2, D3): its content type and its bytes,
/// or `None` when it is missing or refused (a refusal is logged).
fn theme_file(config: &crate::Config, name: &str) -> Option<(&'static str, Vec<u8>)> {
    let dir = config.theme_dir.as_ref()?;
    if !is_name(name) {
        return None;
    }
    let kind = content_type(name)?;
    match read_file(
        std::path::Path::new(dir),
        name,
        config.max_theme_file_bytes,
        config.max_theme_bytes,
    ) {
        // The board font stays the product's (design D6).
        Ok(bytes) if name == "theme.css" && contains(&bytes, b"--ttufx-font-base") => {
            refused(name, "font-base");
            None
        }
        Ok(bytes) => Some((kind, bytes)),
        Err(Some(reason)) => {
            refused(name, reason);
            None
        }
        Err(None) => None,
    }
}

/// True when `bytes` hold `needle`.
fn contains(bytes: &[u8], needle: &[u8]) -> bool {
    bytes.windows(needle.len()).any(|window| window == needle)
}

/// Why a theme file is not served: `None` when it is simply missing (or not a regular file),
/// else the reason logged with `theme-refused` (design D2, D3).
type Refusal = Option<&'static str>;

/// The bytes of the theme file `name` of `dir` (design D2, D3): a regular file within the file
/// cap, in a theme within the theme cap.
fn read_file(
    dir: &std::path::Path,
    name: &str,
    file_cap: u64,
    theme_cap: u64,
) -> Result<Vec<u8>, Refusal> {
    if theme_size(dir) > theme_cap {
        return Err(Some("theme-too-large"));
    }
    read_regular(&dir.join(name), file_cap)
}

/// The size of the theme of `dir` (design D3): the sum of the sizes of the regular files with an
/// allowed extension at its top level.
fn theme_size(dir: &std::path::Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return 0;
    };
    entries
        .filter_map(Result::ok)
        .filter(|entry| {
            entry
                .file_name()
                .to_str()
                .is_some_and(|name| content_type(name).is_some())
        })
        .filter_map(|entry| std::fs::symlink_metadata(entry.path()).ok())
        .filter(|meta| meta.file_type().is_file())
        .map(|meta| meta.len())
        .fold(0u64, u64::saturating_add)
}

/// Logs `theme-missing` at start when the theme directory of the configuration is not a
/// directory (design D1): the server runs and serves no theme until it exists.
pub(crate) fn check_dir(config: &crate::Config) {
    if let Some(dir) = &config.theme_dir
        && !std::path::Path::new(dir).is_dir()
    {
        log::warn("theme-missing", serde_json::json!({ "themeDir": dir }));
    }
}

/// `GET`/`HEAD /theme/`: the theme directory is never listed (design D2).
pub(crate) async fn listing() -> Response {
    not_found()
}

/// The bytes of `path` when it is a regular file, not a symbolic link, within `cap` bytes
/// (design D2). The file opened is checked to be the one inspected, so that a link put in its place
/// between the two is not followed.
fn read_regular(path: &std::path::Path, cap: u64) -> Result<Vec<u8>, Refusal> {
    use std::io::Read;
    let inspected = std::fs::symlink_metadata(path).map_err(|_| None)?;
    if !inspected.file_type().is_file() {
        return Err(None);
    }
    if inspected.len() > cap {
        return Err(Some("file-too-large"));
    }
    let file = std::fs::File::open(path).map_err(|_| None)?;
    let opened = file.metadata().map_err(|_| None)?;
    if !same_file(&inspected, &opened) {
        return Err(None);
    }
    // A file grown since it was inspected is read up to one byte over the cap, and refused.
    let mut bytes = Vec::new();
    file.take(cap.saturating_add(1))
        .read_to_end(&mut bytes)
        .map_err(|_| None)?;
    if bytes.len() as u64 > cap {
        return Err(Some("file-too-large"));
    }
    Ok(bytes)
}

#[cfg(unix)]
pub(crate) fn same_file(a: &std::fs::Metadata, b: &std::fs::Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    a.dev() == b.dev() && a.ino() == b.ino()
}

#[cfg(not(unix))]
pub(crate) fn same_file(a: &std::fs::Metadata, b: &std::fs::Metadata) -> bool {
    b.is_file() && a.len() == b.len()
}
