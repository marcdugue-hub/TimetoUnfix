# 0021 - The starting board: one Base, framed once

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `starter-board`, 2026-10-22). The owner decided before the design (issue #27): a window opened without a file starts on one Fully Integrated Base, centred and framed at 100 % when it fits, with a margin; the test hook keeps its empty start.

## Context

A window opened without a file seeded a two-Base demonstration document (`src/app/demo-document.ts`) at the default camera: a made-up diagram the user did not draw, near the top-left of the board and outside the visible area. The first thing the user saw was someone else's drawing. The owner asked for a blank starting point with one Base ready to fill (issue #27).

The camera is session state of the Rust `Editor`; `zoom-controls` added the recorded `setCamera` input, which puts a document point at the centre of a given viewport at a given zoom (decision 0020, decision 1). The own-definition table already gives each kind its default size (`crates/board-model/src/definitions.rs`); the `base` row is the Fully Integrated Base, 416 by 400, whose solid outline reads the type (V8, `unfix/02-lire-le-schema.md`).

## Decision 1: the starting document is one row of the table

`src/app/starter.ts` builds the document from the `base` row's `defaultSize`, which `BoardPage` reads once from `c.definitions`: `{ id: 'base-0', kind: 'base', x: 0, y: 0, w: 416, h: 400 }`, no parent, no text, `nextId: 1` so that the next Base is `base-1` exactly as the id issuer of the core would number it. The document keeps the default settings (both rules on). A missing `base` row seeds nothing rather than falling back to a hard-coded size: the table is the single source of a kind's default size, and a copy in the page would drift.

Why not ask the core to create the Base? Creation is a user gesture with an undo step and a placement rule; the starting Base is initial state and must not enter the history. Why page data and not a template file? The document is written like any other, and the `.ttufx` format does not change.

## Decision 2: the framing arithmetic is a pure TypeScript function

`starterFrame(areaWidth, areaHeight, size)` returns the document point to centre and the zoom:

```text
zoom = clamp(min(1,
                 (areaWidth  - 2 * 32) / size.w,
                 (areaHeight - 2 * 32) / size.h),
             0.05, 8)
center = (size.w / 2, size.h / 2)
```

- 100 % when the Base fits with a 32-pixel margin on each side; otherwise the largest zoom that fits, never more than 100 %.
- The camera bounds of 5 % .. 800 % win when the board area is too small for the margin, so a tiny window still gets a usable camera (the Base may then show without the full margin).
- The Base is always centred, because `setCamera` puts the centre of the Base at the centre of the viewport.
- The visible board area is the SVG to the right of the palette column (`PALETTE_COLUMN = 128`), not the whole page: `startBoard` measures `root.getBoundingClientRect()`, which is that area.
- The arithmetic is pinned by `src/app/starter.test.ts` (100 %, the 372 by 360 area of a 500 by 360 window, the 5 % floor, never above 100 %).

## Decision 3: the camera is placed once, through the recorded input

`BoardGateway.startBoard(size)` measures the board area, calls `starterFrame` and sends one `setCamera` input (`crates/board-core/src/input.rs`, decision 0020). It runs right after the seed, in the same task, so the first paint already has the right camera.

There is no `ResizeObserver`, no `window.resize` listener and no re-run: a later resize changes how much of the board is visible, as for any document, and never re-frames. This is what "the Base is in view at start" means; a fit-to-content command is out of scope. Because `setCamera` is an ordinary recorded input, a parity fixture replays the camera; because it calls no history method, the placement is not an undo step (decision 0020, decision 6).

## Decision 4: the page start order and the test hook

The start effect of `src/app/BoardPage.tsx` follows three cases:

1. a window opened for a document: `openInitial(file)` (unchanged; the open gives the default camera);
2. `?e2e=1` alone: an empty document with the default camera, so every existing Playwright test keeps seeding its own fixture;
3. otherwise: the starting document, then `startBoard(base.defaultSize)`.

To test the production start through the hook, the page also accepts `?e2e=1&starter=1`; `src/app/e2e-hook.ts` owns both flags (`isE2E`, `isStarterRequested`), and the parsing is a pure `starterRequested(search)` pinned by Vitest. `starter=1` without the hook has no effect. This is test-only scaffolding: `window.__e2e` never exists in a packaged build (decision 0017).

The desktop shell follows without a change: `HostAdapter.initialFile()` already tells the page whether the window was opened on a file. The existing desktop smoke `A window opened without a document starts blank` runs with `TTUFX_E2E=1` and now covers the hook-mode scenario; a second test launches without the hook and asserts, from the DOM, that one Base is drawn and the title is the application's name.

## Decision 5: initial state, never history

`BoardGateway.seed` replaces the document and clears the history, selection, tool and log. The starting Base is therefore in the document and not in the history: undo at start does nothing, and no step is recorded for the starter. Deleting the Base is the existing delete gesture, one undo step; undo restores the same shape (same id, position and size) because history stores the removed shape. Save writes it like any other shape, and Open reads it back with no special case. No new gesture exists, so the existing undo/redo rules cover it.

## Decision 6: the demonstration document goes away

`src/app/demo-document.ts` is deleted. No browser test seeded it or asserted its contents (every e2e test seeds its own document), so no test loses coverage. The `desktop-shell` requirement "Windows are real windows that know their file" now says that a window without a document starts on the starting board, and keeps the hook-mode blank start as its own scenario.

## Values chosen by the editor (not unFIX facts)

A 32-pixel margin on each side; 100 % maximum at start; the Base centred in the board area right of the palette; one Fully Integrated Base (`base` row, 416 by 400), no label, no member. `unfix/` prescribes no size, margin or zoom for a starting diagram: this is editor chrome. The Base type is the solid outline (V8), not a setting.

## Consequences

- `src/app/starter.ts` and `src/app/starter.test.ts` (new); `src/app/demo-document.ts` deleted.
- `src/app/BoardPage.tsx`: the three-case start and the `startBoard` call.
- `src/app/board/gateway.ts`: `startBoard(size)`, one `setCamera` input.
- `src/app/e2e-hook.ts`: `starterRequested(search)` and `isStarterRequested()`, with `src/app/e2e-hook.test.ts`.
- `e2e/starter-board.spec.ts` (nine scenarios) and the new desktop scenario in `e2e-desktop/windows.spec.ts`.
- No Rust, `.ttufx`, `HostAdapter`, IPC, menu, palette, i18n or asset change; no parity fixture (the starter is not a gesture and `setCamera` already replays, decision 0020).
- Out of this change: a "New document" command, a document template, a choice of Base type at start, fit to content and animated zoom.
