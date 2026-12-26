//! Selecting by region: a rectangle, or a lasso with Control held at the press (board-interaction,
//! design D1). One gesture and one region test serve both; the selection is recomputed at each
//! move and nothing in the document ever changes, so no step is recorded.

use board_model::{HitArea, Primitive, ShapeId, definition};

use super::{
    BrushKind, Brushing, DRAG_DISTANCE, Editor, Gesture, Pointing, painted_disc, shape_polygon,
};
use crate::brush::{Path, Region};
use crate::delta::Brush;
use crate::geometry::{Pt, pt};
use crate::groups;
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
        // A shape of a group is taken as its whole outermost group (`groups`, design D2): the
        // touched shapes are expanded to units, deduplicated, and the units are read from the top
        // edge then from the left edge of their box, so that the first selected unit (the
        // reference of the composition palette) is the top-left-most one, mid-gesture as after
        // the release (selection-composition D1).
        let mut units: Vec<(groups::Unit, (f64, f64, f64, f64))> = Vec::new();
        for id in self.touched_by(&b.region()) {
            let unit = groups::unit_of_outermost(&self.doc, &id);
            if units.iter().any(|(seen, _)| seen == &unit) {
                continue;
            }
            if let Some(bounds) = groups::unit_bounds(&self.doc, &unit) {
                units.push((unit, bounds));
            }
        }
        units.sort_by(|a, b| {
            let key = |u: &(groups::Unit, (f64, f64, f64, f64))| (u.1.1, u.1.0);
            let (a, b) = (key(a), key(b));
            a.0.total_cmp(&b.0).then(a.1.total_cmp(&b.1))
        });
        let mut selection = if b.shift {
            b.before.clone()
        } else {
            Vec::new()
        };
        for (unit, _) in units {
            for id in groups::ids_of(&self.doc, &unit) {
                if !selection.contains(&id) {
                    selection.push(id);
                }
            }
        }
        self.selection = selection;
    }

    /// The shapes a region touches, in paint order. A Base and a free shape with no fill are
    /// touched by their outline, any other shape by its surface.
    fn touched_by(&self, region: &Region) -> Vec<ShapeId> {
        self.doc
            .shapes
            .iter()
            .filter(|s| {
                let poly = shape_polygon(s);
                if let Some(def) = definition(&s.kind)
                    && let Primitive::RingWithDisc { inner_ratio } = def.primitive
                {
                    return region.touches_outline(&poly)
                        || painted_disc(s, inner_ratio)
                            .is_some_and(|disc| region.touches_surface(&disc));
                }
                // A free shape with no fill is touched by its outline, as a Base (design D5).
                if super::shape_style::transparent_width(s).is_some() {
                    return region.touches_outline(&poly);
                }
                match role_of(s).hit {
                    HitArea::Outline => region.touches_outline(&poly),
                    HitArea::Surface => region.touches_surface(&poly),
                    // A frame is touched by its line, as a Base by its outline, or by its name: a
                    // region inside it leaves it out (frames, design D4).
                    HitArea::Band => {
                        region.touches_outline(&poly)
                            || self
                                .frame_name_box(s)
                                .is_some_and(|b| region.touches_surface(&b))
                    }
                    // A connector is taken when the region holds both ends of its route, never by
                    // a region that only crosses its line (connectors-model, design D8).
                    HitArea::Line => s.connector.as_ref().is_some_and(|c| {
                        match (c.points.first(), c.points.last()) {
                            (Some(a), Some(b)) => {
                                region.holds(pt(a[0], a[1])) && region.holds(pt(b[0], b[1]))
                            }
                            _ => false,
                        }
                    }),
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
                additive: b.shift,
                tip: b.tip,
            },
            None => Brush::Rect {
                x: b.origin.x.min(b.tip.x),
                y: b.origin.y.min(b.tip.y),
                w: (b.tip.x - b.origin.x).abs(),
                h: (b.tip.y - b.origin.y).abs(),
                additive: b.shift,
                tip: b.tip,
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
