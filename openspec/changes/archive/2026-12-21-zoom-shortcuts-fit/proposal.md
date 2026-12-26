# Proposal

## Why

Issue #365 (part of #362, after `mouse-wheel-zoom` and `hand-tool`): the zoom is reachable only with the wheel, a pinch and the cluster buttons. A user with a mouse, or on a keyboard-first workflow, expects Cmd/Ctrl and `+`, `-`, `0`, and a way to bring the whole diagram into view in one gesture, which a large board makes necessary. `zoom-controls` states today that there is "no fit to content and no keyboard shortcut that changes the zoom"; the owner lifted that rule on 2026-12-14.

## What Changes

- Cmd/Ctrl and `=` (or `+`) zoom in and Cmd/Ctrl and `-` zoom out by the same ten-point step as the plus and minus buttons, about the centre of the visible board area; Cmd/Ctrl and `0` sets 100 %. The page takes these keys from the browser on the board (the page zoom of the browser does not change) and the desktop menu holds no zoom role that could take them.
- Shift and 1 fits the content of the current page in the visible board area; Shift and 2 fits the selection and does nothing when the selection is empty. Both read the physical key (`Digit1`, `Digit2`), so they work on an AZERTY keyboard. The fit keeps a margin of 48 screen pixels around the content, stays within 5 % to 800 %, and an empty page fits to 100 % about the origin.
- The zoom menu gains a fifth entry, "Fit to content" / "Ajuster au contenu", after the four levels and set apart from them by a separator; it shows its key, "Shift+1".
- The keys act on the board and on its buttons, never in an open text or a text field, which keep them, and never during a presentation. Like every zoom they are camera state: no undo step, redo stack kept, no document change, no patch.
- The rule "no fit to content and no keyboard shortcut that changes the zoom" of `zoom-controls` is lifted. The Help dialog's Camera group gets five rows (zoom in, zoom out, zoom to 100 %, fit to content, fit to the selection), the dictionaries get the new words, and two review screens show the zoom menu with its fifth entry in English and in French.

## Capabilities

### New Capabilities

### Modified Capabilities

- `zoom-controls`: the keyboard zoom shortcuts (new requirement); the menu holds a fifth entry that fits the content; the rule that excluded fit and shortcuts is lifted from "Zooming is camera state and never an undo step".
- `board-interaction`: fitting the content of the page and fitting the selection, with the keys Shift and 1, Shift and 2 (new requirement).
- `help-dialog`: the Camera group lists the five new commands.
- `i18n`: the fit entry, its key and the five new Help rows are named in both languages.
- `review-screenshots`: the two screens of the zoom menu with the fit entry are declared.

## Impact

- Page only: `src/app/board/key-bindings.ts` (commands `zoomIn`, `zoomOut`, `zoomReset`, `fitContent`, `fitSelection`, Vitest), `src/app/zoom.ts` (the pure fit camera, Vitest), `src/app/board/gateway.ts` (the keys, the content and selection boxes, the fit as one recorded `setCamera` input), `src/app/ZoomControls.tsx` (the fifth entry), `src/app/BoardPage.tsx`, `src/app/ui.css`, `src/app/help/shortcuts.ts`, `src/i18n/`, `e2e/screens/`; the exact-menu and Help inventories of the existing e2e tests change with their modified scenarios.
- Desktop shell: a guard in `electron/menu-template.test.ts` that the menu holds no zoom role or accelerator on these keys; no shell code change expected, nothing goes through the HostAdapter, the preload or IPC.
- No Rust change, no new input type, no file format change: a keyboard zoom is the existing recorded `zoomTo` input of the buttons and a fit is the existing recorded `setCamera` input of the Hand, so parity fixtures and files replay unchanged.
