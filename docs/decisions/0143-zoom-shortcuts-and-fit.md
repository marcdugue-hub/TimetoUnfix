# 0143 - Zoom shortcuts and fit to content

**Status**: Proposed (change `zoom-shortcuts-fit`, 2026-12-21; issue #365, part of #362). It lifts the exclusion of decision 0020 ("no keyboard shortcut, no fit to content"), which the owner lifted on 2026-12-14.

## Decisions of the owner

- Cmd/Ctrl and `=` (or `+`) zooms in and Cmd/Ctrl and `-` zooms out by the ten-point step of the plus and minus buttons, about the centre of the visible board area; Cmd/Ctrl and `0` sets 100 %.
- Shift and 1 fits the content of the current page in the visible board area; Shift and 2 fits the selection (nothing when it is empty).
- The zoom menu gains a fifth entry, "Fit to content" / "Ajuster au contenu", after the four levels and set apart from them.

## Decisions taken for the change

1. The five keys are five commands of the key table (`key-bindings.ts`): `zoomIn`, `zoomOut`, `zoomReset`, `fitContent`, `fitSelection`. The zoom keys ignore Shift (`anyShift`) and also press by other characters and physical keys (`also`: `+`, `Equal`, `NumpadAdd`, `Minus`, `NumpadSubtract`, `Digit0`, `Numpad0`), so the Help table keeps one row, one key, per binding. The fit keys read the physical keys `Digit1` and `Digit2` with Shift and no other modifier, so they work on an AZERTY keyboard.
2. The gateway runs them where the board owns a key (`pageKeyOwner`), with the default prevented, so the browser never zooms the page; an open text, a text field and a dialog keep them. The desktop menu holds no zoom role and no accelerator on these keys (a guard test pins it); no View-menu entry is added. A held `=` or `-` repeats; reset and fit do not. During a presentation its capture listener consumes every key first.
3. Steps reuse `stepZoom` and the recorded `zoomTo` input (`BoardGateway.zoomStep`, now also taken by the plus and minus buttons). The fit is the pure `fitCamera` of `src/app/zoom.ts` plus one recorded `setCamera` input: no core change, no new input, no file or protocol change, replays unchanged. It is camera state: no undo step, redo kept, no patch.
4. The fit area is the board root that `zoomTo` and `starterFrame` measure (right of the palette column); the top bar and the cluster floating over it are not deducted. Margin 48 screen pixels, zoom within 5 % to 800 % and not rounded, no cap at 100 %; an empty page fits to 100 % about the origin.
5. The content of a page is every shape and connector (a connector by its box and the points of its route), rotated boxes by their bounds, locked elements included; the selection fit is the same over the selected elements (a selected group gives its members).
6. The menu entry is a `menuitem` with `aria-keyshortcuts`, never checked, after a separator, showing "Shift+1" in both languages; the arrow cycle covers the five entries.
7. The Help dialog gains five rows in the Camera group, between "Pan with the middle button" and "Hand tool"; zoom in shows `=` only.

## Hypotheses (decided without the owner)

The numpad keys and Shift are accepted for the zoom keys; held `=`/`-` repeat; the fit does not deduct the top bar or the cluster; locked elements count; the fit zoom is exact; the zoom keys are left to the text in an open text; no View-menu entry; the new Help rows sit before the Hand rows; the laser, when on, keeps swallowing keys it does not know (existing behaviour).
