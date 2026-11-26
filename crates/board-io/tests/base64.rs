//! The base64 encoder of the command line (change `agent-cli`, design D7): an image read from a
//! path is encoded, then taken in by the shared decoder of `prepare_command_images`, so a path and
//! its base64 give the same asset.

use board_core::Editor;
use board_core::commands::{Command, CommandOutcome, ErrorCode};
use board_io::{encode_base64, prepare_command_images, prepare_image};

fn image_command(data: &str) -> Command {
    serde_json::from_value(serde_json::json!({
        "op": "create",
        "kind": "image",
        "image": {"name": "logo.png", "data": data}
    }))
    .expect("a command")
}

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

/// Apply takes an image by its path or by its bytes: the encoder writes standard base64 with
/// padding (the vectors of RFC 4648), which the shared decoder reads back.
#[test]
fn the_encoder_writes_standard_base64_that_the_shared_decoder_reads() {
    for (bytes, text) in [
        (&b""[..], ""),
        (b"f", "Zg=="),
        (b"fo", "Zm8="),
        (b"foo", "Zm9v"),
        (b"foob", "Zm9vYg=="),
        (b"fooba", "Zm9vYmE="),
        (&[0xfb, 0xff, 0xbf][..], "+/+/"),
    ] {
        assert_eq!(encode_base64(bytes), text, "{bytes:?}");
        if bytes.is_empty() {
            continue;
        }
        // Decoded, then refused as an image: the data was base64.
        let mut e = Editor::new();
        let mut command = image_command(&encode_base64(bytes));
        let outcome: CommandOutcome =
            prepare_command_images(&mut e, &mut command).expect_err("not an image");
        let error = outcome.error.expect("an error");
        assert_eq!(error.code, ErrorCode::InvalidImage, "{bytes:?}: {error:?}");
    }
}

/// Apply takes an image by its path or by its bytes: the base64 of an image gives the asset of
/// its bytes.
#[test]
fn the_base64_of_an_image_gives_the_asset_of_its_bytes() {
    let bytes = png(4, 2);
    let expected = prepare_image(&mut Editor::new(), &bytes).expect("an image");
    let mut e = Editor::new();
    let mut command = image_command(&encode_base64(&bytes));
    let fresh = prepare_command_images(&mut e, &mut command).expect("taken in");
    assert_eq!(fresh, vec![expected.asset_id.clone()]);
    let Command::Create(spec) = command else {
        panic!("a create")
    };
    let picture = spec.picture.expect("a picture");
    assert_eq!(picture.asset, expected.asset_id);
    assert_eq!((picture.w, picture.h), (expected.width, expected.height));
}
