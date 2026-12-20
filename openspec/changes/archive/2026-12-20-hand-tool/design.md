# Design

## Context

Change `mouse-wheel-zoom` (#363, archive `openspec/changes/archive/2026-12-19-mouse-wheel-zoom/`, decision 0142) built the temporary Hand as a pure state machine, `src/app/board/hand.ts` (`Hand = { mode: 'off' | 'armed' | 'panning', space, button }`, functions `spaceDown`, `spaceUp`, `press`, `release`, `cancel`, `blur`, `handCursor`), wired by a few listeners of `BoardGateway.attach()` (`src/app/board/gateway.ts`): a capture-phase `pointerdown` on the board root (`handDown`) that takes the presses of the Hand before the board, `handMove` that pans through the recorded `placeCamera` (`setCamera` inputs, no patch, no history), `handUp`, `handCanceled`, the `blur` and `visibilitychange` listeners, the Space branch of `keydown` (`handEligible`, built on `pageKeyOwner`), and the cursor classes `hand-open` / `hand-closed` of the board root (`src/app/ui.css`, `!important` so they beat the hover cursors). The laser asks the gateway (`handActive`, `handTakesSpace`) through `laserHand` of `BoardPage.tsx`. The presentation consumes keys, pointer and wheel in the window capture phase first.

The cluster is `src/app/ZoomControls.tsx`: the navigation fieldset, a separator, the zoom fieldset, a separator (`zoom-laser-separator`) and the laser `IconButton` (`laser-tile`). Its footprint is `CLUSTER_WIDTH` (256) of `src/app/zoom.ts`. It is shown on every device class but the phone (`device !== 'phone'` in `BoardPage.tsx`). The page commands with a key live in `src/app/board/key-bindings.ts` (`KEY_BINDINGS`, `commandFor`), executed by the `keydown` of the gateway; a command matched there never reaches the core.

Key check (brief: "Check that H and V are free on the board"): the core's `key_down` (`crates/board-core/src/editor.rs`) reads Escape, Enter, Delete, Backspace, the arrows and the accelerator with A, D, G, Z, Y; `KEY_BINDINGS` uses H and V nowhere; paste is the `paste` clipboard event, not a key binding. So H and V without modifier are free on the board. Two places already use H: the presentation's highlighter (it owns every key while it runs) and nothing else; the laser swallows every key but Escape, Tab and the Space of the Hand while it is on.

## Goals / Non-Goals

**Goals:**

- A permanent Hand that reuses the temporary Hand's routing, pan and cursors, so both behave the same.
- No change to the core, the input format, the file format or the replay of sessions.

**Non-Goals:**

- Any change to touch gestures (`touch-input`), the tablet touch toolbar, or the phone (no cluster, so no toggle).
- A "selection tool" button: the selection tool remains the state with no Hand and no armed creation tool.
- Remembering the Hand across reloads or windows.

## Decisions

### D1. The Hand state gains a `tool` flag

`Hand` gets `tool: boolean` (the permanent Hand is on). `HAND_OFF` has `tool: false`. Two new pure functions, `toolOn(hand)` and `toolOff(hand)`, and the existing ones follow these rules (Vitest, `src/app/board/hand.test.ts`):

- `toolOn`: `tool: true`; `off` becomes `armed`; `armed` and `panning` stay.
- `toolOff`: `tool: false`; `armed` becomes `off` unless Space is `held` (the temporary Hand still holds); a running pan goes on until `release`.
- `spaceDown` while the tool is on: Space is recorded as `held` (no change of mode, no `ignored`), so `spaceUp` never turns the tool off.
- `spaceUp`: `armed` goes `off` only when the tool is off.
- `release`: back to `armed` when the tool is on or Space is held, else `off`.
- `cancel` and `blur`: end the pan; the tool stays on (`armed`, Space `up`), because a lost focus cannot leave a stuck permanent tool: it was chosen, not held.
- `press` and `handCursor` need no change: `armed` already takes a primary press and shows `grab`.

Red stub (review): the Red commit of these rules adds only the throwing `toolOn` and `toolOff` and the type-only optional field `tool?: boolean`, the compile minimum the protocol allows (`tdd-protocol.md`: "the empty minimum a compiled language needs to compile"), so that the tests, which build `{ ...state, tool: true }`, typecheck. Adding `tool: false` to `HAND_OFF` in that commit would be runtime implementation, and would break the existing `toEqual(HAND_OFF)` tests because the other functions build their states without the field; the Green makes the field required and carries it through every function.

Alternative rejected: a second state machine for the permanent Hand. One machine keeps a single owner of the presses and the cursor, and the existing gateway wiring (capture `pointerdown`, `placeCamera`, cursor classes) works unchanged for it.

### D2. H and V are page commands of the key table

`KEY_BINDINGS` gains `handTool` (`{ key: 'h', accel: false, ctrl: false }`) and `selectTool` (`{ key: 'v', accel: false, ctrl: false }`); Shift and Alt are refused because they are absent (Vitest, `key-bindings.test.ts`). The `keydown` of the gateway runs them after the presentation, the badge field and the open text rules, only when `pageKeyOwner(target)` says the board or a page button owns the key, no modal dialog is open and the key is not a repeat; it prevents the default and does not send `keyDown` to the core. In an open text, a text field, a menu or a dialog, H and V keep their role (the brief's "Editable text and focused interface controls retain normal keyboard behavior"). Escape on the board with the tool on turns it off and is not sent to the core, so it keeps the selection; its earlier meanings (a dialog, a menu, an open text, the laser, the presentation) stay first, as `Escape clears the selection` orders them. V with the tool off does nothing (it does not disarm an armed creation tool: the brief makes V the way back from the Hand, nothing more).

The Help table (`src/app/help/shortcuts.ts`) gets the rows `hand-tool` (`h`) and `select-tool` (`v`) at the end of the Camera group, from the same commands, so the documented keys stay the applied keys.

### D3. The gateway owns the tool state and publishes it

`BoardGateway.setHandTool(on: boolean)` moves the state through `toolOn`/`toolOff` (`setHand`, which already sets the cursor classes) and calls a listener `onHandTool(on)` given by `BoardPage.tsx`, which keeps `handTool` in React state for the toggle's `pressed`. The keys of D2 and Escape call the same method. Rules of the brief and of the hypotheses below:

- Turning the tool on sends `setTool(null)` when a creation tool is armed ("Turning the Hand on disarms the armed tool").
- `gateway.setTool(kind)` with a kind (the palette, the Post-it button of the tablet toolbar) turns the tool off first ("Choosing a creation tile leaves the Hand and arms the chosen tool").
- `setLaserMode(true)` in `BoardPage.tsx` turns the tool off; a press on the Hand toggle while the laser is on already leaves the laser (`laser-pointer`, "A press on a control leaves the mode and still acts") and then turns the Hand on. H while the laser is on does nothing, because the laser swallows the key; recorded, not specified.
- The toggle carries `data-text-ui` like the rest of the cluster, so pressing it leaves an open text open. The `outside` listener that ends an open text on a board press skips a press the Hand takes (as it already skips the middle press), so a Hand drag keeps the text open.
- A press the Hand takes while the tool is on goes through the existing `handDown` (`press` with `armed`), so the board receives no `pointerDown`, `click`, `dblclick`, `contextmenu`, link opening or creation. The page controls are outside the board root and keep working. A touch press is routed to `touchInput` before the Hand, so touch follows `touch-input` with the Hand on, on a tablet and on a phone.
- The presentation consumes every input first, so the Hand neither pans nor sees H during it, presented or followed (a follower runs the same `PresentationMode` through `follow`, which sets `data-presenting` too), as #363 made every Hand gesture of the board do nothing during a presentation; the board stays visible under the slide, so the cursor classes are scoped out of `[data-presenting]` in `ui.css` so that no hand cursor shows on a slide (its own Red task after the cursor exists, since before it the test would pass at once). The tool state is untouched by a presentation, so it is still on after (the presentation gives back "the session as it was").
- The state is not stored and not sent: a reload starts with the selection tool; nothing reaches the document, the patches, the history or the server. Toggling is not a core input, so it is not recorded; the pans are the recorded `setCamera` inputs of the temporary Hand. Readers and read-only boards accept camera inputs, so the Hand works there.

**HostAdapter:** no shell-dependent part; nothing goes through the HostAdapter, the preload or IPC.

### D4. The toggle sits between the zoom group and the laser

`ZoomControls` gains `handTool` and `onHandTool` props and renders, after the existing `zoom-laser-separator`, an `IconButton` `hand-tool` with `pressed`, label `t('zoom.hand')`, then the laser toggle; the Hand and the laser share the space after the separator with no separator between them, because both are pointer modes of the board while the separators split the cluster's groups (navigation, zoom, pointer modes). The separator keeps its `data-testid` (`zoom-laser-separator`) since it is still the separator before the laser group. `CLUSTER_WIDTH` grows by one button and its gap (the measure of the laser button) so that the floating toolbars and the laser hint keep clear of the whole cluster. Pictogram: Lucide `hand` (ISC, Lucide 1.55.0 like the cluster's others), taken from `icons/hand.svg` of the official `lucide-static@1.55.0` package (never drawn from memory) with its `<!-- @license lucide-static v1.55.0 - ISC -->` header, exactly as `mouse-wheel-zoom` added `touchpad` and `mouse` (`ui-navigation-*.svg`), as `assets/pictos/ui-hand.svg`, with its row in `assets/pictos/README.md` and `ui-hand` in `UI_ICON_KEYS` (`src/app/icons/keys.ts`), which `UiIcon` reads.

### D5. Dictionaries

New keys in `src/i18n/en.ts` and `fr.ts`: `zoom.hand` ("Hand (H)", "Main (H)"), `help.shortcut.handTool` ("Hand tool", "Outil main"), `help.shortcut.selectTool` ("Back to the selection tool", "Revenir à l'outil de sélection"). The tooltip of the toggle is its name, which already carries the key.

### D6. Tests

- Vitest first: `hand.test.ts` (D1), `key-bindings.test.ts` (D2), `shortcuts.test.ts` (Camera rows), `src/i18n/i18n.test.ts` (the dictionaries hold the new keys).
- Playwright: a new file `e2e/hand-tool.spec.ts` for the single-page scenarios (tablet and phone in their own `describe` with the emulation of `e2e/touch.spec.ts`), `e2e/hand-tool-online.spec.ts` for the reader and the no-patch scenarios, and the modified scenarios in the files that hold them today (`e2e/navigation.spec.ts`, `e2e/zoom-controls.spec.ts`, `e2e/laser-pointer.spec.ts`, `e2e/help-dialog.spec.ts`, `e2e/i18n.spec.ts`, `e2e/board-interaction.spec.ts` for Escape). The cursor is the computed style of the board root, as in `e2e/navigation.spec.ts`.
- Existing tests that assert the exact list of the cluster's buttons or of the Camera rows change with their modified scenarios, each in its own `test` commit, and fail then because the Hand toggle or the rows do not exist yet.
- Screens: three online screens, declared first, captured with the cursor drawn as in `navigation-hand`.

## Risks / Trade-offs

- [A user presses H or V on the board by mistake and the drag pans] → the toggle shows the state, the cursor is a hand, and V, Escape or the toggle leave it.
- [Cmd/Ctrl+H hides the app on macOS] → H with the accelerator is not a binding (refused by `accel: false`); the system keeps its shortcut.
- [The Hand on while the window loses the focus] → unlike the temporary Hand, the tool stays on (it was chosen); a running pan still ends where it is.
- [The cluster grows by one button] → `CLUSTER_WIDTH` and the existing scenarios of the floating toolbars cover it; the new scenario checks the text toolbar against the two pointer toggles.

## Migration Plan

None: the Hand starts off; files, sessions, fixtures and servers are unchanged.

## Hypotheses (batch, owner rule: decide and record)

The brief left these choices; the pull request lists them:

1. No separator between the Hand and the laser toggles; one separator between the plus button and the Hand (D4).
2. V with the Hand off does nothing; it does not disarm an armed creation tool (D2).
3. Escape with the Hand on only leaves the Hand and keeps the selection (D2).
4. A lost window focus ends a running Hand pan but keeps the tool on (D1).
5. The Hand's state (the toggle) is kept through a presentation and is on after it, but no Hand gesture pans and no hand cursor shows during a presentation, presented or followed, as #363 requires (`The board is read-only during a presentation` is modified for it); H during a presentation is the highlighter (D3).
6. The laser and the Hand exclude each other; H in laser mode does nothing (D3).
7. A phone has no toggle; H there turns the Hand on for a mouse (scenario `A mouse drag pans with the Hand tool on a phone page`, `The mouse and pen gestures stay the same on every device` modified), and touch is unchanged (D3).
8. The Help dialog gets two Camera rows, "Hand tool" (H) and "Back to the selection tool" (V) (D2, D5).
9. The toggle's accessible name is the whole "Hand (H)" / "Main (H)", as the brief writes the names and tooltips (D5).
10. The Red stub of the Hand rules is the throwing `toolOn`/`toolOff` and the type-only `tool?: boolean`, nothing at runtime (D1).

## Apply notes (batch, owner rule: decide and record)

11. The tablet and phone scenarios sit in the `describe` of their requirement, each opening its own emulated context (`tabletPage`, `phonePage`), as `e2e/navigation.spec.ts` does, so that every test keeps the name `<Requirement> › <Scenario>`.
12. The tooltip of the Hand toggle is placed above it, like the navigation buttons: below it, the review picture `hand-tool-off` showed it cut by the bottom of the window (scenario `A tooltip names the Hand toggle` checks it lies inside the window).
13. The laser hint keeps its 34-pixel distance from the wider cluster (`max-width` 290 + 34 in `ui.css`).
14. The read-only presentation scenario of the Hand presents one slide: the release of a drag is a click of the presentation, which goes to the next slide when there is one.
15. H and V are prevented and never reach the core where the page owns the key; Escape that leaves the Hand is not sent to the core either, so it keeps the selection.
16. H and V keep the Hand state while a menu owns focus. The gateway checks for the menu only for these two shortcuts; the shared page-navigation ownership rule stays as it is.
17. The existing bilingual Camera inventory and the full capture inventory add the new rows and screen names, respectively. The exact counts and ordering remain checked. The color-palette bounds scenario selects the same Crew on its visible side because its center now sits under the cluster; the fixture and the four bounds assertions stay as they are.
18. The Mac used for the batch has Caveat faces installed locally. The font-load failure test returns true from `document.fonts.check` on both the base commit and this branch in that environment. Keep the same assertion and require the complete Chromium suite to pass in a clean environment.
19. Task 8.2 (coordinator decision, 2026-12-20): the full Chromium suite ran on a Linux snapshot of `b4e4353c`: 4 875 passed, 3 failed (two `shape-shadows` tests, one `unfix-cards` test), 14 fluidity tests not run. The three failures passed 36/36 when replayed on the branch, and the `shape-shadows` cadence failure reproduces on `main`, so none is caused by this change. The full suite is not rerun; CI on the pull request is the gate.
