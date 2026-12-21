## ADDED Requirements

### Requirement: Dragging near the edge of the board area scrolls the board

While a mouse or pen gesture of the board runs past its drag threshold, the system SHALL scroll the board by itself when the pointer is within 32 screen pixels of an edge of the visible board area — the area to the right of the palette column, the rectangle of "Shift and 1 fits the content of the page", and not the window. The gestures that scroll SHALL be: moving shapes, a Base with its members included (see "Moving a Base with its members"), the Alt drag duplicate (see "Alt and a drag duplicate a shape"), the rectangle and the lasso selection, drawing a connector from a connection handle and moving an end of a selected connector (see "A press on a connection handle draws a connector"), and resizing a shape by one of its eight handles (see `shape-resize`). On each axis the board SHALL scroll towards the edge the pointer is near: the camera moves so that the part of the document beyond that edge comes into view. The speed on an axis SHALL grow linearly with the depth of the pointer into the band, from nothing at its inner border to 20 screen pixels per displayed frame at the edge, and SHALL stay at that cap while the pointer is beyond the edge of the area; near a corner both axes scroll at once. The scroll SHALL go on while the pointer rests in the band, without a pointer move, and SHALL stop when the pointer leaves the band towards the inside of the area, when the button is released, when Escape cancels the gesture (see "Canceling a gesture"), when the browser cancels the pointer, when the window loses the focus or the page is hidden, and when the board is closed. A press that has not moved past the drag threshold, rotating a shape, panning with the temporary Hand, the middle button or the Hand tool, a free shape drawn by a drag of its tool, a drag of the text box of a shape or of one of its handles, and sliding the label of a connector SHALL NOT scroll the board. A touch pointer SHALL NOT scroll the board this way and SHALL follow `touch-input`, and the read-only board of a presentation SHALL NOT scroll (see "The board is read-only during a presentation"). The zoom SHALL NOT change while the board scrolls.

#### Scenario: A shape dragged near the right edge scrolls the board
- **WHEN** at 100 % zoom the user drags a Crew bar until the pointer rests 10 screen pixels from the right edge of the board area, and waits half a second without moving the pointer or releasing
- **THEN** the camera has moved to the right, so that every other shape appears further left than before, and the zoom is unchanged

#### Scenario: The scroll is faster deeper in the band
- **WHEN** the user drags a Crew bar and rests the pointer 24 screen pixels from the right edge of the board area for half a second, then 4 screen pixels from it for half a second
- **THEN** the camera moved more per frame during the second half second than during the first

#### Scenario: The scroll is capped at 20 pixels per frame
- **WHEN** the user drags a Crew bar and moves the pointer 100 screen pixels beyond the right edge of the board area, still holding the button
- **THEN** the camera moves by at most 20 screen pixels between two displayed frames, and it moves on every frame while the pointer stays there

#### Scenario: Each edge scrolls its own way
- **WHEN** the user drags a Crew bar into the bottom left corner of the board area, the pointer 10 screen pixels from the left edge and 10 screen pixels from the bottom edge, and waits half a second
- **THEN** the camera has moved to the left and down at once

#### Scenario: The band is measured from the board area and not the window
- **WHEN** the user drags a Crew bar and rests the pointer 40 screen pixels to the right of the left edge of the board area, on the desktop layout where the palette column lies to its left, then 10 screen pixels to the right of that edge
- **THEN** the camera did not move while the pointer was 40 pixels from the edge, and moved to the left once it was 10 pixels from it

#### Scenario: The scroll stops when the pointer leaves the band
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls, then moves the pointer back to the middle of the board area without releasing and waits half a second
- **THEN** the camera does not move during that half second

#### Scenario: The scroll stops at the release
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls and releases the button there
- **THEN** the camera does not move after the release

#### Scenario: The scroll stops when the window loses focus
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls, then the window loses the focus while the button is still down, and the user waits half a second
- **THEN** the camera does not move during that half second

#### Scenario: The scroll stops when the page is hidden
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls, then the page is hidden while the button is still down, and the user waits half a second
- **THEN** the camera does not move during that half second

#### Scenario: Escape stops the scroll and gives back the shapes
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls, presses Escape while the button is still down, waits half a second and releases
- **THEN** the camera stopped moving at Escape, it keeps the scroll made before Escape, and the Crew bar is at its document position from before the press

#### Scenario: A press near the edge without a drag does not scroll
- **WHEN** a Crew bar lies 10 screen pixels from the right edge of the board area and the user presses on it, moves the pointer 3 pixels and holds the button for half a second
- **THEN** the camera has not moved

#### Scenario: A rotation near the edge does not scroll
- **WHEN** a Post-it is selected and the user drags its rotation handle until the pointer rests 10 screen pixels from the right edge of the board area, and waits half a second
- **THEN** the camera has not moved

#### Scenario: A Hand pan near the edge does not scroll
- **WHEN** the Hand tool is on and the user drags the board until the pointer rests 10 screen pixels from the right edge of the board area, and waits half a second
- **THEN** the camera moved by the pan of the drag only, and not after the pointer came to rest

#### Scenario: A finger drag near the edge does not scroll
- **GIVEN** a browser emulating a tablet, on a board page holding a selected Post-it
- **WHEN** the user drags the Post-it with one finger until the finger rests 10 screen pixels from the right edge of the board area, and waits half a second
- **THEN** the camera has not moved

#### Scenario: A drag during a presentation does not scroll
- **WHEN** the presentation shows a slide that holds a Crew bar and the user drags the Crew bar to 10 screen pixels from the right edge of the screen and waits half a second
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

### Requirement: The gesture follows the pointer while the board scrolls

While the board scrolls by itself (see "Dragging near the edge of the board area scrolls the board"), the system SHALL carry on the running gesture as if the pointer moved in the document by the scroll: the point of the document under the pointer changes with the camera, and the gesture SHALL follow that point by the rules it follows for a pointer move. The moved shapes and the copies of an Alt drag SHALL stay under the pointer, a Base SHALL carry its members, the rectangle and the lasso SHALL grow from their press point in the document and select live the shapes they reach, a connector being drawn or an end being moved SHALL follow the pointer and attach to the connection handle it reaches, and a resized shape SHALL follow the handle under the pointer. The magnet, the guides, the clamps of the non-overlap rule and the modifiers held at the last pointer event SHALL apply to each scrolled step as to a pointer move.

#### Scenario: A dragged shape stays under the pointer while the board scrolls
- **WHEN** the user drags a Crew bar near the right edge, holds the pointer still for half a second while the board scrolls, then releases
- **THEN** the Crew bar is still under the pointer at the release, and it moved in the document by the drag plus the scroll

#### Scenario: A Base carries its members while the board scrolls
- **WHEN** the user drags a Base that has two members near the bottom edge and holds the pointer still while the board scrolls, then releases
- **THEN** the Base and both members have moved by the same offset, which includes the scroll

#### Scenario: The copies of an Alt drag follow the scroll
- **WHEN** the user holds Alt, presses on a Crew bar, drags near the right edge, holds the pointer still while the board scrolls, then releases
- **THEN** the copy is under the pointer, it lies further right in the document than the pointer reached before the scroll, and the original has not moved

#### Scenario: A rectangle grows while the board scrolls
- **WHEN** a Crew bar lies outside the view to the right and the user presses on the background, drags a rectangle near the right edge and holds the pointer still until the board scrolled past the Crew bar, then releases
- **THEN** the Crew bar is selected, and the rectangle ran from the document point of the press

#### Scenario: A lasso grows while the board scrolls
- **WHEN** a Crew bar lies outside the view to the right and the user holds Control, draws a lasso towards the right edge, holds the pointer still until the board scrolled past the Crew bar, then comes back to the press point and releases
- **THEN** the Crew bar is selected

#### Scenario: A connector drawn from a handle follows the scroll
- **WHEN** a rectangle A is selected, a rectangle B lies outside the view to the right, and the user drags from the right connection handle of A to the right edge, holds the pointer still until B comes into view, then moves onto the left connection handle of B and releases
- **THEN** the connector is attached to the right anchor of A and to the left anchor of B

#### Scenario: A connector end follows the scroll
- **WHEN** a selected connector has a free end and the user drags that end near the bottom edge and holds the pointer still while the board scrolls, then releases
- **THEN** the end of the connector is under the pointer at the release, further down in the document than the bottom edge was before the scroll

#### Scenario: A resize follows the scroll
- **WHEN** a Base is selected and the user drags its bottom right handle near the bottom right corner of the board area, holds the pointer still while the board scrolls, then releases
- **THEN** the bottom right corner of the Base is under the pointer and the Base is wider and taller than the view could hold before the scroll

#### Scenario: The magnet still snaps a shape moved by the scroll
- **WHEN** the magnet is on and the user drags a Crew bar near the right edge, holds the pointer still while the board scrolls, then releases
- **THEN** the top-left corner of the Crew bar is at a multiple of 20 on both axes

### Requirement: An edge scroll is camera state inside the one undo step of its gesture

The scroll of the board during a gesture SHALL be a change of the camera of the page alone, as "Navigating is camera state and never an undo step" states: the gesture SHALL stay one undo step from its press to its release, its scroll included, undo and redo SHALL NOT move the camera, and on an online board the scroll SHALL send no document patch. A recorded session SHALL replay a gesture that scrolled the board exactly, without a browser and without a clock: each scrolled step is recorded as a camera input followed by a pointer move at the same screen point.

#### Scenario: A move that scrolled the board is one undo step
- **WHEN** the user drags a Crew bar near the right edge, holds the pointer still while the board scrolls, releases, and presses the undo shortcut once
- **THEN** the Crew bar is back at its document position from before the press, and the redo shortcut puts it at its dropped position again

#### Scenario: Undo after a scrolled gesture leaves the camera
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls, releases, and presses the undo shortcut and then the redo shortcut
- **THEN** the camera is the one the scroll left, after the undo and after the redo

#### Scenario: A resize that scrolled the board is one undo step
- **WHEN** the user resizes a Base by its bottom right handle near the bottom right corner until the board scrolls, releases, and presses the undo shortcut once
- **THEN** the Base has its size and place from before the press

#### Scenario: A rectangle selection that scrolled the board adds no undo step
- **WHEN** a Post-it was created, a Crew bar lies outside the view to the right, and the user draws a rectangle from the background to the right edge until the board scrolled past the Crew bar, releases, and presses the undo shortcut once
- **THEN** the Crew bar was selected by the rectangle, the undo removed the Post-it (the selection made no step), and the camera is the one the scroll left

#### Scenario: A connector drawn while the board scrolled is one undo step
- **WHEN** a rectangle A is selected, a rectangle B lies outside the view to the right, the user draws a connector from the right connection handle of A to the right edge until B comes into view, drops it on the left connection handle of B, and presses the undo shortcut once
- **THEN** the connector is gone, A and B are unchanged, the camera is the one the scroll left, and the redo shortcut gives back the connector attached to both anchors

#### Scenario: A gesture that scrolled the board replays from its log
- **WHEN** the user drags a Crew bar near the right edge until the board scrolls and releases, and the recorded log of the session is replayed on the starting document in a fresh board
- **THEN** the replayed document, history, selection and camera are exactly those of the session
