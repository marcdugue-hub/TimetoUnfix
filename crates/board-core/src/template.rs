//! The snapshot of a page as a personal template (change `personal-page-templates`, design D8).

use board_model::{Document, PageId};

/// The one-page document of the page `page` of `doc` (design D8).
pub fn page_template(_doc: &Document, _page: &PageId) -> Document {
    todo!()
}
