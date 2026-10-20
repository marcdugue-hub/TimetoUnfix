# tldraw ergonomics: catalog of behaviors

Purpose: keep the feel of tldraw in our own board (decision [0010](../decisions/0010-drop-tldraw-own-board.md)).

**Method (clean-room).** This file lists observable behaviors and numeric constants, and nothing else: no code, no internal structure. Each entry becomes an OpenSpec scenario in a later change, verified by an end-to-end test. Observed engine: tldraw 5.5.2.

**Tags.**
- `[const]` a default value read from the engine's public options.
- `[kbd]` a default shortcut read from the engine's action list.
- `[obs]` a behavior seen in the source that must be confirmed by watching the running app before it is specified.
- Every entry starts as "to verify": nothing here is a requirement yet.

## 1. Pointer and gestures

| Behavior | Detail | Tag |
|---|---|---|
| Pointing then dragging | A press on a shape, on the selection or on the canvas first waits. A drag starts only after the pointer travels 4 px (6 px for touch). Below that it is a click. | `[const]` |
| Double click | Two clicks within 450 ms count as a double click. | `[const]` |
| Multi click | Successive clicks within 200 ms of each other count as a multi click (triple click and more). | `[const]` |
| Hit margin | A point is "on" a shape within 3 px of its outline (4 px for touch). | `[const]` |
| Handle radius | 12 px (20 px for touch). | `[const]` |
| Long press | 500 ms. | `[const]` |
| Edge scroll while dragging | After the pointer stays near the viewport edge (8 px) for 200 ms, the camera scrolls, eased over 200 ms, speed 25 per tick at 60 Hz, scaled to the display refresh. | `[const]` |
| Space and right button | Holding Space or the right mouse button pans the camera. | `[const]` |
| Click on empty canvas | Clears the selection; dragging from empty canvas draws a selection brush. | `[obs]` |
| Shape under a selection | Pressing on a shape inside the current selection keeps the selection and moves it as a group; a click without movement then narrows the selection to that shape. | `[obs]` |

## 2. Selection

| Behavior | Detail | Tag |
|---|---|---|
| Add to selection | Shift (or Cmd/Ctrl) while clicking adds or removes a shape. | `[obs]` |
| Brush modes | Dragging a brush selects shapes it wraps entirely or touches; holding Cmd/Ctrl switches between the two modes; Shift keeps the previous selection. | `[obs]` |
| Select all | Cmd/Ctrl+A. | `[kbd]` |
| Delete | Backspace or Delete. | `[kbd]` |

## 3. Move

| Behavior | Detail | Tag |
|---|---|---|
| Axis lock | Holding Shift while moving locks the movement to the dominant axis. | `[obs]` |
| Clone | Holding Alt at the start of a drag duplicates the selection and drags the copy. | `[obs]` |
| Snapping toggle | The accelerator key (Cmd/Ctrl) inverts the current snapping mode while dragging. | `[obs]` |
| Snap threshold | 8 px on screen; to bounds, to gaps between neighbors, and optionally to a grid. | `[const]` |
| Re-parenting at drop | The shape joins the container under the pointer when released (used by the Base). | confirmed in 0008 |
| Escape during a drag | Cancels the gesture and restores the state from before it. | `[obs]` |

## 4. Resize and rotate

| Behavior | Detail | Tag |
|---|---|---|
| Aspect ratio | Shift while resizing locks the aspect ratio. | `[obs]`; specified in `rich-post-it` (`shape-resize`): Shift keeps the ratio on a corner and does nothing on an edge, read at every move |
| From center | Alt while resizing scales from the center of the selection. | `[obs]`; specified in `rich-post-it`: Alt resizes about the center of the shape, read at every move |
| Rotation snap | Shift while rotating snaps in steps of 15 degrees (24 divisions); otherwise right angles attract slightly. | `[obs]` |
| Rotate by key | Shift+. and Shift+, rotate clockwise and counterclockwise. | `[kbd]` |
| Flip | Shift+H, Shift+V. | `[kbd]` |
| Resize with a multi-selection | The selection box scales and each member scales with it. For our Base, members keep their size and the center follows (0008). | decision of ours; `rich-post-it` resizes one shape at a time and only for kinds whose definition allows it (the Post-it); the Base is not specified |

## 5. Camera

| Behavior | Detail | Tag |
|---|---|---|
| Wheel | Pans (does not zoom). | `[const]` |
| Zoom gesture | Pinch, or Cmd/Ctrl + wheel, zooms around the pointer. | `[obs]` |
| Zoom steps | 5 %, 10 %, 25 %, 50 %, 100 %, 200 %, 400 %, 800 %. | `[const]` |
| Slide after a pan | The camera keeps sliding with friction 0.09 per tick at 60 Hz. | `[const]` |
| Zoom keys | Cmd/Ctrl and `=` / `-`, or `=` / `-` alone. Shift variants zoom on the cursor. | `[kbd]` |
| Zoom to 100 %, fit, selection | Shift+0, Shift+1, Shift+2. | `[kbd]` |
| Fit padding | 128 px around the content. | `[const]` |
| Animation | Medium camera animation 320 ms. | `[const]` |
| Grid | Optional; the step changes with zoom (64, 16, 4 or 1 canvas units). | `[const]` |

## 6. Text and edit mode

| Behavior | Detail | Tag |
|---|---|---|
| Enter edit mode | Double click on a text-capable shape, or Enter with it selected. Double click on empty canvas creates a text shape. | `[obs]` (empty-canvas creation is a default option); specified in `rich-post-it` for the first two, plus the end of a creation: a double click is two presses within 450 ms and 4 screen pixels, Enter needs exactly one text-capable shape selected; the empty-canvas creation is not ours |
| Leave edit mode | Escape, or click outside. | `[obs]`; specified in `rich-post-it`: Escape keeps the post-it selected; a press outside commits, then acts as usual (selects, clears, or presses the palette) |
| Rich text | Bold and italic by Cmd/Ctrl+B and I, and a contextual toolbar. | seen in 0008; specified in `rich-post-it` (`rich-text`): bold, italic, underline, headings 1 to 3, flat bullets, alignment and links, with the shortcuts of the spec; the toolbar is shown for the whole session and not only with a selection (decision of ours) |
| Known pitfalls | Typing right after entering edit mode can be overwritten by a start-up select-all; key events sent back to back can be applied late. Avoid both in our own shapes. | seen in 0008; avoided by construction in `rich-post-it` and covered by scenarios (`Typing right after creation loses no character`, `Fast keys are all applied`) |

## 7. History

| Behavior | Detail | Tag |
|---|---|---|
| Undo, redo | Cmd/Ctrl+Z; Cmd/Ctrl+Shift+Z (we also bind Ctrl+Y). | `[kbd]` |
| One gesture, one step | A mark is placed at the start of a gesture; all changes until its end form one step. | `[obs]` |
| Cancel | Escape returns to the mark without leaving a step. | `[obs]` |
| Redo cleared | A new gesture clears the redo stack. | confirmed in 0008 |
| Selection-only changes | tldraw records them as steps; we skip them (0008). | decision of ours |

## 8. Commands and shortcuts

| Command | Shortcut | Tag |
|---|---|---|
| Duplicate | Cmd/Ctrl+D | `[kbd]` |
| Group, ungroup | Cmd/Ctrl+G, Cmd/Ctrl+Shift+G | `[kbd]` |
| Cut, copy, paste | Cmd/Ctrl+X, C, V | `[kbd]` |
| Bring to front, forward, backward, to back | `]`, Alt+`]`, Alt+`[`, `[` | `[kbd]` |
| Align left, center, right | Alt+A, Alt+H, Alt+D | `[kbd]` |
| Align top, middle, bottom | Alt+W, Alt+V, Alt+S | `[kbd]` |
| Distribute horizontally, vertically | Alt+Shift+H, Alt+Shift+V | `[kbd]` |
| Toggle grid | Cmd/Ctrl+' | `[kbd]` |
| Lock, unlock | Shift+L | `[kbd]` |

## 9. Rendering and scale

| Behavior | Detail | Tag |
|---|---|---|
| One element per shape | Each shape is a positioned element with its own SVG or HTML content; shapes outside the viewport are not rendered (culling). | `[obs]` |
| Spatial index | An R-tree serves culling and hit tests. | `[obs]` |
| Geometry apart from rendering | Each shape exposes a geometry used for hit tests, snapping, selection and export. | `[obs]` |
| Page limit | 4 000 shapes per page by default. | `[const]` |
| Export padding | 32 px around the exported content. | `[const]` |

## 10. Decide: keep, change or drop for unFIX

To discuss before writing the first interaction spec.

- Snapping to bounds and gaps: keep? Snapping to the Base ellipse and to members is unFIX-specific.
- Grid: not in the PRD; keep as an option or drop.
- Group and ungroup: the Base already carries members; is a separate group needed?
- Brush selection modes: keep both?
- Right button and Space panning: keep both on all three desktop systems?
- Touch (coarse thresholds): out of v1 for a desktop app, or kept for tablets?
- Alignment and distribution commands: in v1 or later?
