//! The bounds of an archive before and while it is unpacked (change `online-import-export`, design
//! D1b): the server refuses an archive that lists too many entries or unpacks beyond its limit.

use std::io::{Cursor, Write};

use board_file::{Bounds, OpenError, archive_bounds};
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
