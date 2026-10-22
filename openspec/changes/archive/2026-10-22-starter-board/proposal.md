# Proposal

## Why

A window opened without a file currently shows a two-Base demonstration document (`src/app/demo-document.ts`) at the default camera: a fake diagram that the user did not make, placed near the top-left of the board and not framed in the visible area. The first thing a user sees should be a blank page to start from, with one Base ready to fill, centred and in view. The owner asked for that starting point (issue #27), and the camera API added by `zoom-controls` makes it possible without a new engine rule.

## What Changes

- **A new window without a file starts on one Base**: the first launch, a new empty window and the web build seed a document holding exactly one Fully Integrated Base (the `base` row of the table, 416 by 400), with no member, no label, and an empty history. The two-Base demonstration document goes away.
- **The starting Base is framed in the visible board area**: zoom 100 % with the Base centred when it fits with a margin of 32 screen pixels on each side; otherwise the zoom is reduced so that the whole Base fits with that margin, and the Base stays centred. The visible area is the board area to the right of the palette column, not the whole page. The camera is placed once at start: resizing the window afterwards moves nothing.
- **The starting Base is initial state, not an undo step**: undo at start does nothing; the user can delete the Base and undo brings it back like any deleted shape; the Base is saved like any other shape.
- **A window opened on a file is unchanged**: it shows the document of the file and gets no starting Base.
- **The test hook mode stays empty**: `?e2e=1` still seeds an empty document with the default camera, so every existing Playwright test keeps working. The production start remains reachable under the hook through the test-only query `&starter=1`.
- **The desktop shell follows**: a new application window without a document now shows the starting board, not an empty document, when it is not launched with the test hook.

## Capabilities

### New Capabilities

- `starter-board`: the document and the view of a window opened without a file (one Fully Integrated Base, centred and framed, initial state rather than an undo step), and the exceptions for a window opened on a file and for the test hook mode.

### Modified Capabilities

- `desktop-shell`: the requirement "Windows are real windows that know their file" no longer says that a new window without a document holds an empty document; it holds the starting board of `starter-board`.

## Impact

- `src/app/BoardPage.tsx`: seeds the starting document instead of `DEMO_DOCUMENT` and places the camera once at start.
- `src/app/demo-document.ts`: deleted, with every import.
- `src/app/starter.ts` (new): the starting document and the pure framing arithmetic; `src/app/starter.test.ts` (new) pins the arithmetic.
- `src/app/board/gateway.ts`: one method that sends the existing `setCamera` input with the measured board area.
- `src/app/e2e-hook.ts`: the `starter=1` opt-in that keeps the hook and the production start together for the new tests.
- `e2e/starter-board.spec.ts` (new) and `e2e/helpers/` where a shared helper is needed; `e2e-desktop/windows.spec.ts` for the real desktop start.
- `openspec/specs/desktop-shell/spec.md` through the delta of this change.
- `docs/decisions/0021-starter-board.md` and its row in `docs/decisions/README.md`.
- No change to the Rust core, the `.ttufx` format, the palette, the toolbar, the i18n dictionaries or the `HostAdapter`: the starting document is page data and the camera goes through the `setCamera` input of `zoom-controls`.
