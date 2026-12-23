//! Save and open as plain Rust: the glue between the editor (`board-core`) and the codec
//! (`board-file`) that the shells share (change `agent-cli`, design D2). The `Board` binding
//! (`board-wasm`, which re-exports this crate as `file`) calls these and converts the results for
//! the page, and the command line `ttufx` (`board-cli`) calls them on files, so the rules are
//! testable natively, with no browser.

use board_core::commands::{
    ChildSpec, Command, CommandError, CommandOutcome, ErrorCode, ImageBytes, Picture,
};
use board_core::{Delta, Editor, Fragment, richtext};
use board_file::image::{self, ImageError};
use board_file::{EncodeError, OpenError, asset_id, clipboard, decode, encode};

/// Adds an asset to the session and returns its identity (the SHA-256 of its bytes).
pub fn add_asset_bytes(editor: &mut Editor, mime: &str, bytes: Vec<u8>) -> String {
    let id = asset_id(&bytes);
    editor.add_asset(&id, mime, bytes);
    id
}

/// An image taken in: the identity of its asset (the SHA-256 of the stored bytes), its media type
/// and its natural size in document units.
#[derive(Debug, Clone, PartialEq)]
pub struct PreparedImage {
    pub asset_id: String,
    /// The session did not hold the asset before: a refusal after this call may discard it.
    pub fresh: bool,
    pub mime: &'static str,
    pub width: f64,
    pub height: f64,
}

/// Takes in the bytes of an image file (image-import, design D2): validates, strips or sanitizes,
/// hashes what is stored, and adds the asset to the session. A refusal adds nothing. Adding the
/// asset is not an undo step: the shape that uses it is placed by `Input::PlaceImages`.
pub fn prepare_image(editor: &mut Editor, bytes: &[u8]) -> Result<PreparedImage, ImageError> {
    let prepared = image::prepare(bytes)?;
    let fresh = editor.asset(&asset_id(&prepared.bytes)).is_none();
    let asset_id = add_asset_bytes(editor, prepared.mime, prepared.bytes);
    Ok(PreparedImage {
        asset_id,
        fresh,
        mime: prepared.mime,
        width: prepared.width,
        height: prepared.height,
    })
}

/// Takes in the images of a command (change `agent-commands-board`, design D9): every element,
/// child or item that carries `image` bytes has them decoded from base64 and taken in by the
/// pipeline of `image-import` (`prepare_image`), and gets its `picture` in place of its bytes, so
/// that the core and the log never see the bytes. Returns the assets it added fresh, which the
/// caller discards when the command then fails. A refusal discards them itself.
#[allow(clippy::result_large_err)]
pub fn prepare_command_images(
    editor: &mut Editor,
    command: &mut Command,
) -> Result<Vec<String>, CommandOutcome> {
    let mut fresh = Vec::new();
    let result = match command {
        Command::Create(spec) => take_in(
            editor,
            &mut spec.image,
            &mut spec.picture,
            &mut spec.children,
            "",
            &mut fresh,
        ),
        Command::CreateMany { items, .. } => {
            items.iter_mut().enumerate().try_for_each(|(k, item)| {
                take_in_child(editor, item, &format!("/items/{k}"), &mut fresh)
            })
        }
        _ => Ok(()),
    };
    match result {
        Ok(()) => Ok(fresh),
        Err(error) => {
            for id in &fresh {
                editor.discard_asset(id);
            }
            Err(CommandOutcome::failed(error))
        }
    }
}

fn take_in_child(
    editor: &mut Editor,
    spec: &mut ChildSpec,
    pointer: &str,
    fresh: &mut Vec<String>,
) -> Result<(), CommandError> {
    take_in(
        editor,
        &mut spec.image,
        &mut spec.picture,
        &mut spec.children,
        pointer,
        fresh,
    )
}

fn take_in(
    editor: &mut Editor,
    image: &mut Option<ImageBytes>,
    picture: &mut Option<Picture>,
    children: &mut [ChildSpec],
    pointer: &str,
    fresh: &mut Vec<String>,
) -> Result<(), CommandError> {
    if let Some(bytes) = image.take() {
        let at = format!("{pointer}/image/data");
        let Some(data) = decode_base64(&bytes.data) else {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!(
                    "The data of {} is not base64: give its bytes as standard base64 with padding.",
                    bytes.name
                ),
                &at,
            ));
        };
        let prepared = prepare_image(editor, &data).map_err(|e| match e {
            ImageError::TooLarge => {
                let mut error = CommandError::new(
                    ErrorCode::OutOfBounds,
                    &format!("{} is larger than {} bytes.", bytes.name, image::MAX_BYTES),
                    &at,
                );
                error.max = Some(image::MAX_BYTES as f64);
                error
            }
            ImageError::Unsupported | ImageError::Unsafe => CommandError::new(
                ErrorCode::InvalidImage,
                &format!(
                    "{} is not an image the board takes: give the bytes of a PNG, a JPEG or a safe SVG.",
                    bytes.name
                ),
                &at,
            ),
        })?;
        if prepared.fresh {
            fresh.push(prepared.asset_id.clone());
        }
        *picture = Some(Picture {
            asset: prepared.asset_id,
            w: prepared.width,
            h: prepared.height,
        });
    }
    for (i, child) in children.iter_mut().enumerate() {
        take_in_child(editor, child, &format!("{pointer}/children/{i}"), fresh)?;
    }
    Ok(())
}

/// The standard base64 of `bytes`, with padding: the inverse of the decoder of the commands
/// (change `agent-cli`, design D7).
pub fn encode_base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for group in bytes.chunks(3) {
        let n = group
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, b)| n | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= group.len() {
                out.push(char::from(ALPHABET[((n >> (18 - 6 * i)) & 63) as usize]));
            } else {
                out.push('=');
            }
        }
    }
    out
}

/// Standard base64 with padding, white space ignored (design D9); none for any other text.
fn decode_base64(text: &str) -> Option<Vec<u8>> {
    let value = |c: u8| -> Option<u32> {
        Some(u32::from(match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return None,
        }))
    };
    let clean: Vec<u8> = text.bytes().filter(|c| !c.is_ascii_whitespace()).collect();
    if clean.is_empty() || !clean.len().is_multiple_of(4) {
        return None;
    }
    let mut out = Vec::with_capacity(clean.len() / 4 * 3);
    let groups = clean.len() / 4;
    for (g, quad) in clean.chunks(4).enumerate() {
        let pad = quad.iter().rev().take_while(|c| **c == b'=').count();
        if pad > 2 || (pad > 0 && g + 1 != groups) {
            return None;
        }
        let mut n = 0u32;
        for (i, c) in quad.iter().enumerate() {
            let v = if i >= 4 - pad { 0 } else { value(*c)? };
            n |= v << (18 - 6 * i);
        }
        let bytes = [(n >> 16) as u8, (n >> 8) as u8, n as u8];
        out.extend_from_slice(&bytes[..3 - pad]);
    }
    Some(out)
}

/// The `.ttufx` bytes of the session. `now` comes from the host; the creation time is recorded
/// the first time the document is saved and kept after that. The session is not changed.
pub fn save_bytes(
    editor: &mut Editor,
    now: &str,
    app_version: &str,
) -> Result<Vec<u8>, EncodeError> {
    editor.record_created_at(now);
    encode(editor.document(), editor.assets(), now, app_version)
}

/// The `.ttufx` bytes of `document` titled `title`, with its `assets`, without an editor session
/// (change `online-import-export`, design D4).
pub fn encode_document(
    document: &board_model::Document,
    title: &str,
    assets: &std::collections::BTreeMap<String, Vec<u8>>,
    now: &str,
    app_version: &str,
) -> Result<Vec<u8>, EncodeError> {
    let title = title.trim();
    let titled = board_model::Document {
        meta: board_model::Meta {
            title: (!title.is_empty()).then(|| title.to_owned()),
            ..document.meta.clone()
        },
        ..document.clone()
    };
    encode(&titled, assets, now, app_version)
}

/// Opens a file. The session is replaced only when the whole file is valid: a refusal leaves
/// the document, the history, the selection and the camera exactly as they were.
pub fn open_bytes(editor: &mut Editor, bytes: &[u8]) -> Result<Delta, OpenError> {
    let opened = decode(bytes)?;
    Ok(editor.open(opened.document, opened.assets))
}

/// The clipboard text of the selection, or `None` when nothing is selected (the clipboard is then
/// left as it is). The session is not changed. The cut puts the same text and then deletes what
/// the fragment holds.
pub fn copy_text(editor: &Editor) -> Option<String> {
    editor.copy_fragment().map(|f| clipboard::write(&f))
}

/// The fragment a clipboard text holds, or `None` when the text is not a valid copy of this
/// application: it is then ignored as a whole.
pub fn read_clipboard(text: &str) -> Option<Fragment> {
    clipboard::read(text)
}

/// True when a clipboard text claims to be a copy of this application, whether or not it can be
/// read: the page then never pastes it as a text (`clipboard`, "Pasting what this application did
/// not copy").
pub fn is_marked_copy(text: &str) -> bool {
    clipboard::is_marked(text)
}

/// The canonical text of a plain text the user pasted on the board (read as Markdown when it
/// holds a construct, as typed otherwise) and whether it was cut, or `None` when it is blank.
pub fn pasted_plain(text: &str) -> Option<(String, bool)> {
    richtext::from_pasted_plain(text)
}

/// The canonical text of a structure the page read from a pasted HTML and whether it was cut,
/// or `None` when it holds no text.
pub fn pasted_rich(text: richtext::RichText) -> Option<(String, bool)> {
    richtext::from_pasted_rich(text)
}

/// The structure of a plain text pasted into an open text (no cut).
pub fn pasted_plain_structure(text: &str) -> richtext::RichText {
    richtext::pasted_plain_structure(text)
}

/// Checks a file without opening it: the answer `open_bytes` would give, with no session
/// touched. The page uses it before it asks the host for a new window.
pub fn check_file(bytes: &[u8]) -> Result<(), OpenError> {
    decode(bytes).map(|_| ())
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use board_core::{Camera, Document, Editor, Input, KindId, Mods, Shape, ShapeId};
    use board_file::OpenError;

    use super::*;

    const T1: &str = "2026-03-01T10:00:00Z";
    const T2: &str = "2026-04-02T11:30:00Z";

    fn shape(id: &str, kind: &str, x: f64) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: None,
            x,
            y: 20.0,
            w: 200.0,
            h: 200.0,
            angle: None,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            vertical_align: None,
            text_box: None,
            stroke: None,
            stroke_width: None,
            dash: None,
            radius: None,
            no_fill: None,
            connector: None,
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
        }
    }

    fn input(e: &mut Editor, i: Input) {
        e.handle(i);
    }

    fn click(e: &mut Editor, x: f64, y: f64) {
        for i in [
            Input::PointerDown {
                x,
                y,
                button: 0,
                mods: Mods::default(),
                t: 0.0,
            },
            Input::PointerUp {
                x,
                y,
                button: 0,
                mods: Mods::default(),
                t: 0.0,
            },
        ] {
            input(e, i);
        }
    }

    /// A session with a drawn shape, a selection, a history step, an armed tool and a moved camera.
    fn busy() -> Editor {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![shape("A", "base", 100.0), shape("B", "base", 500.0)],
            ..Document::default()
        });
        click(&mut e, 100.0, 120.0);
        input(
            &mut e,
            Input::KeyDown {
                key: "Delete".to_owned(),
                mods: Mods::default(),
                t: 0.0,
            },
        );
        click(&mut e, 500.0, 120.0);
        input(
            &mut e,
            Input::SetTool {
                kind: Some("crewBar".to_owned()),
                t: 0.0,
            },
        );
        e.set_camera(Camera {
            x: 30.0,
            y: 40.0,
            zoom: 1.5,
        });
        e
    }

    fn snapshot(e: &Editor) -> (Document, Vec<String>, usize, usize, Camera, Option<String>) {
        (
            e.document().clone(),
            e.selection().iter().map(|s| s.0.clone()).collect(),
            e.undo_count(),
            e.redo_count(),
            e.camera(),
            e.tool().map(str::to_owned),
        )
    }

    fn saved(e: &mut Editor, now: &str) -> Vec<u8> {
        save_bytes(e, now, "0.1.0").expect("saves")
    }

    #[test]
    fn a_refused_open_leaves_the_session_untouched() {
        let mut e = busy();
        let before = snapshot(&e);
        assert!(before.2 > 0 && !before.1.is_empty() && before.5.is_some());
        assert_eq!(
            open_bytes(&mut e, b"not a zip").map(|_| ()),
            Err(OpenError::InvalidFile)
        );
        assert_eq!(snapshot(&e), before);
    }

    #[test]
    fn a_newer_file_is_refused_and_leaves_the_session_untouched() {
        let mut e = busy();
        let before = snapshot(&e);
        let mut other = Editor::new();
        let file = saved(&mut other, T1);
        // Rewrite the version in the manifest of a real file by re-archiving it.
        let newer = with_format_version(&file, 3);
        assert_eq!(
            open_bytes(&mut e, &newer).map(|_| ()),
            Err(OpenError::FileFormatTooNew)
        );
        assert_eq!(snapshot(&e), before);
    }

    #[test]
    fn a_successful_open_starts_a_fresh_session() {
        let mut other = Editor::new();
        other.seed(Document {
            shapes: vec![shape("Z", "turf", 5.0)],
            next_id: 7,
            ..Document::default()
        });
        let file = saved(&mut other, T1);

        let mut e = busy();
        let delta = open_bytes(&mut e, &file).expect("opens");
        assert!(delta.reset);
        let (doc, selection, undo, redo, camera, tool) = snapshot(&e);
        assert_eq!(doc.shapes, other.document().shapes);
        assert_eq!(doc.next_id, 7);
        assert!(selection.is_empty() && undo == 0 && redo == 0);
        assert_eq!(camera, Camera::default());
        assert_eq!(tool, None);
    }

    /// An editor whose document holds `n` images of the asset of `bytes`, and that asset.
    fn with_images(bytes: &[u8], n: usize) -> (Editor, String) {
        let id = asset_id(bytes);
        let mut e = Editor::new();
        let shapes = (0..n)
            .map(|i| {
                let mut image = shape(&format!("I{i}"), "image", 100.0 * i as f64);
                image.asset = Some(id.clone());
                image
            })
            .collect();
        e.seed(Document {
            shapes,
            next_id: n as u64,
            ..Document::default()
        });
        add_asset_bytes(&mut e, "image/png", bytes.to_vec());
        (e, id)
    }

    fn archive_names(file: &[u8]) -> Vec<String> {
        let mut zip = zip::ZipArchive::new(std::io::Cursor::new(file)).expect("an archive");
        (0..zip.len())
            .map(|i| zip.by_index(i).unwrap().name().unwrap().into_owned())
            .collect()
    }

    #[test]
    fn an_asset_that_no_image_uses_is_not_saved() {
        let mut e = busy();
        add_asset_bytes(&mut e, "image/png", b"\x89PNGdata".to_vec());
        let file = saved(&mut e, T1);
        assert!(
            archive_names(&file)
                .iter()
                .all(|n| !n.starts_with("assets/"))
        );
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert!(fresh.document().assets.is_empty() && fresh.assets().is_empty());
        // The session still holds it, for an undo or a paste.
        assert_eq!(e.assets().len(), 1);
    }

    #[test]
    fn two_images_of_one_asset_are_one_entry_in_the_file() {
        let (mut e, id) = with_images(b"\x89PNGdata", 2);
        let file = saved(&mut e, T1);
        let listed: Vec<String> = archive_names(&file)
            .into_iter()
            .filter(|n| n.starts_with("assets/"))
            .collect();
        assert_eq!(listed, [format!("assets/{id}.png")]);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().assets.len(), 1);
        assert_eq!(fresh.document().shapes.len(), 2);
    }

    #[test]
    fn a_saved_document_reopens_equal_with_its_assets() {
        let (mut e, id) = with_images(b"\x89PNGdata", 1);
        let file = saved(&mut e, T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().shapes, e.document().shapes);
        assert_eq!(fresh.document().settings, e.document().settings);
        assert_eq!(fresh.document().next_id, e.document().next_id);
        assert_eq!(fresh.document().assets, e.document().assets);
        assert_eq!(fresh.asset(&id), Some(b"\x89PNGdata".as_slice()));
    }

    fn with_text() -> Editor {
        let mut e = Editor::new();
        let mut note = shape("P", "postIt", 100.0);
        note.h = 341.75;
        note.text = Some("# Titre\n- **gras** 🙂 [lien](https://unfix.com)".to_owned());
        e.seed(Document {
            shapes: vec![note, shape("Q", "postIt", 500.0)],
            next_id: 2,
            ..Document::default()
        });
        e
    }

    #[test]
    fn a_text_and_the_grown_height_survive_a_save_and_an_open() {
        let mut e = with_text();
        let file = saved(&mut e, T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().shapes, e.document().shapes);
        assert_eq!(fresh.document().shapes[0].h.to_bits(), 341.75_f64.to_bits());
        assert_eq!(fresh.document().shapes[1].text, None);
    }

    #[test]
    fn a_session_with_text_saves_the_same_bytes_twice() {
        let mut e = with_text();
        assert_eq!(saved(&mut e, T1), saved(&mut e, T1));
    }

    #[test]
    fn saving_changes_nothing_in_the_session() {
        let mut e = busy();
        let before = snapshot(&e);
        saved(&mut e, T1);
        let mut after = snapshot(&e);
        // Only the creation time is recorded, and it is not part of the document JSON.
        after.0.meta = before.0.meta.clone();
        assert_eq!(after, before);
    }

    #[test]
    fn the_creation_time_is_set_once_and_survives_open() {
        let mut e = busy();
        let first = saved(&mut e, T1);
        let second = saved(&mut e, T2);
        assert_eq!(created_at(&first), T1);
        assert_eq!(created_at(&second), T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &second).expect("opens");
        let third = saved(&mut fresh, "2026-05-03T09:00:00Z");
        assert_eq!(created_at(&third), T1);
    }

    #[test]
    fn two_saves_at_the_same_time_are_identical() {
        let mut e = busy();
        assert_eq!(saved(&mut e, T1), saved(&mut e, T1));
    }

    #[test]
    fn a_prepared_image_is_stored_stripped_under_the_hash_of_what_is_stored() {
        let mut e = Editor::new();
        let plain = png_file(&[]);
        let tagged = png_file(&[(b"tEXt", b"Author\0Ada".as_slice())]);
        let a = prepare_image(&mut e, &plain).expect("prepared");
        let b = prepare_image(&mut e, &tagged).expect("prepared");
        // The same picture with and without a text chunk is one asset.
        assert_eq!(a.asset_id, b.asset_id);
        assert_eq!(a.asset_id, asset_id(&plain));
        assert_eq!(e.document().assets.len(), 1);
        assert_eq!(e.asset(&a.asset_id), Some(plain.as_slice()));
        assert_eq!((a.mime, a.width, a.height), ("image/png", 4.0, 2.0));
    }

    #[test]
    fn an_asset_added_by_a_prepared_image_can_be_discarded_unless_a_shape_uses_it() {
        let mut e = Editor::new();
        let a = prepare_image(&mut e, &png_file(&[])).expect("prepared");
        assert!(a.fresh);
        // The same bytes again are not new.
        assert!(!prepare_image(&mut e, &png_file(&[])).unwrap().fresh);
        e.discard_asset(&a.asset_id);
        assert!(e.document().assets.is_empty() && e.assets().is_empty());
        // A shape that names an asset keeps it.
        let (mut used, id) = with_images(b"\x89PNGdata", 1);
        used.discard_asset(&id);
        assert_eq!(used.assets().len(), 1);
        assert_eq!(used.document().assets.len(), 1);
    }

    #[test]
    fn a_refused_file_adds_no_asset() {
        let mut e = Editor::new();
        assert_eq!(
            prepare_image(&mut e, b"just some notes").unwrap_err(),
            ImageError::Unsupported
        );
        assert!(e.document().assets.is_empty() && e.assets().is_empty());
    }

    /// A PNG of 4 by 2 with the given extra chunks after the header.
    fn png_file(extra: &[(&[u8; 4], &[u8])]) -> Vec<u8> {
        fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
            let mut out = (data.len() as u32).to_be_bytes().to_vec();
            out.extend_from_slice(kind);
            out.extend_from_slice(data);
            out.extend_from_slice(&[0, 0, 0, 0]);
            out
        }
        let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
        out.extend(chunk(b"IHDR", &[0, 0, 0, 4, 0, 0, 0, 2, 8, 2, 0, 0, 0]));
        for (kind, data) in extra {
            out.extend(chunk(kind, data));
        }
        out.extend(chunk(b"IDAT", &[1, 2, 3]));
        out.extend(chunk(b"IEND", &[]));
        out
    }

    #[test]
    fn identical_bytes_are_one_asset() {
        let mut e = Editor::new();
        let a = add_asset_bytes(&mut e, "image/png", b"same".to_vec());
        let b = add_asset_bytes(&mut e, "image/png", b"same".to_vec());
        assert_eq!(a, b);
        assert_eq!(a.len(), 64);
        assert_eq!(e.document().assets.len(), 1);
        assert_eq!(e.assets().len(), 1);
        assert_eq!(e.document().assets[0].size, 4);
    }

    #[test]
    fn ids_continue_after_opening() {
        let mut e = Editor::new();
        e.seed(Document::default());
        input(
            &mut e,
            Input::SetTool {
                kind: Some("crewBar".to_owned()),
                t: 0.0,
            },
        );
        click(&mut e, 300.0, 300.0);
        let first = e.document().shapes[0].id.clone();
        input(
            &mut e,
            Input::KeyDown {
                key: "Delete".to_owned(),
                mods: Mods::default(),
                t: 0.0,
            },
        );
        let file = saved(&mut e, T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        input(
            &mut fresh,
            Input::SetTool {
                kind: Some("crewBar".to_owned()),
                t: 0.0,
            },
        );
        click(&mut fresh, 300.0, 300.0);
        assert_ne!(fresh.document().shapes[0].id, first);
    }

    // ------------------------------------------------------------ groups in a file

    fn document_text(file: &[u8]) -> String {
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(file)).unwrap();
        let mut text = String::new();
        std::io::Read::read_to_string(&mut archive.by_name("document.json").unwrap(), &mut text)
            .unwrap();
        text
    }

    #[test]
    fn a_group_survives_a_save_and_an_open() {
        let mut e = grouped();
        let file = saved(&mut e, T1);
        let text = document_text(&file);
        assert!(text.contains(r#""groups""#), "{text}");
        assert!(text.contains(r#""group": "g""#), "{text}");
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().groups, e.document().groups);
        assert_eq!(fresh.document().shapes, e.document().shapes);
    }

    #[test]
    fn the_parents_are_recomputed_when_a_file_is_opened() {
        // A file written before nested-containment: the Base A holds the Crew bar C, which has no
        // parent, and the bar D lies outside every container with the Base as parent. The decoded
        // document is handed to the editor, which recomputes the tree once, in memory.
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![
                shape("A", "base", 100.0),
                Shape {
                    parent: None,
                    x: 150.0,
                    y: 120.0,
                    w: 100.0,
                    h: 40.0,
                    ..shape("C", "crewBar", 150.0)
                },
                Shape {
                    parent: Some(ShapeId::new("A")),
                    x: 900.0,
                    y: 900.0,
                    w: 100.0,
                    h: 40.0,
                    ..shape("D", "crewBar", 900.0)
                },
            ],
            ..Document::default()
        });
        let file = saved(&mut e, T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        let doc = fresh.document();
        let parent = |id: &str| doc.find(&ShapeId::new(id)).and_then(|s| s.parent.clone());
        assert_eq!(parent("C"), Some(ShapeId::new("A")));
        assert_eq!(parent("D"), None);
        // The recomputation is not an undo step.
        assert_eq!(fresh.undo_count(), 0);
        // The next save writes the recomputed parents, and the format version does not change.
        let again = saved(&mut fresh, T1);
        let text = document_text(&again);
        assert!(text.contains(r#""formatVersion": 1"#) || !text.contains("formatVersion"));
        let mut third = Editor::new();
        open_bytes(&mut third, &again).expect("opens");
        assert_eq!(third.document(), fresh.document());
    }

    #[test]
    fn a_file_with_no_group_writes_no_group_field() {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![shape("a", "crewBar", 100.0)],
            ..Document::default()
        });
        let text = document_text(&saved(&mut e, T1));
        assert!(!text.contains("groups"), "{text}");
        assert!(!text.contains(r#""group""#), "{text}");
    }

    #[test]
    fn a_file_with_faulty_groups_passes_the_check_and_opens_dissolved() {
        // A group with one child, and a shape pointing to an unknown group.
        let mut lone = shape("a", "crewBar", 100.0);
        lone.group = Some(board_core::GroupId::new("g"));
        let mut other = shape("b", "crewBar", 300.0);
        other.group = Some(board_core::GroupId::new("gone"));
        let mut writer = Editor::new();
        writer.seed(Document {
            shapes: vec![lone, other],
            groups: vec![board_core::Group {
                id: board_core::GroupId::new("g"),
                parent: None,
            }],
            ..Document::default()
        });
        let file = saved(&mut writer, T1);
        assert_eq!(check_file(&file), Ok(()), "the codec still answers valid");
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens without an error");
        assert!(fresh.document().groups.is_empty());
        assert!(fresh.document().shapes.iter().all(|s| s.group.is_none()));
    }

    // ------------------------------------------------------------ checking a file (document-file)

    #[test]
    fn a_valid_file_passes_the_check() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        assert_eq!(check_file(&file), Ok(()));
    }

    #[test]
    fn the_check_names_why_a_file_is_refused() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        assert_eq!(check_file(b"not a zip"), Err(OpenError::InvalidFile));
        assert_eq!(
            check_file(&with_format_version(&file, 3)),
            Err(OpenError::FileFormatTooNew)
        );
        let no_document = rewritten(&file, |parts| {
            parts.remove("document.json");
        });
        assert_eq!(check_file(&no_document), Err(OpenError::InvalidFile));
        let unknown_kind = rewritten(&file, |parts| {
            parts.insert(
                "document.json".to_owned(),
                br#"{"pages":[{"id":"p","name":"P","shapes":[{"id":"a","kind":"noSuchKind","x":0,"y":0,"w":1,"h":1}]}]}"#.to_vec(),
            );
        });
        assert_eq!(check_file(&unknown_kind), Err(OpenError::InvalidFile));
    }

    #[test]
    fn the_check_agrees_with_open_on_every_file() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        let files = [
            file.clone(),
            b"not a zip".to_vec(),
            with_format_version(&file, 3),
            rewritten(&file, |parts| {
                parts.remove("manifest.json");
            }),
        ];
        for bytes in files {
            let mut fresh = Editor::new();
            assert_eq!(
                check_file(&bytes),
                open_bytes(&mut fresh, &bytes).map(|_| ())
            );
        }
    }

    // ------------------------------------------------------------ the clipboard (clipboard)

    #[test]
    fn nothing_selected_has_no_text_to_copy() {
        let e = Editor::new();
        assert_eq!(copy_text(&e), None);
    }

    #[test]
    fn the_text_of_a_copy_is_read_back_as_the_same_fragment() {
        // `busy` leaves the Base B selected.
        let e = busy();
        let text = copy_text(&e).expect("a shape is selected");
        assert_eq!(read_clipboard(&text), e.copy_fragment());
        assert_eq!(copy_text(&e), Some(text), "repeatable");
    }

    fn grouped() -> Editor {
        let mut e = Editor::new();
        let mut a = shape("a", "crewBar", 100.0);
        let mut b = shape("b", "crewBar", 300.0);
        a.group = Some(board_core::GroupId::new("g"));
        b.group = Some(board_core::GroupId::new("g"));
        e.seed(Document {
            shapes: vec![a, b],
            groups: vec![board_core::Group {
                id: board_core::GroupId::new("g"),
                parent: None,
            }],
            ..Document::default()
        });
        e
    }

    #[test]
    fn the_clipboard_text_of_a_group_holds_its_group() {
        let mut e = grouped();
        click(&mut e, 120.0, 120.0);
        let text = copy_text(&e).expect("the group is selected");
        assert!(text.contains(r#""groups":[{"id":"g0"}]"#), "{text}");
        let fragment = read_clipboard(&text).expect("a copy");
        assert_eq!(fragment.groups.len(), 1);
        assert!(
            fragment
                .shapes
                .iter()
                .all(|s| s.group == Some(board_core::GroupId::new("g0")))
        );
    }

    #[test]
    fn a_copy_of_a_plain_shape_writes_no_groups_field() {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![shape("a", "crewBar", 100.0)],
            ..Document::default()
        });
        click(&mut e, 120.0, 120.0);
        let text = copy_text(&e).expect("a shape is selected");
        assert!(!text.contains("groups"), "{text}");
        assert!(!text.contains(r#""group""#), "{text}");
    }

    #[test]
    fn a_malformed_group_refuses_the_whole_copy() {
        let text = r#"{"ttufx":"clipboard","version":1,"shapes":[{"id":"c0","kind":"crewBar","x":0,"y":0,"w":10,"h":10}],"groups":[{"id":"g0"},{"id":"g0"}]}"#;
        assert_eq!(read_clipboard(text), None);
    }

    #[test]
    fn copying_changes_nothing_in_the_session_and_a_foreign_text_is_ignored() {
        let e = busy();
        let before = snapshot(&e);
        assert!(copy_text(&e).is_some());
        assert_eq!(snapshot(&e), before);
        assert_eq!(read_clipboard("hello"), None);
        assert_eq!(read_clipboard(""), None);
    }

    #[test]
    fn a_marked_copy_is_known_by_its_mark_alone() {
        let e = busy();
        let text = copy_text(&e).expect("a copy");
        assert!(is_marked_copy(&text));
        // Cut in the middle of its content: not readable, but still marked.
        let cut = &text[..text.len() / 2];
        assert!(read_clipboard(cut).is_none());
        assert!(is_marked_copy(cut));
        assert!(is_marked_copy("  \n{ \"ttufx\" : \"clipboard\" , \"vers"));
        // A well-formed object that carries the mark, whatever else it holds.
        assert!(is_marked_copy(r#"{"version":1,"ttufx":"clipboard"}"#));
        assert!(is_marked_copy(r#"{"ttufx":"clipboard","version":9}"#));
    }

    #[test]
    fn a_text_without_the_mark_is_not_a_marked_copy() {
        for text in [
            "hello",
            "",
            "   ",
            "{}",
            r#"{"shapes":[]}"#,
            r#"{"ttufx":"other"}"#,
            r#"{"ttufx":1}"#,
            "42",
            "[1,2]",
            r#""ttufx":"clipboard""#,
            r#"say {"ttufx":"clipboard"}"#,
            r#"{"x":{"ttufx":"clipboard"}}"#,
        ] {
            assert!(!is_marked_copy(text), "{text:?}");
        }
    }

    #[test]
    fn a_pasted_text_becomes_canonical_paragraphs() {
        // A plain text with no construct of Markdown (paste-markdown): `#` inside the line.
        assert_eq!(
            pasted_plain("Un\r\na # Deux\n"),
            Some(("Un\na # Deux".to_owned(), false))
        );
        assert_eq!(pasted_plain("  \n "), None);
        assert_eq!(pasted_plain(""), None);
        let long = "a".repeat(10_001);
        let (text, cut) = pasted_plain(&long).expect("a text");
        assert!(cut);
        assert_eq!(text.chars().count(), 10_000);
    }

    #[test]
    fn a_pasted_plain_text_is_read_as_markdown_or_as_typed() {
        assert_eq!(
            pasted_plain("- **Un**\r\n# Deux\n"),
            Some(("- **Un**\n**Deux**".to_owned(), false))
        );
        assert_eq!(
            pasted_plain("Un\r\na # b\n"),
            Some(("Un\na # b".to_owned(), false))
        );
        assert_eq!(pasted_plain("  \n "), None);
    }

    #[test]
    fn a_pasted_structure_is_cut_and_written() {
        let mut text = richtext::read("**Plan** x");
        text.paragraphs[0].runs[1].link = Some("javascript:y".to_owned());
        assert_eq!(pasted_rich(text), Some(("**Plan** x".to_owned(), false)));
        let long = richtext::read(&format!("**{}**", "a".repeat(10_001)));
        let (text, cut) = pasted_rich(long).expect("a text");
        assert!(cut);
        assert_eq!(text, format!("**{}**", "a".repeat(10_000)));
        assert_eq!(pasted_rich(richtext::RichText::default()), None);
    }

    #[test]
    fn a_pasted_plain_structure_is_given_whole() {
        let text = pasted_plain_structure(&format!("**{}**", "a".repeat(12_000)));
        assert_eq!(text.paragraphs.len(), 1);
        assert!(text.paragraphs[0].runs[0].bold);
        assert_eq!(text.paragraphs[0].runs[0].text.chars().count(), 12_000);
        let raw = pasted_plain_structure("Un\r\n2 * 3\n");
        assert_eq!(richtext::write(&raw), "Un\n2 \\* 3");
    }

    // ------------------------------------------------------------ the properties (document-properties)

    #[test]
    fn the_properties_of_a_document_survive_a_save_and_an_open() {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![shape("A", "base", 100.0)],
            description: Some("La revue de **mars**".to_owned()),
            ..Document::default()
        });
        e.handle(Input::SetDocumentProperties {
            title: Some("Plan 2027".to_owned()),
            author: Some("Alice".to_owned()),
            description: Some("La revue de **mars**".to_owned()),
            t: 0.0,
        });
        let file = saved(&mut e, T1);
        // The README of the archive holds the description: the glue hands it to the codec.
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(&file)).unwrap();
        let mut readme = String::new();
        std::io::Read::read_to_string(&mut archive.by_name("README.md").unwrap(), &mut readme)
            .unwrap();
        assert!(readme.contains("La revue de **mars**"), "{readme}");
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().description, e.document().description);
        assert_eq!(fresh.document().meta.title.as_deref(), Some("Plan 2027"));
        assert_eq!(fresh.document().meta.author.as_deref(), Some("Alice"));
        // The properties are not a step of the history of the session that wrote them.
        assert_eq!(e.undo_count(), 0);
    }

    #[test]
    fn a_document_without_properties_keeps_none_through_a_save_and_an_open() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().description, None);
        assert_eq!(fresh.document().meta.title, None);
        assert_eq!(fresh.document().meta.author, None);
        let text = document_text(&saved(&mut fresh, T1));
        assert!(!text.contains("description"), "{text}");
    }

    // ------------------------------------------------------------ the language (i18n, document-file)

    #[test]
    fn the_language_of_a_document_survives_a_save_and_an_open() {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![shape("A", "base", 100.0)],
            language: Some("fr".to_owned()),
            ..Document::default()
        });
        let file = saved(&mut e, T1);
        assert!(
            document_text(&file).contains(r#""language": "fr""#),
            "{}",
            document_text(&file)
        );
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().language.as_deref(), Some("fr"));
    }

    #[test]
    fn a_document_without_a_language_keeps_none_and_writes_no_field() {
        let mut e = busy();
        assert_eq!(e.document().language, None);
        let file = saved(&mut e, T1);
        assert!(
            !document_text(&file).contains("language"),
            "{:?}",
            document_text(&file)
        );
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().language, None);
    }

    #[test]
    fn a_language_the_core_does_not_know_is_dropped_when_the_file_opens() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        let file = rewritten(&file, |parts| {
            let mut document: serde_json::Value =
                serde_json::from_slice(&parts["document.json"]).unwrap();
            document["language"] = serde_json::json!("de");
            parts.insert(
                "document.json".to_owned(),
                serde_json::to_vec(&document).unwrap(),
            );
        });
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("the file is not refused");
        assert_eq!(fresh.document().language, None);
        // The next save writes no field.
        let again = saved(&mut fresh, T1);
        assert!(!document_text(&again).contains("language"));
    }

    // ------------------------------------------------------------ the export choices (export, document-file)

    fn with_export_choice(e: &mut Editor) {
        e.handle(board_core::Input::SetExport {
            settings: Some(board_core::ExportSettings {
                format: board_core::ExportFormat::Png,
                scale: 4,
                background: false,
                grid: true,
            }),
            t: 0.0,
        });
    }

    #[test]
    fn the_export_choices_survive_a_save_and_an_open() {
        let mut e = busy();
        with_export_choice(&mut e);
        let file = saved(&mut e, T1);
        let text = document_text(&file);
        assert!(text.contains(r#""export""#), "{text}");
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().export, e.document().export);
        assert!(fresh.document().export.is_some());
    }

    #[test]
    fn a_document_without_a_choice_writes_no_export_field() {
        let mut e = busy();
        let file = saved(&mut e, T1);
        assert!(!document_text(&file).contains("export"));
        let mut fresh = Editor::new();
        open_bytes(&mut fresh, &file).expect("opens");
        assert_eq!(fresh.document().export, None);
    }

    #[test]
    fn a_choice_the_application_does_not_know_opens_as_no_choice() {
        for bad in [
            serde_json::json!({ "format": "pdf", "scale": 3, "background": true, "grid": false }),
            serde_json::json!(5),
        ] {
            let mut e = busy();
            let file = saved(&mut e, T1);
            let file = rewritten(&file, |parts| {
                let mut document: serde_json::Value =
                    serde_json::from_slice(&parts["document.json"]).unwrap();
                document["export"] = bad.clone();
                parts.insert(
                    "document.json".to_owned(),
                    serde_json::to_vec(&document).unwrap(),
                );
            });
            let mut fresh = Editor::new();
            open_bytes(&mut fresh, &file).expect("the file is not refused");
            assert_eq!(fresh.document().export, None);
            let again = saved(&mut fresh, T1);
            assert!(!document_text(&again).contains("export"));
        }
    }

    #[test]
    fn two_saves_of_a_document_with_a_choice_are_identical() {
        let mut e = busy();
        let before = e.undo_count();
        with_export_choice(&mut e);
        assert_eq!(e.undo_count(), before, "the choice is no undo step");
        assert_eq!(saved(&mut e, T1), saved(&mut e, T1));
    }

    // ------------------------------------------------------------ helpers over the archive
    fn created_at(file: &[u8]) -> String {
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(file)).unwrap();
        let mut manifest = String::new();
        std::io::Read::read_to_string(
            &mut archive.by_name("manifest.json").unwrap(),
            &mut manifest,
        )
        .unwrap();
        let v: serde_json::Value = serde_json::from_str(&manifest).unwrap();
        v["createdAt"].as_str().unwrap().to_owned()
    }

    /// The same archive with its parts changed by `edit` (name to bytes).
    fn rewritten(file: &[u8], edit: impl FnOnce(&mut BTreeMap<String, Vec<u8>>)) -> Vec<u8> {
        use std::io::{Read, Write};
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(file)).unwrap();
        let mut out = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        let mut parts: BTreeMap<String, Vec<u8>> = BTreeMap::new();
        for i in 0..archive.len() {
            let mut f = archive.by_index(i).unwrap();
            let mut bytes = Vec::new();
            f.read_to_end(&mut bytes).unwrap();
            parts.insert(f.name().unwrap().into_owned(), bytes);
        }
        edit(&mut parts);
        for (name, bytes) in parts {
            out.start_file(name, zip::write::SimpleFileOptions::default())
                .unwrap();
            out.write_all(&bytes).unwrap();
        }
        out.finish().unwrap().into_inner()
    }

    /// The same archive with another `formatVersion` in the manifest.
    fn with_format_version(file: &[u8], version: u32) -> Vec<u8> {
        rewritten(file, |parts| {
            let mut manifest: serde_json::Value =
                serde_json::from_slice(&parts["manifest.json"]).unwrap();
            manifest["formatVersion"] = serde_json::json!(version);
            parts.insert(
                "manifest.json".to_owned(),
                serde_json::to_vec(&manifest).unwrap(),
            );
        })
    }
}

/// The bytes of a board file made from the page template `bytes` (change `insert-page-template`,
/// design D4): its one page alone, with no frame and no slide sequence, and an empty title.
pub fn template_file(
    bytes: &[u8],
    now: &str,
    app_version: &str,
) -> Result<Vec<u8>, board_file::TemplateError> {
    let opened = board_file::decode_template(bytes, TEMPLATE_BOUNDS)?;
    let doc = board_core::template::page_template(&opened.document, &opened.document.pages[0].id);
    let doc = board_model::Document {
        meta: board_model::Meta {
            title: None,
            ..doc.meta
        },
        ..doc
    };
    encode(&doc, &opened.assets, now, app_version)
        .map_err(|_| board_file::TemplateError::Open(OpenError::InvalidFile))
}

/// The bounds a page template is read within on the page: the default import bounds of the server
/// (`max_import_entries`, `max_import_unpacked_bytes`).
pub const TEMPLATE_BOUNDS: board_file::Bounds = board_file::Bounds {
    entries: 10_000,
    unpacked: 268_435_456,
};

/// A template taken into the session (change `insert-page-template`, design D1): the assets its
/// page shows, those of them the session did not hold before, and the name of its page.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TakenTemplate {
    pub assets: Vec<String>,
    pub fresh: Vec<String>,
    pub page: String,
}

/// Why a template is not taken in (design D1, D3).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TakeError {
    /// The file is refused as a template.
    Template(board_file::TemplateError),
    /// An image of the template is not taken in by the image pipeline unchanged.
    BadImage,
}

/// Takes the page template `bytes` into the session (design D1): read within `TEMPLATE_BOUNDS`,
/// its one page written out by `page_template`, each image it shows taken in by `prepare_image`
/// (an image whose identity changes refuses the template), and the page kept as the pending
/// template of the editor. No shape and no step is added. A refusal adds nothing.
pub fn take_template(editor: &mut Editor, bytes: &[u8]) -> Result<TakenTemplate, TakeError> {
    let opened =
        board_file::decode_template(bytes, TEMPLATE_BOUNDS).map_err(TakeError::Template)?;
    let page_id = opened.document.pages[0].id.clone();
    let snapshot = board_core::template::page_template(&opened.document, &page_id);
    let mut assets = Vec::new();
    let mut fresh = Vec::new();
    for asset in &snapshot.assets {
        let taken = opened
            .assets
            .get(&asset.id)
            .ok_or(TakeError::BadImage)
            .and_then(|b| prepare_image(editor, b).map_err(|_| TakeError::BadImage));
        match taken {
            Ok(p) if p.asset_id == asset.id => {
                if p.fresh {
                    fresh.push(p.asset_id.clone());
                }
                assets.push(p.asset_id);
            }
            other => {
                if let Ok(p) = other
                    && p.fresh
                {
                    editor.discard_asset(&p.asset_id);
                }
                for id in &fresh {
                    editor.discard_asset(id);
                }
                return Err(TakeError::BadImage);
            }
        }
    }
    let page = snapshot.pages[0].name.clone();
    editor.take_template_page(opened.document);
    Ok(TakenTemplate {
        assets,
        fresh,
        page,
    })
}

/// Drops the pending template and the assets `fresh` it added that no shape uses (design D1).
pub fn discard_taken_template(editor: &mut Editor, fresh: &[String]) {
    editor.discard_template_page();
    for id in fresh {
        editor.discard_asset(id);
    }
}
