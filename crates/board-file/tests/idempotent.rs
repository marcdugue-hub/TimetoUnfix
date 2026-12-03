//! `online-images`, design D1: the pipeline is idempotent, so the server that prepares the bytes a
//! page already prepared stores the same bytes under the same id.

use board_file::image::prepare;

const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
    let mut out = (data.len() as u32).to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(data);
    out.extend_from_slice(&[1, 2, 3, 4]);
    out
}

fn png() -> Vec<u8> {
    let mut out = PNG_SIGNATURE.to_vec();
    let mut d = 200u32.to_be_bytes().to_vec();
    d.extend_from_slice(&100u32.to_be_bytes());
    d.extend_from_slice(&[8, 2, 0, 0, 0]);
    out.extend(chunk(b"IHDR", &d));
    out.extend(chunk(b"tEXt", b"Author\0someone"));
    out.extend(chunk(b"eXIf", b"MM\0*"));
    out.extend(chunk(b"tIME", &[7, 234, 1, 2, 3, 4, 5]));
    out.extend(chunk(b"IDAT", &[9, 8, 7, 6, 5]));
    out.extend(chunk(b"IEND", &[]));
    out
}

fn segment(marker: u8, payload: &[u8]) -> Vec<u8> {
    let mut out = vec![0xff, marker];
    out.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
    out.extend_from_slice(payload);
    out
}

fn jpeg() -> Vec<u8> {
    let mut out = vec![0xff, 0xd8];
    out.extend(segment(0xe0, b"JFIF\0\x01\x01\0\0\x01\0\x01\0\0"));
    out.extend(segment(0xe1, b"Exif\0\0MM\0*\0\0\0\x08"));
    out.extend(segment(0xdb, &[0; 65]));
    out.extend(segment(0xc0, &[8, 0, 200, 1, 44, 1, 1, 0x11, 0]));
    out.extend(segment(0xc4, &[0; 17]));
    out.extend(segment(0xda, &[1, 1, 0, 0, 63, 0]));
    out.extend_from_slice(&[0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]);
    out.extend_from_slice(&[0xff, 0xd9]);
    out
}

fn svg() -> Vec<u8> {
    br##"<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="120" height="80"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs><script>alert(1)</script><rect width="10" height="10" fill="url(#g)" onload="x()"/><use xlink:href="#g"/><text x="1" y="2">a &lt; b &amp; &quot;c&quot; &#233;</text></svg>"##
        .to_vec()
}

fn assert_idempotent(name: &str, file: &[u8]) {
    let once = prepare(file).unwrap_or_else(|e| panic!("{name}: refused {e:?}"));
    let twice =
        prepare(&once.bytes).unwrap_or_else(|e| panic!("{name}: prepared bytes refused {e:?}"));
    assert_eq!(once, twice, "{name}: the bytes changed when prepared again");
}

#[test]
fn the_server_checks_every_uploaded_image_by_its_content_a_prepared_image_uploaded_again_keeps_its_id()
 {
    assert_idempotent("png", &png());
    assert_idempotent("jpeg", &jpeg());
    assert_idempotent("svg", &svg());
}
