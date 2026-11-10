//! The label of a connector, core side (spec `connectors`, change `connector-label`): the field of
//! the label, from the extent the page measured and the point of its fraction on the route, and its
//! hit test (design D4).

use board_model::Shape;

use super::Editor;
use crate::connectors::point_at;
use crate::geometry::Pt;

/// The field of a label: its centre on the route and its measured size, in document units.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct Field {
    pub centre: Pt,
    pub w: f64,
    pub h: f64,
}

impl Field {
    fn contains(&self, p: Pt) -> bool {
        (p.x - self.centre.x).abs() <= self.w / 2.0 && (p.y - self.centre.y).abs() <= self.h / 2.0
    }
}

impl Editor {
    /// The field of the label of a connector, once the page has measured its text: the rectangle
    /// of the extent centred on the point of its fraction on the route. Session state, never in
    /// the document.
    pub(super) fn label_field(&self, s: &Shape) -> Option<Field> {
        let c = s.connector.as_ref()?;
        let (w, h) = self.extent_of(s)?;
        Some(Field {
            centre: point_at(c.route, &c.points, c.label_at()),
            w,
            h,
        })
    }

    /// True when `p` lies on the field of the label of `s`.
    pub(super) fn label_hit(&self, s: &Shape, p: Pt) -> bool {
        self.label_field(s).is_some_and(|f| f.contains(p))
    }
}
