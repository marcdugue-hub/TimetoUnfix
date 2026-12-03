# Proposal

## Why

`shape-lock` (decision 0106) put the Lock / Unlock button only in the shape toolbar of a Crew, a Forum or a Turf, so a Post-it, a Base, a connector, a frame or an image can be locked only by the context menu or the shortcut, and a locked element shows no bar at all. The owner wants every selected element to be lockable from its own formatting bar, and a locked element to keep a bar that unlocks it (issue #264, follow-up of #236).

## What Changes

- Every floating formatting bar ends with one shared Lock button (a divider, then the button): the Base toolbar, the Post-it toolbar (Post-it and free text), the shape toolbar of a Crew, a Forum or a Turf, the shape style bar of free shapes, the connector style bar, the frame toolbar, the avatar toolbar, the star toolbar, the badge toolbar and the Teaming Option toolbar. The button acts on the whole selection, as the shortcut does.
- A selection of one element that no formatting bar serves (an image, an unFIX card, the legend) shows a small **lock bar** that holds the Lock button alone.
- A locked selection no longer shows nothing: every formatting bar is replaced by the lock bar, which holds the Unlock button alone. Pressing it unlocks the selection and gives its bar back. This replaces the requirement "A locked element shows no style toolbar" and the locked mode of the shape toolbar.
- The Lock button has one test id for every bar (`lock-button`); `shape-toolbar-lock` goes away. **BREAKING** for tests only.
- The text toolbar of an open text gets no Lock button (the lock command does nothing while a text is open, `shape-lock`). The context menu item, the shortcut Cmd/Ctrl+Shift+L, agent commands ignoring the lock and `author-undo` stay as they are.
- Lock and unlock from a bar stay one undo step each.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shape-lock`: the command is reachable from every formatting bar; new requirements "Every formatting bar ends with the lock button", "One element with no formatting bar shows the lock bar" and "A locked selection shows the lock bar alone" (replaces "A locked element shows no style toolbar"); the desktop requirement gains a bar scenario.
- `shape-toolbar`: "The shape toolbar holds the lock button" now uses the shared button and hands the locked shape to the lock bar.
- `undo-redo`: "Locking and unlocking are undo steps" names every bar and the lock bar as sources, with an undo and redo scenario covering one bar of each family.

## Impact

- Page only: `src/app/` (a shared `LockButton` and `LockBar`, the ten bars, `BoardPage.tsx`), `src/app/board/gateway.ts` (a lock bar session with its anchor), `src/i18n/` (the name of the lock bar). No change to the Rust core, the file format, the server or the HostAdapter.
- Tests: `e2e/shape-lock.spec.ts` (the toolbar tests move to the new names and test id), `e2e-desktop/shape-lock.spec.ts`.
