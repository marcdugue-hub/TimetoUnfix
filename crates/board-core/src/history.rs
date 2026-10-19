//! Undo and redo: one entry per completed gesture (design D6).
//!
//! An entry holds, for every shape the gesture changed, the state before and after. Undo and
//! redo apply those states directly: the non-overlap rule runs in gestures only, never here.
//! Selection, camera and settings are not records, so they can never become steps.

use crate::model::{Document, Shape, ShapeId};

/// A shape changed by a gesture.
#[derive(Debug, Clone, PartialEq)]
pub struct Change {
    pub before: Shape,
    pub after: Shape,
}

/// All the changes of one gesture.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Entry {
    pub changes: Vec<Change>,
}

impl Entry {
    /// The entry that turns the `before` shapes into their current state in `doc`. Shapes that
    /// did not change are left out.
    pub fn between(before: &[Shape], doc: &Document) -> Entry {
        let changes = before
            .iter()
            .filter_map(|b| {
                let after = doc.find(&b.id)?;
                (after != b).then(|| Change {
                    before: b.clone(),
                    after: after.clone(),
                })
            })
            .collect();
        Entry { changes }
    }

    pub fn is_empty(&self) -> bool {
        self.changes.is_empty()
    }

    fn apply(&self, doc: &mut Document, use_after: bool) -> Vec<ShapeId> {
        self.changes
            .iter()
            .filter_map(|c| {
                let state = if use_after { &c.after } else { &c.before };
                let slot = doc.find_mut(&state.id)?;
                *slot = state.clone();
                Some(state.id.clone())
            })
            .collect()
    }
}

#[derive(Debug, Default)]
pub struct History {
    undos: Vec<Entry>,
    redos: Vec<Entry>,
}

impl History {
    /// Records a completed gesture. An empty entry is dropped; a new entry clears redo.
    pub fn record(&mut self, entry: Entry) {
        if entry.is_empty() {
            return;
        }
        self.undos.push(entry);
        self.redos.clear();
    }

    /// Undoes the last entry; returns the ids of the shapes it changed.
    pub fn undo(&mut self, doc: &mut Document) -> Option<Vec<ShapeId>> {
        let entry = self.undos.pop()?;
        let ids = entry.apply(doc, false);
        self.redos.push(entry);
        Some(ids)
    }

    pub fn redo(&mut self, doc: &mut Document) -> Option<Vec<ShapeId>> {
        let entry = self.redos.pop()?;
        let ids = entry.apply(doc, true);
        self.undos.push(entry);
        Some(ids)
    }

    pub fn can_undo(&self) -> bool {
        !self.undos.is_empty()
    }

    pub fn can_redo(&self) -> bool {
        !self.redos.is_empty()
    }

    pub fn undo_count(&self) -> usize {
        self.undos.len()
    }

    pub fn redo_count(&self) -> usize {
        self.redos.len()
    }

    pub fn clear(&mut self) {
        self.undos.clear();
        self.redos.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Settings, ShapeKind};

    fn bar(id: &str, x: f64, y: f64) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: ShapeKind::CrewBar,
            parent: None,
            x,
            y,
            w: 10.0,
            h: 10.0,
            rotation: 0.0,
        }
    }

    fn doc(shapes: Vec<Shape>) -> Document {
        Document {
            shapes,
            settings: Settings::default(),
        }
    }

    /// Moves every shape by `d` and returns the entry of that gesture.
    fn gesture(d: &mut Document, dx: f64) -> Entry {
        let before = d.shapes.clone();
        for s in &mut d.shapes {
            s.x += dx;
        }
        Entry::between(&before, d)
    }

    #[test]
    fn undo_restores_the_state_before_and_redo_the_state_after() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 30.0);
        h.record(e);
        assert!(h.undo(&mut d).is_some());
        assert_eq!(d.shapes[0].x, 0.0);
        assert!(h.redo(&mut d).is_some());
        assert_eq!(d.shapes[0].x, 30.0);
    }

    #[test]
    fn one_entry_covers_every_shape_of_the_gesture() {
        let mut d = doc(vec![
            bar("a", 0.0, 0.0),
            bar("b", 5.0, 5.0),
            bar("c", 9.0, 9.0),
        ]);
        let mut h = History::default();
        let e = gesture(&mut d, 7.0);
        assert_eq!(e.changes.len(), 3);
        h.record(e);
        assert_eq!(h.undo_count(), 1);
        h.undo(&mut d);
        assert_eq!(
            d.shapes.iter().map(|s| s.x).collect::<Vec<_>>(),
            [0.0, 5.0, 9.0]
        );
    }

    #[test]
    fn shapes_that_did_not_change_are_left_out() {
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let before = d.shapes.clone();
        d.shapes[1].x = 6.0;
        let e = Entry::between(&before, &d);
        assert_eq!(e.changes.len(), 1);
        assert_eq!(e.changes[0].after.id, ShapeId::new("b"));
    }

    #[test]
    fn an_empty_entry_is_not_recorded() {
        let d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        h.record(Entry::between(&d.shapes.clone(), &d));
        assert!(!h.can_undo());
    }

    #[test]
    fn a_new_entry_clears_redo() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 1.0);
        h.record(e);
        h.undo(&mut d);
        assert!(h.can_redo());
        let e = gesture(&mut d, 2.0);
        h.record(e);
        assert!(!h.can_redo());
        assert!(h.redo(&mut d).is_none());
    }

    #[test]
    fn undo_and_redo_with_nothing_to_do_return_none() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        assert!(h.undo(&mut d).is_none());
        assert!(h.redo(&mut d).is_none());
        assert_eq!(d.shapes[0].x, 0.0);
    }

    #[test]
    fn several_entries_undo_in_reverse_order() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        for dx in [10.0, 20.0, 30.0] {
            let e = gesture(&mut d, dx);
            h.record(e);
        }
        let mut seen = vec![d.shapes[0].x];
        for _ in 0..3 {
            h.undo(&mut d);
            seen.push(d.shapes[0].x);
        }
        assert_eq!(seen, [60.0, 30.0, 10.0, 0.0]);
    }

    #[test]
    fn clear_forgets_everything() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 1.0);
        h.record(e);
        h.clear();
        assert!(!h.can_undo() && !h.can_redo());
    }
}
