//! The catalogue of page templates (change `server-template-catalogue`): the one-page `.ttufx`
//! files of `templates_dir`, read and checked once at start (design D4) and read by the signed-in
//! owners at `/catalogue` (design D6). Nothing writes to it.

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::json;

use crate::documents::{caller, forbidden};
use crate::session::answer;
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
    let whole = board_model::Patch {
        v: board_model::PATCH_VERSION,
        author: None,
        base: 0,
        ops: Vec::new(),
    };
    crate::validate::validate(&doc, &whole, config.max_shapes_per_document)?;
    for asset in &doc.assets {
        let unchanged = opened.assets.get(&asset.id).is_some_and(|image| {
            board_file::image::prepare(image).is_ok_and(|prepared| {
                board_file::asset_id(&prepared.bytes) == asset.id && prepared.mime == asset.mime
            })
        });
        if !unchanged {
            return Err("bad-image");
        }
    }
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
    answer(
        StatusCode::OK,
        json!({ "version": hub.catalogue.version, "templates": templates }),
    )
}
