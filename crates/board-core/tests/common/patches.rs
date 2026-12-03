//! Helpers of the tests of patches (changes `shape-patches`, `author-undo`): the author seed,
//! remote patches of another participant, and the patch a delta carries.

use board_core::{Delta, Editor, Input, Patch, PatchOp};
use board_model::PageId;

use super::{create, get, ids};

pub fn seed(e: &mut Editor, seed: &str) {
    e.handle(Input::SetAuthorSeed {
        seed: Some(seed.to_owned()),
        t: 0.0,
    });
}

pub fn page_id(id: &str) -> PageId {
    PageId::new(id)
}

/// The patch a delta carries, or a failure naming the step.
pub fn patch_of(delta: &Delta, step: &str) -> Patch {
    delta
        .patch
        .clone()
        .unwrap_or_else(|| panic!("{step}: the delta carries no patch"))
}

/// A patch of another participant (author `cd`) holding `ops`, at the version `v`.
pub fn patch_v(v: u32, ops: Vec<PatchOp>) -> Patch {
    Patch {
        v,
        author: Some("cd".to_owned()),
        base: 0,
        ops,
    }
}

/// Applies a remote patch of version 1 numbered `seq`.
pub fn remote(e: &mut Editor, ops: Vec<PatchOp>, seq: u64) -> Delta {
    remote_v(e, 1, ops, seq)
}

pub fn remote_v(e: &mut Editor, v: u32, ops: Vec<PatchOp>, seq: u64) -> Delta {
    e.handle(Input::RemotePatch {
        patch: patch_v(v, ops),
        seq,
        t: 0.0,
    })
}

/// A `put` of `shape` on the page `page`, with no place.
pub fn put(page: &str, shape: board_core::Shape) -> PatchOp {
    PatchOp::Put {
        page: page_id(page),
        shape,
        index: None,
    }
}

/// Takes the delta of the seed, so that the next delta holds only what the next input changed.
pub fn settle(e: &mut Editor) {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: super::mods(),
        t: 0.0,
    });
}

/// The shape `id` at another place, as a remote participant puts it.
pub fn moved(e: &Editor, id: &str, x: f64, y: f64) -> board_core::Shape {
    let mut s = get(e, id).clone();
    s.x = x;
    s.y = y;
    s
}

/// Creates a Post-it from the palette at a screen point and closes its editor; returns its id.
pub fn create_note(e: &mut Editor, x: f64, y: f64) -> String {
    create(e, "postIt", x, y);
    e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    ids(e).last().cloned().expect("the new Post-it")
}

/// Presses at `from` and moves to `to` in 10 steps, the button held.
pub fn press_and_move(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    super::down(e, from.0, from.1);
    for i in 1..=10 {
        let k = f64::from(i) / 10.0;
        super::mv(
            e,
            from.0 + (to.0 - from.0) * k,
            from.1 + (to.1 - from.1) * k,
        );
    }
}
