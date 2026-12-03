# 0106 - Shape lock: a saved lock that protects elements from the user's own mistakes

**Status**: Accepted (owner's decisions of issue #236, 2026-12-02; change `shape-lock`). Builds on 0104 (shape patches) and 0105 (author undo).

## Context

An owner preparing a workshop board needs to protect the elements that frame it (Bases, Turfs, frames, instructions in free texts) so that nobody moves, edits or deletes them by mistake. The lock must work in the desktop app, be saved in the `.ttufx`, and travel online with the per-shape patches; online roles are enforced later by `sync-server` (#237).

## Decision

- **D1. A field of the element**: `Shape.locked: bool` in `board-model`, written as `"locked": true` only when locked; only `true` reads as locked, anything else as unlocked without refusing the file. The format version does not change; older files open unlocked. The field travels in the `put` of a patch with no change of `patch.rs`.
- **D2. Enforcement in the core, in two layers** (`crates/board-core/src/lock.rs`): (1) filters of the targets of the gestures and commands (the move set and the members a moved container carries, the arrow keys, the resize and rotation handles, the text open, Delete and the delete half of a cut, Arrange); (2) a guard in `Editor::record_step`, through which every step of the user is recorded: a change of a locked element is taken back and dropped, a step that deletes or reorders one (or regroups while one changed) is taken back whole, an empty step records nothing. Undo, redo, remote patches, agent commands, page commands and the document-wide colours and text sizes do not go through it. Derived data (routes, frame name heights) still follows.
- **D3. One command**: `Input::SetLocked { locked: Option<bool> }`, a toggle with `None` (lock when the selection holds an unlocked element, unlock otherwise), one `Modify` per changed element in one step, nothing with no selection, during a gesture or with a text open. The delta carries `lockState` (`none`, `unlocked`, `locked`).
- **D4. The page** (the toolbar part is superseded by 0110: the Lock button ends every formatting bar and a locked selection shows the lock bar): a padlock of 16 screen pixels at the top right corner of every locked element, in an interface layer of the scene (not exported, hidden in a presentation, no press, named "Locked"/"Verrouillé", Lucide `lock`); the shape toolbar of a Crew, Forum or Turf ends with the Lock button and shows the Unlock button alone for a locked shape (Lucide `lock-open`); no style toolbar for a selection of locked elements; the context menu gains a fifth item Lock or Unlock; the shortcut Cmd+Shift+L on macOS, Ctrl+Shift+L elsewhere (written Shift+Cmd+L in the Help table and the menu, like Redo and Export), one row of the Help dialog.
- **D5. Copies are unlocked**: paste, duplicate and Alt with a drag clear the lock of every new record; a cut copies every selected element and deletes only the unlocked ones.
- **D6. Agent commands ignore the lock** in this change: `ttufx apply` and the MCP live mode can read and set `locked` as any field. **Open for the owner**: should agent commands respect the lock?
- **D7. Choices made without the owner** (the button placement is superseded by 0110): the shortcut (the lock shortcut of Figma), the button only in the Crew, Forum and Turf toolbar, a locked member stays when its container moves, undo and redo ignore the lock, copies unlocked, page deletion and duplication not stopped by locks (a duplicated page keeps them).
- Unlocking needs nothing more than locking locally; owner-only lock and unlock and the refusal of guests' operations on a locked element belong to `sync-server`. The lock is distinct from the presence marker "Marie is editing", which is never saved.

## Consequences

- A forgotten filter on a new input path cannot change a locked element at the step: the guard takes it back (a native sweep test covers the inputs of the toolbars, the composition palette, groups, stacking and Delete); during the gesture the element may show the change until the release.
- New input arms must record through `record_step`, not `history.record`, unless they are one of the bypasses above.
- A locked connector attached to a deleted shape is deleted with it.
