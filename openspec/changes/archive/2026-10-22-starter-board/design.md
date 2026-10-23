# Design

## Context

See `proposal.md` - Why. The page seeds a document when a window has no file (`src/app/BoardPage.tsx`: `c.seed(isE2E() ? { shapes: [] } : DEMO_DOCUMENT)`); the demo holds two Bases and three Crew bars (`src/app/demo-document.ts`). The camera is session state of the Rust `Editor`, carried back in `Delta.camera`; `zoom-controls` added the `setCamera` input, which puts a document point at the centre of a `width × height` viewport at a given zoom, clamped to 5 % .. 800 %, without a history entry (decision 0020, D1). The visible board area is the absolutely positioned layer to the right of the palette (`src/app/BoardPage.tsx`, `PALETTE_COLUMN = 128`), and the SVG fills it.

The own-definition table gives each kind its default size (`crates/board-model/src/definitions.rs`); the `base` row is the Fully Integrated Base, 416 by 400 (the solid outline of `unfix/02-lire-le-schema.md`, V8). The page already receives the rows as `ShapeDef[]` from the gateway (`BoardGateway.definitions`), including `defaultSize`.

Constraints: the core stays clock-free and deterministic; the page never imports values from `src/core-pkg` except through `BoardGateway`; every scenario gets a Playwright test named `<Requirement> › <Scenario>`; a behavior without a browser gets a Vitest test first; no new user gesture, so no new undo rule; user-visible text goes through `src/i18n/` (this change adds none); the file format does not change.

Shell-dependent parts: **none beyond the existing call**. The only shell question is whether the window was opened on a file, and `HostAdapter.initialFile()` already answers it (`null` for a window without a file). The starter document and the camera are page and core state; no IPC call, native dialog, window, menu entry or file path is added. The web build and the desktop shell therefore start the same way, and a window opened on a file is untouched on both.

## Goals / Non-Goals

**Goals:**
- A single Fully Integrated Base as the only content of a window opened without a file, with an empty history.
- A Base centred at 100 % when it fits, and otherwise reduced just enough to fit with a 32-pixel margin, in the board area only.
- A camera placed once, with no reaction to later window resizes.
- The starting Base saved, deleted and restored by undo exactly like any other shape.
- A window opened on a file and the existing `?e2e=1` mode unchanged.
- The two-Base demonstration document and every reference to it removed.

**Non-Goals:**
- No core rule, no new core input, no file-format change: the starting document is data and the camera uses the `setCamera` input of `zoom-controls`.
- No "New document" command, no document template, no choice of Base type at start, no label on the starting Base.
- No re-framing on resize, no fit-to-content command, no zoom animation.
- No new gesture and no new undo step: the starter is seeded, not recorded.
- No change to the palette, the toolbar, the language dictionaries or the Electron menu.

## Decisions

### D1: The starting document is one row of the definitions table

`src/app/starter.ts` builds the document from the `base` row's default size, which `BoardPage` reads once from `c.definitions` (the rows the gateway already exposes):

- `kind: 'base'`, `id: 'base-0'`, `nextId: 1` (so the next created Base is `base-1`, exactly as the id issuer of the core would do), no `parent`, no `text`, `x: 0`, `y: 0`, and that default size (416 by 400). The document keeps the default settings (both rules on).
- `starterDocument(size)` takes the size and returns the document, so the Vitest test needs no `ShapeDef` fixture. `BoardPage` checks that the `base` row exists before seeding; a missing row means no starting document, never a hard-coded fallback.
- Why not a hard-coded 416 by 400 in the page? The table is the single source of a kind's default size; a copy in the page would drift when the table changes. Why not ask the core to create the Base? Creation is a user gesture with an undo step and a placement rule; the starting Base is initial state and must not be an undo step.

### D2: The framing arithmetic is a pure TypeScript function

`src/app/starter.ts` also holds:

```text
START_MARGIN = 32
starterFrame(areaWidth, areaHeight, size) -> { centerX, centerY, zoom }
```

- The Base is placed at the document origin, so its centre is `(size.w / 2, size.h / 2)`.
- `zoom = clamp(min(1, (areaWidth - 2 × START_MARGIN) / size.w, (areaHeight - 2 × START_MARGIN) / size.h), ZOOM_MIN, ZOOM_MAX)`, reusing the bounds of `src/app/zoom.ts`.
- At 100 % or below, the same centre is used: the Base is centred in the board area, and the margin is at least 32 pixels on the constrained axis, and larger on the other one. The camera bound wins if the area is smaller than the margin can fit.
- Vitest pins the arithmetic (`src/app/starter.test.ts`): a large area gives 100 % and the Base centre at the area centre; a 500 × 360 window (372 × 360 board area) gives a reduced zoom and at least 32 pixels on each side; a tiny area stops at 5 %; a large area never zooms above 100 %.

### D3: The page seeds the starter and places the camera once

In the existing start effect of `src/app/BoardPage.tsx`:

```text
if (file) c.openInitial(file)
else if (isE2E() && !isStarterRequested()) c.seed({ shapes: [] })
else {
  const base = c.definitions.find((d) => d.key === 'base')
  if (base) {
    c.seed(starterDocument(base.defaultSize))
    c.startBoard(base.defaultSize)
  }
}
```

- `c.startBoard(size)` measures `root.getBoundingClientRect()` (the SVG fills the board area, right of the palette), computes `starterFrame` with that size, and sends one `setCamera` input through the gateway. It runs after the seed, in the same task, so the first paint already has the right camera. It runs once per page instance: there is no `ResizeObserver`, no `window.resize` listener, and no re-run on later renders.
- The starting Base keeps its document coordinates whatever the window does; a later resize only changes how much of the board is visible, as for any document.
- A text editor or toolbar is not involved at start, so no placement interaction exists.

### D4: The e2e hook keeps its empty start, with one test-only opt-in

The brief requires `?e2e=1` to stay empty with the default camera, so every existing Playwright test keeps working before it seeds its own fixture. To test the production start through the hook, the page also accepts `&starter=1`:

- With `?e2e=1` alone: empty document, default camera (existing behavior).
- With `?e2e=1&starter=1`: the test hook is exposed and the production start runs (starter document and framed camera).
- Without the hook, `starter=1` has no effect: the production start is the default.

`src/app/e2e-hook.ts` owns the reading of both query flags (`isE2E`, `isStarterRequested`), because the exception is a property of the test mode, not of the product. The parsing is a pure `starterRequested(search)` function, tested with Vitest, and `isStarterRequested()` passes it `window.location.search`. The new tests use `openEditor(page, '&starter=1')`. This is a test hook and is absent from a packaged build (decision 0017: `window.__e2e` never exists in a release).

### D5: The camera goes through the existing recorded input

`BoardGateway` gains one method:

```text
startBoard(size: Size): void {
  const r = this.root.getBoundingClientRect()
  const { centerX, centerY, zoom } = starterFrame(r.width, r.height, size)
  this.send({ type: 'setCamera', centerX, centerY, zoom, width: r.width, height: r.height, t: performance.now() })
}
```

The page passes the same `base.defaultSize` to the document and to the camera, so the two cannot drift. It sends an existing input, so no Rust change and no new type is needed. It is recorded after the seed (which clears the log); a fixture that starts from the hook then seeds its own document, so existing fixtures are untouched. The `Editor::set_camera` method stays the fixture-only, out-of-band placement used by `readCamera`/`setCamera` tests; the page uses the input, which travels in the log like every camera change (decision 0020, D1).

### D6: Initial state, not history

`BoardGateway.seed` replaces the document and resets the history, selection, tool and log. The starting Base is therefore in the document and not in the history: undo at start does nothing, and no new step is recorded for it. Deleting the Base is the existing delete gesture, one undo step; undo restores the exact shape (same id, position and size) because history stores the removed shape. Save writes the document as it is; Open reads it back with no special case. No new gesture is added, so the existing `undo-redo` rules cover it.

### D7: Removing the demo, and the desktop start

`src/app/demo-document.ts` is deleted; its only import is `BoardPage.tsx`. No browser test seeds it or asserts its contents: every e2e test calls `seed` itself. The desktop smoke `A window opened without a document starts blank` ran with `TTUFX_E2E=1` (the hook on), so it verified the hook's empty start, not the product start; it stays as it is, now explicitly the hook-mode scenario. A second desktop test launches without the hook and asserts, from the DOM, that the window shows one shape of kind `base`; it is added, not a replacement, and the title check stays. The `desktop-shell` requirement gains that normal-start scenario and keeps the blank one for the hook mode.

### D8: What is deliberately absent

No change to `crates/board-core`, `crates/board-model`, `crates/board-file` or `crates/board-wasm`; no change to `electron/`, `HostAdapter`, IPC or the menu; no new i18n key (the Base has no label and the zoom controls already exist); no asset; no parity fixture (the starter is not a user gesture and the camera input is already covered by `zoom-controls`). The only new decision record is `docs/decisions/0021-starter-board.md`.

## Risks / Trade-offs

- **The e2e opt-in query**: `?e2e=1&starter=1` is a test-only second flag; it adds one branch to the start path. The alternative (dropping the hook to test the starter) would make the document, history and camera unreadable and would duplicate the start path; the flag keeps one production path and the existing tests untouched.
- **A very small window**: below a board area that can hold the Base at 5 %, the camera bound wins and the margin is not 32 pixels. The spec says so; the desktop default window is 1280 × 800 and the scenario uses 500 × 360, where the margin fits.
- **First-paint geometry**: the camera is computed from the first measured board area. If the shell changes the window size before the first paint, the frame follows that measured size; the "once at start" rule is what matters, and later resizes never re-frame.
- **A missing `base` row**: `BoardPage` finds no row and therefore seeds no starting document, rather than falling back to a hard-coded size. The table has the row and the start test asserts it; a later rename of the key fails the start test, not silently.
- **The desktop test**: launching without `TTUFX_E2E` means no `window.__e2e`; the assertions use the DOM (`data-kind`, the shape id) and the window title. The test must close its own app instance; the existing `start` fixture is only for hook sessions.
