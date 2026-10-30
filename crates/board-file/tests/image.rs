//! `image-import`: preparing a JPEG or a PNG file. Black-box tests of `board_file::image::prepare`
//! on files built in memory: the metadata goes, the pixels stay, a file that is not an image is
//! refused whatever its name.

use board_file::image::{ImageError, MAX_BYTES, prepare};

// ------------------------------------------------------------------ builders

const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
    let mut out = (data.len() as u32).to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(data);
    // The CRC is copied and never checked by the code under test, so a fixed one is enough.
    out.extend_from_slice(&[1, 2, 3, 4]);
    out
}

fn ihdr(w: u32, h: u32) -> Vec<u8> {
    let mut d = w.to_be_bytes().to_vec();
    d.extend_from_slice(&h.to_be_bytes());
    d.extend_from_slice(&[8, 2, 0, 0, 0]);
    chunk(b"IHDR", &d)
}

fn png(extra: &[Vec<u8>]) -> Vec<u8> {
    let mut out = PNG_SIGNATURE.to_vec();
    out.extend(ihdr(200, 100));
    for c in extra {
        out.extend_from_slice(c);
    }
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

const ENTROPY: [u8; 8] = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78];

/// A JPEG of 300 by 200 whose segments are `before` (after the JFIF header) and a scan.
fn jpeg(before: &[Vec<u8>]) -> Vec<u8> {
    let mut out = vec![0xff, 0xd8];
    out.extend(segment(0xe0, b"JFIF\0\x01\x01\0\0\x01\0\x01\0\0"));
    for s in before {
        out.extend_from_slice(s);
    }
    out.extend(segment(0xdb, &[0; 65]));
    // SOF0: precision 8, height 200, width 300, one component.
    out.extend(segment(0xc0, &[8, 0, 200, 1, 44, 1, 1, 0x11, 0]));
    out.extend(segment(0xc4, &[0; 17]));
    out.extend(segment(0xda, &[1, 1, 0, 0, 63, 0]));
    out.extend_from_slice(&ENTROPY);
    out.extend_from_slice(&[0xff, 0xd9]);
    out
}

fn contains(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|w| w == needle)
}

// ----------------------------------------------------------------------- PNG

#[test]
fn a_png_without_metadata_is_stored_byte_for_byte() {
    let file = png(&[]);
    let p = prepare(&file).unwrap();
    assert_eq!(p.bytes, file);
    assert_eq!(p.mime, "image/png");
    assert_eq!((p.width, p.height), (200.0, 100.0));
}

#[test]
fn the_text_chunks_of_a_png_are_dropped_and_the_others_kept() {
    let kept = [
        chunk(b"iCCP", b"profile"),
        chunk(b"gAMA", &[0, 1, 2, 3]),
        chunk(b"pHYs", &[0; 9]),
        chunk(b"tRNS", &[0; 3]),
    ];
    let mut extra = vec![
        chunk(b"tEXt", b"Author\0Ada Lovelace"),
        chunk(b"zTXt", b"k\0\0zz"),
        chunk(b"iTXt", b"k\0\0\0\0\0v"),
        chunk(b"eXIf", b"GPS 48.85 2.35"),
        chunk(b"tIME", &[7, 234, 3, 1, 2, 3, 4]),
    ];
    extra.extend(kept.iter().cloned());
    let p = prepare(&png(&extra)).unwrap();
    // The stored file is the file without the five chunks.
    assert_eq!(p.bytes, png(&kept));
    for needle in [
        &b"Ada"[..],
        b"GPS",
        b"tEXt",
        b"eXIf",
        b"tIME",
        b"zTXt",
        b"iTXt",
    ] {
        assert!(!contains(&p.bytes, needle), "{needle:?}");
    }
    assert!(contains(&p.bytes, b"iCCP") && contains(&p.bytes, b"IDAT"));
}

#[test]
fn bytes_after_the_end_of_a_png_are_dropped() {
    let mut file = png(&[]);
    file.extend_from_slice(b"hidden payload");
    assert_eq!(prepare(&file).unwrap().bytes, png(&[]));
}

#[test]
fn a_truncated_or_malformed_png_is_unsupported() {
    let file = png(&[]);
    for len in [0, 7, 8, 20, 33, file.len() - 1] {
        assert_eq!(
            prepare(&file[..len]).unwrap_err(),
            ImageError::Unsupported,
            "cut at {len}"
        );
    }
    // The first chunk must be the header, with 13 bytes and a size.
    let mut no_header = PNG_SIGNATURE.to_vec();
    no_header.extend(chunk(b"IDAT", &[1]));
    no_header.extend(chunk(b"IEND", &[]));
    assert_eq!(prepare(&no_header), Err(ImageError::Unsupported));
    let mut zero = PNG_SIGNATURE.to_vec();
    zero.extend(ihdr(0, 100));
    zero.extend(chunk(b"IDAT", &[1]));
    zero.extend(chunk(b"IEND", &[]));
    assert_eq!(prepare(&zero), Err(ImageError::Unsupported));
}

// ---------------------------------------------------------------------- JPEG

#[test]
fn a_jpeg_without_metadata_is_stored_byte_for_byte() {
    let file = jpeg(&[]);
    let p = prepare(&file).unwrap();
    assert_eq!(p.bytes, file);
    assert_eq!(p.mime, "image/jpeg");
    assert_eq!((p.width, p.height), (300.0, 200.0));
}

#[test]
fn the_exif_and_the_comment_of_a_jpeg_are_gone_and_the_scan_is_identical() {
    let exif = segment(0xe1, b"Exif\0\0GPS 48.85 2.35 Ada");
    let comment = segment(0xfe, b"shot in Paris");
    let p = prepare(&jpeg(&[exif, comment])).unwrap();
    assert_eq!(p.bytes, jpeg(&[]));
    assert!(!contains(&p.bytes, b"GPS") && !contains(&p.bytes, b"Paris"));
    assert!(!contains(&p.bytes, b"Exif"));
    // The compressed picture data are those of the file.
    assert!(contains(&p.bytes, &ENTROPY));
}

#[test]
fn the_other_application_segments_of_a_jpeg_are_dropped() {
    let xmp = segment(0xe1, b"http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>");
    let iptc = segment(0xed, b"Photoshop 3.0\0author");
    let flashpix = segment(0xe2, b"FPXR\0data");
    let thumb = segment(0xe0, b"JFXX\0\x10thumbnail");
    let p = prepare(&jpeg(&[xmp, iptc, flashpix, thumb])).unwrap();
    assert_eq!(p.bytes, jpeg(&[]));
}

#[test]
fn the_color_profile_and_the_adobe_transform_of_a_jpeg_are_kept() {
    let icc = segment(0xe2, b"ICC_PROFILE\0\x01\x01profile bytes");
    let adobe = segment(0xee, b"Adobe\0\x64\0\0\0\0\x01");
    let exif = segment(0xe1, b"Exif\0\0GPS");
    let kept = [icc, adobe];
    let mut with_exif = vec![exif.clone()];
    with_exif.extend(kept.iter().cloned());
    let p = prepare(&jpeg(&with_exif)).unwrap();
    assert_eq!(p.bytes, jpeg(&kept));
    assert!(contains(&p.bytes, b"ICC_PROFILE") && contains(&p.bytes, b"Adobe"));
    assert!(!contains(&p.bytes, b"GPS"));
}

#[test]
fn the_same_jpeg_with_and_without_exif_gives_the_same_bytes() {
    let exif = segment(0xe1, b"Exif\0\0GPS");
    assert_eq!(
        prepare(&jpeg(&[exif])).unwrap().bytes,
        prepare(&jpeg(&[])).unwrap().bytes
    );
}

#[test]
fn a_progressive_jpeg_with_several_scans_keeps_every_scan() {
    let mut file = vec![0xff, 0xd8];
    file.extend(segment(0xc2, &[8, 0, 20, 0, 30, 1, 1, 0x11, 0]));
    file.extend(segment(0xda, &[1, 1, 0, 0, 0, 0]));
    file.extend_from_slice(&[0xaa, 0xff, 0x00, 0xbb]);
    file.extend(segment(0xe1, b"Exif\0\0between scans"));
    file.extend(segment(0xda, &[1, 1, 0, 1, 63, 0]));
    file.extend_from_slice(&[0xcc, 0xdd]);
    file.extend_from_slice(&[0xff, 0xd9]);
    let p = prepare(&file).unwrap();
    assert!(!contains(&p.bytes, b"between scans"));
    assert!(contains(&p.bytes, &[0xaa, 0xff, 0x00, 0xbb]) && contains(&p.bytes, &[0xcc, 0xdd]));
    assert_eq!((p.width, p.height), (30.0, 20.0));
}

#[test]
fn bytes_after_the_end_of_a_jpeg_are_dropped() {
    let mut file = jpeg(&[]);
    file.extend_from_slice(b"hidden payload");
    assert_eq!(prepare(&file).unwrap().bytes, jpeg(&[]));
}

#[test]
fn a_truncated_or_malformed_jpeg_is_unsupported() {
    let file = jpeg(&[]);
    for len in [2, 3, 10, 40, file.len() - 2, file.len() - 1] {
        assert_eq!(
            prepare(&file[..len]).unwrap_err(),
            ImageError::Unsupported,
            "cut at {len}"
        );
    }
    // No frame header before the end.
    let mut no_frame = vec![0xff, 0xd8];
    no_frame.extend(segment(0xda, &[1, 1, 0, 0, 63, 0]));
    no_frame.extend_from_slice(&[1, 2, 0xff, 0xd9]);
    assert_eq!(prepare(&no_frame), Err(ImageError::Unsupported));
}

// -------------------------------------------------------------------- refusal

#[test]
fn a_file_over_the_limit_is_too_large_before_any_parsing() {
    assert_eq!(MAX_BYTES, 20_971_520);
    // Not even a PNG: the size is checked first.
    let big = vec![0u8; MAX_BYTES + 1];
    assert_eq!(prepare(&big), Err(ImageError::TooLarge));
    let mut big_png = PNG_SIGNATURE.to_vec();
    big_png.resize(MAX_BYTES + 1, 0);
    assert_eq!(prepare(&big_png), Err(ImageError::TooLarge));
}

#[test]
fn a_file_of_exactly_the_limit_is_not_refused_for_its_size() {
    let mut file = PNG_SIGNATURE.to_vec();
    file.resize(MAX_BYTES, 0);
    assert_eq!(prepare(&file), Err(ImageError::Unsupported));
}

#[test]
fn a_text_file_a_gif_and_an_empty_file_are_unsupported() {
    assert_eq!(prepare(b"just some notes"), Err(ImageError::Unsupported));
    assert_eq!(
        prepare(b"GIF89a\x01\0\x01\0\x80\0\0"),
        Err(ImageError::Unsupported)
    );
    assert_eq!(prepare(b""), Err(ImageError::Unsupported));
    assert_eq!(prepare(b"RIFF....WEBPVP8 "), Err(ImageError::Unsupported));
}

#[test]
fn the_content_decides_the_media_type() {
    // The function takes bytes and no name: a JPEG is a JPEG whatever it was called.
    assert_eq!(prepare(&jpeg(&[])).unwrap().mime, "image/jpeg");
    assert_eq!(prepare(&png(&[])).unwrap().mime, "image/png");
}
