# Design

## Context

`zoom-controls` (decision 0020) built the cluster and its rule that zoom is camera state; its requirement "Zooming is camera state and never an undo step" ends with "there is no fit to content and no keyboard shortcut that changes the zoom". Issue #365 (part of #362) lifts that rule.

What exists today, read from the code:

- `src/app/zoom.ts`: the pure arithmetic of the cluster (`stepZoom`, `wholePercent`, the bounds `ZOOM_MIN`/`ZOOM_MAX`, the clearance of the toolbars). `src/app/presentation/fit.ts`: `slideCamera`, a pure camera that frames a box with a 24-pixel margin; it is the model for the fit, but its margin is a constant and the presentation keeps it.
- `src/app/ZoomControls.tsx`: the number opens a `role="menu"` of four `menuitemradio` entries (`LEVELS`), its keys (Escape, arrows over `[role="menuitemradio"]`) handled by a `keydown` listener of the cluster; the plus and minus buttons call `onZoomTo(stepZoom(...))`, which is `BoardGateway.zoomTo(level)`, one recorded `zoomTo` input about the centre of the board root.
- `BoardGateway.placeCamera({x, y, zoom})` sends one recorded `setCamera` input (centre, zoom, width, height): what the Hand and the middle pan use. It needs no core change and replays natively.
- `src/app/board/key-bindings.ts` (`KEY_BINDINGS`, `commandFor`) is the table the `keydown` of the gateway executes and the Help table is checked against. `matches` compares Shift and Alt exactly, reads `key` or, with `code`, the physical key, and a `typed` binding reads the character. `pageKeyOwner(target)` (`keyboard-events.ts`) says whether the board and the buttons of the page own a key (not a text field, an editable element, a badge number field or the page list). The `keydown` already returns early for a modal dialog and, once a text is open, for every key but Escape; the presentation consumes keys in the window capture phase first, and the laser listens in capture and swallows the keys it does not know.
- The application menu (`electron/menu-template.ts`) has no zoom role: its only `zoom` is the macOS window role, with no accelerator. Electron applies the page-zoom keys only through menu roles (`zoomIn`, `zoomOut`, `resetZoom`) or its default menu, which the shell replaces.
- No Rust code reads the keys concerned: `key_down` of the core reads Escape, Enter, Delete, Backspace, the arrows and the accelerator with A, D, G, Z, Y.

## Goals / Non-Goals

**Goals:**

- Zoom in, zoom out and 100 % from the keyboard with the same ten-point step and the same centre as the buttons; fit the content of the page and fit the selection; a fifth entry of the zoom menu that fits the content.
- One path per command (key and menu share the gateway method), no core change, no new input type, no file or protocol change, so that parity fixtures and recorded sessions replay unchanged.

**Non-Goals:**

- Entries in the desktop menu (View) for these commands; a fit that deducts the top bar or the cluster from the board area; a fit animation; the `Cmd+Shift+1` family or any other key; zoom keys on a phone or a tablet's soft keyboard.

## Decisions

### D1. The keys are five commands of the key table

`KeyCommand` gains `zoomIn`, `zoomOut`, `zoomReset`, `fitContent` and `fitSelection`, in `KEY_BINDINGS` (Vitest, `key-bindings.test.ts`, first):

- `zoomIn`: the accelerator with `key` `=` or `+`, or the physical `Equal` or `NumpadAdd`; `zoomOut`: `-` or `Minus` or `NumpadSubtract`; `zoomReset`: `0` or `Digit0` or `Numpad0`. Alt refused; Shift ignored (a US keyboard types `+` with Shift, an AZERTY keyboard types `0` with Shift); the physical Control key on macOS refused, as every accelerator binding does. The physical alternatives make the keys work whatever character the layout types under the accelerator. `matches` gains one rule, "Shift ignored", written as a new optional flag of `KeyBinding` (`anyShift`), tested first.
- `fitContent` and `fitSelection`: `{ key: '1', code: 'digit1', shift: true, accel: false, ctrl: false }` and the same with `2`/`digit2`: the physical key, Shift required, no accelerator, no Alt (the existing `code` rule), so that an AZERTY keyboard, which types `&` and `é` there, fits too (the brief's choice). The Help dialog writes them "Shift+1" and "Shift+2".

### D2. Where the keys act

In the `keydown` of the gateway, after the file commands and the presentation shortcut and after the "text is open" return, the five commands run only when `pageKeyOwner(target)` is true (the board and the buttons of the page, the zoom menu included; a text field, an editable element, a badge number field and a dialog keep their keys), with the default prevented, so that the browser neither zooms the page nor types a character. In an open text the gateway returns before reaching them: the text keeps them and the browser's own handling is left alone there. `zoomIn`, `zoomOut` run on auto-repeat (a held key keeps zooming, like the browser's own); `zoomReset`, `fitContent`, `fitSelection` ignore repeats. No special case for an open zoom menu: the keys act and the menu stays open with its checked entry following. The presentation consumes keys first and the laser swallows the keys it does not know, so neither sees them (the laser is existing behavior, not specified here). The command never reaches the core's `keyDown`.

**Shell, HostAdapter:** no shell-dependent part goes through the HostAdapter, the preload or IPC. In the desktop shell the keys reach the page because the application menu holds no zoom role and no accelerator on `=`, `+`, `-` or `0`; a guard in `electron/menu-template.test.ts` pins that (the brief: "in the desktop shell, from any menu role"). No View-menu entry is added (Non-Goals): an entry with `registerAccelerator: false` would work but is not asked.

### D3. The steps reuse `stepZoom` and the existing `zoomTo`

`zoomIn` and `zoomOut` call `onZoomTo(stepZoom(zoom, ±1))` unless at the bound, the same functions as the buttons, so the ten-point rule, the bounds and the centre of the visible board area are the buttons' (no new arithmetic). `zoomReset` calls `zoomTo(1)`. All three are the recorded `zoomTo` input. At a bound the key still cancels the browser default and changes nothing.

### D4. The fit is a pure camera plus one recorded `setCamera`

A pure `fitCamera(box | null, area, margin = 48)` in `src/app/zoom.ts` (Vitest, first; a stub that throws is the compile minimum of its Red): for a box in document units and the board area in screen pixels it returns `{ centerX, centerY, zoom }` with `zoom = clamp(min((area.w - 2m) / box.w, (area.h - 2m) / box.h), 5 %, 800 %)`, the centre of the box as the centre; a box with a zero side gives the other side's fit, and both zero the 800 % bound; `null` (an empty page) gives zoom 1 and centre (0, 0). It is not rounded: the number shows the rounded percentage, as after a wheel zoom. `presentation/fit.ts` is left alone (a 24-pixel margin and a visible part that excludes the panel are its own rules).

The area is the visible board area as the code already defines it: the board root (`getBoundingClientRect` of the board element, filling `data-testid="board-area"`), which lies to the right of the palette column (the palette is outside it, and the area is not the window). It is the very rectangle that `zoomTo` takes its centre from (the buttons' "centre of the visible board area") and that `starterFrame` and `placeCamera` measure, so a fit and a zoom step share one centre. The top bar and the zoom cluster float over that area and are not deducted from it (as `starterFrame` does not deduct them; only a slide, `goToSlide`, frames itself in the part they leave), the 48 pixels being the margin the brief gives. The gateway computes the box, converts and calls `setCamera` through a method like `placeCamera` (recorded, no patch, no history). The same method serves the keys and the menu entry (`fitContent()` and `fitSelection()` on the gateway; the menu entry is `onFit` in `ZoomControls`).

The box is the union of the rotated boxes (`boundsOf`) of every shape of the current page; a connector contributes by the box of its route, free ends included. How the page reads those boxes (the scene's shape data and the route of the connector) is left to the Apply step, which checks it with the scenario "A connector with a free end is part of the content" first; if the scene exposes only shape boxes, the free ends are read from the connector data. For the selection, the union of the boxes of the selected shapes and connectors (the selected members of a group included, as the selection toolbar's anchor already does); empty selection returns early before any `setCamera`.

### D5. The fifth entry of the menu

`ZoomControls` renders, after the four `menuitemradio` levels, a separator (`role="separator"`, a thin line in the colour of the menu border, no pointer events) and a `button role="menuitem"` `data-testid="zoom-fit"` with `data-text-ui`, its name `t('zoom.fit')` and, aria-hidden at its right, the key text "Shift+1" (a constant, the same in both languages; `aria-keyshortcuts="Shift+1"` carries it for assistive technology). It is never `aria-checked`: it is a command, not a level. Choosing it calls `onFit`, closes the menu and gives the focus back to the number. The arrow keys and the focus cycle read `[role="menuitemradio"], [role="menuitem"]`, so five entries are in the cycle. Name of the requirement: kept ("The number opens a menu of four levels") because the four levels are still the radio entries and a rename costs every reference; the fifth is a command added to it.

### D6. Dictionaries and Help

New keys in `src/i18n/en.ts` and `fr.ts`: `zoom.fit` ("Fit to content", "Ajuster au contenu"), `help.shortcut.zoomIn`, `help.shortcut.zoomOut`, `help.shortcut.zoomReset`, `help.shortcut.fitContent`, `help.shortcut.fitSelection` ("Zoom in", "Zoom out", "Zoom to 100 %", "Fit to content", "Fit to the selection"; "Zoom avant", "Zoom arrière", "Zoom à 100 %", "Ajuster au contenu", "Ajuster à la sélection"). The five rows of `src/app/help/shortcuts.ts` go between the middle-button row and the Hand rows, with `command` set to the commands of D1 so the table is checked against the bindings; the keys are `mod,=`, `mod,-`, `mod,0`, `shift,1`, `shift,2`. Zoom in shows only `=` (a second alternative with `+` would read "Cmd++").

### D7. Tests

- Vitest first: `key-bindings.test.ts` (D1), `zoom.test.ts` (`fitCamera`, D4), `help/shortcuts.test.ts` (the rows), `src/i18n/i18n.test.ts` (the keys), `electron/menu-template.test.ts` (the guard of D2).
- Playwright: `e2e/zoom-shortcuts.spec.ts` (zoom-controls scenarios of the keys), `e2e/zoom-fit.spec.ts` and `e2e/zoom-fit-online.spec.ts` (board-interaction scenarios; the online ones join the server of the e2e config), and the modified scenarios in the files that hold them today (`e2e/zoom-controls.spec.ts` for the menu, `e2e/help-dialog.spec.ts`, `e2e/i18n.spec.ts`, `e2e/screens/`). Keys are pressed with `page.keyboard` (`Control+=` on Linux/Windows runners; the accelerator through the existing helper for the platform), and an AZERTY press is a dispatched `keydown` with `key: '&'`, `code: 'Digit1'`, `shiftKey: true`.
- The existing test "No keyboard shortcut zooms" of `e2e/zoom-controls.spec.ts` presses the accelerator with `+`, `-`, `0` and asserts that nothing zooms: the owner lifted that rule, so it is changed in its own commit to the plain keys (the scenario keeps its name because `openspec validate` refuses a MODIFIED block that drops one; its text now says "with no accelerator key held"). It is not weakened: it still pins that the plain keys do not zoom.
- Existing tests that assert the exact entries of the menu or the exact rows of the Camera group change with their modified scenarios, each in its own `test` commit, and fail then because the fit entry and the rows do not exist yet.

### D8. Records

A decision `docs/decisions/0143-zoom-shortcuts-and-fit.md` lifts the exclusion stated in decision 0020 and lists the choices of this change; `docs/decisions/README.md` indexes it.

## Hypotheses (for the pull request)

Decided without the owner, from the brief's rule "simplest reading":

1. The plus accepted as `=` or `+` also on the numpad (`NumpadAdd`, `NumpadSubtract`, `Numpad0`), and the zoom keys ignore Shift; Help documents `=`, `-`, `0` only.
2. Held `=` and `-` repeat; reset and fit do not.
3. The fit area is the board area that `zoomTo` and `starterFrame` measure (the board root, right of the palette column, not the window); the top bar and the zoom cluster that float over it are not deducted, the 48-pixel margin being the brief's only clearance (a slide's `goToSlide` frames itself in the part they leave, a fit does not); no cap at 100 %, so a tiny content fits to 800 %.
4. The content of a page is every shape and connector (a connector by its route, free ends included); the selection fit the same for the selected elements. Locked elements count like the others.
5. The fit zoom is exact, not rounded to a whole percent or to ten points; the number shows the rounded value.
6. In an open text the zoom keys are left to the text and the browser (nothing prevents the default there), as the brief says "which keep them".
7. The fit entry of the menu shows "Shift+1" and is a `menuitem`, not part of the radio group; the four levels do not show shortcuts.
8. The zoom and fit keys do nothing while the laser is on (its existing key capture), and act with the zoom menu open. During a presentation none of them acts on the board, as the brief requires: the presentation's window listener in the capture phase (`presentation/mode.ts`) consumes every key and cancels its default before the gateway's `keydown` runs, so no gateway code is needed; the scenarios "A presentation leaves the camera alone" and "The fit keys do nothing during a presentation" guard it.
9. No new entry in the desktop View menu.
10. The new Help rows sit between "Pan with the middle button" and "Hand tool", so the Hand rows stay last.

## Risks / Trade-offs

- [A browser extension or the OS grabs Cmd/Ctrl and `=`] → the page cancels the event on the board; nothing more can be done in a browser.
- [Cmd+Shift+1 is a system screenshot key on macOS] → the fit key refuses the accelerator, so it never reaches it.
- [The five-entry cycle breaks an existing arrow test] → the arrows' selector is widened first, in its Red.
- [A connector's box is not available to the page] → D4 sends the Apply step to the connector data; the scenario with a free end pins it.
