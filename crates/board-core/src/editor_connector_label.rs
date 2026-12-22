//! The label of a connector, core side (spec `connectors`, change `connector-label`): the field of
//! the label, from the extent the page measured and the point of its fraction on the route, and its
//! hit test (design D4), and the gesture that slides it along the route (design D5).

use board_model::{Shape, ShapeId};

use super::{Editor, Gesture, Pointing, Toggle};
use crate::connectors::{fraction_of, point_at};
use crate::geometry::{Pt, pt};
use crate::groups;
use crate::history::Entry;
use crate::input::Mods;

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

/// A press on the label of a connector (design D5): under the threshold its release is the click
/// it holds; past it, the label slides along the route and only its fraction changes.
#[derive(Debug)]
pub(super) struct SlideLabel {
    id: ShapeId,
    /// The connector at the press, which Escape gives back and the step starts from.
    snapshot: Shape,
    /// The centre of the field at the press.
    centre: Pt,
    press_doc: Pt,
    press_screen: Pt,
    started: bool,
    /// The click the press is when it is released under the threshold.
    click: Pointing,
}

impl Editor {
    /// Starts the press on the label of the connector `id` when `press` lies on its field.
    pub(super) fn press_on_label(
        &mut self,
        id: &ShapeId,
        screen: Pt,
        press: Pt,
        mods: Mods,
        t: f64,
    ) -> bool {
        let Some(s) = self.doc.find(id) else {
            return false;
        };
        let Some(field) = self.label_field(s).filter(|f| f.contains(press)) else {
            return false;
        };
        let snapshot = s.clone();
        let before = self.selection.clone();
        // The click of the press, with the rules of a click on the connector: Shift toggles its
        // unit at the release, a plain press selects it now unless it is selected already.
        let toggle = mods.shift.then(|| {
            let shapes = groups::ids_of(&self.doc, &groups::unit_of_outermost(&self.doc, id));
            let remove = shapes.iter().all(|s| self.selection.contains(s));
            Toggle { shapes, remove }
        });
        let descend = !mods.shift && self.selection.contains(id);
        if !mods.shift && !descend {
            self.selection = self.unit_selection(id);
        }
        self.gesture = Gesture::SlideLabel(SlideLabel {
            id: id.clone(),
            snapshot,
            centre: field.centre,
            press_doc: press,
            press_screen: screen,
            started: false,
            click: Pointing {
                target: Some(id.clone()),
                press_screen: screen,
                press_doc: press,
                press_t: t,
                shift: mods.shift,
                toggle,
                duplicate: None,
                descend,
                forced: None,
                before,
                inside_text_box: false,
                selects_text_box: false,
                insert_knot: false,
            },
        });
        true
    }

    /// A move of the press on a label: past the threshold, the connector is selected if it was
    /// not, and the label takes the fraction of the nearest point of the route to the centre it
    /// had at the press moved by the offset of the pointer.
    pub(super) fn slide_move(&mut self, g: &mut SlideLabel, screen: Pt) {
        if !g.started {
            if !Self::past_threshold(g.press_screen, screen) {
                return;
            }
            g.started = true;
            if !self.selection.contains(&g.id) {
                self.selection = self.unit_selection(&g.id);
            }
        }
        let pointer = self.screen_to_doc(screen);
        let wanted = pt(
            g.centre.x + pointer.x - g.press_doc.x,
            g.centre.y + pointer.y - g.press_doc.y,
        );
        let Some(c) = self.doc.find_mut(&g.id).and_then(|s| s.connector.as_mut()) else {
            return;
        };
        let t = fraction_of(c.route, &c.points, wanted);
        // The default is stored as no field (design D2).
        let label_at = (t != 0.5).then_some(t);
        if c.label_at != label_at {
            c.label_at = label_at;
            self.dirty.insert(g.id.clone());
        }
    }

    /// The release of a press on a label: the click it is under the threshold, else one history
    /// entry, or none when the fraction is the one of the press.
    pub(super) fn finish_slide(&mut self, g: SlideLabel) {
        if !g.started {
            self.finish_pointing(g.click);
            return;
        }
        let entry = Entry::between(&[g.snapshot], &self.doc);
        self.record_step(entry);
    }

    /// Escape during the press on a label: the connector gets its fraction back, with no step.
    pub(super) fn cancel_slide(&mut self, g: &SlideLabel) {
        if let Some(slot) = self.doc.find_mut(&g.id)
            && *slot != g.snapshot
        {
            *slot = g.snapshot.clone();
            self.dirty.insert(g.id.clone());
        }
    }

    /// True while a label slides past the threshold: a running gesture for the page, which hides
    /// the connector style bar and the end handles.
    pub(super) fn sliding_label(&self) -> bool {
        matches!(&self.gesture, Gesture::SlideLabel(g) if g.started)
    }
}
