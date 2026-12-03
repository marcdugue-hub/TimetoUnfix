# Proposal: shape-lock

## Why

An owner preparing a workshop board needs to protect the elements that frame it (the Bases, the Turfs, the frames, the instructions written in free texts) so that nobody moves, edits or deletes them by mistake, while the participants work around them (issue #236, epic #228). The lock is a field of the element, saved in the `.ttufx` and carried by the per-shape patches (#234), so it works the same in the desktop app and, once `sync-server` enforces it, online.

## What Changes

- A new optional field of every element (shape, connector, frame, text, Post-it, image): `locked`, absent (unlocked) by default. Older files open unchanged and the format version does not change.
- **Lock** and **Unlock** commands on the selection: a button of the shape toolbar (Crew, Forum, Turf), an item of the context menu (for every kind and for a multi-selection) and the shortcut Cmd+Shift+L on macOS, Ctrl+Shift+L elsewhere, which locks the selection when it holds an unlocked element and unlocks it otherwise. Each lock and each unlock is one undo step; its patch is a `put` of each element with the field.
- A locked element can be selected (click, rectangle, lasso, select all) and copied, but no gesture or command of the user moves, resizes, turns, opens for editing, restyles, regroups, reorders or deletes it until it is unlocked; in a selection that also holds unlocked elements, the unlocked ones are changed and the locked ones stay as they are. Unlocking is free: the lock is a protection against mistakes, not a permission.
- A locked element shows a small padlock at its top right corner on the board (not in exports nor in a presentation), no resize or rotation handle, and no style toolbar; a locked Crew, Forum or Turf shows its shape toolbar reduced to the Unlock button.
- Copies (paste, duplicate, Alt and a drag) of a locked element are unlocked.
- The Help dialog lists the lock shortcut in its Selection group; every new word is in English and French.
- Online roles (only owners lock and unlock, guests cannot edit a locked element) are enforced by `sync-server` (#237); this change only carries the field. The lock is distinct from the presence marker "Marie is editing", which is not saved.

## Capabilities

### New Capabilities

- `shape-lock`: the lock field of an element, the Lock and Unlock commands and their shortcut, the padlock drawn on a locked element, the toolbars of a locked element, the copies of a locked element, and the lock in the desktop app.

### Modified Capabilities

- `board-interaction`: a locked element is selected but not moved, resized, turned, opened or deleted by the gestures and the keys of the board; a mixed selection changes its unlocked elements only.
- `shape-toolbar`: the shape toolbar of a Crew, a Forum or a Turf ends with the Lock button, and shows the Unlock button alone for a locked shape.
- `stacking-order`: the context menu of the selection gains the Lock or Unlock item after its four stacking items.
- `document-file`: the lock of an element travels in the file as an optional field.
- `undo-redo`: locking and unlocking are each one undo step; undo and redo of earlier steps are not stopped by the lock.
- `help-dialog`: the Selection group of the Shortcuts tab gains the lock row.
- `i18n`: the lock commands, the padlock and the Help row are named in both languages.

## Impact

- `crates/board-model`: `Shape.locked` (serde default, written only when true; `ts` type regenerated).
- `crates/board-core`: new `lock.rs` (the lock step and the guard of design D2), a new input `SetLocked`, the press, handle and edit paths that skip a locked element, the keyboard shortcut; `history.rs` unchanged; patches carry the field with no change of `patch.rs`.
- `src/app`: the padlock in the scene overlay, the context menu item, the Lock button of `ShapeToolbar.tsx`, the style toolbars hidden for a locked element, the Help table, `src/i18n` (fr, en); `assets/pictos/` gains two Lucide glyphs (`lock`, `lock-open`, ISC).
- `crates/board-file`: none beyond the model field (serde); `.ttufx` format version unchanged.
- No new crate, no new dependency, no change to the `HostAdapter`, the server or the native menu.
