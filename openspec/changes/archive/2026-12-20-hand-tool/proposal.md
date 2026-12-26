# Proposal

## Why

Issue #363 (`mouse-wheel-zoom`, decision 0142) gave mouse users a temporary Hand (Space and a drag) and a middle-button pan, but a user who wants to look around a large board without touching it, or who has no middle button and no free hand for Space, still has no way to make a plain drag pan. Issue #364 (part of #362) asks for the permanent Hand that diagram editors commonly offer, built on the temporary one.

## What Changes

- A Hand toggle (`aria-pressed`) joins the bottom-right cluster, after the zoom controls and before the laser toggle: a separator stands between the plus button and the Hand, and the Hand and the laser sit together after it. Its pictogram is Lucide `hand` (ISC), added to `assets/pictos/`. Its name and tooltip are "Hand (H)" in English and "Main (H)" in French.
- The H key, with no modifier and the focus on the board, turns the Hand on. While it is on, the cursor over the board is an open hand, and a primary mouse or pen press and drag anywhere on the board pans exactly as the temporary Hand does (closed hand, the point under the pointer stays under it); a press never selects, deselects, opens, creates, resizes or moves anything. The controls of the page keep working.
- The V key, Escape, or a second press on the toggle returns to the selection tool; choosing a creation tile (the palette, the Post-it button of the tablet toolbar) leaves the Hand and arms that tool. Turning the Hand on disarms an armed creation tool. The Hand and the laser pointer exclude each other: turning one on turns the other off.
- H and V are free on the board today (no core key, no page command uses them without a modifier); the presentation keeps H as its highlighter because it consumes the keys first; Cmd/Ctrl+V stays paste. In an open text, a text field, a menu, a dialog or on a focused control, H and V keep their normal behavior.
- Holding Space while the Hand is on changes nothing and releasing it keeps the Hand; the middle-button pan works as before.
- Every Hand pan is local camera state (no document change, no patch, no undo step); choosing or leaving the Hand is no undo step either and the Hand is not stored (a reload starts with the selection tool). It works for readers and on read-only boards; it does nothing during a presentation, presented or followed, and is still on when the presentation ends. An open text stays open when the toggle is pressed or the board is dragged with the Hand.
- Touch keeps the behavior of `touch-input` on every device, the Hand on or off; the tablet touch toolbar is unchanged; a phone has no cluster, and H there only affects a mouse.
- The Help dialog's Camera group gets two rows (Hand, H; back to the selection tool, V), the dictionaries get the new words, and new review screens capture the toggle off, on, and the closed hand during a Hand drag.

## Capabilities

### New Capabilities

### Modified Capabilities

- `board-interaction`: new requirements for the permanent Hand and for leaving it; Escape leaves the Hand before its other meanings; navigation with the Hand is camera state and never an undo step; the board read-only during a presentation, presented or followed, refuses the Hand's pan and cursor; the mouse Hand pans on a phone too.
- `zoom-controls`: the cluster holds the Hand toggle between the zoom group and the laser toggle; the list of the cluster's commands includes it.
- `laser-pointer`: a press on the Hand toggle leaves the laser mode and turns the Hand on.
- `help-dialog`: the Camera group lists the Hand (H) and the selection tool (V).
- `i18n`: the Hand toggle and the two new Help rows are named in both languages.
- `review-screenshots`: the Hand screens are declared.

## Impact

- Page only: `src/app/board/hand.ts` (the Hand state gains a permanent flag, Vitest), `src/app/board/key-bindings.ts` (commands `handTool` and `selectTool`, Vitest), `src/app/board/gateway.ts` (the Hand tool state, its keys, its publication to the page, leaving it on `setTool`), `src/app/ZoomControls.tsx`, `src/app/BoardPage.tsx` (the toggle, the exclusion with the laser), `src/app/zoom.ts` (`CLUSTER_WIDTH`), `src/app/help/shortcuts.ts`, `src/i18n/`, `assets/pictos/ui-hand.svg` and its README row, `e2e/screens/screens.ts`.
- No Rust change, no new input type, no file format change: a Hand pan is the existing recorded `setCamera` input of the temporary Hand, so parity fixtures and files replay unchanged.
- No shell-specific part: nothing goes through the HostAdapter, the preload, the server or the codec.
