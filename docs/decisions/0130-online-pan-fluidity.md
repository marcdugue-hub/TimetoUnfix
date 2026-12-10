# 0130 - Shadows rest while the camera moves, presence outside the board page's renders

**Status**: Proposed (coordinator's decisions of issue #306, 2026-12-10; change `online-pan-fluidity`). Follows the shadows of `shape-shadows` and the presence of 0116.

## Context

On the live board, panning and zooming lag, more in Safari. Measured on 2026-12-10: the network and the server take no part. In WebKit every shape body's SVG drop-shadow filter is recomputed at each camera step (15 fps on the owner's board, 60 fps with the shadows off). Online, each received pointer of another participant and each camera step re-render the whole board page (about 2 ms each, frames up to 67 ms with ten participants).

## Decision

- **Shadows (candidate (a) of the issue)**: from a camera step that follows another within 150 ms, whatever moves the camera, the board root carries `data-camera-moving` and one stylesheet rule sets `filter: none` on every element with a `filter`; the attribute is removed once the camera has been still for 150 ms. A single camera step (zoom button, Fit, slide change) keeps the shadows. The document, the shadows setting, the history, exports and the drawing at rest are unchanged. Fallback if WebKit still runs the filter under the CSS override: remove and restore the `filter` attributes (the path of the shadows switch) on the same timer.
- **Not chosen**: a shadow without a filter (refused by the owner, visual norm); compositing the camera group on a layer (blurred zoom and late raster in WebKit, gain not provable in CI; possible follow-up); a tighter filter region alone (20 fps).
- **Presence**: the collab client calls its presence listeners only when the participants, their names, colours, selections or holds change; received pointers go to separate cursor listeners. The pointers and the hold badges are placed by layers that follow the cursors and the camera once per animation frame. The board page keeps no camera state: a pan step renders it no more (a zoom step still does, for the zoom controls). Messages, presence behaviour and layering rules unchanged.
- **Measure**: the e2e hook counts the renders of the board page (`renders()`); scenarios show no render per received pointer or pan step, and the shadow filter absent during a pan and back after it. The WebKit frame rate is not a gate; the coordinator reruns the measure of #306 after the merge.

## Implementation notes (apply step)

- The CSS override is enough in WebKit: on the owner's board (49 shapes, Playwright WebKit, visible window, device pixel ratio 2, 120-step wheel pan, three fresh pages each) `main` gives 14.7 fps (median frame 54 to 57 ms) and the change 56 fps (median 17 ms); the fallback is not used.
- The cursor layer and the hold layer (`src/app/presence/`) each keep their own small state, set at most once per animation frame from their subscriptions; that renders the layer only, never the board page. The board page gives them subscribe functions and read functions (pointers from the client, camera and boxes from the gateway).
- A camera-only delta also rebuilt the history counts and the page list as new objects, which rendered the page at each pan step: the gateway now publishes the same objects while their content is unchanged.

## Consequences

- A short visible flicker: the shadows disappear during a pan or a zoom gesture and come back 150 ms after it.
- Existing tests that read shadow pixels after a multi-step camera gesture wait for the camera to rest first.
- Out of scope: per-frame batching of input (input log and parity fixtures), the test-server leak (#315), the `/assets` 404 (#314).
