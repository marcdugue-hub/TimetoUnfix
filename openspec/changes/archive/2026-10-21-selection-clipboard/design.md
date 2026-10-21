# Design

## Context

State after `avatar-smileys`. The core (`crates/board-core/src/editor.rs`) turns raw `Input` events into document changes: a press on a shape or on the background becomes a `Gesture::Pointing`, which turns into `Translating` after 4 screen pixels (a press on the background never turns into anything today). `hit()` decides what a click reaches: a Base by its outline, any other shape by its surface. `delete_selection`, `create_shape`, `paint_index`, `parent_for` and `issue_id` already hold the rules a copy needs (`editor_lifecycle.rs`). `placement.rs` finds the place of one created Base beside the Bases it would overlap. History entries are lists of `Op::Create`, `Op::Delete` and `Op::Modify`; undo and redo apply them directly. The page forwards pointer and keyboard events untouched (`BoardGateway`, `src/app/board/gateway.ts`) and already holds `save()` and `open()` behind the toolbar buttons and a `HostAdapter` (`src/host`) with `openFile`, `saveFile`, `locale`, `openExternal`. See `proposal.md` for why and scope, the four delta specs for behavior.

Constraints: layers stay apart (`crates/board-core/tests/layering.rs`, `src/layering.test.ts`): `board-core` has no file library and no `serde_json`; `board-file` is the only crate with `serde_json`; only `BoardGateway` imports values from `src/core-pkg`. Everything the user does is an `Input` that replays identically from a log: no clock and no random source in the core. One gesture is one undo step.

Shell-dependent parts, through the `HostAdapter`: **opening a document in a new window**, and the document handed to that window at start (D6). Nothing else. The clipboard events (`copy`, `cut`, `paste`) and the keyboard are the same in every shell, like pointer and keyboard input today, so they stay in the page and are not in the `HostAdapter` (decision 0001). Cmd/Ctrl+N is not part of this change (a browser cannot let a page take it); the desktop shell will bind it.

## Goals / Non-Goals

**Goals:**
- Rectangle and lasso are one mechanism (a region and a touch test), not two.
- Duplicate and paste are one mechanism (insert a group of copies), so ids, membership, paint order and placement are written once.
- A recorded session with a brush, a duplicate and a paste replays bit for bit natively, in Chromium and in WebKit.

**Non-Goals:**
- Select all, wrap mode of the rectangle, Alt-drag clone, Save As, Cmd/Ctrl+N, pasting images or foreign text, a context menu (see the proposal).
- A file format change. The clipboard text is its own small format with its own version.

## Decisions

### D1: One brush gesture; the rectangle is a lasso with four points

New `Gesture::Brushing` after `Gesture::Pointing` on the background (a press whose `hit()` found nothing), once the pointer has moved 4 screen pixels. It holds: the selection of before the press, whether Shift was held, whether Control was held at the press, and the path in **document** coordinates (so that a wheel pan during the gesture keeps the shape right). For the rectangle the region is the four corners of press point and pointer; for the lasso it is the path, closed. At each move the core recomputes the selection: the shapes touched by the region, replacing the selection or added to the one of before. The region test is one function in a new `crates/board-core/src/brush.rs`, built on `geometry.rs`:

- A region is a polygon. A point is inside it by the **non-zero winding rule**, so a loop drawn twice or crossing itself still counts as inside.
- A **Base** (role Container) is touched when a vertex of its outline polygon is inside the region, or an edge of the outline crosses an edge of the region. A region wholly inside the outline touches neither, so the inside of a Base stays reachable. Same reading as the hit test: `distance_to_outline`.
- **Any other shape** is touched when the region overlaps its surface: an edge crossing, a vertex of the region inside the shape, or a vertex of the shape inside the region. The name drawn under an avatar is not part of the surface here (the page measures it, the brush is about shapes).
- A bounding-box check comes first, so that 200 shapes and a lasso of a few hundred points stay far below the 8 ms budget of "Interaction stays fluid" (`board-core`). The lasso path is thinned: a point is added only once the pointer has moved 2 screen pixels from the last one, and the path is capped at 512 points (the oldest points are merged by dropping every second one). These two numbers are ours to change.

`Delta` gains `brush: Option<Brush>` where `Brush` is `Rect { x, y, w, h }` or `Lasso { points }` in document coordinates, `None` outside the gesture. The scene draws it above the shapes and below the handles, with a stroke and a light fill that stay the same width on the screen at every zoom, as the selection outline does. The page decides nothing.

Escape during the gesture puts the selection of before back, drops the brush and goes to `Canceled`, as it does for a drag. Release keeps the selection. Nothing about a brush is a record, so it can never become an undo step (`undo-redo`).

Control is read **at the press** (`Mods.ctrl`), not at each move. A press with Control on a shape is a plain press: Control only matters on the background. Shift is read at the press as well, for the same reason.

Alternatives considered:
- **A distinct code path per shape for the rectangle** (cheap axis-aligned test) and another for the lasso. Rejected: two sets of rules to keep the same, and rotated shapes (`rotation` exists in the model) would need the general test anyway.
- **Wrap mode** (only shapes wholly inside). Not built; tldraw offers it with a modifier, the owner asked for Control to mean the lasso, so the modifier is taken. Listed as out of scope.
- **Taking the `Idle` press to the background as a gesture of its own.** Rejected: `Pointing { target: None }` already exists and records the press point and Shift; it only needs to turn into `Brushing`.

### D2: Control and the macOS context menu

On macOS a click with Control held is a right click: the browser raises `contextmenu` and may swallow the release. The gateway therefore cancels `contextmenu` on the board when `ctrlKey` is set (the board has no context menu of its own in this change), and the core reads the press as an ordinary primary press with `mods.ctrl`. The pointer is captured on press as it is today, so the moves and the release reach the board.

Risk: this is the one behavior Playwright cannot prove for real, because it synthesizes `ctrlKey` and never makes the operating system raise the menu. Mitigation: the e2e test checks that the `contextmenu` event of a Control press is canceled and that the lasso works with synthetic events; **the owner checks the real gesture on a Mac** (Chrome and Safari) before the change is accepted (task 12). If it fails there, the fallback is Option (Alt) on macOS only, a one-constant change in the gateway that leaves the core untouched (the core only sees `mods`, and the spec wording changes in one place). The gateway also treats `pointercancel` as a release, so that a browser that cancels the pointer never leaves a gesture open.

Cmd-click on a link keeps working since Cmd is not Control on macOS; on Windows and Linux, Ctrl-click opens a link of an open text only (no link exists on the board outside a text edit), so it does not meet the lasso.

### D3: Duplicate and paste are one insertion of copies

A new `crates/board-core/src/editor_copy.rs` (a sibling of `editor_lifecycle.rs`) holds:

```rust
// board-model, data only
pub struct Fragment { pub shapes: Vec<Shape> }        // in paint order, ids only meaningful inside it

// board-core
impl Editor {
    pub fn copy_fragment(&self) -> Option<Fragment>;  // selection + members of selected Bases
    fn insert_copies(&mut self, fragment: &Fragment, anchor: Anchor);   // Anchor::Offset(24, 24) | Anchor::Center(Pt)
}
```

`copy_fragment` reads `moving_set()` (the selection plus the members of the selected Bases, the same set that Delete removes) in paint order. `insert_copies` does, in this order:

1. Give each shape a new id from `issue_id` in fragment order, and remap `parent` to the new ids; a `parent` outside the fragment is dropped.
2. Compute the target: `Anchor::Offset` moves the group by (24, 24); `Anchor::Center(p)` moves the group so that the center of its bounding box is `p`. The bounding box is the union of the boxes of the shapes of the fragment, members that overhang included.
3. If `non_overlap` is on and the group holds a Base: search a place with `placement::place`, generalized to a group (below), with the footprints of the existing Bases as obstacles. The group moves rigidly; the result is recorded as it is, so redo does not search again (same rule as a created Base).
4. Insert the copies one by one at `paint_index(def)` of their kind, in fragment order, which keeps the order of the originals among themselves.
5. A copy with no parent among the copies gets `parent_for(def, center)` (a member inside a Base, none otherwise).
6. Record one `Entry` of `Op::Create`, set the selection to the copies that have no parent among the copies, mark the shapes dirty and the paint order dirty.

**Placement of a group.** `place` takes `shape_at: Fn(Pt) -> Poly` for one shape. It becomes `Fn(Pt) -> Vec<Poly>`: the polygons of the Bases of the group and of their copied members, centered so that the center of the group's bounding box is the point. A candidate is blocked when any of its polygons is closer than the padding to a part of an obstacle; the push is along the ray from the middle of the blocker to the group center, the fallback is to the right of everything. The creation of one Base calls it with a one-element vector, and the existing placement tests must pass unchanged (task 3). A group with no Base is never searched: only Bases are subject to the rule, as when creating.

The duplicate is the `KeyDown` of `d` with `accel` (the core already receives `accel`); it is handled in `key_down` next to Delete and Enter, so it needs no new input and replays from the log. It is ignored in the same cases as Delete (a gesture running, a text open: the `editing` guard in `handle` already covers it).

`Input::Paste { fragment, x, y, t }` carries the fragment **as data in the log**, like `TextMeasured` and `TextExtent`: a recorded session replays with no clipboard and no codec. `x, y` is a screen point; the core turns it into a document point with the camera. A cut is the page's copy followed by the existing `DeleteSelection` input.

Alternatives considered:
- **Offset a pasted group from its originals** (as tldraw does) rather than putting it at the pointer. Rejected: a paste from another document has no originals, and the pointer is where the user is looking. Pasting twice with the pointer still puts the second group on the first; Bases are pushed beside by the rule, other shapes stack. Accepted for now and listed in the open questions of the docs.
- **Duplicate = copy then paste through the clipboard.** Rejected: it would overwrite the user's clipboard, which duplicate must not do.
- **Selecting every copy**, members included. Rejected for the simpler rule "copies with no parent among the copies" (a duplicated Base selects the Base, as when a Base is created or clicked: its members follow it).

### D4: The clipboard is the system clipboard, a text with a mark

The page listens to `copy`, `cut` and `paste` on the document (the events a keyboard shortcut raises) and reads and writes `event.clipboardData` with `text/plain`: no permission prompt, works for a shortcut in every engine, and no `navigator.clipboard` to await. The listener does nothing, and lets the browser act, when a text is open for editing (`editing() !== null`), when the target is an input, a textarea or a `contenteditable` outside the board, or during a drag. Otherwise it cancels the event.

- **Copy:** `Board.copy_text() -> Option<String>` asks the core for the fragment and has the codec write it. `None` (nothing selected) leaves the clipboard untouched: the listener does not cancel the event.
- **Cut:** the text as for copy, then `deleteSelection`.
- **Paste:** `read_clipboard(text) -> Option<Fragment>` (a free function of the binding, like `read_text`); on `Some` the gateway sends `Input::Paste` with the last pointer position over the board, or the center of the board when there is none (the gateway keeps it from `pointermove`, also when no button is down).

The codec is a new module of `board-file` (`clipboard.rs`), because `serde_json` is allowed only there and the layering test says so; `board-core` only knows `Fragment`. The text is JSON:

```json
{"ttufx":"clipboard","version":1,"shapes":[ ...shapes as in document.json... ]}
```

It holds no document id, no setting and no history. Reading is strict, because a clipboard is untrusted input: the mark and the version must match; more than 10 000 shapes are refused; a kind with no definition refuses the whole text; a number that is not finite refuses it; two shapes with one id refuse it; a `parent` that is not in the group is dropped. Anything else is not a copy and is ignored. No asset travels yet (no shape uses one); when one does, the fragment will carry its asset ids and the paste will need the bytes (a later change, noted in the decision record).

Alternatives considered:
- **A custom MIME type** (`application/x-ttufx`) so that other applications do not receive JSON text. Rejected: browsers keep custom types only inside one page's `clipboardData`, not on the operating system clipboard, which would break paste between windows. A text with a mark works everywhere; pasting it into a text editor shows JSON, which is acceptable.
- **`navigator.clipboard.readText()` on Ctrl+V.** Rejected: it asks permission in Chrome and shows a menu in Safari; the `paste` event needs neither.
- **An internal clipboard** (rejected by the owner for paste between windows, 2026-10-21).

Risk: whether a `copy` event is raised by Cmd+C when nothing is selected in the page, in WebKit. Tldraw and Excalidraw rely on the same events, but the first task of the group runs a small test in Chromium and WebKit with Playwright's keyboard before anything else. If WebKit fails, the fallback is to handle `keydown` for the three shortcuts and go through two new `HostAdapter` methods (`readClipboard`, `writeClipboard`), at the price of a permission prompt in Chrome.

### D5: Save and Open shortcuts are page commands, not inputs

`Cmd/Ctrl+S` and `Cmd/Ctrl+O` call `BoardGateway.save()` and `open()`, the same methods as the buttons. They are not gestures on the document, so they are not `Input`s and not in the log (as today). The gateway cancels the event for the browser (`preventDefault`), and ignores `Shift` and `Alt` variants, which are other commands (Save As is not built). They also work while a shape is open: `save()` first calls the existing `endEdit()`, which commits the text as a click outside does, so the file holds what was typed. `Cmd/Ctrl+D` is canceled by the gateway for the browser (bookmark) in the same place as undo and redo are today.

### D6: Open in a new window

`HostAdapter` gains two methods:

```ts
openInNewWindow(file: HostFile): Promise<'opened' | 'blocked'>
initialFile(): Promise<HostFile | null>   // the document this window was opened for, if any
```

The flow of `BoardGateway.open()` becomes: `host.openFile()` (unchanged) → `Board.check_file(bytes)` (new binding: the codec's `decode`, result dropped, no session touched; returns the `OpenCode` or nothing) → on a code, the existing alert in this window → otherwise `host.openInNewWindow(file)`. The current document, history, selection and camera are never touched. At start, `BoardPage` calls `host.initialFile()` before the first paint; a file there goes through the existing `board.open(bytes)` and sets the file name, which is the code of the current Open.

The web implementation: `window.open(<this page>#open)` after the file is chosen, then the hand-over by `postMessage` with the `opener`: the new page, if its hash says `open` and it has an `opener`, posts a ready message; the opener answers with the name and the bytes (transferred), both sides checking `event.origin` and `event.source`. No storage, no token, nothing left behind. A new page that gets no answer within 5 seconds starts blank. If `window.open` returns `null`, the answer is `'blocked'` and the gateway raises an alert with a link (`error.windowBlocked` in both dictionaries) whose click calls `openInNewWindow` again, from a real click, which browsers allow.

The honest limit, to say to the owner: a browser lets a page open a window only for a short time after a user action, and choosing a file can take longer. Chrome and Firefox will often allow it, Safari less often; the blocked case is common enough that it has a spec scenario and a visible fallback rather than being left to chance. The desktop shell makes this go away (it will open a real window in `openInNewWindow` and read its own argument in `initialFile`).

Alternatives considered:
- **Open a blank window at the keystroke, fill it after the chooser.** Robust against the blocker but the new tab takes the focus before the chooser, so the user sees a blank tab and a chooser belonging to another one. Rejected for the experience.
- **`IndexedDB` hand-over with a token in the URL.** Survives a closed opener and a reload, at the cost of storage to clean up and a token. Rejected as heavier; a reload of the new tab starting blank is acceptable.
- **Keep Open as a replacement for now** (the owner's second option, declined on 2026-10-21).

**Cost for the existing tests**: every spec that calls `openFile` from `e2e/helpers/files.ts` (about 60 call sites) today reads the opened document in the same page. The helper now returns the page of the new window (Playwright's `popup` event), and the call sites read from it. The change is mechanical and is a group of tasks of its own (group 8), done before the new scenarios so that the suite stays green.

### D7: Fixtures and parity

A new fixture `selection-clipboard` is recorded from a real session: a rectangle, a Shift rectangle, a lasso, an Escape cancel, a duplicate of a Base with members beside another Base, a copy and a paste with `Input::Paste` (the fragment in the log), a cut, undo and redo. It is replayed natively by `cargo test` and in both browsers, and the six older fixtures must replay unchanged. Pointer events with `mods.ctrl` and `mods.shift` are already part of `Input`.

### D8: Performance

The brush recomputes the selection at each move. The budget is the one of "Interaction stays fluid at baseline size" (`board-core`): 8 ms at the 95th percentile on 10 Bases and 200 shapes. A task adds a measure of a lasso with 400 points on that document to `e2e/fluidity.spec.ts`; if the budget is missed, the first remedy is to test only the shapes whose box meets the box of the path, kept up to date incrementally.

## Risks / Trade-offs

- **Control-click on macOS** → synthetic tests cannot prove it; real check by the owner, Option as the fallback (D2).
- **The `copy` event in WebKit with an empty page selection** → a small test first; fallback through `HostAdapter` (D4).
- **Popup blocker** → alert with a one-click link (D6); disappears with the desktop shell.
- **A paste puts a text of JSON into any text field outside the board** → accepted (D4).
- **About 60 test call sites change** → a typed helper change, done first and alone, so that a failure points at the helper and not at a scenario.
- **A lasso over many shapes costs more than a click** → box test first, thinned path, a measure (D8).
- **A second paste lands on the first** → accepted; Bases are pushed beside by the rule, other shapes stack. To review with the owner once used.
- **Reload of a new tab loses its document** (no storage) → accepted; the same as a blank page today.

## Migration Plan

No file migration: the file format does not change, and the clipboard format starts at version 1. The change is merged by pull request from `change/selection-clipboard` once CI is green. Rollback is a revert; no data is rewritten.

## Open Questions

- To judge by the owner after trying it in Chrome and Safari: how often the browser blocks the new tab after the chooser (D6). The choice of a new tab for the web build was made on 2026-10-21; only the fallback may change.
- To review by the owner after use: the duplicate offset (24, 24) and the paste at the pointer, versus an offset from the originals.
- Cmd/Ctrl+N and a real window come with the desktop shell; the web build cannot take Cmd/Ctrl+N.
