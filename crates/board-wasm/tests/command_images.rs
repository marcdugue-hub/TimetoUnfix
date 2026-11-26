//! Images created by a command from their bytes (change `agent-commands-board`, spec
//! `agent-commands`, "An image is created from its bytes"): the channel takes the bytes in through
//! the pipeline of `image-import` (`prepare_command_images`) before the core applies the command.

use board_core::Editor;
use board_core::commands::{Command, CommandOutcome, ErrorCode};
use board_wasm::file::{prepare_command_images, prepare_image};

/// A PNG of `w` by `h` pixels, as the reader of `image-import` takes it (the CRCs are not read).
fn png(w: u32, h: u32) -> Vec<u8> {
    fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut out = u32::try_from(data.len()).unwrap().to_be_bytes().to_vec();
        out.extend_from_slice(kind);
        out.extend_from_slice(data);
        out.extend_from_slice(&[1, 2, 3, 4]);
        out
    }
    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = w.to_be_bytes().to_vec();
    ihdr.extend_from_slice(&h.to_be_bytes());
    ihdr.extend_from_slice(&[8, 2, 0, 0, 0]);
    out.extend(chunk(b"IHDR", &ihdr));
    out.extend(chunk(b"IDAT", &[9, 8, 7, 6, 5]));
    out.extend(chunk(b"IEND", &[]));
    out
}

/// Standard base64 with padding.
fn base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for group in bytes.chunks(3) {
        let n = group
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, b)| n | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= group.len() {
                out.push(ALPHABET[((n >> (18 - 6 * i)) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

fn image_command(data: &str) -> Command {
    let json = serde_json::json!({
        "op": "create",
        "kind": "image",
        "image": {"name": "logo.png", "data": data}
    });
    serde_json::from_value(json).expect("a command")
}

/// The error of a refused preparation.
fn refused(outcome: CommandOutcome) -> board_core::commands::CommandError {
    assert!(!outcome.ok, "{outcome:?}");
    outcome.error.expect("an error")
}

/// An image is created from its bytes › An image is created from base64
#[test]
fn an_image_is_created_from_base64() {
    let bytes = png(4, 2);
    let mut imported = Editor::new();
    let expected = prepare_image(&mut imported, &bytes).expect("an image");
    let mut e = Editor::new();
    let mut command = image_command(&base64(&bytes));
    let fresh = prepare_command_images(&mut e, &mut command).expect("taken in");
    assert_eq!(fresh, vec![expected.asset_id.clone()]);
    assert!(
        e.asset(&expected.asset_id).is_some(),
        "the session holds the asset"
    );
    let o = e.apply_command(command);
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 1);
    let s = e.document().find(&o.created[0]).expect("the image").clone();
    assert_eq!(s.kind.as_str(), "image");
    assert_eq!(s.asset.as_deref(), Some(expected.asset_id.as_str()));
    assert_eq!((s.w, s.h), (expected.width, expected.height));
}

/// An image is created from its bytes › An image that is not an image is refused
#[test]
fn an_image_that_is_not_an_image_is_refused() {
    let mut e = Editor::new();
    let mut command = image_command(&base64(b"just some notes"));
    let error = refused(prepare_command_images(&mut e, &mut command).expect_err("refused"));
    assert_eq!(error.code, ErrorCode::InvalidImage);
    assert_eq!(error.pointer, "/image/data");
    assert!(error.message.contains("logo.png"), "{}", error.message);
    assert!(e.document().shapes.is_empty());
    assert!(
        e.asset(&board_file::asset_id(b"just some notes")).is_none(),
        "no asset"
    );
}

/// An image is created from its bytes › Data that is not base64 is refused
#[test]
fn data_that_is_not_base64_is_refused() {
    let mut e = Editor::new();
    let mut command = image_command("%%%");
    let error = refused(prepare_command_images(&mut e, &mut command).expect_err("refused"));
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/image/data");
}
