//! The bounds of an archive before and while it is unpacked (change `online-import-export`, design
//! D1b): the server refuses an archive that lists too many entries or unpacks beyond its limit.

use std::io::{Cursor, Write};

use std::collections::BTreeMap;

use board_file::{Bounds, OpenError, UnpackError, archive_bounds, decode, decode_bounded, encode};
use board_model::Document;

const NOW: &str = "2026-12-06T10:00:00Z";
use zip::ZipWriter;
use zip::write::SimpleFileOptions;

/// An archive of the entries `entries`, deflated.
fn archive(entries: &[(&str, Vec<u8>)]) -> Vec<u8> {
    let mut writer = ZipWriter::new(Cursor::new(Vec::new()));
    for (name, bytes) in entries {
        writer
            .start_file(*name, SimpleFileOptions::default())
            .expect("an entry");
        writer.write_all(bytes).expect("the entry's bytes");
    }
    writer.finish().expect("an archive").into_inner()
}

/// An owner imports a .ttufx file as a new board › The server refuses an archive that unpacks beyond its limits
/// (the codec's part: the entries and their declared sizes, read from the central directory)
#[test]
fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_an_archive_that_unpacks_beyond_its_limits_archive_bounds()
 {
    let entries: Vec<(String, Vec<u8>)> = (0..60)
        .map(|i| (format!("junk/{i}.txt"), vec![b'x'; 1000]))
        .collect();
    let named: Vec<(&str, Vec<u8>)> = entries
        .iter()
        .map(|(n, b)| (n.as_str(), b.clone()))
        .collect();
    assert_eq!(
        archive_bounds(&archive(&named)),
        Ok(Bounds {
            entries: 60,
            unpacked: 60_000
        })
    );
    assert_eq!(
        archive_bounds(b"not an archive"),
        Err(OpenError::InvalidFile)
    );
}

/// A valid file whose `document.json` is padded with spaces to `size` bytes.
fn padded_file(size: usize) -> Vec<u8> {
    let file = encode(&Document::default(), &BTreeMap::new(), NOW, "0.0.0-test").expect("a file");
    let entries = zip_entries(&file);
    let named: Vec<(&str, Vec<u8>)> = entries
        .iter()
        .map(|(name, bytes)| {
            let mut bytes = bytes.clone();
            if name == "document.json" {
                bytes.resize(size, b' ');
            }
            (name.as_str(), bytes)
        })
        .collect();
    archive(&named)
}

/// An owner imports a .ttufx file as a new board › The server refuses an archive that unpacks beyond its limits
/// (the codec's part: the bytes actually inflated are counted and stopped at the limit)
#[test]
fn an_owner_imports_a_ttufx_file_as_a_new_board_the_server_refuses_an_archive_that_unpacks_beyond_its_limits_decode_bounded()
 {
    let file = padded_file(2_000_000);
    assert_eq!(
        decode_bounded(&file, 1_000_000).map(|_| ()),
        Err(UnpackError::TooLarge)
    );
    let within = decode_bounded(&file, 3_000_000).expect("within the limit");
    assert_eq!(Ok(within), decode(&file));
    assert_eq!(
        decode_bounded(b"not an archive", 1_000_000).map(|_| ()),
        Err(UnpackError::Open(OpenError::InvalidFile))
    );
}

fn zip_entries(file: &[u8]) -> BTreeMap<String, Vec<u8>> {
    use std::io::Read;
    let mut archive = zip::ZipArchive::new(Cursor::new(file)).expect("an archive");
    (0..archive.len())
        .map(|i| {
            let mut entry = archive.by_index(i).expect("an entry");
            let mut bytes = Vec::new();
            entry.read_to_end(&mut bytes).expect("the bytes");
            (entry.name().expect("a name").to_string(), bytes)
        })
        .collect()
}
