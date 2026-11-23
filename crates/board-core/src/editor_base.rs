//! The Base, the Turf and the star toolbars, core side (base-toolbar, spec `shape-toolbar`,
//! `investment-stars`): the kind and the fill of the only selected Base, the type of the only
//! selected Turf, the type of the only selected star, the colour of the only selected Post-it, as
//! one history entry each. No rule reads the fill and no rule names the key: a
//! shape is a Base or a Turf because its definition is of that family, and it takes a fill from its
//! shape because its definition says so, so every type is covered by construction (design D2;
//! palette-reorg, design D5; nested-containment, design D1; postit-colors, design D1 and D2).

use board_model::{Family, FillSource, KindId, Shape, ShapeDef, ShapeId, definition};

use super::{Editor, Gesture};
use crate::delta::BaseMarkerCommand;
use crate::geometry::{CLAMP_TOLERANCE, polygons_overlap};
use crate::history::{Entry, Op};
use crate::membership::{descendants_of, in_footprint, is_marker, settle_mode};

impl Editor {
    /// Changes the kind of the only selected Base, in place, when the kind is a Base too. A key
    /// that the table does not define, or that is not of the Base family, is refused: a Base can
    /// never become a Crew, whose children would keep a parent that carries no footprint.
    pub(super) fn set_base_kind(&mut self, kind: String) {
        self.change_kind(Family::Base, false, KindId::new(&kind));
    }

    /// Changes the kind of the only selected Turf, in place, when the kind is one of the four Turf
    /// types. A legacy kind (the old `turf`) is never a target: no type button offers it, and the
    /// old shape is converted by choosing a type (palette-reorg, design D5 and D10).
    pub(super) fn set_turf_kind(&mut self, kind: String) {
        self.change_kind(Family::Turf, true, KindId::new(&kind));
    }

    /// Changes the kind of the only selected Investment Horizon star, in place, when the wanted kind
    /// is one of the four star kinds (investment-stars, design D5): the id, the place, the size and
    /// the parent stay, and only the kind changes.
    pub(super) fn set_star_kind(&mut self, kind: String) {
        self.change_kind(Family::Annotation, false, KindId::new(&kind));
    }

    /// Changes the kind of the only selected Teaming Option stamp, in place, when the wanted kind is
    /// one of the four team kinds (teaming-options, design D5): the id, the place, the size and the
    /// parent stay, and only the kind changes.
    pub(super) fn set_team_kind(&mut self, kind: String) {
        self.change_kind(Family::Teaming, false, KindId::new(&kind));
    }

    /// Changes the number of a lifecycle badge, in place (lifecycle-badges, design D3): the id, the
    /// place in the paint order, the box and the parent stay, and only the number changes, as one
    /// history entry. Nothing for a shape whose kind is not `numbered`, for 0, for a gesture in
    /// progress, and for the number the badge already has (an absent number is the first stage).
    pub(super) fn set_badge_number(&mut self, id: &ShapeId, number: u32) {
        if number == 0 || !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        if !definition(&before.kind).is_some_and(|d| d.numbered)
            || before.number_or_first() == number
        {
            return;
        }
        let mut after = before.clone();
        after.number = Some(number);
        if let Some(slot) = self.doc.find_mut(id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id.clone());
    }

    /// Gives the only selected shape that takes a fill from the shape a fill, or takes it away with
    /// `None`. An empty color is read as no fill. The value is kept as written: the core holds a
    /// string and no color rule. The kinds that keep their own fill (a Crew, a Forum, a Turf, an
    /// avatar, a free text) are refused, so the one command serves the fill of a Base and the
    /// colour of a Post-it (postit-colors, design D1 and D2).
    pub(super) fn set_fill(&mut self, fill: Option<String>) {
        let fill = fill.filter(|f| !f.is_empty());
        self.change_shape(
            |def| def.style.fill_source != FillSource::Kind,
            |shape| {
                shape.fill = fill;
                // No document colour is offered here: the reference of the fill goes (change
                // `document-colors`, design D2).
                crate::document_colors::ColorField::Fill.set_reference(shape, None);
            },
        );
    }

    /// Changes the kind of the only selected shape of `family` when the wanted kind is a definition
    /// of that family, and not a legacy one when `legacy_forbidden` says so. The difference between
    /// the Base toolbar and the Turf toolbar is those two parameters and nothing else.
    fn change_kind(&mut self, family: Family, legacy_forbidden: bool, wanted: KindId) {
        let Some(target) = definition(&wanted) else {
            return;
        };
        // A numbered kind (the lifecycle badge) changes by its number and never by its type.
        if target.family != family || target.numbered || (legacy_forbidden && target.legacy) {
            return;
        }
        self.change_shape(
            |def| def.family == family && !def.numbered,
            |shape| shape.kind = wanted,
        );
    }

    /// One history entry for a change of the only selected shape whose definition `accepts`, or
    /// none when the selection is not one such shape, when a gesture runs, or when the change
    /// leaves the shape as it was. The remaining case is what makes a press on the current type,
    /// fill or colour add no step, with no special case.
    fn change_shape(
        &mut self,
        accepts: impl Fn(&ShapeDef) -> bool,
        change: impl FnOnce(&mut Shape),
    ) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let selection = self.selection.clone();
        let [id] = selection.as_slice() else {
            return;
        };
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        if !definition(&before.kind).is_some_and(accepts) {
            return;
        }
        let mut after = before.clone();
        change(&mut after);
        if after == before {
            return;
        }
        if let Some(slot) = self.doc.find_mut(id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id.clone());
    }

    /// The marker button of the Base toolbar, first state (spec `base-marker`, design D6): sets the
    /// size of the only selected Base to 64 by 64 around its centre, where it is a marker. One
    /// step, with the place in the paint order and the parent the mode gives. Nothing for a Base
    /// that holds a shape, whose members would be lost, nor for a marker.
    pub(super) fn reduce_to_marker(&mut self) {
        self.change_marker_size(false);
    }

    /// The same button in marker mode: the default size of the kind around the centre, subject to
    /// the stop at the threshold when the Base it becomes would overlap another Base. Nothing for
    /// a Base that is not a marker.
    pub(super) fn enlarge_base(&mut self) {
        self.change_marker_size(true);
    }

    /// The command the toolbar offers for the only selected shape: `Enlarge` for a marker,
    /// `Reduce` for a Base that holds no shape, none otherwise (design D6). The page renders the
    /// slot from it and counts nothing itself.
    pub(super) fn base_marker_command(&self) -> Option<BaseMarkerCommand> {
        let [id] = self.selection.as_slice() else {
            return None;
        };
        let shape = self.doc.find(id)?;
        if definition(&shape.kind)?.family != Family::Base {
            return None;
        }
        if is_marker(shape) {
            return Some(BaseMarkerCommand::Enlarge);
        }
        descendants_of(&self.doc, id)
            .next()
            .is_none()
            .then_some(BaseMarkerCommand::Reduce)
    }

    /// One history entry for the one press: the box around the centre, then the place in the paint
    /// order and the parent the new mode gives (design D3 and D6).
    fn change_marker_size(&mut self, enlarge: bool) {
        if !matches!(self.gesture, Gesture::Idle) || self.editing.is_some() {
            return;
        }
        let selection = self.selection.clone();
        let [id] = selection.as_slice() else {
            return;
        };
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        let Some(def) = definition(&before.kind).filter(|d| d.family == Family::Base) else {
            return;
        };
        let Some(marker) = def.marker else {
            return;
        };
        let marker_mode = is_marker(&before);
        let holds_a_shape = descendants_of(&self.doc, id).next().is_some();
        let size = if enlarge {
            if !marker_mode {
                return;
            }
            (def.default_size.w, def.default_size.h)
        } else {
            if marker_mode || holds_a_shape {
                return;
            }
            (marker.size, marker.size)
        };
        let (w, h) = self.marker_size(&before, size);
        if (w, h) == (before.w, before.h) {
            return;
        }
        let mut after = before.clone();
        after.x = before.x + (before.w - w) / 2.0;
        after.y = before.y + (before.h - h) / 2.0;
        (after.w, after.h) = (w, h);
        if let Some(slot) = self.doc.find_mut(id) {
            *slot = after.clone();
        }
        let reorder = settle_mode(&mut self.doc, id).map(|(from, to)| Op::Reorder {
            id: id.clone(),
            from,
            to,
        });
        // The parent may have changed with the mode: the entry is built after the settle.
        let mut entry = Entry::between(std::slice::from_ref(&before), &self.doc);
        entry.ops.extend(reorder);
        // A place that changed is a paint order the page must read again.
        self.order_dirty = true;
        self.history.record(entry);
        self.dirty.insert(id.clone());
    }

    /// The size an enlarge may reach: the default size of the kind, or the threshold of its marker
    /// on the axes that cross, when the Base it becomes would overlap another Base while the rule
    /// is on (spec `base-marker`, "Enlarge stops at the threshold over another Base").
    fn marker_size(&self, shape: &Shape, size: (f64, f64)) -> (f64, f64) {
        let (w, h) = size;
        if !self.doc.settings.non_overlap {
            return size;
        }
        let Some(threshold) = definition(&shape.kind)
            .and_then(|d| d.marker)
            .map(|m| m.threshold)
        else {
            return size;
        };
        let candidate = crate::editor::kind_polygon(
            &shape.kind,
            &crate::geometry::BoxSpec {
                x: shape.x + (shape.w - w) / 2.0,
                y: shape.y + (shape.h - h) / 2.0,
                w,
                h,
                rotation: 0.0,
            },
        );
        let blocked = self.doc.shapes.iter().any(|s| {
            s.id != shape.id
                && in_footprint(s)
                && crate::membership::base_owner(&self.doc, s).is_some()
                && polygons_overlap(
                    &candidate,
                    &crate::editor::shape_polygon(s),
                    CLAMP_TOLERANCE,
                )
        });
        if blocked {
            (w.min(threshold), h.min(threshold))
        } else {
            size
        }
    }
}
