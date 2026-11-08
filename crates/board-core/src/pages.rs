//! The pages of a document (spec `pages`, change `pages-model`): the rule of the names, and the
//! operations of the editor on the pages (`editor_pages.rs`).

use board_model::default_page_name;

/// The longest name a page keeps, in characters (Unicode scalar values, not bytes).
pub const MAX_PAGE_NAME: usize = 80;

/// The name a page takes for `raw` at `position` (1 for the first page) (spec `pages`, "A page
/// name is free text with a default", design D6): trimmed of the spaces at both ends, cut at 80
/// characters, and the default "Page N" when nothing is left.
pub fn clean_page_name(raw: &str, position: usize) -> String {
    let name: String = raw.trim().chars().take(MAX_PAGE_NAME).collect();
    if name.is_empty() {
        default_page_name(position)
    } else {
        name
    }
}
