//! Spec `pages`, requirement "A page name is free text with a default" (change `pages-model`,
//! design D6): the pure rule that cleans a name.

use board_core::pages::clean_page_name;

/// A page name is free text with a default › A name is trimmed.
#[test]
fn a_name_is_trimmed() {
    assert_eq!(clean_page_name("  Target  ", 1), "Target");
    assert_eq!(clean_page_name("\tTarget\n", 1), "Target");
}

/// A page name is free text with a default › A long name is cut at 80 characters.
#[test]
fn a_long_name_is_cut_at_80_characters() {
    let long: String = "abcdefghij".repeat(10);
    assert_eq!(long.chars().count(), 100);
    assert_eq!(clean_page_name(&long, 1), long[..80]);
}

/// A page name is free text with a default › An empty name gives the default.
#[test]
fn an_empty_name_gives_the_default() {
    assert_eq!(clean_page_name("", 3), "Page 3");
}

/// A page name is free text with a default › A name of spaces gives the default.
#[test]
fn a_name_of_spaces_gives_the_default() {
    assert_eq!(clean_page_name("   ", 1), "Page 1");
}

/// A page name is free text with a default › Characters are counted, not bytes.
#[test]
fn characters_are_counted_not_bytes() {
    let accented = "é".repeat(80);
    assert_eq!(accented.len(), 160);
    assert_eq!(clean_page_name(&accented, 1), accented);
    let longer = "é".repeat(90);
    assert_eq!(clean_page_name(&longer, 1), accented);
}

/// A page name is free text with a default › Two pages may share a name.
#[test]
fn two_pages_may_share_a_name() {
    assert_eq!(clean_page_name(" Target", 2), "Target");
    assert_eq!(clean_page_name("Target ", 3), "Target");
}
