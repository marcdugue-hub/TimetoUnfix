//! Selecting by region: a rectangle, or a lasso with Control held at the press (board-interaction,
//! design D1). One gesture and one region test serve both; the selection is recomputed at each
//! move and nothing in the document ever changes, so no step is recorded.

use board_model::{Role, ShapeId};

use super::{BrushKind, Brushing, DRAG_DISTANCE, Editor, Gesture, Pointing, shape_polygon};
use crate::brush::{Path, Region};
use crate::delta::Brush;
use crate::geometry::Pt;
use crate::membership::role_of;

/// Screen pixels the pointer must travel before a point is added to the path of a lasso.
const PATH_STEP: f64 = 2.0;

impl Editor {
    /// Turns the press that moved far enough into a brush: a rectangle, or a lasso when Control
    /// was held at the press or forced one (design D2).
    pub(super) fn start_brushing(&self, p: &Pointing) -> Brushing {
        Brushing {
            before: p.before.clone(),
            shift: p.shift,
            origin: p.press_doc,
            tip: p.press_doc,
            path: (p.forced == Some(BrushKind::Lasso)).then(|| Path::start(p.press_doc)),
        }
    }

    /// True when a press that moved from `press` to `screen` is a drag and not a click.
    pub(super) fn past_threshold(press: Pt, screen: Pt) -> bool {
        let (dx, dy) = (screen.x - press.x, screen.y - press.y);
        dx * dx + dy * dy >= DRAG_DISTANCE * DRAG_DISTANCE
    }

    /// Follows the pointer: extends the region and sets the live selection.
    pub(super) fn brush_move(&mut self, b: &mut Brushing, screen: Pt) {
        let at = self.screen_to_doc(screen);
        b.tip = at;
        if let Some(path) = &mut b.path {
            path.push(at, PATH_STEP / self.camera.zoom);
        }
        let mut touched = self.touched_by(&b.region());
        // A brush carries no order: the selection it gives reads from the top edge, then from the
        // left edge, so that the first selected shape (the reference of the composition palette)
        // is the top-left-most one, mid-gesture as after the release (selection-composition D1).
        touched.sort_by(|a, b| {
            let key = |id: &ShapeId| {
                self.doc
                    .find(id)
                    .map_or((f64::MAX, f64::MAX), |s| (s.y, s.x))
            };
            let (a, b) = (key(a), key(b));
            a.0.total_cmp(&b.0).then(a.1.total_cmp(&b.1))
        });
        let mut selection = if b.shift {
            b.before.clone()
        } else {
            Vec::new()
        };
        for id in touched {
            if !selection.contains(&id) {
                selection.push(id);
            }
        }
        self.selection = selection;
    }

    /// The shapes a region touches, in paint order. A Base is touched by its outline, any other
    /// shape by its surface.
    fn touched_by(&self, region: &Region) -> Vec<ShapeId> {
        self.doc
            .shapes
            .iter()
            .filter(|s| {
                let poly = shape_polygon(s);
                match role_of(s) {
                    Role::Container => region.touches_outline(&poly),
                    Role::Member | Role::Free => region.touches_surface(&poly),
                }
            })
            .map(|s| s.id.clone())
            .collect()
    }

    /// Escape: the selection of before the press comes back and the rest of the gesture is ignored.
    pub(super) fn cancel_brushing(&mut self, b: Brushing) {
        self.selection = b.before;
        self.gesture = Gesture::Canceled;
    }

    /// What the page draws for the gesture in progress.
    pub(super) fn brush_view(&self) -> Option<Brush> {
        let Gesture::Brushing(b) = &self.gesture else {
            return None;
        };
        Some(match &b.path {
            Some(path) => Brush::Lasso {
                points: path.region().points().to_vec(),
            },
            None => Brush::Rect {
                x: b.origin.x.min(b.tip.x),
                y: b.origin.y.min(b.tip.y),
                w: (b.tip.x - b.origin.x).abs(),
                h: (b.tip.y - b.origin.y).abs(),
            },
        })
    }
}

impl Brushing {
    fn region(&self) -> Region {
        match &self.path {
            Some(path) => path.region(),
            None => Region::rect(self.origin, self.tip),
        }
    }
}
