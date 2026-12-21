# Design

## Context

See proposal.md (Why) and issue #366 for the owner's decisions. Today:

- The core (`crates/board-core/src/editor.rs`) keeps every running drag in document coordinates once it has passed the 4 pixel threshold: `Translating` and `Duplicating` hold `press_doc`, `Brushing` holds `origin` and a lasso `path` in document units, `Resizing` holds `press_doc`, and `Connecting` reads the pointer through `screen_to_doc`. Only the threshold itself (`Pointing`, the `started` flags) is measured in screen pixels. So a `SetCamera` input followed by a `PointerMove` at the same screen point already carries the gesture on by the scroll: no gesture code has to learn about scrolling.
- `SetCamera` is a recorded input that changes the camera only (no step, no patch, `place_camera_about`); the touch tracker of `mobile-touch` (design D3) already moves the camera mid-gesture through it (`BoardGateway.placeCamera`).
- The page knows nothing of the gesture kind: the delta carries `dragging` (which includes the rotation, the text box drags and the label slide), `connecting` and `resizing`. None of them is exactly the set of gestures the owner listed.
- The board area is the `data-testid="board-area"` element, left of which lies the palette column on the desktop layout; the SVG root of the gateway fills it. The top bar and the zoom cluster float over it.

## Goals / Non-Goals

Goals: the scroll of the owner's list of gestures, driven by the page, recorded as existing inputs, one undo step per gesture.

Non-goals: a scroll for the gestures the brief leaves out (rotation, Hand pans, a free shape drawn by its tool, the text box drags, the label slide), a scroll from a finger, a time-based speed, a setting to turn the scroll off, any change of `touch-input`, `connectors` or `shape-resize` requirements.

## Decisions

### D1. The core says whether the running gesture may scroll: a new delta field `edge_scroll`

`Delta.edge_scroll: bool` (TypeScript `edgeScroll`), true while the gesture is `Translating`, `Duplicating`, `Brushing`, `Resizing` with `started`, or `Connecting` with `started` (both `Draw` and `MoveEnd`); false for every other gesture, for `Pointing` (threshold not passed), `Canceled` and `Idle`. It is session view data like `dragging`: never in the document, the history, a patch or a record.

Alternatives: reuse `dragging || connecting || resizing` in the page — wrong set (the rotation, the text box drags and the label slide are in `dragging`) and it puts a gesture rule in the page. A new `Input` that scrolls inside the core — the core has no clock and the brief asks for recorded camera inputs.

### D2. The page drives the frames and sends two recorded inputs per frame

`BoardGateway` runs a `requestAnimationFrame` loop while all of these hold: a mouse or pen press is down (`pressed`, and the pointer type of the press is not `touch`), the last delta has `edgeScroll`, no presentation runs, and the step of D3 is not zero. Each frame it sends `setCamera` (through `placeCamera`, the camera moved by the step divided by the zoom, the zoom unchanged) and then `pointerMove` at the last known screen point of the pointer, with the modifiers of the last pointer event and `t: performance.now()`. Both go through `send` and are recorded, so the log replays natively (`replay.rs`) and in Chromium; no new input type, so the existing parity fixtures stay valid as they are.

The loop starts after any `send` of a pointer event (down or move) when the conditions hold, and stops at the first frame where one fails: the release (`pressed` false), Escape (the core leaves the gesture `Canceled`, `edgeScroll` false), a canceled pointer (handled as a release today), the pointer back inside the band's inner border (step zero), the start of a presentation. `pointerup` and `pointercancel` also cancel the pending frame at once, so that no frame runs after the release.

Alternative: a `setInterval` timer — not aligned with painting, and the brief speaks of frames.

### D3. The step of a frame is a pure function in `src/app/board/edgeScroll.ts`

`edgeScrollStep(pointer, area, options?) → { dx, dy }` in screen pixels, with `pointer` relative to the board area and `area` its width and height. Constants: `EDGE_ZONE = 32`, `EDGE_SPEED_MAX = 20` (screen pixels per frame). On each axis: depth = `EDGE_ZONE − distance to the nearer edge`, clamped to `[0, EDGE_ZONE]`, a pointer beyond the edge counting as the full depth; speed = `EDGE_SPEED_MAX × depth / EDGE_ZONE`, signed towards that edge (negative at the left and top, positive at the right and bottom). A camera that moves by `+dx` screen pixels shows the document beyond the right edge. The module imports nothing (pure, Vitest). `area` is the bounding rectangle of the gateway root read at each frame, so a resize of the window during a drag is followed.

The speed is per displayed frame, as the brief states, not per millisecond: on a 120 Hz display the board scrolls twice as fast as on a 60 Hz one. Accepted for v1; a time-based speed would need the frame time in the log anyway, which `setCamera` already carries as the new camera.

### D4. Exclusions are checked where they are known

- Touch: the gateway keeps the `pointerType` of the press (the tablet forwards a finger press as a mouse press, `mobile-touch` D3) and never starts the loop for `touch`.
- Presentation: the board is read-only, no gesture passes the threshold, so `edgeScroll` stays false; the loop also checks `presenting` as a guard.
- Hand pans: they are a page state, the core gesture stays `Idle`, `edgeScroll` false.
- Rotation, text box drags, label slide, free shape drawn by its tool: not in D1's set.

### D5. Undo, redo and online

Nothing new: `setCamera` is not a step and sends no patch (`Navigating is camera state…`), the gesture's history entry is made at the release from its snapshot as today, so the scrolled gesture is one step; undo and redo already leave the camera alone. An e2e test per gesture family (move, rectangle selection, connector from a handle, resize) pins it. The pointer moves of the loop make the same live patches a real pointer move makes on an online board. Presence pointers are not sent by the loop: the other participants see the pointer again at the next real move (accepted, see Risks).

### D6. HostAdapter and layering

Nothing shell-dependent: no HostAdapter function, no preload or Electron change. `edgeScroll.ts` imports nothing; the gateway stays the only module importing values from `src/core-pkg`.

## Owner flags: choices made without the owner (to confirm in the pull request)

1. A pointer beyond the edge of the area (the button held, the pointer captured) scrolls at the cap; "leaves the zone" is read as going back towards the inside.
2. The cap is 20 screen pixels per frame and the speed grows linearly over the 32 pixel band; per frame, not per millisecond (D3).
3. The band is measured from the board area's rectangle; the top bar and the zoom cluster float over that area, so the top band lies partly under the top bar (the pointer is captured during a drag, so it still drives the gesture there).
4. "Moving a path handle": the current product has no handle on the path of a connector (the elbow, straight and curve routes are computed). Nothing to cover; a later path handle should join D1's set.
5. A free shape drawn by a drag of its creation tool, the text box drags and the label slide do not scroll (not in the brief's list).
6. The modifiers of the scrolled steps are those of the last pointer event (a resize with Shift keeps its ratio while scrolling).
7. The presence pointer is not refreshed by the scrolled steps.
8. The `unfix-model` skill was not loaded: the change adds no unFIX semantics (the shapes of the scenarios — Base with members, Crew bar — are used as the existing specs use them).
9. Apply step: the gateway knows a presentation runs from `setViewOverride` (a view given, not null); no refactor was needed (4.2), the loop is a small private section next to `placeCamera`.
10. Apply step: seven older e2e tests dragged into the new band or past the edge of the area (base-non-overlap "Overlapping pair can be separated", alignment-guides "A guide is one screen pixel wide at every zoom", shape-resize "The resize is exact at another zoom" and "The avatar name keeps its place when its Base is resized", shape-definitions "A Base made tall keeps its house at the bottom", shape-icons "The pictogram keeps its size…" and "The disc keeps its size…"): their fixture camera (and for the guide, the window size) now keeps the pointer inside the area, every assertion unchanged.

## Risks / Trade-offs

- [The log grows by two inputs per frame during a scroll] → the frames run only while the pointer rests in a 32 pixel band; a session that scrolls ten seconds adds about 1 200 inputs, which the replay handles as pointer moves.
- [Timing-dependent e2e tests] → assert directions, ratios and "moved / did not move" over half a second, never an exact number of frames; the speed cap is checked from consecutive camera samples taken in `requestAnimationFrame`.
- [Frame rate dependent speed] → documented (D3), accepted for v1.
- [A guide or snap jump while scrolling] → the core computes each step exactly as for a pointer move, so behaviour is the same as moving the mouse by the scroll.

## Migration Plan

None: no file, record or protocol change. Rollback is reverting the change.
