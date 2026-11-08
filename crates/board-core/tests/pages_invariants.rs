//! A long pseudo-random session of page operations, shapes, undos and redos, checked against a
//! plain model of the pages after every input (change `pages-model`, design D1 and D5: the risk
//! of the flat-plus-parked form), and spec `board-core`, "Pages replay identically › Replay is
//! repeatable with pages".

mod common;

use board_core::pages::clean_page_name;
use board_core::{Document, Editor, Input, Mods};
use common::*;

/// A small generator with a fixed seed: no random source, the same session every run.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }

    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
}

/// The plain model: every page with its id, its name and the ids of its shapes, in order.
type Pages = Vec<(String, String, Vec<String>)>;

fn view(e: &Editor) -> Pages {
    e.document()
        .pages_view()
        .into_iter()
        .map(|p| {
            (
                p.id.0,
                p.name,
                p.shapes.into_iter().map(|s| s.id.0).collect(),
            )
        })
        .collect()
}

/// A step the model expects on the history: the pages before and after, and the page whose
/// shapes it edits (`None` for an operation on the pages).
struct Step {
    before: Pages,
    after: Pages,
    page: Option<String>,
}

struct Session {
    e: Editor,
    log: Vec<Input>,
    undos: Vec<Step>,
    redos: Vec<Step>,
}

impl Session {
    fn send(&mut self, input: Input) {
        self.log.push(input.clone());
        self.e.handle(input);
    }

    fn position(&self, id: &str) -> usize {
        view(&self.e)
            .iter()
            .position(|p| p.0 == id)
            .expect("a page")
    }

    /// Checks the editor against the model after an input that the model says is a step (or not).
    fn settle(&mut self, before: Pages, expected: Pages, page: Option<String>, count: usize) {
        let now = view(&self.e);
        assert_eq!(now, expected, "the pages after the input");
        assert_eq!(self.e.document().page_invariants(), Ok(()));
        // A move changes no id: it is a step when the editor recorded one.
        let moved = page.is_some() && now == before && self.e.undo_count() == count + 1;
        if now == before && !moved {
            assert_eq!(self.e.undo_count(), count, "nothing changed, no step");
        } else {
            assert_eq!(self.e.undo_count(), count + 1, "one step");
            self.undos.push(Step {
                before,
                after: now,
                page,
            });
            self.redos.clear();
        }
    }
}

fn names() -> [String; 5] {
    [
        "Target".to_owned(),
        "  ".to_owned(),
        "Plan".to_owned(),
        "é".repeat(90),
        "Page 1".to_owned(),
    ]
}

#[test]
fn pages_survive_a_long_random_session() {
    let start = paged_editor(
        vec![shape("a", "crewBar", None, (0.0, 0.0, 452.0, 44.0))],
        vec![page(
            "page-5",
            "Page 2",
            vec![shape("b", "crewBar", None, (0.0, 300.0, 452.0, 44.0))],
        )],
        6,
    );
    let seed: Document = start.document().clone();
    let mut s = Session {
        e: start,
        log: Vec::new(),
        undos: Vec::new(),
        redos: Vec::new(),
    };
    let mut rng = Rng(0x9e37_79b9_7f4a_7c15);
    for _ in 0..300 {
        let before = view(&s.e);
        let count = s.e.undo_count();
        let current = current(&s.e);
        let pages: Vec<String> = before.iter().map(|p| p.0.clone()).collect();
        let pick = pages[rng.below(pages.len())].clone();
        // Weights: one each for the five operations on pages, three for a switch, two for a
        // creation and a move of a shape, three for undo and two for redo.
        let draw = [0, 1, 2, 3, 4, 5, 5, 5, 6, 6, 7, 7, 8, 8, 8, 9, 9][rng.below(17)];
        match draw {
            0 => {
                s.send(Input::CreatePage { name: None, t: 0.0 });
                let mut expected = before.clone();
                let created = current_id(&s.e);
                assert!(!pages.contains(&created));
                expected.push((created, format!("Page {}", pages.len() + 1), Vec::new()));
                s.settle(before, expected, None, count);
            }
            1 => {
                let name = names()[rng.below(5)].clone();
                s.send(Input::RenamePage {
                    id: pick.clone(),
                    name: name.clone(),
                    t: 0.0,
                });
                let mut expected = before.clone();
                let at = s.position(&pick);
                expected[at].1 = clean_page_name(&name, at + 1);
                s.settle(before, expected, None, count);
                assert_eq!(current_id(&s.e), current);
            }
            2 => {
                s.send(Input::DeletePage {
                    id: pick.clone(),
                    t: 0.0,
                });
                let mut expected = before.clone();
                if expected.len() > 1 {
                    let at = pages.iter().position(|p| *p == pick).expect("a page");
                    expected.remove(at);
                    let wanted = if pick != current {
                        current.clone()
                    } else if at > 0 {
                        pages[at - 1].clone()
                    } else {
                        pages[1].clone()
                    };
                    assert_eq!(current_id(&s.e), wanted);
                }
                s.settle(before, expected, None, count);
            }
            3 => {
                s.send(Input::DuplicatePage {
                    id: pick.clone(),
                    name: None,
                    t: 0.0,
                });
                let at = pages.iter().position(|p| *p == pick).expect("a page");
                let copy = view(&s.e)[at + 1].clone();
                assert_eq!(current_id(&s.e), copy.0);
                assert_eq!(copy.2.len(), before[at].2.len());
                let mut expected = before.clone();
                expected.insert(
                    at + 1,
                    (
                        copy.0.clone(),
                        clean_page_name(&format!("{} copy", before[at].1), at + 2),
                        copy.2.clone(),
                    ),
                );
                for id in &copy.2 {
                    assert!(before.iter().all(|p| !p.2.contains(id)), "{id} is new");
                }
                s.settle(before, expected, None, count);
            }
            4 => {
                let index = rng.below(pages.len() + 2);
                s.send(Input::ReorderPage {
                    id: pick.clone(),
                    index,
                    t: 0.0,
                });
                let mut expected = before.clone();
                let at = pages.iter().position(|p| *p == pick).expect("a page");
                let moved = expected.remove(at);
                expected.insert(index.min(pages.len() - 1), moved);
                s.settle(before, expected, None, count);
                assert_eq!(current_id(&s.e), current);
            }
            5 => {
                s.send(Input::SwitchPage {
                    id: pick.clone(),
                    t: 0.0,
                });
                assert_eq!(view(&s.e), before);
                assert_eq!(s.e.undo_count(), count);
                assert_eq!(current_id(&s.e), pick);
                assert_eq!(s.e.document().page_invariants(), Ok(()));
            }
            6 => {
                let (x, y) = (rng.below(1500) as f64, rng.below(1500) as f64);
                s.send(Input::SetTool {
                    kind: Some("crewBar".to_owned()),
                    t: 0.0,
                });
                press(&mut s, x, y, x, y);
                let mut expected = before.clone();
                let at = pages.iter().position(|p| *p == current).expect("a page");
                let created = s.e.document().shapes.last().expect("created").id.0.clone();
                expected[at].2.push(created);
                s.settle(before, expected, Some(current.clone()), count);
            }
            7 => {
                let shapes = s.e.document().shapes.clone();
                if let Some(target) = shapes.get(rng.below(shapes.len().max(1))) {
                    let (cx, cy) = (target.x + target.w / 2.0, target.y + target.h / 2.0);
                    let (sx, sy) = s.e.to_screen(cx, cy);
                    let (dx, dy) = (rng.below(200) as f64 - 100.0, rng.below(200) as f64 - 100.0);
                    press(&mut s, sx, sy, sx + dx, sy + dy);
                    s.settle(before.clone(), before, Some(current.clone()), count);
                }
            }
            8 => {
                s.send(key("z", false));
                if let Some(step) = s.undos.pop() {
                    assert_eq!(view(&s.e), step.before, "undo");
                    if let Some(page) = &step.page {
                        assert_eq!(&current_id(&s.e), page, "undo enters the page of its step");
                    }
                    s.redos.push(step);
                } else {
                    assert_eq!(view(&s.e), before);
                }
                assert_eq!(s.e.document().page_invariants(), Ok(()));
            }
            _ => {
                s.send(key("z", true));
                if let Some(step) = s.redos.pop() {
                    assert_eq!(view(&s.e), step.after, "redo");
                    if let Some(page) = &step.page {
                        assert_eq!(&current_id(&s.e), page, "redo enters the page of its step");
                    }
                    s.undos.push(step);
                } else {
                    assert_eq!(view(&s.e), before);
                }
                assert_eq!(s.e.document().page_invariants(), Ok(()));
            }
        }
        assert_eq!(s.e.undo_count(), s.undos.len());
        assert_eq!(s.e.redo_count(), s.redos.len());
    }
    // Pages replay identically › Replay is repeatable with pages.
    let mut again = Editor::new();
    again.seed(seed);
    for input in s.log.clone() {
        again.handle(input);
    }
    assert_eq!(again.document(), s.e.document());
    assert_eq!(again.selection(), s.e.selection());
    assert_eq!(again.camera(), s.e.camera());
    assert_eq!(
        (again.undo_count(), again.redo_count()),
        (s.e.undo_count(), s.e.redo_count())
    );
    assert!(s.e.document().pages.len() > 1, "the session used pages");
}

fn current_id(e: &Editor) -> String {
    current(e)
}

fn key(k: &str, shift: bool) -> Input {
    Input::KeyDown {
        key: k.to_owned(),
        mods: Mods { shift, ..accel() },
        t: 0.0,
    }
}

/// A press at one screen point, moved in five steps and released at another.
fn press(s: &mut Session, x: f64, y: f64, tx: f64, ty: f64) {
    s.send(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: Mods::default(),
        t: 0.0,
    });
    for i in 1..=5 {
        let k = f64::from(i) / 5.0;
        s.send(Input::PointerMove {
            x: x + (tx - x) * k,
            y: y + (ty - y) * k,
            mods: Mods::default(),
            t: 0.0,
        });
    }
    s.send(Input::PointerUp {
        x: tx,
        y: ty,
        button: 0,
        mods: Mods::default(),
        t: 0.0,
    });
}
