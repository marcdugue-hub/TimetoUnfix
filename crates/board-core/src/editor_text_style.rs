//! The font, the text colour and the vertical alignment of a shape, core side (spec `text-style`,
//! design D2): one history entry each, no rule naming a key or a colour. The core holds strings: the page draws them and
//! knows the catalogue. The choice is accepted while a text is open, so that a press in the text
//! toolbar shows at once; the session's own entry is recorded later by `commit_text`.

use board_model::{ShapeId, VerticalAlign, definition};

use super::Editor;
use super::text_edit::{exact_text, one_line, text_grows};
use crate::document_colors::{ColorField, chosen_hex};
use crate::history::Op;
use crate::textbox;

impl Editor {
    /// Gives the only selected shape whose kind carries text a font (`None` is the system font).
    /// One history entry; nothing for another selection, for a gesture in progress, or when the
    /// shape already has that font. `min_height` is the height the page measured for the new font,
    /// applied by the rule of `commit_text` for a kind whose text grows its shape.
    pub(super) fn set_font(&mut self, font: Option<String>, min_height: f64) {
        let sizes = self.doc.settings.text_sizes;
        self.change_text_style(|after, before| {
            after.font = font.filter(|key| !key.is_empty());
            if min_height.is_finite() && min_height > 0.0 && text_grows(&before.kind) {
                after.h = if exact_text(&before.kind, before.text_fit) {
                    min_height.max(one_line(before, &sizes))
                } else {
                    before.h.max(min_height)
                };
            }
        });
    }

    /// Gives the only selected shape whose kind carries text a text colour (`None` is Automatic,
    /// the colour of the kind). One history entry; nothing for another selection, for a gesture in
    /// progress, or when the shape already has that colour. A colour never changes a height.
    ///
    /// With a `slot` of the document colours (change `document-colors`, design D2) the colour is
    /// the hex of that slot with a reference to it; an empty slot changes nothing. Without one,
    /// the reference of the text colour is removed.
    pub(super) fn set_text_color(&mut self, color: Option<String>, slot: Option<u8>) {
        self.on_selected(|editor, id| editor.text_color_of(id, color, slot));
    }

    /// The rule of the text colour on one shape (change `agent-commands`, design D7): the
    /// operation, or none for a kind with no text, an empty slot or no change.
    pub(super) fn text_color_of(
        &mut self,
        id: &ShapeId,
        color: Option<String>,
        slot: Option<u8>,
    ) -> Option<Op> {
        let color = match slot {
            Some(n) => Some(chosen_hex(&self.doc, n)?),
            None => color.filter(|colour| !colour.is_empty()),
        };
        self.change_text_style_of(id, |after, _| {
            after.text_color = color;
            ColorField::TextColor.set_reference(after, slot);
        })
    }

    /// Gives the only selected shape whose label offers a vertical alignment that alignment (spec
    /// `text-style`, design D2 and D5). The default of the kind removes the choice. One history
    /// entry; nothing for a kind that offers none, a marker, another selection, a gesture in
    /// progress, or the alignment the shape already has. Accepted while a text is open.
    pub(super) fn set_vertical_align(&mut self, value: VerticalAlign) {
        self.change_text_style(|after, before| {
            let Some(spec) = crate::membership::text_spec(before) else {
                return;
            };
            if let Some(field) = textbox::vertical_align_after(&spec, before.vertical_align, value)
            {
                after.vertical_align = field;
            }
        });
    }

    /// The shared rule of the three commands: idle, exactly one selected shape whose definition has a
    /// text part, one `Op::Modify`, and no entry when nothing changed. That last case is what makes
    /// a press on the current value add no step, with no special case.
    fn change_text_style(
        &mut self,
        change: impl FnOnce(&mut board_model::Shape, &board_model::Shape),
    ) {
        self.on_selected(|editor, id| editor.change_text_style_of(id, change));
    }

    /// The change of the text style of one shape whose definition has a text part.
    fn change_text_style_of(
        &mut self,
        id: &ShapeId,
        change: impl FnOnce(&mut board_model::Shape, &board_model::Shape),
    ) -> Option<Op> {
        let before = self.doc.find(id).cloned()?;
        if !definition(&before.kind).is_some_and(|d| d.text.is_some()) {
            return None;
        }
        let mut after = before.clone();
        change(&mut after, &before);
        self.put_shape(before, after)
    }
}
