# board-interaction Specification

## Purpose

Defines how the user selects and moves shapes on the board with the mouse and keyboard: the pointing-before-dragging rule, moving a Base with its members, canceling a gesture, and the camera. It carries over the feel of the interaction ergonomics catalog (`docs/research/tldraw-ergonomics.md`) into behavior we own.

## Requirements

### Requirement: Selecting shapes with a click

The system SHALL select a shape when the user clicks it, and SHALL clear the selection when the user clicks empty canvas. A Base SHALL be hit anywhere inside the closed outline of its type, and within 3 screen pixels outside that outline; the box of a Base SHALL NOT be its hit area, so a point of the box that lies outside the ellipse is not inside the Base. The hit test SHALL follow the paint order from front to back: a shape drawn in front of a Base, including a member of it, SHALL be hit before it, and a shape drawn behind it SHALL be hit only outside its outline. A member SHALL be hit anywhere on its surface, including the part that extends beyond the outline of its Base (L3 in `unfix/02-lire-le-schema.md`). A click without Shift SHALL make the clicked shape the only selected shape, and the first shape of the selection, except that a shape in a group SHALL select the whole unit its group makes, and a further click on a shape of an already selected group SHALL go down one level, as "A group is the unit of the selection" in `groups` states. Holding Shift SHALL add the clicked shape to the selection, after the shapes selected before it, or remove it if already selected, leaving the order of the other shapes as it was, except that a shape in a group SHALL add or remove the whole outermost group, as `groups` states. The selected shapes SHALL be drawn with a visible selection outline. A click inside a Base SHALL behave as a click on its outline: it selects the Base, a double click inside it opens its label (see `shape-icons`), a drag from it moves the Base with its members (see "Moving a Base with its members"), and it starts no region selection (see "Modifiers force a region selection" and "Selecting with a rectangle"). A click without Shift on the text of a shape that is already the only selected Base, Turf, Crew, Forum or avatar SHALL select the text box of that shape instead of doing anything else, and the same click on a shape that is not selected SHALL select the shape and SHALL NOT select its text box (see `text-box`); the text box of a Post-it and of a free text is never selected, since those kinds carry none.

#### Scenario: Click on a Base outline selects it
- **WHEN** the user clicks on the outline of a Base
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Click inside an empty Base selects the Base
- **WHEN** a shape is selected and the user clicks inside a Base at a point covered by no member
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Shift-click inside a Base removes it from the selection
- **WHEN** two Bases are selected and the user Shift-clicks inside one of them, away from its outline and from its members
- **THEN** only the other Base remains selected

#### Scenario: A point of the box outside the ellipse is not inside the Base
- **WHEN** a Base is selected and the user clicks a corner of its box, outside its ellipse and more than 3 screen pixels from its outline
- **THEN** no shape is selected

#### Scenario: The inside of a Base in front of another shape selects the Base
- **WHEN** a Turf lies behind a Base in the paint order and the user clicks inside the Base at a point where the Turf is under it
- **THEN** the Base is the only selected shape

#### Scenario: A shape behind a Base is hit outside it
- **WHEN** a Turf lies behind a Base in the paint order and the user clicks a point of the Turf that lies outside the outline of the Base
- **THEN** the Turf is the only selected shape

#### Scenario: Click on a member selects the member
- **WHEN** the user clicks a Crew bar that is a member of a Base
- **THEN** that member becomes the only selected shape and its Base is not selected

#### Scenario: Overhanging part of a member is hit
- **WHEN** the user clicks the part of a member that lies outside the outline of its Base
- **THEN** that member becomes selected

#### Scenario: Click on empty canvas clears the selection
- **WHEN** a shape is selected and the user clicks the canvas outside every shape
- **THEN** no shape is selected

#### Scenario: Shift-click extends the selection
- **WHEN** a Base is selected and the user Shift-clicks the outline of a second Base
- **THEN** both Bases are selected

#### Scenario: Shift-click removes from the selection
- **WHEN** two Bases are selected and the user Shift-clicks the outline of one of them
- **THEN** only the other Base remains selected

#### Scenario: Shift-click appends the shape at the end of the selection
- **WHEN** bar A is selected and the user Shift-clicks bar B and then bar C
- **THEN** the selection holds A, then B, then C

#### Scenario: Removing a shape keeps the order of the others
- **WHEN** bars A, B and C are selected with Shift-clicks and the user Shift-clicks bar B again
- **THEN** the selection holds A, then C

#### Scenario: A click without Shift starts a new selection
- **WHEN** three bars are selected and the user clicks a fourth bar without Shift
- **THEN** that bar is the only selected shape

### Requirement: Pointing before dragging

The system SHALL treat a press that moves less than 4 screen pixels before release as a click, and SHALL start a drag only once the pointer has moved 4 screen pixels or more from the press point. The threshold is measured in screen pixels at every zoom level. Once a drag has started, the shapes SHALL move by the full displacement of the pointer since the press point, so that no part of the movement is lost to the threshold.

#### Scenario: Small movement is a click
- **WHEN** the user presses on a Base outline, moves the pointer 3 pixels and releases
- **THEN** the Base is selected and has not moved

#### Scenario: Movement past the threshold starts a drag
- **WHEN** the user presses on a Base outline, moves the pointer 40 pixels to the right and releases
- **THEN** the Base has moved right by 40 screen pixels from its original position

#### Scenario: Threshold does not depend on zoom
- **WHEN** the camera is zoomed to 200 % and the user presses on a Base outline, moves the pointer 3 screen pixels and releases
- **THEN** the Base has not moved

#### Scenario: Press on an unselected shape selects it then drags it
- **WHEN** a Base is selected and the user presses on the outline of another Base and drags it
- **THEN** the second Base is the only selected shape and it moves

### Requirement: Moving a Base with its members

The system SHALL move every shape contained in a moved container by the same offset as the container, at every depth of the containment tree, when the container moves, whether the drag starts on its outline or anywhere inside it. Moving a contained shape alone SHALL NOT move its ancestors, and the shapes it contains SHALL move with it. When several shapes are selected, pressing on any of them and dragging SHALL move the whole selection by the same offset, and a shape selected together with one of its ancestors SHALL move once, carried by the ancestor. The parent of a moved shape SHALL be recomputed at the drop as "The parent of a shape is recomputed when a move ends" in `shape-lifecycle` states. While the magnet is on (see `grid-snap`), the top-left corner of the bounding box of the moved set SHALL land on the nearest grid point, and the whole set SHALL move by the same offset, so that the shapes contained in a container, the shapes of a selection and the shapes of a group SHALL NOT be snapped on their own. While the guides are on (see `alignment-guides`), the moved set SHALL also shift, on each axis independently, onto the alignment lines of the other shapes, by the same offset for every shape of the set, so that a contained shape, a shape of a selection and a shape of a group SHALL NOT be aligned on their own.

#### Scenario: Members follow their Base
- **WHEN** the user drags a Base that has two members
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A drag from inside a Base moves it with its members
- **WHEN** the user presses inside a Base that has two members, at a point covered by no member, and drags 40 pixels
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A member moves alone
- **WHEN** the user drags a member of a Base
- **THEN** only that member moves and the Base and the other members stay in place

#### Scenario: A Base moves its whole tree
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user drags the Base
- **THEN** the Base, the Turf, the Crew bar and the avatar have moved by the same offset

#### Scenario: A Turf moves its Crews and their avatars but not its Base
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user drags the Turf
- **THEN** the Turf, the Crew bar and the avatar have moved by the same offset, and the Base has not moved

#### Scenario: A shape selected with its ancestor moves once
- **WHEN** a Base and the Crew bar it contains are selected and the user drags the Base 40 pixels to the right
- **THEN** the Base and the Crew bar have each moved 40 pixels, not 80

#### Scenario: A selection moves as a whole
- **WHEN** two Bases are selected and the user drags one of them
- **THEN** both Bases and their members move by the same offset

#### Scenario: The magnet lands a moved shape on the grid
- **WHEN** the magnet is on and the user drags a Crew bar by a distance that is not a multiple of 20 document units
- **THEN** the top-left corner of the Crew bar is at a multiple of 20 on both axes

#### Scenario: The magnet uses the top-left of a Base and its members
- **WHEN** the magnet is on, a Base at an off-grid place holds a member that overhangs its top left, and the user drags the Base
- **THEN** the top-left corner of the bounding box of the Base and its member is at a multiple of 20 on both axes, they moved by the same offset, and the Base is not snapped on its own

#### Scenario: A selection snaps as one block
- **WHEN** the magnet is on and two off-grid shapes are selected with Shift and the user drags one of them
- **THEN** the top-left corner of their bounding box is at a multiple of 20 on both axes, and both shapes moved by the same offset

#### Scenario: A group snaps as one block
- **WHEN** the magnet is on and the user drags a group of two off-grid shapes
- **THEN** the top-left corner of the bounding box of the group is at a multiple of 20 on both axes, and both shapes moved by the same offset

### Requirement: Canceling a gesture

The system SHALL restore the state from before a drag when the user presses Escape during it, and SHALL ignore the rest of that gesture, including the pointer release. Pressing Escape during a rectangle or a lasso selection SHALL give back the selection of before the press, remove the rectangle or the lasso, and ignore the rest of the gesture.

#### Scenario: Escape restores positions
- **WHEN** the user drags a Base with its members, presses Escape while the pointer is still down, then releases
- **THEN** the Base and its members are at their positions from before the drag

#### Scenario: Pointer moves after Escape do nothing
- **WHEN** the user presses Escape during a drag and keeps moving the pointer before releasing
- **THEN** no shape moves

#### Scenario: Escape cancels a rectangle
- **WHEN** a Base is selected, the user drags a rectangle over a Crew bar, presses Escape while the pointer is still down, then releases
- **THEN** only the Base is selected and no rectangle is drawn

#### Scenario: Escape cancels a lasso
- **WHEN** a Base is selected, the user draws a lasso around a Crew bar, presses Escape while the pointer is still down, then releases
- **THEN** only the Base is selected and no lasso is drawn

#### Scenario: Pointer moves after Escape do not select
- **WHEN** the user presses Escape during a rectangle selection and keeps moving the pointer over a Crew bar before releasing
- **THEN** the Crew bar is not selected

### Requirement: Camera

The system SHALL pan the camera with the mouse wheel or trackpad scroll, and SHALL zoom with Ctrl plus the wheel or a pinch, around the pointer position so that the point under the pointer stays where it is. Zoom SHALL stay between 5 % and 800 %. The system SHALL also be able to zoom to a level that the user chooses, about the centre of the visible board area (the controls are in `zoom-controls`): the document point under that centre SHALL stay under it, and the level SHALL be kept within the same bounds. A change of the camera SHALL NOT change the document. Shapes keep their document coordinates whatever the camera does.

#### Scenario: Wheel pans the canvas
- **WHEN** the user scrolls the wheel down by 100 pixels over the canvas
- **THEN** every shape appears 100 screen pixels higher and no shape has moved in the document

#### Scenario: Ctrl and wheel zoom around the pointer
- **WHEN** the user zooms in with Ctrl and the wheel while the pointer is over a given point of a Base
- **THEN** the Base appears larger and that point of the Base is still under the pointer

#### Scenario: Zoom is bounded
- **WHEN** the user zooms out repeatedly with Ctrl and the wheel
- **THEN** the zoom stops at 5 %, and likewise stops at 800 % when zooming in

### Requirement: Selecting with a rectangle

The system SHALL start a rectangle selection when the user presses the primary button on the background of the board, or anywhere on the board with Alt held (see "Modifiers force a region selection"), and moves the pointer 4 screen pixels or more. The background is any point where a click would hit no shape (see "Selecting shapes with a click"); the inside of a Base is not background. The rectangle runs from the press point to the pointer and is drawn while the pointer moves, at every zoom level. The shapes it touches SHALL be selected live, while the pointer moves, and the selection SHALL stay when the pointer is released; the rectangle then disappears. A Base is touched when the rectangle crosses its outline or contains it, and is not touched by a rectangle that lies wholly inside its outline, so that a region selection started elsewhere never selects a Base by its inside. A member or any other shape is touched when the rectangle overlaps any part of its surface, including a part beyond the outline of its Base. A shape that belongs to a group SHALL be selected as its whole outermost group, as "A group is the unit of the selection" in `groups` states, and a group SHALL leave the selection as a whole when the rectangle no longer reaches any of its shapes. Selecting a Base does not select its members. The rectangle replaces the selection, unless Shift was held at the press: then the shapes it touches are added to the selection of before the press. Whether Shift is held is read at the press only. A shape that the rectangle no longer touches SHALL leave the selection, unless it was selected before the press and Shift was held. Selecting with a rectangle SHALL NOT move or change any shape.

#### Scenario: A drag from the background draws a rectangle
- **WHEN** the user presses on the background and moves the pointer 100 pixels right and 60 pixels down without releasing
- **THEN** a rectangle is drawn between the press point and the pointer

#### Scenario: The rectangle selects the shapes it crosses
- **WHEN** two Bases and a Turf are on the board and the user drags a rectangle across the outlines of the two Bases only
- **THEN** exactly the two Bases are selected

#### Scenario: A rectangle that wraps a shape selects it
- **WHEN** the user drags a rectangle that contains a whole Crew bar and a whole Base
- **THEN** the Crew bar and the Base are selected

#### Scenario: A press inside a Base starts no rectangle
- **WHEN** the user presses inside a Base at a point covered by no member and drags 100 pixels
- **THEN** no rectangle is drawn and the Base is dragged with its members

#### Scenario: A rectangle inside a Base selects its members and not the Base
- **WHEN** a Base has two Crew bars as members and the user holds Alt, presses on the empty inside of the Base and drags a rectangle over both bars without crossing the outline
- **THEN** the two bars are selected and the Base is not

#### Scenario: A rectangle that touches only the inside of a Base does not select it
- **WHEN** the user presses on the background outside a Base and drags a rectangle that ends inside its outline without crossing it
- **THEN** the Base is not selected

#### Scenario: A rectangle reaches the overhanging part of a member
- **WHEN** the user drags a rectangle that overlaps only the part of a member lying outside the outline of its Base
- **THEN** that member is selected

#### Scenario: The selection is live
- **WHEN** the user drags a rectangle over a Crew bar and has not yet released
- **THEN** the Crew bar is already selected

#### Scenario: A shape leaves the selection when the rectangle retreats
- **WHEN** the user drags a rectangle over a Crew bar, then moves the pointer back so that the rectangle no longer touches it, without releasing
- **THEN** the Crew bar is no longer selected

#### Scenario: The selection stays after the release
- **WHEN** the user drags a rectangle over a Crew bar and releases
- **THEN** the Crew bar is still selected and no rectangle is drawn

#### Scenario: A rectangle replaces the selection
- **WHEN** a Base is selected and the user drags a rectangle over a Crew bar only
- **THEN** only the Crew bar is selected

#### Scenario: Shift keeps the previous selection
- **WHEN** a Base is selected and the user, holding Shift, presses on the background and drags a rectangle over a Crew bar
- **THEN** the Base and the Crew bar are selected

#### Scenario: A rectangle over nothing clears the selection
- **WHEN** a Base is selected and the user drags a rectangle that touches no shape
- **THEN** no shape is selected

#### Scenario: A small movement is a click
- **WHEN** a Base is selected and the user presses on the background, moves the pointer 3 pixels and releases
- **THEN** no shape is selected and no rectangle was drawn

#### Scenario: The rectangle follows the pointer at any zoom
- **WHEN** the camera is zoomed to 200 % and the user drags a rectangle that covers a Crew bar on the screen
- **THEN** the Crew bar is selected, and a Crew bar outside the screen rectangle is not

#### Scenario: Selecting with a rectangle moves nothing
- **WHEN** the user drags a rectangle over a Base with its members
- **THEN** the Base and its members are at their positions from before

### Requirement: Selecting with a lasso from anywhere

The system SHALL start a lasso selection when the user presses the primary button on the board with the Control key held (see "Modifiers force a region selection"), wherever the press lands: on the background, on a shape or inside a Base, and moves the pointer 4 screen pixels or more. This is the physical Control key on every platform, on macOS as well; Cmd is not Control. The lasso follows the path the pointer takes, is closed by a straight line from the pointer back to the press point, and is drawn while the pointer moves. A shape is selected when its outline (a Base) or its surface (any other shape) lies inside the closed loop or is crossed by it; the loop and not its bounding box decides. A shape that belongs to a group SHALL be selected as its whole outermost group, as "A group is the unit of the selection" in `groups` states. The lasso SHALL follow the same rules as the rectangle for live selection, for the selection after the release, for replacing the selection, for Shift held at the press, for a shape that leaves the loop, and for a movement under 4 screen pixels, which is a click on the background. Whether Control is held is read at the press only: releasing it during the gesture does not change the gesture. A press with Control held SHALL NOT open the context menu of the browser, wherever it lands, so that the gesture works the same on macOS, where Control and a click is a right click.

#### Scenario: A Control drag on the background draws a lasso
- **WHEN** the user holds Control, presses on the background and moves the pointer along a curve without releasing
- **THEN** a lasso following the path of the pointer is drawn, closed back to the press point, and no rectangle is drawn

#### Scenario: The lasso selects the shapes it encloses
- **WHEN** two Crew bars lie side by side and the user draws a lasso loop around the first one only
- **THEN** the first Crew bar is selected and the second is not

#### Scenario: The lasso selects the shapes it crosses
- **WHEN** the user draws a lasso whose path crosses the outline of a Base without enclosing it
- **THEN** the Base is selected

#### Scenario: The loop decides and not its bounding box
- **WHEN** two Crew bars lie at the two ends of a diagonal and the user draws an L-shaped lasso whose loop encloses the first bar and whose bounding box also contains the second bar
- **THEN** the first bar is selected and the second is not

#### Scenario: A lasso inside a Base selects its members and not the Base
- **WHEN** a Base has a Crew bar as member and the user holds Control, presses on the empty inside of the Base and draws a loop around the bar without crossing the outline
- **THEN** the bar is selected and the Base is not

#### Scenario: The lasso selection is live
- **WHEN** the user draws a lasso around a Crew bar and has not yet released
- **THEN** the Crew bar is already selected

#### Scenario: A lasso replaces the selection
- **WHEN** a Base is selected and the user draws a lasso around a Crew bar only
- **THEN** only the Crew bar is selected

#### Scenario: Shift keeps the previous selection with a lasso
- **WHEN** a Base is selected and the user holds Shift and Control, presses on the background and draws a lasso around a Crew bar
- **THEN** the Base and the Crew bar are selected

#### Scenario: Releasing Control during the gesture changes nothing
- **WHEN** the user starts a lasso, releases Control while the button is still down, and goes on drawing around a Crew bar
- **THEN** the lasso goes on and the Crew bar is selected on release, with no rectangle drawn

#### Scenario: A Control click on the background clears the selection
- **WHEN** a Base is selected and the user holds Control, presses on the background, moves the pointer 3 pixels and releases
- **THEN** no shape is selected and no lasso was drawn

#### Scenario: A Control press does not open the browser menu
- **WHEN** the user holds Control and presses on the background and then on a shape
- **THEN** the context menu event of each press is canceled by the page and no menu opens

### Requirement: Modifiers force a region selection

The system SHALL let the user start a region selection with a modifier held at the press: with Alt held (Option on macOS) the board SHALL start a rectangle, and with Control held it SHALL start a lasso. This SHALL hold wherever the press lands on the board surface: on a shape, on the inside of a Base, or on the background. The pressed shape SHALL NOT be selected, moved, resized or opened by that press; it SHALL be selected only if the region reaches it, like any other shape. When both Control and Alt are held, Control SHALL win and the gesture SHALL be a lasso. Whether a modifier is held SHALL be read at the press only, so releasing it during the gesture SHALL change nothing. The gesture SHALL follow every rule of "Selecting with a rectangle" or "Selecting with a lasso from anywhere": the 4 screen pixel threshold, live selection, the selection kept after the release, the selection replaced unless Shift was held at the press, Escape restoring the selection of before the press, and a press released before the threshold behaving as a click on the background, which clears the selection unless Shift was held. A press on a resize handle SHALL still resize, a press on a toolbar or on an open text SHALL keep its own behaviour, and a press with a creation tool armed SHALL still create the armed shape: the modifiers SHALL change only a press that would otherwise hit a shape or the background.

#### Scenario: An Alt press on a shape starts a rectangle
- **WHEN** the user holds Alt, presses on a Governance Crew and moves the pointer 100 pixels without releasing
- **THEN** a rectangle is drawn from the press point and no shape has moved

#### Scenario: A Control press on a shape starts a lasso
- **WHEN** the user holds Control, presses on the outline of a Base and drags 40 pixels to the right
- **THEN** a lasso is drawn and the Base has not moved

#### Scenario: An Alt press inside a Base starts a rectangle
- **WHEN** the user holds Alt, presses inside a Base at a point covered by no member and moves the pointer 100 pixels
- **THEN** a rectangle is drawn and the Base has not moved

#### Scenario: A Control press inside a Base starts a lasso
- **WHEN** the user holds Control, presses inside a Base at a point covered by no member and moves the pointer along a curve
- **THEN** a lasso is drawn and the Base has not moved

#### Scenario: The pressed shape is selected only if the region reaches it
- **WHEN** the user holds Alt, presses on a Governance Crew and drags a rectangle away from it, over no shape
- **THEN** no shape is selected, and the Governance Crew has not moved

#### Scenario: The pressed shape is selected when the region reaches it
- **WHEN** the user holds Alt, presses on a Governance Crew and drags a rectangle that comes back over it
- **THEN** the Governance Crew is selected and has not moved

#### Scenario: An Alt press released on the spot clears the selection
- **WHEN** a Base is selected and the user holds Alt, presses on a Turf and moves the pointer 3 pixels before releasing
- **THEN** no shape is selected and no rectangle was drawn

#### Scenario: Alt and Control together start a lasso
- **WHEN** the user holds Alt and Control, presses on a shape and moves the pointer along a curve
- **THEN** a lasso is drawn and no rectangle is drawn

#### Scenario: Shift keeps the previous selection with a modifier
- **WHEN** a Base is selected and the user holds Alt and Shift, presses on a Crew bar and drags a rectangle that covers the Crew bar and a Turf
- **THEN** the Base, the Crew bar and the Turf are selected

#### Scenario: Escape cancels a rectangle started with Alt
- **WHEN** a Base is selected, the user holds Alt, presses on a Crew bar, drags a rectangle over a Turf and presses Escape before releasing
- **THEN** only the Base is selected and no rectangle is drawn

#### Scenario: An Alt press on a resize handle still resizes
- **WHEN** a Base is selected and the user holds Alt and drags its bottom right handle
- **THEN** the Base is resized and no rectangle is drawn

#### Scenario: A modifier changes nothing with a creation tool armed
- **WHEN** the user presses the Governance Crew tile and then holds Alt and clicks the empty canvas
- **THEN** one Governance Crew is created and no rectangle is drawn
