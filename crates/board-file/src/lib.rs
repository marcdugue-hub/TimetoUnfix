//! The `.ttufx` document file (foundations, design D8): one ZIP archive holding a manifest, the
//! document as JSON, a README for people, and the assets of the document.
//!
//! The codec is a pure function of its inputs: no clock (the time comes from the host), no random
//! source, no hash iteration, so the same document saved at the same time gives the same bytes.

pub mod clipboard;
pub mod image;

use std::collections::{BTreeMap, BTreeSet};
use std::io::{Cursor, Read, Write};

use board_model::{AssetRef, Document, Meta, definition};
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipArchive, ZipWriter};

/// The format version this build writes and the newest it reads.
pub const FORMAT_VERSION: u32 = 1;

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
- `document.json`: the shapes in paint order (first is drawn first), the settings, the
  counter that issues shape ids, the list of assets, and the groups of the document when it
  has any (each shape names the group it belongs to, a group may belong to another one).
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
        .shapes
        .iter()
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
        &serde_json::to_vec_pretty(document).expect("document serializes"),
    );
    put(README, readme(document.description.as_deref()).as_bytes());
    for (id, asset) in &declared {
        if let Some(bytes) = assets.get(*id) {
            put(&asset_entry(asset), bytes);
        }
    }
    Ok(writer.finish().expect("finish archive").into_inner())
}

/// Reads one entry in full, refusing one that expands beyond `limit` bytes.
fn read_entry<R: Read + std::io::Seek>(
    archive: &mut ZipArchive<R>,
    name: &str,
    limit: u64,
) -> Result<Vec<u8>, OpenError> {
    let file = archive.by_name(name).map_err(|_| OpenError::InvalidFile)?;
    let mut bytes = Vec::new();
    file.take(limit.saturating_add(1))
        .read_to_end(&mut bytes)
        .map_err(|_| OpenError::InvalidFile)?;
    if bytes.len() as u64 > limit {
        return Err(OpenError::InvalidFile);
    }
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

/// Stub.
pub fn decode_up_to(bytes: &[u8], _known: u32) -> Result<Opened, OpenError> {
    decode(bytes)
}

/// Reads a file, or says why it is refused.
pub fn decode(bytes: &[u8]) -> Result<Opened, OpenError> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| OpenError::InvalidFile)?;

    // The manifest first: a newer format is recognized before anything else is read, because a
    // newer layout may differ from this one.
    let manifest: Value =
        serde_json::from_slice(&read_entry(&mut archive, MANIFEST, MAX_JSON_BYTES)?)
            .map_err(|_| OpenError::InvalidFile)?;
    if manifest.get("format").and_then(Value::as_str) != Some(FORMAT_NAME) {
        return Err(OpenError::InvalidFile);
    }
    match manifest.get("formatVersion").and_then(Value::as_u64) {
        None | Some(0) => return Err(OpenError::InvalidFile),
        Some(v) if v > u64::from(FORMAT_VERSION) => return Err(OpenError::FileFormatTooNew),
        Some(_) => {}
    }
    let text = |key: &str| manifest.get(key).and_then(Value::as_str).map(str::to_owned);

    let mut document: Document =
        serde_json::from_slice(&read_entry(&mut archive, DOCUMENT, MAX_JSON_BYTES)?)
            .map_err(|_| OpenError::InvalidFile)?;
    if document
        .shapes
        .iter()
        .any(|s| definition(&s.kind).is_none())
    {
        return Err(OpenError::InvalidFile);
    }

    drop_foreign_numbers(&mut document.shapes);
    drop_foreign_assets(&mut document.shapes);
    // A shape that names an asset the document does not declare cannot show its picture.
    if document.shapes.iter().any(|s| {
        s.asset
            .as_deref()
            .is_some_and(|id| !document.assets.iter().any(|a| a.id == id))
    }) {
        return Err(OpenError::InvalidFile);
    }

    let mut assets = BTreeMap::new();
    for asset in &document.assets {
        let bytes = read_entry(&mut archive, &asset_entry(asset), asset.size)?;
        if bytes.len() as u64 != asset.size || sha256_hex(&bytes) != asset.id {
            return Err(OpenError::InvalidFile);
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
