//! Spec `document-file`, requirement "The text size of an element travels in the file" (change
//! `text-size`, design D1).

use board_model::{Shape, TEXT_SIZE_MAX, TEXT_SIZE_MIN};

fn post_it() -> Shape {
    serde_json::from_str(r#"{"id":"P","kind":"postIt","x":0,"y":0,"w":200,"h":200}"#)
        .expect("a Post-it reads")
}

fn read_size(member: &str) -> Result<Shape, serde_json::Error> {
    serde_json::from_str(&format!(
        r#"{{"id":"P","kind":"postIt","x":0,"y":0,"w":200,"h":200,"fontSize":{member}}}"#
    ))
}

/// The text size of an element travels in the file › An element with no size writes no field.
#[test]
fn an_element_with_no_size_writes_no_field() {
    let shape = post_it();
    assert_eq!(shape.font_size, None);
    let written = serde_json::to_string(&shape).unwrap();
    assert!(!written.contains("fontSize"), "{written}");
}

/// The text size of an element travels in the file › A text size survives a save and an open:
/// the size is written as a whole number.
#[test]
fn a_size_is_written_as_a_whole_number() {
    let mut shape = post_it();
    shape.font_size = Some(24);
    let written = serde_json::to_string(&shape).unwrap();
    assert!(written.contains(r#""fontSize":24"#), "{written}");
    assert!(!written.contains("24.0"), "{written}");
    let back: Shape = serde_json::from_str(&written).unwrap();
    assert_eq!(back.font_size, Some(24));
}

/// The text size of an element travels in the file › A size out of the bounds is brought back on
/// open.
#[test]
fn a_size_out_of_the_bounds_is_brought_back_on_open() {
    assert_eq!(TEXT_SIZE_MIN, 6);
    assert_eq!(TEXT_SIZE_MAX, 200);
    for (member, expected) in [
        ("500", 200),
        ("2", 6),
        ("-4", 6),
        ("12.4", 12),
        ("12.6", 13),
        ("24", 24),
    ] {
        let shape = read_size(member).unwrap_or_else(|e| panic!("{member}: {e}"));
        assert_eq!(shape.font_size, Some(expected), "{member}");
    }
}

/// The text size of an element travels in the file › A size that is not a number is read as none.
#[test]
fn a_size_that_is_not_a_number_is_read_as_none() {
    for member in [r#""big""#, "null", "true", "[24]", "{}"] {
        let shape = read_size(member).unwrap_or_else(|e| panic!("{member}: {e}"));
        assert_eq!(shape.font_size, None, "{member}");
        assert_eq!(shape.w, 200.0, "{member}: the shape still reads");
    }
}

/// The text size of an element travels in the file › An older file opens with no size.
#[test]
fn an_older_file_opens_with_no_size() {
    let shape = post_it();
    assert_eq!(shape.font_size, None);
    let written = serde_json::to_string(&shape).unwrap();
    let back: Shape = serde_json::from_str(&written).unwrap();
    assert_eq!(back, shape);
}
