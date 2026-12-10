# Design

## Context

Issue #306 (coordinator's decisions of 2026-12-10). Panning and zooming lag on the live board; the network and the server take no part. Two causes are in scope:

- `src/app/board/scene.ts` draws every shadow with one `feDropShadow` filter (`shadow.ts`, region 300 % of the element) referred to by the `filter` attribute of every body (`[data-part="surface"]`, and the group of a turned shape). The camera is one `transform` attribute on the camera group (`drawCamera`). WebKit repaints the whole camera group and recomputes every blur at each camera step: 15 fps on the owner's board, 60 fps with the shadows off, 20 fps with a tighter filter region. Chromium stays at 60 fps.
- `BoardPage.tsx` keeps the presence in React state: `client.onPresence` copies peers and cursors into `setPresence` at every received pointer (`client.ts`, branch `cursor` of `receive`), and online `gateway.onDelta` sets a `view` state at every camera step. Each render recomputes `pointers` and `holds` and the whole page: about 2 ms per message.

Constraints: no visual-norm change (shadow without a filter is refused by the owner), no change of the input log or the parity fixtures (no per-frame batching of input), presence messages and layering rules (`src/layering.test.ts`) unchanged.

## Goals / Non-Goals

**Goals:** WebKit pans and zooms at the frame rate of the shadows-off case; a received pointer and a pan step cost no render of `BoardPage`; every drawing at rest identical to today.

**Non-Goals:** cause 3 of the issue (forced layout per event, input batching); the test-server leak (#315); the `/assets` 404 (#314); a WebKit frame-rate gate in CI (the coordinator reruns the measure of the issue after the merge).

## Decisions

### D1. Shadows: candidate (a), suspended while the camera moves

The board drops the shadows while the camera moves and draws them again once the camera has been still for the rest delay.

Why not the alternatives:
- (b) a shadow without a filter: refused by the owner (visual norm).
- (c) composite the camera group on its own layer (`will-change: transform` and a CSS transform during the gesture, the SVG transform written back at its end): it may keep the shadows at 60 fps, but WebKit rasterises the layer at the zoom of the start of the gesture, so a zoom is blurred until it ends, the board outside the first raster is blank or redrawn late on a long pan, and the gain in WebKit cannot be proven in this repository (CI runs Chromium, Playwright's WebKit is not Safari). The brief allows (c) only if it is shown to keep 60 fps without changing the look; it is not shown, so it is not chosen. It stays a possible follow-up if the owner finds the flicker of (a) disturbing.
- (d) a tighter filter region alone: 15 to 20 fps only.

### D2. How the shadows are suspended

The scene puts a data attribute `data-camera-moving` on its root `<svg>` while the camera moves, and one stylesheet rule of the board, `svg[data-camera-moving] [filter] { filter: none }`, overrides the `filter` presentation attribute of every body (a CSS declaration wins over an SVG presentation attribute in every engine). One attribute is written per start and per end of a motion, whatever the number of shapes; no body is rebuilt, the `filter` attributes, the content signature of the drawn shapes (`scene.ts`, the key that includes `this.shadows`) and the parts that the export serialises stay as they are, so exports and the document are unchanged by construction. The tests read the computed `filter` of a body (`none` during the motion, `url("#shape-shadow")` at rest), which holds for this rule and for the fallback below alike.

Fallback, if the coordinator's WebKit rerun shows that the CSS override does not skip the filter work in WebKit: the existing `paintShadows` path (remove and restore the `filter` attribute of each body, the path of the shadows switch, already measured at 60 fps) driven by the same motion state. The scenarios do not change.

### D3. When the camera "moves"

The motion is detected where every camera change ends: `drawCamera` in the scene, the one place that writes the camera transform for the wheel, the drag of the board, the pinch of `src/app/touch/gestures.ts`, the zoom controls, Fit, follow mode and a presentation view (`viewOverride`). A small pure timer (`src/app/board/shadow.ts`, `CameraRest`, with an injected clock and `setTimeout`, unit-tested with Vitest) gets one call per drawn camera step:

- a step that comes within `REST_MS` = 150 ms of the previous step starts (or continues) the motion: the attribute is set;
- every step re-arms a timeout of `REST_MS`; when it fires the attribute is removed;
- a single step after a rest (a zoom button, Fit, a slide change, a `setCamera` fixture of the e2e hook) never sets the attribute, so the board does not flicker on a discrete jump and the existing pixel tests that place the camera once see their shadows.

150 ms: longer than the interval between two wheel or pointer events of one gesture (8 to 17 ms, and up to about 100 ms between the bursts of a trackpad), short enough that the shadows are back before a user looks at the result. A drag of shapes does not move the camera, so it keeps its shadows (requirement "The shadows keep the board fluid", reworded to say so); an edge auto-scroll during a drag, if any, moves the camera and suspends them like any other motion.

The first step of a motion is still drawn with the shadows (one slow frame in WebKit); accepted, it is the price of not flickering on a single step.

### D4. Pointers outside React state

`OnlineClient` splits its listeners:
- `onPresence` is called when the participants, their names, colours, selections or holds change, and at a reconnection; no longer at a received pointer. The `Presence` it gives keeps its shape (`cursors` included, the current map) so that its other readers are unchanged.
- a new `onCursors(listener)` is called at each received `cursor` message (and when a participant leaves, which removes its cursor) with the current cursors map.

`CursorLayer` (`src/app/presence/`) becomes a component that owns its drawing: it gets from `BoardPage` two subscribe functions as props (`subscribeCursors`, `subscribeCamera`), the participants to draw (id, name, colour, from `presence.peers`) and the current page, and it writes the `transform` of its arrows in a `requestAnimationFrame` callback scheduled at most once per frame when a cursor or the camera changed. It keeps its DOM (`data-testid="presence-cursor"`, `aria-label`, `data-x`, `data-y`) as today. It imports types only from `src/app/collab/` and makes no network call (layering unchanged).

The hold badges (`HoldBadge`) are placed in the same way: `BoardPage` computes the list of holds (id, name, colour) when the presence changes, and a holds layer places each badge from the box of the held element (`gateway.boxOf`, given as a function prop) and the camera, in the same frame callback, also re-run at each delta of the gateway so that a held element that moves takes its badge with it.

`BoardPage` drops its `view` state and its `onDelta` listener for it; the camera reaches the layers through `subscribeCamera`, a thin wrapper of `gateway.onDelta` filtered to camera changes. The zoom controls keep their `zoom` state: a zoom step still renders the page (unchanged, local and online), a pan step does not.

Apply step: instead of writing the `transform` of each arrow directly, each layer (`CursorLayer`, and a new `HoldLayer` for the badges) keeps a small state of its own, set at most once per animation frame from its subscriptions: a React render of the layer only, never of `BoardPage`, with the DOM unchanged. The gateway publishes the same `history` and `pages` objects while their content is unchanged, since new objects at each camera-only delta rendered the page at each pan step (found by the scenario "A camera step online does not render the board page").

### D5. The render count of the board page

`exposeE2E` gets one more reader, `renders(): number`, the count of the renders of `BoardPage` (a ref incremented in its body, read only under `?e2e=1`). It changes no behaviour and is read-only state, the way the hook reads the history. The presence scenarios read it before and after the gesture.

### D6. Shell and HostAdapter

Nothing of this change goes through the `HostAdapter`: the motion state, the stylesheet rule and the presence layers live in the page, the same in Electron and in the browser. The desktop smoke (`npm run test:desktop`) is run because pan and zoom are shared by every shape (touchy change).

### D7. Undo and redo

No new user gesture: camera inputs are session state and never an undo step (decision 0020), and the suspension of the shadows writes nothing to the document or the history. The scenario "Resting shadows change nothing else" checks the history.

## Risks / Trade-offs

- [A short visible flicker: the shadows disappear at the second step of a pan and come back 150 ms after it] → accepted by the owner (candidate (a)); a single step keeps them.
- [Existing tests that zoom with several wheel steps then read pixels of a shadow could read during the rest delay] → a helper `cameraRested(page)` (waits until the board root has no `data-camera-moving`) is called before such a read; no assertion changes. The task list names the check over the shadow tests.
- [The CSS override might not skip the filter work in WebKit] → the fallback of D2; the coordinator's WebKit rerun tells. Measured at the apply step: 14.7 fps on `main`, 56 fps with the override (median frame 17 ms); the fallback is not needed.
- [Another state of `BoardPage` could still change at each pointer or pan step (hover, toolbars)] → the render-count scenarios show it; the implementation removes what they reveal, without changing a behaviour.
- [A pointer drawn one frame late] → at most one frame (16 ms), below the server's cursor interval.

## Migration Plan

None: no stored data, message or setting changes. Rollback is a revert.

## Open Questions

None blocking. For the owner: whether the flicker of (a) is acceptable after use, else (c) as a follow-up change.
