# 0125 - Phones and tablets: a view-only phone, finger editing on a tablet

**Status**: Proposed (owner's decisions of issue #243, 2026-12-02; change `mobile-touch`). Follows 0101 (two products on one engine, live workshops) and 0020 (the camera is never an undo step).

## Context

Participants of a workshop bring phones and tablets. The owner decided: a phone joins a board by its link, sees it, pans and zooms with fingers, follows the facilitator and the presentation and sees the pointers, but edits nothing; a tablet does the same and also moves a shape, creates a Post-it and edits a text with a finger, through a minimal touch toolbar. Full touch editing (resize, connectors, rich text toolbar) is out of scope, and the desktop gestures stay unchanged. Before this change a finger was a mouse: on the background it drew a rectangle, and a second finger opened a second press.

## Decision

- **D1. The device class** (`src/app/touch/device.ts`, pure): a coarse primary pointer (`matchMedia('(pointer: coarse)')`) with a short side under 600 CSS pixels is a **phone**, from 600 a **tablet**, anything else a **desktop**; the desktop shell is always a desktop. Computed at load and on every `resize` (`useDeviceClass`). Neither the user agent nor `maxTouchPoints` is read (a touch laptop with a mouse stays a desktop).
- **D2. Fingers are classified per pointer**: every `pointerType === 'touch'` pointer goes to the touch tracker, whatever the class; mouse and pen pointers keep their path unchanged. The class only decides the rights (a phone forwards no touch press to the core) and the layout.
- **D3. The tracker** (`src/app/touch/gestures.ts`, a pure state machine): a first finger on the background (the core's `touches_background`) pans; on a shape it is forwarded to the core as a mouse press on a tablet; on a phone every first finger pans. A background tap that moved less than 4 pixels is a click (clears the selection) except on a phone. A second finger cancels a forwarded press (`CancelPress`) and pinches: the zoom follows the ratio of the distances, within 5 % and 800 %, about the document point that was under the first midpoint. A third finger is ignored; lifting one of two fingers ends the gesture. Pan and pinch are recorded `setCamera` inputs, never undo steps.
- **D4. Core**: `Editor::touches_background(x, y)` (a query sharing the hit tests of `pointer_down`), and the inputs `CancelPress` (the gesture branch of Escape, shared through `cancel_gesture()`; nothing without a press), `Undo` and `Redo` (the same `undo_redo` as Cmd/Ctrl+Z). No existing input changes; the parity fixtures are untouched.
- **D5. The phone is view only** through `BoardGateway.setDeviceViewOnly(on)`: `setReadOnly(on)` sends `on || deviceViewOnly`, so a reconnection, which asks `setReadOnly(false)`, keeps the phone read-only; offline too. This is user experience, not a security boundary: the server still checks every patch against the roles of the join and knows nothing of device classes.
- **D6. No presence pointer from a finger**: `sendPointer` ignores touch pointers; the pointers of the others are still drawn on touch devices.
- **D7. Layout**: a phone hides the main toolbar, the palette, the style and text bars and the zoom controls, and shows a narrow top bar (participants, follow status, account menu, page control) with the notice "View only on a phone"; a tablet keeps the main toolbar and the zoom controls, hides the palette and the style and text bars, and shows the touch toolbar (not to a reader); a desktop is unchanged.
- **D8. The touch toolbar**: `role="toolbar"` "Touch tools", four labelled buttons at least 44 by 44 pixels: Post-it (arms or disarms the Post-it tool, `aria-pressed`), Edit text (opens the only selected shape whose kind carries a text, as Enter does), Undo and Redo (enabled from the history counts the gateway publishes with every delta). The press never takes the focus from an open text.
- **D9. On-screen keyboard**: the text overlay focuses its editor within the `pointerup` of the double tap or the creation, so the browser shows its keyboard.
- **D10. Undo/redo**: every touch gesture that changes the document goes through an existing core gesture (drag, tool creation, text commit), one undo step each, covered by e2e tests with the Undo and Redo buttons; online, the buttons take back only the page's own gestures.
- **D11. Tests**: `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts` on Chromium with the `iPhone 13` and `iPad (gen 7)` descriptors without their browser type; taps through `page.touchscreen`, swipes and pinches through the DevTools protocol. The WebKit runs for iPhone and iPad belong to `cross-browser-smoke`.
- **D12. Layering**: new folder `src/app/touch/`: types only from `src/core-pkg` and `src/app/collab/`, no network call (`src/layering.test.ts`, "The touch views of the page"); the gateway imports the tracker, `BoardPage.tsx` the hook and the two views. No new crate; `layering.rs` unchanged. The `HostAdapter` is not involved.

## Choices made without the owner (to confirm)

- The thresholds: a coarse primary pointer and 600 CSS pixels on the short side; the desktop shell is always a desktop.
- A phone is view only offline too; a tap on a phone selects nothing.
- The touch toolbar holds Post-it, Edit text, Undo and Redo only (no Delete); the tablet keeps the main toolbar and the zoom controls, loses the palette and the style bars; the phone hides the zoom controls.
- Lifting one of two fingers ends the gesture instead of switching to a pan.
- `CancelPress` under the drag threshold gives back the selection of before the press.
- The `Undo` and `Redo` inputs follow the key in every respect (they wait for the end of a gesture and belong to an open text).
- The touch toolbar and the phone notice speak the language of the window, which is the language of the document (English unless the document records French, spec `i18n`), not the locale of the browser.
- The WebKit iPhone and iPad runs are delivered by `cross-browser-smoke`.
