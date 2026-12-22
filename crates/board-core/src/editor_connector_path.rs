//! Editing the path of a curve connector (spec `connectors`, change `edit-bezier-connectors`):
//! the path handles of the only selected curve (design D4).

use board_model::Route;

use super::{Editor, Gesture};
use crate::delta::{PathControl, PathHandles, PathKnot};

impl Editor {
    /// The path handles of the only selected curve connector (design D4): when no gesture runs, no
    /// tool is armed, no text is open, and the connector is a curve, unlocked and held by no other
    /// participant. Its interior knots are the points of index 3, 6, ...; the control handle of
    /// index `i` belongs to the knot or the end next to it.
    pub(super) fn path_handles(&self) -> Option<PathHandles> {
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() || self.editing.is_some() {
            return None;
        }
        let [id] = self.selection.as_slice() else {
            return None;
        };
        let s = self
            .doc
            .find(id)
            .filter(|s| !s.locked && !self.is_held(id))?;
        let c = s.connector.as_ref().filter(|c| c.route == Route::Curve)?;
        let p = &c.points;
        if p.len() < 4 || (p.len() - 1) % 3 != 0 {
            return None;
        }
        let last = p.len() - 1;
        let knots = (3..last)
            .step_by(3)
            .map(|index| PathKnot {
                index,
                x: p[index][0],
                y: p[index][1],
            })
            .collect();
        let controls = (1..last)
            .filter(|i| i % 3 != 0)
            .map(|index| {
                let knot = if index % 3 == 1 { index - 1 } else { index + 1 };
                PathControl {
                    index,
                    x: p[index][0],
                    y: p[index][1],
                    knot_x: p[knot][0],
                    knot_y: p[knot][1],
                }
            })
            .collect();
        Some(PathHandles {
            id: s.id.clone(),
            knots,
            controls,
        })
    }
}
