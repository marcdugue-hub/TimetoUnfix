//! The catalogue of page templates (change `server-template-catalogue`): the one-page `.ttufx`
//! files of `templates_dir`, read and checked once at start (design D4) and read by the signed-in
//! owners at `/catalogue` (design D6). Nothing writes to it.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::documents::{caller, forbidden};
use crate::{Config, Hub, log};

/// One checked template: its id, the fields of the listing and the bytes of its file.
pub(crate) struct Entry {
    pub(crate) id: String,
    title: Option<String>,
    page: String,
    elements: usize,
    images: usize,
    sha256: String,
    bytes: Vec<u8>,
}

/// The catalogue held from the start (design D4): its entries in id order, never changed.
pub(crate) struct Catalogue {
    entries: Vec<Entry>,
    /// The SHA-256 of the lines `<id> <sha256>\n` of the entries in id order (design D9).
    version: String,
}

impl Catalogue {
    /// The catalogue of `entries` (in id order) and its version (design D9).
    fn of(entries: Vec<Entry>) -> Catalogue {
        let lines: String = entries
            .iter()
            .map(|e| format!("{} {}\n", e.id, e.sha256))
            .collect();
        Catalogue {
            entries,
            version: board_file::asset_id(lines.as_bytes()),
        }
    }
}

impl Default for Catalogue {
    fn default() -> Self {
        Catalogue::of(Vec::new())
    }
}

/// True when `id` is 1 to 64 lowercase letters, digits and hyphens that starts with a letter or
/// a digit (design D4).
fn is_id(id: &str) -> bool {
    let mut bytes = id.bytes();
    bytes
        .next()
        .is_some_and(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
        && id.len() <= 64
        && bytes.all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// Reads and checks the catalogue of `config` (design D4): each top-level `<id>.ttufx` regular
/// file, in the order of the names; a refused entry is logged and left out.
pub(crate) fn load(config: &Config) -> Catalogue {
    let Some(dir) = &config.templates_dir else {
        return Catalogue::default();
    };
    let dir = std::path::Path::new(dir);
    // A folder not there, or not readable, leaves the catalogue empty: the server runs (design D2).
    let Ok(listing) = std::fs::read_dir(dir) else {
        log::warn(
            "templates-missing",
            json!({ "templatesDir": dir.display().to_string() }),
        );
        return Catalogue::default();
    };
    let mut names: Vec<String> = listing
        .filter_map(Result::ok)
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name.ends_with(".ttufx") && !name.starts_with('.'))
        .collect();
    names.sort();
    let mut entries = Vec::new();
    for name in names {
        match entry(config, dir, &name) {
            Ok(entry) => entries.push(entry),
            Err(reason) => log::warn(
                "template-refused",
                json!({ "file": name, "reason": reason }),
            ),
        }
    }
    entries.sort_by(|a, b| a.id.cmp(&b.id));
    // The whole-catalogue caps empty it rather than serve a part (design D5).
    let total = entries
        .iter()
        .map(|e| e.bytes.len() as u64)
        .fold(0u64, u64::saturating_add);
    let refused = if entries.len() > config.max_templates {
        Some("too-many")
    } else if total > config.max_catalogue_bytes {
        Some("too-large")
    } else {
        None
    };
    if let Some(reason) = refused {
        log::warn("catalogue-refused", json!({ "reason": reason }));
        entries.clear();
    }
    log::info("catalogue-loaded", json!({ "templates": entries.len() }));
    Catalogue::of(entries)
}

/// The checked entry of the file `name` of `dir`, or the reason it is refused (design D4).
fn entry(config: &Config, dir: &std::path::Path, name: &str) -> Result<Entry, &'static str> {
    let id = name.strip_suffix(".ttufx").unwrap_or_default();
    if !is_id(id) {
        return Err("name");
    }
    let bytes = read_regular(&dir.join(name), config.max_template_bytes)?;
    let limits = board_file::Bounds {
        entries: config.max_import_entries,
        unpacked: config.max_import_unpacked_bytes,
    };
    let opened = board_file::decode_template(&bytes, limits).map_err(|e| match e {
        board_file::TemplateError::TooLarge => "too-large-unpacked",
        board_file::TemplateError::NotOnePage => "not-one-page",
        board_file::TemplateError::Open(board_file::OpenError::FileFormatTooNew) => "too-new",
        board_file::TemplateError::Open(board_file::OpenError::InvalidFile) => "invalid-file",
    })?;
    let doc = board_model::patch::fold(opened.document);
    // The checks of an import (design D4): a template and an import never drift.
    crate::documents::checked_document(&doc, &opened.assets, config.max_shapes_per_document)?;
    let page = doc.pages.first().ok_or("not-one-page")?;
    Ok(Entry {
        id: id.to_owned(),
        title: doc.meta.title.clone(),
        page: page.name.clone(),
        elements: page.shapes.len(),
        images: doc.assets.len(),
        sha256: board_file::asset_id(&bytes),
        bytes,
    })
}

/// The bytes of `path` when it is a regular file, not a symbolic link, within `cap` bytes (design
/// D4); the file opened must be the one inspected.
fn read_regular(path: &std::path::Path, cap: u64) -> Result<Vec<u8>, &'static str> {
    use std::io::Read;
    let inspected = std::fs::symlink_metadata(path).map_err(|_| "unreadable")?;
    if !inspected.file_type().is_file() {
        return Err("not-a-file");
    }
    if inspected.len() > cap {
        return Err("file-too-large");
    }
    let file = std::fs::File::open(path).map_err(|_| "unreadable")?;
    let opened = file.metadata().map_err(|_| "unreadable")?;
    if !crate::theme::same_file(&inspected, &opened) {
        return Err("unreadable");
    }
    let mut bytes = Vec::new();
    file.take(cap.saturating_add(1))
        .read_to_end(&mut bytes)
        .map_err(|_| "unreadable")?;
    if bytes.len() as u64 > cap {
        return Err("file-too-large");
    }
    Ok(bytes)
}

/// `GET /catalogue` (design D6): the entries of the catalogue, for a signed-in owner.
pub(crate) async fn list(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    if caller(&hub, &headers, false).await.is_none() {
        return forbidden();
    }
    let templates: Vec<serde_json::Value> = hub
        .catalogue
        .entries
        .iter()
        .map(|e| {
            json!({
                "id": e.id,
                "title": e.title,
                "page": e.page,
                "elements": e.elements,
                "images": e.images,
                "sha256": e.sha256,
            })
        })
        .collect();
    let body = json!({ "version": hub.catalogue.version, "templates": templates }).to_string();
    with_headers(([(header::CONTENT_TYPE, "application/json")], body).into_response())
}

/// `GET /catalogue/{id}` (design D6): the bytes of the template `id` as a `.ttufx` download; an
/// empty 404 for any id the catalogue does not hold.
pub(crate) async fn download(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
) -> Response {
    // The owner first, so that a caller without a session learns no id (design D6).
    if caller(&hub, &headers, false).await.is_none() {
        return forbidden();
    }
    let Some(entry) = hub.catalogue.entries.iter().find(|e| e.id == id) else {
        return not_found();
    };
    let disposition = format!("attachment; filename=\"{}.ttufx\"", entry.id);
    with_headers(
        (
            [
                (header::CONTENT_TYPE, "application/zip".to_owned()),
                (header::CONTENT_DISPOSITION, disposition),
            ],
            entry.bytes.clone(),
        )
            .into_response(),
    )
}

/// `GET /catalogue/` (design D6): an empty 404, never the page; it names no id.
pub(crate) async fn listing() -> Response {
    not_found()
}

/// An empty 404 (design D6).
fn not_found() -> Response {
    StatusCode::NOT_FOUND.into_response()
}

/// `response` with the headers of both catalogue routes (design D6).
fn with_headers(mut response: Response) -> Response {
    let headers = response.headers_mut();
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-cache"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    response
}
