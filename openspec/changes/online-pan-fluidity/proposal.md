# Proposal

## Why

On the live board (issue #306), panning and zooming lag, more in Safari than in Chrome. Measured on 2026-12-10: nothing waits for the network or the server. Two causes in the page:

1. **Shape shadows in WebKit.** Every shape body refers to the SVG drop-shadow filter, and the camera moves as one SVG transform, so WebKit recomputes every blur at each frame: a 120-step wheel pan on the owner's board (49 shapes) runs at 15 fps in WebKit, 60 fps with the shadows off. Chromium stays at 60 fps.
2. **Presence re-renders the whole board page.** Each received pointer of another participant, and online each camera step, re-renders `BoardPage` (about 2 ms of main thread each): with 10 others moving their pointers the main thread is about 30 % busy, with frames up to 67 ms while panning.

## What Changes

- **The shadows rest while the camera moves.** From the second camera step that follows another within the rest delay (150 ms), whatever moves the camera (wheel, pan, pinch, zoom, follow mode), the board is drawn without the shadow filter; once the camera has been still for 150 ms every shadow is drawn again, exactly as today. A single camera step (a zoom button, Fit, a slide change) keeps its shadows. The document, the shadows setting, exports and every drawing at rest are unchanged; the shadow of a dragged shape is unchanged (the drag does not move the camera).
- **Remote pointers no longer re-render the board page.** The pointers of the others are drawn by a layer that follows the collab client and the camera itself, once per animation frame; the board page re-renders only when the participants, their colours, names or holds change. The locks over held elements follow the camera in the same way. Online, a camera step that keeps the zoom no longer re-renders the board page.
- The e2e hook gains a read-only count of the renders of the board page, and a WebKit pan measure stays outside the gate (the coordinator reruns it after the merge).
- Out of scope (coordinator): per-frame batching of input (it would change the input log and the parity fixtures), the leak of test servers (#315), the 404 of a missing `/assets/` file (#314).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shape-shadows`: a new requirement "The shadows rest while the camera moves"; "The shadows keep the board fluid" says that its clause on the shadows during a gesture is about gestures that move shapes, the camera having its own rule.
- `presence`: a new requirement "Presence does not redraw the board page".

## Impact

- `src/app/board/scene.ts` (camera drawing, a motion state on the board's root, a CSS rule that suspends the filter), `src/app/board/shadow.ts` (the rest delay).
- `src/app/collab/client.ts` (pointer positions go to their own listeners, the presence listeners are called when the participants or their selections change), `src/app/presence/CursorLayer.tsx` and `HoldBadge.tsx` (placed from the camera and the positions they follow), `src/app/BoardPage.tsx` (no `view` state, no pointer list in its render), `src/app/e2e-hook.ts` (render count).
- Tests: `e2e/shape-shadows.spec.ts` (or the spec file of the shadows), `e2e/presence.spec.ts`, Vitest for the rest timer and the client listeners; a helper that waits for the camera to rest before an existing test reads pixels after a multi-step zoom.
- No change to the core, the document format, the messages, the server, the shell or the `HostAdapter`. Decision 0130.
