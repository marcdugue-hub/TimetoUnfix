//! The `.ttufx` document file (foundations, design D8): one ZIP archive holding a manifest, the
//! document as JSON, a README for people, and the assets of the document.
//!
//! The codec is a pure function of its inputs: no clock (the time comes from the host), no random
//! source, no hash iteration, so the same document saved at the same time gives the same bytes.

pub mod clipboard;
pub mod image;

use std::collections::{BTreeMap, BTreeSet};
use std::io::{Cursor, Read, Write};

use board_model::{
    AssetRef, Document, DocumentColor, ExportSettings, Meta, Page, STACK_FORMAT, Settings, ShapeId,
    definition,
};
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipArchive, ZipWriter};

/// The format version this build writes and the newest it reads. Version 2 holds the pages of the
/// document (change `pages-model`, design D3); a version 1 file is migrated in memory to one page.
pub const FORMAT_VERSION: u32 = 2;

const FORMAT_NAME: &str = "ttufx";
const MANIFEST: &str = "manifest.json";
const DOCUMENT: &str = "document.json";
const README: &str = "README.md";
/// The deflate level is fixed, with the entry dates and the order, for repeatable bytes.
const DEFLATE_LEVEL: i64 = 6;
/// A JSON part larger than this is not a document of this application (guards against an
/// archive that expands far beyond its size).
const MAX_JSON_BYTES: u64 = 256 * 1024 * 1024;

const README_TEXT: &str = "\
# TimeToUnfix document

This archive is a `.ttufx` file, the document format of the TimeToUnfix editor.
It is a plain ZIP archive; you can open it with any archive tool.

- `manifest.json`: the format (`ttufx`), its version, the version of the application that
  wrote the file, the creation and last modification times (UTC), and the author and title
  when they are known.
- `document.json`: the `pages` of the document in order, each with its id, its name, its
  shapes in paint order (first is drawn first) and its groups when it has any (each shape
  names the group it belongs to, a group may belong to another one of its page), and its
  `background` colour when it is not the default `#f2f2f2`, with `backgroundRef`, the slot
  of the document colours it follows, when it follows one; then, once
  for the whole document, the settings, the counter that issues the ids of shapes, groups
  and pages, the list of assets, and the description, the language and the export choices
  when they are set, and the `presentation`, the ids of the frames of every page in the
  order of the slides, when the document holds a frame.
- `assets/`: the images and SVG files of the document, each stored once under the SHA-256 of
  its content.

This file is written for people. The application never reads it back.
";

/// The README of the archive (spec `document-properties`, design D7): the text above, and the
/// description of the document when it has one, written verbatim as the stored string of the
/// format. No description gives byte for byte the README of before this change.
pub fn readme(description: Option<&str>) -> String {
    match description {
        None => README_TEXT.to_owned(),
        Some(text) => format!("{README_TEXT}\n## Description\n\n{text}\n"),
    }
}

/// Why a file is refused. Nothing partial is ever returned with an error.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OpenError {
    /// The file was written with a newer format version than this build knows.
    FileFormatTooNew,
    /// Not a valid `.ttufx`: not an archive, missing or unreadable parts, a shape of an
    /// undefined kind, or an asset that is missing or does not match its identity.
    InvalidFile,
}

/// Why a document cannot be written.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EncodeError {
    /// The document declares an asset whose bytes were not given.
    MissingAsset(String),
    /// The bytes given for an asset are not those its identity or size declare.
    CorruptAsset(String),
}

/// A file that was read: the document (with the metadata of the manifest in `meta`) and the
/// bytes of its assets by identity.
#[derive(Debug, Clone, PartialEq)]
pub struct Opened {
    pub document: Document,
    pub assets: BTreeMap<String, Vec<u8>>,
}

/// The `document.json` of the format version 2 as it is written (design D3): the pages with their
/// content, then the fields of the whole document once. The current page is not written. Built
/// from the document by borrowing, with a fixed field order, so that a save is repeatable.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileDocument<'a> {
    pages: Vec<Page>,
    settings: &'a Settings,
    next_id: u64,
    assets: &'a [AssetRef],
    #[serde(skip_serializing_if = "Option::is_none")]
    description: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    language: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    export: Option<&'a ExportSettings>,
    /// The sequence of the slides (spec `presentation`, design D1), written when the document
    /// holds a frame.
    #[serde(skip_serializing_if = "<[ShapeId]>::is_empty")]
    presentation: &'a [ShapeId],
    /// The filled slots of the document colours, in slot order (change `document-colors`, design
    /// D1), written when one is filled.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    document_colors: Vec<DocumentColor>,
    /// The marker of a file whose order is the order of a free stack (`stacking-order`, design
    /// D9): every save writes the value of this version, whatever the document held, last so that
    /// the other fields keep their bytes.
    stack: u32,
}

impl<'a> FileDocument<'a> {
    fn of(document: &'a Document) -> Self {
        Self {
            pages: document.pages_view(),
            settings: &document.settings,
            next_id: document.next_id,
            assets: &document.assets,
            description: document.description.as_deref(),
            language: document.language.as_deref(),
            export: document.export.as_ref(),
            presentation: &document.presentation,
            document_colors: board_model::clean_document_colors(&document.document_colors),
            stack: STACK_FORMAT,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Manifest<'a> {
    format: &'a str,
    format_version: u32,
    app_version: &'a str,
    created_at: &'a str,
    modified_at: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    author: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    title: Option<&'a str>,
}

/// Name of the entry that holds an asset, derived from its content identity and media type.
fn asset_entry(asset: &AssetRef) -> String {
    let ext = match asset.mime.as_str() {
        "image/png" => "png",
        "image/jpeg" => "jpg",
        "image/svg+xml" => "svg",
        _ => "bin",
    };
    format!("assets/{}.{ext}", asset.id)
}

/// Already compressed formats are stored; everything else is deflated.
fn method_for(name: &str) -> CompressionMethod {
    if name.ends_with(".png") || name.ends_with(".jpg") {
        CompressionMethod::Stored
    } else {
        CompressionMethod::Deflated
    }
}

/// The identity of an asset: the lowercase hexadecimal SHA-256 of its bytes, so identical
/// content is one asset.
pub fn asset_id(bytes: &[u8]) -> String {
    sha256_hex(bytes)
}

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// Writes a document. `now` is the time of the save (ISO 8601, UTC), given by the host: the core
/// reads no clock. The creation time is the one the document carries, or `now` for a first save.
pub fn encode(
    document: &Document,
    assets: &BTreeMap<String, Vec<u8>>,
    now: &str,
    app_version: &str,
) -> Result<Vec<u8>, EncodeError> {
    // The assets a shape names, and no other: an image deleted or undone leaves no asset in the
    // file (image-import, design D7). Each once, in ascending id order.
    let used: BTreeSet<&str> = document
        .all_shapes()
        .filter(|s| definition(&s.kind).is_some_and(|d| d.image.is_some()))
        .filter_map(|s| s.asset.as_deref())
        .collect();
    let declared: BTreeMap<&str, &AssetRef> = document
        .assets
        .iter()
        .filter(|a| used.contains(a.id.as_str()))
        .map(|a| (a.id.as_str(), a))
        .collect();
    if let Some(missing) = used.iter().find(|id| !declared.contains_key(**id)) {
        return Err(EncodeError::MissingAsset((*missing).to_owned()));
    }
    for (id, asset) in &declared {
        let bytes = assets
            .get(*id)
            .ok_or_else(|| EncodeError::MissingAsset((*id).to_owned()))?;
        if bytes.len() as u64 != asset.size || sha256_hex(bytes) != asset.id {
            return Err(EncodeError::CorruptAsset((*id).to_owned()));
        }
    }
    let written: Document;
    let document = if declared.len() == document.assets.len() {
        document
    } else {
        written = Document {
            assets: declared.values().map(|a| (*a).clone()).collect(),
            ..document.clone()
        };
        &written
    };

    let meta = &document.meta;
    let manifest = Manifest {
        format: FORMAT_NAME,
        format_version: FORMAT_VERSION,
        app_version,
        created_at: meta.created_at.as_deref().unwrap_or(now),
        modified_at: now,
        author: meta.author.as_deref(),
        title: meta.title.as_deref(),
    };

    let mut writer = ZipWriter::new(Cursor::new(Vec::new()));
    let mut put = |name: &str, bytes: &[u8]| {
        let method = method_for(name);
        let level = (method == CompressionMethod::Deflated).then_some(DEFLATE_LEVEL);
        let options = SimpleFileOptions::default()
            .compression_method(method)
            .compression_level(level)
            .last_modified_time(DateTime::default())
            .unix_permissions(0o644);
        // Writing to memory cannot fail; a failure here is a bug in the library.
        writer.start_file(name, options).expect("start entry");
        writer.write_all(bytes).expect("write entry");
    };
    put(
        MANIFEST,
        &serde_json::to_vec_pretty(&manifest).expect("manifest serializes"),
    );
    put(
        DOCUMENT,
        &serde_json::to_vec_pretty(&FileDocument::of(document)).expect("document serializes"),
    );
    put(README, readme(document.description.as_deref()).as_bytes());
    for (id, asset) in &declared {
        if let Some(bytes) = assets.get(*id) {
            put(&asset_entry(asset), bytes);
        }
    }
    Ok(writer.finish().expect("finish archive").into_inner())
}

/// Reads one entry in full, refusing one that expands beyond `limit` bytes, or beyond the
/// `remaining` bytes the whole archive may still unpack to (design D1b), which it lowers.
fn read_entry<R: Read + std::io::Seek>(
    archive: &mut ZipArchive<R>,
    name: &str,
    limit: u64,
    remaining: &mut u64,
) -> Result<Vec<u8>, UnpackError> {
    let invalid = UnpackError::Open(OpenError::InvalidFile);
    let file = archive.by_name(name).map_err(|_| invalid)?;
    let mut bytes = Vec::new();
    file.take(limit.min(*remaining).saturating_add(1))
        .read_to_end(&mut bytes)
        .map_err(|_| invalid)?;
    let read = bytes.len() as u64;
    if read > limit {
        return Err(invalid);
    }
    if read > *remaining {
        return Err(UnpackError::TooLarge);
    }
    *remaining -= read;
    Ok(bytes)
}

/// A number only means something on a kind whose definition is `numbered`: on any other shape it
/// is ignored on reading, so that a hand-written file never changes the drawing of a Crew
/// (lifecycle-badges, design D9).
pub(crate) fn drop_foreign_numbers(shapes: &mut [board_model::Shape]) {
    for shape in shapes {
        if shape.number.is_some() && !definition(&shape.kind).is_some_and(|d| d.numbered) {
            shape.number = None;
        }
    }
}

/// An asset only means something on a kind that shows one: on any other shape it is ignored on
/// reading, so that a hand-written file never makes the editor write an asset for a Crew
/// (image-import, design D7).
pub(crate) fn drop_foreign_assets(shapes: &mut [board_model::Shape]) {
    for shape in shapes {
        if shape.asset.is_some() && !definition(&shape.kind).is_some_and(|d| d.image.is_some()) {
            shape.asset = None;
        }
    }
}

/// What the central directory of an archive declares (change `online-import-export`, design D1b):
/// the number of entries and the sum of their uncompressed sizes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Bounds {
    pub entries: usize,
    pub unpacked: u64,
}

/// The entries and declared uncompressed size of the archive `bytes`, read from its central
/// directory without unpacking anything.
pub fn archive_bounds(bytes: &[u8]) -> Result<Bounds, OpenError> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| OpenError::InvalidFile)?;
    let mut unpacked = 0u64;
    for i in 0..archive.len() {
        let entry = archive
            .by_index_raw(i)
            .map_err(|_| OpenError::InvalidFile)?;
        unpacked = unpacked.saturating_add(entry.size());
    }
    Ok(Bounds {
        entries: archive.len(),
        unpacked,
    })
}

/// Why a file read with a limit on what it unpacks is refused (design D1b).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnpackError {
    /// The entries read unpack to more bytes than the limit.
    TooLarge,
    /// The file is refused as `decode` refuses it.
    Open(OpenError),
}

/// Reads a file as `decode` does, counting the bytes inflated across all entries and stopping at
/// `limit`.
pub fn decode_bounded(bytes: &[u8], limit: u64) -> Result<Opened, UnpackError> {
    read_file(bytes, FORMAT_VERSION, limit)
}

/// Reads a file, or says why it is refused.
pub fn decode(bytes: &[u8]) -> Result<Opened, OpenError> {
    decode_up_to(bytes, FORMAT_VERSION)
}

/// Reads a file as a reader that knows the format versions up to `known` (design D3): a file of a
/// newer version is refused as too new before anything else is read. `decode` is this function
/// with the version this build knows; a smaller `known` proves the rule for an older reader.
pub fn decode_up_to(bytes: &[u8], known: u32) -> Result<Opened, OpenError> {
    read_file(bytes, known, u64::MAX).map_err(|e| match e {
        UnpackError::Open(e) => e,
        UnpackError::TooLarge => OpenError::InvalidFile,
    })
}

/// Reads a file of a format version up to `known` that unpacks to at most `limit` bytes.
fn read_file(bytes: &[u8], known: u32, limit: u64) -> Result<Opened, UnpackError> {
    let mut remaining = limit;
    let invalid = UnpackError::Open(OpenError::InvalidFile);
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| invalid)?;

    // The manifest first: a newer format is recognized before anything else is read, because a
    // newer layout may differ from this one.
    let manifest: Value = serde_json::from_slice(&read_entry(
        &mut archive,
        MANIFEST,
        MAX_JSON_BYTES,
        &mut remaining,
    )?)
    .map_err(|_| invalid)?;
    if manifest.get("format").and_then(Value::as_str) != Some(FORMAT_NAME) {
        return Err(invalid);
    }
    let version = match manifest.get("formatVersion").and_then(Value::as_u64) {
        None | Some(0) => return Err(invalid),
        Some(v) if v > u64::from(known) => {
            return Err(UnpackError::Open(OpenError::FileFormatTooNew));
        }
        Some(v) => v,
    };
    let text = |key: &str| manifest.get(key).and_then(Value::as_str).map(str::to_owned);

    let value: Value = serde_json::from_slice(&read_entry(
        &mut archive,
        DOCUMENT,
        MAX_JSON_BYTES,
        &mut remaining,
    )?)
    .map_err(|_| invalid)?;
    let mut document = if version == 1 {
        read_version_1(value).map_err(UnpackError::Open)?
    } else {
        read_version_2(value).map_err(UnpackError::Open)?
    };
    if document.all_shapes().any(|s| definition(&s.kind).is_none()) || !ids_are_unique(&document) {
        return Err(invalid);
    }

    drop_foreign_numbers(&mut document.shapes);
    drop_foreign_assets(&mut document.shapes);
    for page in &mut document.pages {
        drop_foreign_numbers(&mut page.shapes);
        drop_foreign_assets(&mut page.shapes);
    }
    // A shape that names an asset the document does not declare cannot show its picture.
    if document.all_shapes().any(|s| {
        s.asset
            .as_deref()
            .is_some_and(|id| !document.assets.iter().any(|a| a.id == id))
    }) {
        return Err(invalid);
    }

    let mut assets = BTreeMap::new();
    for asset in &document.assets {
        let bytes = read_entry(
            &mut archive,
            &asset_entry(asset),
            asset.size,
            &mut remaining,
        )?;
        if bytes.len() as u64 != asset.size || sha256_hex(&bytes) != asset.id {
            return Err(invalid);
        }
        assets.insert(asset.id.clone(), bytes);
    }

    document.meta = Meta {
        created_at: text("createdAt"),
        author: text("author"),
        title: text("title"),
    };
    Ok(Opened { document, assets })
}

/// The `document.json` of a version 1 file (design D2): one list of shapes, read as a document of
/// one page "Page 1" with every shape and group. Pure: the same file gives the same document, and
/// the counter of the file is kept. Fields that only the in-memory form knows are ignored.
fn read_version_1(mut value: Value) -> Result<Document, OpenError> {
    let object = value.as_object_mut().ok_or(OpenError::InvalidFile)?;
    object.remove("pages");
    object.remove("currentPage");
    serde_json::from_value(value).map_err(|_| OpenError::InvalidFile)
}

/// The `document.json` of a version 2 file (design D3): the pages, the first one current, and the
/// fields of the whole document once. A document without a page is refused, and so is one that
/// also holds top-level `shapes` or `groups` (change `pages-ui`, design D13): in version 2 they live
/// only inside the pages, and reading past them would lose them at the next save.
fn read_version_2(mut value: Value) -> Result<Document, OpenError> {
    let object = value.as_object_mut().ok_or(OpenError::InvalidFile)?;
    if object.contains_key("shapes") || object.contains_key("groups") {
        return Err(OpenError::InvalidFile);
    }
    let pages = object.remove("pages").ok_or(OpenError::InvalidFile)?;
    let mut pages: Vec<Page> = serde_json::from_value(pages).map_err(|_| OpenError::InvalidFile)?;
    if pages.is_empty() {
        return Err(OpenError::InvalidFile);
    }
    // The other fields read as a document with no shape, by the same lenient readers as version 1.
    object.remove("currentPage");
    object.insert("shapes".to_owned(), Value::Array(Vec::new()));
    let mut document: Document =
        serde_json::from_value(value).map_err(|_| OpenError::InvalidFile)?;
    document.shapes = std::mem::take(&mut pages[0].shapes);
    document.groups = std::mem::take(&mut pages[0].groups);
    document.pages = pages;
    document.current_page = 0;
    Ok(document)
}

/// No two pages, no two shapes and no two groups of the document share an id, whatever their pages
/// (spec `document-file`, "Files that are refused").
fn ids_are_unique(document: &Document) -> bool {
    let mut pages = BTreeSet::new();
    let mut shapes = BTreeSet::new();
    let mut groups = BTreeSet::new();
    document.pages.iter().all(|p| pages.insert(p.id.0.as_str()))
        && document
            .all_shapes()
            .all(|s| shapes.insert(s.id.0.as_str()))
        && document
            .all_groups()
            .all(|g| groups.insert(g.id.0.as_str()))
}

/// Why a file is refused as a page template (change `server-template-catalogue`, design D3).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TemplateError {
    /// The archive lists more entries, or unpacks to more bytes, than the limits.
    TooLarge,
    /// The file is a valid document whose number of pages is not one.
    NotOnePage,
    /// The file is refused as `decode` refuses it.
    Open(OpenError),
}

/// Reads a page template (design D3): a document file within `limits` that holds one page. The
/// bounds of the archive are checked before anything is unpacked, then the file is read as
/// `decode_bounded` reads it; a version 1 file is migrated to one page and accepted.
pub fn decode_template(bytes: &[u8], limits: Bounds) -> Result<Opened, TemplateError> {
    let bounds = archive_bounds(bytes).map_err(TemplateError::Open)?;
    if bounds.entries > limits.entries || bounds.unpacked > limits.unpacked {
        return Err(TemplateError::TooLarge);
    }
    let opened = decode_bounded(bytes, limits.unpacked).map_err(|e| match e {
        UnpackError::TooLarge => TemplateError::TooLarge,
        UnpackError::Open(e) => TemplateError::Open(e),
    })?;
    if opened.document.pages.len() != 1 {
        return Err(TemplateError::NotOnePage);
    }
    Ok(opened)
}
