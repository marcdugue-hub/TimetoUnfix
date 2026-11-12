//! The sequence of the slides of the presentation (spec `presentation`, change
//! `presentation-sequence`, design D2): one slide per frame of any page, kept in order by the core.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Shape, ShapeId, Transition, definition};

use super::{Editor, Gesture};
use crate::delta::SlideInfo;
use crate::history::{Entry, Op};

/// True for a shape whose definition has the `frame` part: a slide of the presentation.
pub(super) fn is_frame(s: &Shape) -> bool {
    definition(&s.kind).is_some_and(|d| d.frame.is_some())
}

impl Editor {
    /// The frames of every page in the default order of the slides: the pages in their order, and
    /// on each page its frames in paint order (design D2).
    pub(super) fn frames_in_page_order(&self) -> Vec<ShapeId> {
        let current = self.doc.current_page;
        self.doc
            .pages
            .iter()
            .enumerate()
            .flat_map(|(i, p)| {
                if i == current {
                    self.doc.shapes.iter()
                } else {
                    p.shapes.iter()
                }
            })
            .filter(|s| is_frame(s))
            .map(|s| s.id.clone())
            .collect()
    }

    /// Brings the sequence in step with the frames of the document (design D2): the ids that name
    /// a frame are kept in their order, the repeats after their first place and every other id
    /// dropped, and the frames the sequence does not hold are appended in the default order. A new
    /// document and a file with no list therefore get the default order, and a new frame lands at
    /// the end.
    pub(super) fn reconcile_slides(&mut self) {
        let frames = self.frames_in_page_order();
        let known: BTreeSet<&ShapeId> = frames.iter().collect();
        let mut seen: BTreeSet<ShapeId> = BTreeSet::new();
        let mut next: Vec<ShapeId> = self
            .doc
            .presentation
            .iter()
            .filter(|id| known.contains(id) && seen.insert((*id).clone()))
            .cloned()
            .collect();
        next.extend(frames.iter().filter(|id| !seen.contains(*id)).cloned());
        if next != self.doc.presentation {
            self.doc.presentation = next;
        }
    }

    /// Ties the change of the sequence to the history (design D2): when the input recorded a step
    /// and the sequence differs from the one the history last left, the change is added to that
    /// step as one `Op::Slides`, so that a frame and its slide come and go together. An undo and a
    /// redo, which give the sequence back by their own operation, only take it as the new state;
    /// they never amend a step. A change made during a gesture that has recorded nothing yet (the
    /// copies of an Alt drag) waits for the step of its release.
    pub(super) fn commit_slides(&mut self) {
        let seen = (self.history.recorded(), self.history.travels());
        if seen.0 != self.slides_seen.0 {
            if self.doc.presentation != self.slides_committed {
                self.history.amend_last(Op::Slides {
                    before: std::mem::take(&mut self.slides_committed),
                    after: self.doc.presentation.clone(),
                });
            }
            self.slides_committed = self.doc.presentation.clone();
        } else if seen.1 != self.slides_seen.1 {
            self.slides_committed = self.doc.presentation.clone();
        }
        self.slides_seen = seen;
    }

    /// `reorderSlide` (design D3): the slide `id` moves to `index` of the sequence, clamped to the
    /// last place, as one step of one `Op::Slides`. An id that names no slide and a move that
    /// leaves the slide in place record nothing. Ignored during a gesture.
    pub(super) fn reorder_slide(&mut self, id: &str, index: usize) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(from) = self.doc.presentation.iter().position(|s| s.0 == id) else {
            return;
        };
        let to = index.min(self.doc.presentation.len() - 1);
        if from == to {
            return;
        }
        let before = self.doc.presentation.clone();
        let slide = self.doc.presentation.remove(from);
        self.doc.presentation.insert(to, slide);
        self.history.record(Entry {
            ops: vec![Op::Slides {
                before,
                after: self.doc.presentation.clone(),
            }],
        });
    }

    /// The transition of the presentation (design D5): a setting like the frame ratio, never an
    /// undo step; a value that is not one of the two is ignored.
    pub(super) fn set_transition(&mut self, value: &str) {
        self.doc.settings.transition = match value {
            "animated" => Transition::Animated,
            "cut" => Transition::Cut,
            _ => return,
        };
    }

    /// The slides as the panel lists them, in the order of the sequence (design D6).
    fn slide_infos(&self) -> Vec<SlideInfo> {
        let current = self.doc.current_page;
        let mut frames: BTreeMap<&ShapeId, (&Shape, usize)> = BTreeMap::new();
        for (i, p) in self.doc.pages.iter().enumerate() {
            let shapes = if i == current {
                &self.doc.shapes
            } else {
                &p.shapes
            };
            for s in shapes.iter().filter(|s| is_frame(s)) {
                frames.insert(&s.id, (s, i));
            }
        }
        self.doc
            .presentation
            .iter()
            .filter_map(|id| frames.get(id))
            .map(|(s, i)| {
                let page = &self.doc.pages[*i];
                SlideInfo {
                    id: s.id.0.clone(),
                    name: s.name.clone().unwrap_or_default(),
                    page: page.id.0.clone(),
                    page_name: page.name.clone(),
                    x: s.x,
                    y: s.y,
                    w: s.w,
                    h: s.h,
                }
            })
            .collect()
    }

    /// The slides for the delta: sent when they differ from the ones sent last, and on a reset.
    pub(super) fn slides_to_send(&mut self, reset: bool) -> Option<Vec<SlideInfo>> {
        let slides = self.slide_infos();
        if !reset && slides == self.slides_sent {
            return None;
        }
        self.slides_sent.clone_from(&slides);
        Some(slides)
    }
}
