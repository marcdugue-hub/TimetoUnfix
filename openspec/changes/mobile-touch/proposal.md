# Proposal

## Why

The online mode (decision 0101) is for live workshops where participants use the devices they bring. Today the board page only understands a mouse: a finger on the board starts a rectangle selection, two fingers do nothing useful, and the toolbars do not fit a phone. The owner decided on 2026-12-02 (issue #243) that a phone joins and follows a board, and that a tablet can also do basic editing by touch.

## What Changes

- The page classifies its device once it loads (and again when its size changes): **phone** (coarse primary pointer, short side of the window under 600 CSS pixels), **tablet** (coarse primary pointer, short side 600 or more), or **desktop** (everything else; the desktop app is always a desktop, whatever its screen). The desktop keeps every gesture and toolbar it has today.
- **Touch gestures on the board** (every touch pointer, whatever the class): one finger on the background pans the camera; two fingers pinch to zoom about their midpoint and pan with it; a second finger during a one-finger gesture cancels that gesture as Escape does. Camera moves are never undo steps. A finger sends no presence pointer to the other participants.
- **Phone: view only.** One finger anywhere pans (a tap selects nothing), the board is read-only like a reader's (nothing sent, no undo step) whatever the role (a user-experience flag, not a security boundary: the server keeps checking every patch against the roles of the join), the editing toolbars are hidden, and a small notice "View only on a phone" shows. The participant still sees the board, the pointers of the others, follows the facilitator's page and the presentation, and switches pages.
- **Tablet: basic editing.** A finger on a shape selects it and drags it (one undoable step); a double tap opens the text of a shape (the browser shows its on-screen keyboard); a minimal **touch toolbar** replaces the desktop toolbars: **Post-it** (arms the tool, the next tap creates a Post-it open for editing), **Edit text** (opens the text of the selected shape), **Undo** and **Redo**. A reader's tablet shows no touch toolbar.
- Out of scope (owner): resizing, connectors and the rich text toolbar by touch; the context menu by long press. The mouse and pen gestures of `board-interaction` are unchanged.
- Tests: Playwright device emulation (touch, viewport, `isMobile`) on Chromium; the iPad and iPhone runs on WebKit belong to the smoke suite of `cross-browser-smoke` (design D11).

## Capabilities

### New Capabilities

- `touch-input`: the device class, the touch gestures of the board (pan, pinch, cancel), the view-only phone, the tablet's finger editing and its touch toolbar.

### Modified Capabilities

- `board-interaction`: its gestures are those of the mouse and the pen; a touch pointer follows `touch-input`, and the desktop gestures stay unchanged on every device.
- `online-client`: a participant joins, sees and follows an online board from a phone (pointers, the facilitator's page, the presentation), with no horizontal scroll.
- `i18n`: the words of the touch toolbar and the phone notice in both languages.

## Impact

- `crates/board-core`: two inputs `Undo` and `Redo` (what the touch toolbar sends, so that the log never says a key was pressed), one input `CancelPress` (the second finger), and the query `touches_background(x, y)` (the same hit order as a press). `crates/board-wasm` exposes the query. None of them exists yet (no Undo, Redo or cancel input, no public hit query); they share the code of Cmd/Ctrl+Z, of Escape and of `pointerDown` instead of copying it (design D4). No document format change, no new crate.
- Page: a new folder `src/app/touch/` (device class, gesture tracker, touch toolbar, phone notice), the touch branch of the pointer handlers in `src/app/board/gateway.ts`, the device view-only flag kept across reconnections, the layout of `BoardPage.tsx` per class, dictionaries, `src/layering.test.ts`.
- Tests: `e2e/touch.spec.ts` and `e2e/helpers/touch.ts` (taps through `page.touchscreen`, swipes and pinches through the Chromium touch protocol), Vitest tests of the class and of the gesture arithmetic, `cargo test` of the new inputs and query.
- The server, the document file, the desktop shell and the `HostAdapter` are untouched.
