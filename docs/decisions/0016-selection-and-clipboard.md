# 0016 - Selection by region, the clipboard, and Open in a new window

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" and of the two real checks on a Mac (Control and drag, the keyboard commands in Chrome and Safari), see "To check by the owner" (change `selection-clipboard`, 2026-10-21). The owner decided before the design (2026-10-21): the lasso key is the physical Control on every platform, Mac included; the clipboard is the system one; Cmd/Ctrl+N is left to the desktop shell; Open opens the file in a new window (a new tab in the web build).

## Context

After 0015 the board selected one shape, or several with Shift-click, and nothing more. There was no way to take a group at once, to repeat a Base with its members, or to move work between windows, and Save and Open had no keyboard shortcut. `docs/prd.md` (section 5) already counts paste among the gestures that must respect the Base footprint.

## Decision 1: one brush, one region test

A press on the background (a point where `hit()` finds nothing, the empty inside of a Base included) that moves 4 screen pixels becomes `Gesture::Brushing`. A rectangle is a region of four points, a lasso is the path of the pointer closed back to the press point, and both go through one function in `crates/board-core/src/brush.rs`: a point is inside a region by the non-zero winding rule (a loop drawn twice, or crossing itself, still counts), a Base is touched when its outline crosses the region or lies inside it (a region wholly inside it touches nothing, so what it holds stays reachable), and any other shape when the region overlaps its surface (edge crossing, a vertex of one inside the other). A bounding-box check comes first. The selection is recomputed at each move, replaces the selection or, with Shift held at the press, is added to the one of before; Escape gives the selection of before the press back. Nothing is a record, so a brush can never be an undo step. `Delta.brush` (`Rect` or `Lasso`, in document coordinates) is what the scene draws, in screen pixels above the shapes and below the handles. The avatar toolbar is hidden while a brush runs (`Delta.dragging` also covers it). The name drawn under an avatar is not part of its surface for the brush; the page measures it and the brush is about shapes.

## Decision 2: Control, read at the press, and macOS

Control and Shift are read at the press only. A press with Control on a shape is a plain press. On macOS a click with Control is a right click: the gateway cancels `contextmenu` on the board when `ctrlKey` is set (the board has no menu of its own), treats `pointercancel` as a release, and the core only sees `mods.ctrl`. A synthetic test cannot prove the real gesture on a Mac, so it is on the list of the owner's checks. The fallback, if Control fails there, is Option on macOS only: one constant in the gateway, a wording change in the spec of the lasso, nothing in the core.

## Decision 3: duplicate and paste are one insertion of copies

`editor_copy.rs` holds `copy_fragment` and `insert_copies`. A copy is the selection plus the members of the selected Bases, in paint order. Each copy takes a new id from the counter, its `parent` is remapped to the new ids (a parent outside the group is dropped), the group is moved by the anchor (an offset of 24 for a duplicate, the center of its box on the pointer for a paste), then, if the rule is on and the group holds a Base, `placement::place` pushes it clear of the other Bases as one rigid body. `place` now takes the polygons of a group (the Bases and their copied members); a group of one Base gives exactly the places the single `place` gave (recorded values in the tests, and the placement tests are unchanged). Each copy is inserted at the paint index of its kind in the order of the fragment, a member with no parent among the copies takes `parent_for` its center, and one `Entry` of `Op::Create` is recorded with the final shapes, so redo does not search again. The selection after the insertion is the copies that have no parent among the copies (a copied Base, not the members that came with it). The duplicate is `KeyDown d` with `accel` (ignored with Shift or Alt) and replays from the log. `Input::Paste` carries the fragment as data in the log, like `TextMeasured`, so a recorded session replays with no clipboard and no codec. A cut is the page's copy followed by the existing `DeleteSelection`. Duplicating does not touch the clipboard.

## Decision 4: the system clipboard, a text with a mark

The page listens to `copy`, `cut` and `paste` on the document and uses `event.clipboardData` (`text/plain`): no permission prompt, the same events in every engine, and the page decides nothing (`boardOwnsClipboardEvent`, tested in Vitest: a text open, a gesture running, a text field or an editable element outside the board all keep the browser's behavior). When the board owns the event it cancels it, even with nothing selected, so that the clipboard is left as it is. The codec is `board-file/src/clipboard.rs` (the only crate with `serde_json`): `{"ttufx":"clipboard","version":1,"shapes":[...]}`. Reading is strict, because a clipboard is untrusted input: the mark and version 1 must match; more than 10 000 shapes, a kind with no definition, a number that is not finite, two shapes with one id, a missing field, or text that is not JSON refuse the whole text; a `parent` outside the fragment is dropped. **The ids of a copy are local to it** (`c0`, `c1`, ... in paint order), so that the text holds no id the document issued, as the spec says; this is decided in `copy_fragment`, not in the codec. The text is not versioned with `.ttufx`. No asset travels yet (no shape uses one): when one does, the fragment will carry its asset ids and the paste will need the bytes.

### Spike verdict (task 1.2, Playwright 1.64, macOS)

| | `copy`, `cut`, `paste` reach `document` with nothing selected | `clipboardData` written and read | copy in one page, paste in a second page of the same context |
|---|---|---|---|
| Chromium | yes | yes | yes |
| WebKit | yes | yes | yes |

The fallback of two `HostAdapter` methods (design D4) was not needed. Not verified: Linux CI, where the first run will tell. The clipboard of a Playwright engine process is its own: `clipboard.spec.ts` ran three times in a row with parallel workers in both engines (252 passes) with no race.

## Decision 5: Save and Open from the keyboard are page commands, not inputs

Cmd/Ctrl+S and Cmd/Ctrl+O call `save()` and `open()`, the same methods as the buttons, are canceled for the browser, ignore the Shift and Alt variants, ignore key repeat, and work wherever the focus is (a toolbar button, an open text). `save()` ends the edit session first, so that the file holds what was typed. Cmd/Ctrl+D is canceled with undo and redo.

## Decision 6: Open in a new window

`HostAdapter` gains `openInNewWindow(file)` (answers `opened` or `blocked`) and `initialFile()`. `open()` asks the host for a file, has the core check it (`Board.check_file`, the decoder with its result dropped), shows the alert in this window for a refused file, and otherwise asks for a window; the current window is never touched. The web implementation opens `this page#open` and hands the file over by `postMessage` (`src/host/handover.ts`, pure and tested without a browser): the new page posts `ready`, the opener answers with the name and a copy of the bytes, both sides check `origin` and `source`, the opener stops listening after 30 s, the new page starts blank after 5 s. No storage, no token. The new page removes `#open` from its address, so a reload starts blank; its `initialFile()` is asked once per page, because React runs an effect twice in development. If `window.open` returns `null`, the alert offers a link whose click asks again, from a real click, which browsers allow. A browser lets a page open a window only shortly after a user action and choosing a file can take longer: Chrome and Firefox will often allow it, Safari less often. The desktop shell makes this go away. `openCount()` of the test hook now counts every Open that ended, a canceled chooser included.

## Values chosen by the editor (not unFIX facts)

Duplicate offset 24 document units; a pasted group at the pointer; path thinning at 2 screen pixels and a cap of 512 points; the limit of 10 000 shapes in a clipboard text; the hand-over waits 5 s; the brush look (1 px stroke `#2f80ed`, fill 10 %). Pasting twice with the pointer still lands the second group on the first (Bases are pushed beside it by the rule, other shapes stack). The owner's answer is recorded here before the change is archived: *(to fill in at 12.5)*.

## Measures

Lasso of 400 points on the baseline document (10 Bases, 200 shapes, zoom 0.6, `fluidity.spec.ts`), 95th percentile of a pointer move, whole handler: Chromium 2.2 ms, WebKit 2 ms; budget 8 ms. The remedy of the design (test only the shapes whose box meets the box of the path) was not needed. Since 2026-10-25 this measure is no longer enforced: the lasso performance test is disabled until the lasso is reworked (`docs/open-questions.md`, "Deferred").

## Consequences

- The parity fixture `selection-clipboard` records a rectangle, a Shift rectangle, a lasso, an Escape, a duplicate of a Base beside another Base, a copy and a paste, a cut, undo and redo; it replays bit for bit natively, in Chromium and in WebKit, and the six older fixtures are unchanged.
- About 40 call sites of the `openFile` helper changed: it returns the page of the new window, and `openFileRefused` is for the files that must open nothing.
- Out of this change: Select all, the wrap mode of the rectangle, Alt-drag clone, Save As, Cmd/Ctrl+N (it comes with the desktop shell), pasting images or foreign text (taken up later by decision 0053), a context menu, an unsaved-changes warning (no longer needed), the placement of a copy of an avatar inside a Crew (P3).

## To check by the owner on a Mac

Control and drag on the background in Chrome and Safari (no context menu, the lasso follows the pointer, the release ends it); Cmd+D, Cmd+C, Cmd+X, Cmd+V on shapes; Cmd+S and Cmd+O in both browsers (no browser dialog, the file opens in a new tab or the blocked-window alert shows); copy in one tab and paste in another.
