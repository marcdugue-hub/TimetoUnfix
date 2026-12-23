# board-interaction Specification

## Purpose

Defines how the user selects and moves shapes on the board with the mouse and keyboard: the pointing-before-dragging rule, moving a Base with its members, canceling a gesture, and the camera. It carries over the feel of the interaction ergonomics catalog (`docs/research/tldraw-ergonomics.md`) into behavior we own.

## Requirements

### Requirement: Selecting shapes with a click

The system SHALL select a shape when the user clicks it, and SHALL clear the selection when the user clicks empty canvas. A Base SHALL be hit anywhere inside the closed outline of its type, and within 3 screen pixels outside that outline; the box of a Base SHALL NOT be its hit area, so a point of the box that lies outside the ellipse is not inside the Base. The hit test SHALL follow the paint order from front to back: a shape drawn in front of a Base, including a member of it, SHALL be hit before it, and a shape drawn behind it SHALL be hit only outside its outline. A member SHALL be hit anywhere on its surface, including the part that extends beyond the outline of its Base (L3 in `unfix/02-lire-le-schema.md`). A shape that carries an angle (see `rotation`) SHALL be hit on its turned outline: its box is turned about its centre, so a point of the turned box that lies outside the box of the shape upright is inside it, and a point of its axis-aligned bounding box that lies outside the turned box is not. A click without Shift SHALL make the clicked shape the only selected shape, and the first shape of the selection, except that a shape in a group SHALL select the whole unit its group makes, and a further click on a shape of an already selected group SHALL go down one level, as "A group is the unit of the selection" in `groups` states. Holding Shift SHALL add the clicked shape to the selection, after the shapes selected before it, or remove it if already selected, leaving the order of the other shapes as it was, except that a shape in a group SHALL add or remove the whole outermost group, as `groups` states. Whether Shift is held SHALL be read at the press, and a press with Shift SHALL change the selection when it is released as a click: a press with Shift that moves 4 screen pixels or more starts an additive rectangle instead, and it SHALL neither toggle nor move the pressed shape (see "Selecting with a rectangle"). The selected shapes SHALL be drawn with a visible selection outline. A click inside a Base SHALL behave as a click on its outline: it selects the Base, a double click inside it opens its label (see `shape-icons`), a drag from it moves the Base with its members (see "Moving a Base with its members"), and it starts no region selection without Shift (see "Selecting with a rectangle"). A click without Shift on the text of a shape that is already the only selected Base, Turf, Crew, Forum or avatar SHALL select the text box of that shape instead of doing anything else, and the same click on a shape that is not selected SHALL select the shape and SHALL NOT select its text box (see `text-box`); the text box of a Post-it and of a free text is never selected, since those kinds carry none.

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

#### Scenario: A Shift drag does not toggle the pressed shape
- **WHEN** two bars are selected and the user Shift-presses one of them and drags 100 pixels over no other shape
- **THEN** both bars are still selected and no shape was removed or added by the press

#### Scenario: A click on the corner area of a turned Post-it hits it
- **WHEN** a 200 by 200 Post-it carries the angle 45 and the user clicks a point that lies inside its turned outline and outside the box of the Post-it upright
- **THEN** the Post-it is the only selected shape

#### Scenario: A click on the empty corner of the bounding box takes nothing
- **WHEN** a 200 by 200 Post-it carries the angle 45 and the user clicks a point inside the axis-aligned bounding box of its turned outline but outside the turned outline, on a board that holds no other shape
- **THEN** no shape is selected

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

The system SHALL move every shape contained in a moved container by the same offset as the container, at every depth of the containment tree, when the container moves, except the Crews and Forums that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place"), whether the drag starts on its outline or anywhere inside it. Moving a contained shape alone SHALL NOT move its ancestors, and the shapes it contains SHALL move with it. When several shapes are selected, pressing on any of them and dragging without Shift and without Alt SHALL move the whole selection by the same offset, and a shape selected together with one of its ancestors SHALL move once, carried by the ancestor when the ancestor carries it, and by the same offset as a selected shape when it does not; a press with Shift starts a rectangle (see "Selecting with a rectangle") and a press with Alt starts a duplicate (see "Alt and a drag duplicate a shape"), and neither moves the pressed shape. The parent of a moved shape SHALL be recomputed at the drop as "The parent of a shape is recomputed when a move ends" in `shape-lifecycle` states. While the magnet is on (see `grid-snap`), the top-left corner of the bounding box of the moved set SHALL land on the nearest grid point, and the whole set SHALL move by the same offset, so that the shapes contained in a container, the shapes of a selection and the shapes of a group SHALL NOT be snapped on their own. While the guides are on (see `alignment-guides`), the moved set SHALL also shift, on each axis independently, onto the alignment lines of the other shapes, by the same offset for every shape of the set, so that a contained shape, a shape of a selection and a shape of a group SHALL NOT be aligned on their own.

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

The system SHALL restore the state from before a drag when the user presses Escape during it, and SHALL ignore the rest of that gesture, including the pointer release. Pressing Escape during a rectangle or a lasso selection SHALL give back the selection of before the press, remove the rectangle or the lasso, and ignore the rest of the gesture. Pressing Escape during a duplicate drag SHALL remove the copies and give back the document and the selection of before the press, as if the gesture had never started.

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

#### Scenario: Escape cancels a Shift rectangle started on a shape
- **WHEN** a Base is selected, the user holds Shift, presses on a Crew bar, drags a rectangle over a Turf and presses Escape before releasing
- **THEN** only the Base is selected and no rectangle is drawn

#### Scenario: Escape cancels a duplicate drag
- **WHEN** the user holds Alt, presses on a Crew bar, drags the copies 200 pixels away, presses Escape before releasing, then releases
- **THEN** the document holds the same shapes as before the press, the Crew bar is where it was, the copies are gone, and the selection is the one of before the press

### Requirement: Camera

The system SHALL move the camera with the wheel and the trackpad by the navigation mode that the user chose with the Trackpad and Mouse buttons of the zoom cluster (see "The cluster opens with the navigation choice" in `zoom-controls`), Trackpad being the mode of a profile that never chose one. In Trackpad mode, a wheel or trackpad scroll SHALL pan the camera by both of its reported axes, and Ctrl with the wheel, or a pinch, SHALL zoom around the pointer position so that the point under the pointer stays where it is. In Mouse mode, every wheel input that reports a vertical delta SHALL zoom around the pointer position, with or without Shift, Ctrl, Alt or Cmd held, by exactly the zoom that Ctrl with the same wheel input gives in Trackpad mode, and its horizontal delta SHALL be ignored; a wheel input that reports a horizontal delta only SHALL leave the camera as it is. The mode alone SHALL decide the rule: the system SHALL NOT guess the device from the events, their sizes or their rhythm. Zoom SHALL stay between 5 % and 800 %. The system SHALL also be able to zoom to a level that the user chooses, about the centre of the visible board area (the controls are in `zoom-controls`): the document point under that centre SHALL stay under it, and the level SHALL be kept within the same bounds. A change of the camera SHALL NOT change the document. Shapes keep their document coordinates whatever the camera does. A recorded session and a file SHALL replay a wheel input exactly as it was recorded, whatever navigation mode the profile that replays it has chosen, so that the sessions recorded before the navigation choice existed replay unchanged.

#### Scenario: Wheel pans the canvas
- **WHEN** the user scrolls the wheel down by 100 pixels over the canvas
- **THEN** every shape appears 100 screen pixels higher and no shape has moved in the document

#### Scenario: Ctrl and wheel zoom around the pointer
- **WHEN** the user zooms in with Ctrl and the wheel while the pointer is over a given point of a Base
- **THEN** the Base appears larger and that point of the Base is still under the pointer

#### Scenario: Zoom is bounded
- **WHEN** the user zooms out repeatedly with Ctrl and the wheel
- **THEN** the zoom stops at 5 %, and likewise stops at 800 % when zooming in

#### Scenario: Trackpad mode pans on both axes
- **WHEN** the Trackpad button is pressed and the user scrolls 60 pixels to the right and 100 pixels down at once over the canvas
- **THEN** every shape appears 60 screen pixels further left and 100 screen pixels higher, and the zoom is unchanged

#### Scenario: Mouse mode zooms around the pointer
- **WHEN** the user presses the Mouse button and turns the wheel up by 100 pixels, with no key held, while the pointer is over a given point of a Base
- **THEN** the Base appears larger, that point of the Base is still under the pointer, and the zoom is the one that Ctrl and a wheel turn of 100 pixels up give in Trackpad mode

#### Scenario: Mouse mode zooms out on a wheel turn down
- **WHEN** the Mouse button is pressed and the user turns the wheel down by 100 pixels over the canvas
- **THEN** the zoom is below 100 % and the document point under the pointer is still under it

#### Scenario: Mouse mode zooms with a modifier held
- **WHEN** the Mouse button is pressed and the user turns the wheel up by 100 pixels three times, once with Shift held, once with Ctrl held and once with Alt held
- **THEN** each turn zooms in by the same factor around the pointer, and no shape is selected, moved or copied

#### Scenario: Mouse mode ignores a horizontal scroll
- **WHEN** the Mouse button is pressed and the user scrolls 100 pixels to the right with no vertical delta
- **THEN** the camera has neither panned nor zoomed

#### Scenario: Mouse mode zoom is bounded
- **WHEN** the Mouse button is pressed and the user turns the wheel down many times, then up many times
- **THEN** the zoom stops at 5 %, then stops at 800 %

#### Scenario: A recorded wheel pan replays as a pan in Mouse mode
- **GIVEN** a session recorded in Trackpad mode in which the wheel panned the camera
- **WHEN** the session is replayed in a page whose profile chose Mouse
- **THEN** the replayed camera is exactly the recorded one, panned and not zoomed

#### Scenario: A Mouse mode zoom replays in Trackpad mode
- **GIVEN** a session recorded in Mouse mode in which the wheel zoomed the camera
- **WHEN** the session is replayed in a page whose profile chose Trackpad
- **THEN** the replayed camera is exactly the recorded one, zoomed and not panned

### Requirement: Selecting with a rectangle

The system SHALL start a rectangle selection when the user presses the primary button and moves the pointer 4 screen pixels or more, on the background of the board without a modifier, and anywhere on the board with Shift held at the press — on the background, on a shape, or inside a Base. The background is any point where a click would hit no shape (see "Selecting shapes with a click"); the inside of a Base is not background. The rectangle runs from the press point to the pointer and is drawn while the pointer moves, at every zoom level. The shapes it touches SHALL be selected live, while the pointer moves, and the selection SHALL stay when the pointer is released; the rectangle then disappears. A Base is touched when the rectangle crosses its outline or contains it, and is not touched by a rectangle that lies wholly inside its outline, so that a region selection started elsewhere never selects a Base by its inside. A member or any other shape is touched when the rectangle overlaps any part of its surface, including a part beyond the outline of its Base. A shape that belongs to a group SHALL be selected as its whole outermost group, as "A group is the unit of the selection" in `groups` states, and a group SHALL leave the selection as a whole when the rectangle no longer reaches any of its shapes. Selecting a Base does not select its members. The rectangle replaces the selection, unless Shift was held at the press: then the shapes it touches are added to the selection of before the press, after its shapes and in the order of their units from the top-left-most. Whether Shift is held is read at the press only. A shape that the rectangle no longer touches SHALL leave the selection, unless it was selected before the press and Shift was held. A press with Shift SHALL NOT select, move or resize the pressed shape by itself: that shape is selected only if the rectangle reaches it, or toggled when the press is released as a click (see "Selecting shapes with a click"). A press with Alt on the background SHALL start a rectangle like a press without it, adding its shapes when Shift is also held; a press with Alt on a shape starts a duplicate instead (see "Alt and a drag duplicate a shape"). A press on a resize handle or on a text box handle SHALL keep its own behaviour, and a press with a creation tool armed SHALL still create the armed shape: the modifiers SHALL change only a press that would otherwise hit a shape or the background. Selecting with a rectangle SHALL NOT move or change any shape.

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
- **WHEN** a Base has two Crew bars as members and the user holds Shift, presses on the empty inside of the Base and drags a rectangle over both bars without crossing the outline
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

#### Scenario: Shift-drag from a shape draws a rectangle and adds
- **WHEN** a Base is selected and the user holds Shift, presses on a Crew bar and drags a rectangle over a Turf
- **THEN** a rectangle is drawn, and the Base, the Crew bar and the Turf are selected

#### Scenario: Shift-drag inside a Base draws a rectangle and adds
- **WHEN** a Base is selected and the user holds Shift, presses inside a second Base at a point covered by no member and drags a rectangle over a Crew bar inside it
- **THEN** a rectangle is drawn, the second Base is not selected, and the Crew bar is added to the selection

#### Scenario: The pressed shape is selected only if the region reaches it
- **WHEN** the user holds Shift, presses on a Governance Crew and drags a rectangle away from it, over no shape
- **THEN** no shape is selected, and the Governance Crew has not moved

#### Scenario: The pressed shape is selected when the region reaches it
- **WHEN** the user holds Shift, presses on a Governance Crew and drags a rectangle that comes back over it
- **THEN** the Governance Crew is selected and has not moved

#### Scenario: A rectangle over nothing clears the selection
- **WHEN** a Base is selected and the user drags a rectangle that touches no shape
- **THEN** no shape is selected

#### Scenario: A small movement is a click
- **WHEN** a Base is selected and the user presses on the background, moves the pointer 3 pixels and releases
- **THEN** no shape is selected and no rectangle was drawn

#### Scenario: A press with Alt on the background draws a rectangle
- **WHEN** the user holds Alt, presses on the background of the board and moves the pointer 100 pixels
- **THEN** a rectangle is drawn from the press point and no shape has moved

#### Scenario: The rectangle follows the pointer at any zoom
- **WHEN** the camera is zoomed to 200 % and the user drags a rectangle that covers a Crew bar on the screen
- **THEN** the Crew bar is selected, and a Crew bar outside the screen rectangle is not

#### Scenario: Selecting with a rectangle moves nothing
- **WHEN** the user drags a rectangle over a Base with its members
- **THEN** the Base and its members are at their positions from before

### Requirement: Selecting with a lasso from anywhere

The system SHALL start a lasso selection when the user presses the primary button on the board with the Control key held, wherever the press lands: on the background, on a shape or inside a Base, and moves the pointer 4 screen pixels or more. This is the physical Control key on every platform, on macOS as well; Cmd is not Control. The lasso follows the path the pointer takes, is closed by a straight line from the pointer back to the press point, and is drawn while the pointer moves. A shape is selected when its outline (a Base) or its surface (any other shape) lies inside the closed loop or is crossed by it; the loop and not its bounding box decides. A shape that belongs to a group SHALL be selected as its whole outermost group, as "A group is the unit of the selection" in `groups` states. The lasso SHALL follow the same rules as the rectangle for live selection, for the selection after the release, for replacing the selection, for Shift held at the press, for a shape that leaves the loop, and for a movement under 4 screen pixels, which is a click on the background. Whether Control is held is read at the press only: releasing it during the gesture does not change the gesture. Control SHALL win over the other modifiers: with Alt also held the gesture is a lasso and Alt changes nothing to it, with Shift also held the shapes it touches are added to the selection of before the press, and with both held it is a lasso that adds. A press with Control held SHALL NOT select, move or resize the pressed shape by itself, and SHALL NOT open the context menu of the browser, wherever it lands, so that the gesture works the same on macOS, where Control and a click is a right click.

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

#### Scenario: A Control press on a shape starts a lasso
- **WHEN** the user holds Control, presses on the outline of a Base and drags 40 pixels to the right
- **THEN** a lasso is drawn and the Base has not moved

#### Scenario: A Control press inside a Base starts a lasso
- **WHEN** the user holds Control, presses inside a Base at a point covered by no member and moves the pointer along a curve
- **THEN** a lasso is drawn and the Base has not moved

#### Scenario: Alt and Control together start a lasso
- **WHEN** the user holds Alt and Control, presses on a shape and moves the pointer along a curve
- **THEN** a lasso is drawn and no rectangle is drawn

#### Scenario: A Control press does not open the browser menu
- **WHEN** the user holds Control and presses on the background and then on a shape
- **THEN** the context menu event of each press is canceled by the page and no menu opens

### Requirement: Alt and a drag duplicate a shape

The system SHALL duplicate shapes when the user presses the primary button on a shape with Alt held (Option on macOS) and moves the pointer 4 screen pixels or more. The duplicated shapes SHALL be the selection when the pressed shape is selected at the press, and the pressed shape alone otherwise, whether or not it belongs to a group; each of them SHALL be duplicated with everything it contains, at every depth, as "Duplicating the selection" in `clipboard` states. The originals SHALL stay where they are and change nothing. The copies SHALL be inserted the way a duplicate of `clipboard` inserts them, with new ids and with the same groups, parents and placement of a Base by the non-overlap rule, and SHALL then be selected and moved with the pointer from the press point, by the same rules as a drag of the selection: the magnet, the guides and the clamps of `base-non-overlap` apply, and a copied Base is treated by the rule as a created Base. The press SHALL NOT select, move, resize or open the pressed shape, and Alt SHALL be read at the press only: releasing it during the gesture changes nothing. The gesture SHALL be one undo step, from the insertion to the drop, and the release SHALL end it. Escape during it SHALL remove the copies and leave the document and the selection as they were before the press. A press with Alt released before the threshold SHALL be a click without a copy, selecting the pressed shape as a click does. A press with Alt on the background SHALL behave as a press without Alt (see "Selecting with a rectangle"), a press on a resize handle SHALL still resize, and a press with a creation tool armed SHALL still create the armed shape. Alt SHALL win over Shift on a shape: with both held the press duplicates, and no rectangle is drawn. A press with Alt on a **connector** SHALL NOT duplicate it: a drag that starts there SHALL move the connector, or the selection that holds it, exactly as the same drag without Alt does, and a click there SHALL select it as a click does, except the Alt click and the Alt Shift click of path editing on a selected curve or right-angle connector (see "An Alt click on the line of the curve inserts a knot", "An Alt Shift click on an interior knot removes it", "An Alt click on a segment of a right-angle connector inserts a point" and "An Alt Shift click on a point of a right-angle connector removes it" in `connectors`). An Alt drag that starts on another shape SHALL still duplicate the selection, the connectors it holds included (see "A copied connector keeps the attachments it can" in `clipboard`); the duplicate shortcut and copy and paste SHALL still copy connectors.

#### Scenario: An Alt drag on a shape duplicates it
- **WHEN** the user holds Alt, presses on a Crew bar that holds two avatars and drags the pointer 200 pixels to the right
- **THEN** a second Crew bar with two new avatars exists 200 pixels to the right, the two avatars belong to the new bar, and the original bar and its avatars are where they were and have not changed

#### Scenario: The copies are selected and the original is not
- **WHEN** the user holds Alt, presses on a free Crew bar and drags it 200 pixels to the right
- **THEN** only the new Crew bar is selected, and the original is still on the board

#### Scenario: An Alt drag on a selected shape duplicates the selection
- **WHEN** two Crew bars are selected and the user holds Alt, presses on one of them and drags 100 pixels
- **THEN** two new bars exist 100 pixels to the right and only the two new bars are selected

#### Scenario: An Alt drag on a shape of a group duplicates the shape alone
- **WHEN** two Crew bars form a group, the group is not selected, and the user holds Alt, presses on one of the bars and drags 100 pixels
- **THEN** one new bar exists 100 pixels away, it belongs to no group, the group still holds its two bars, and no group was added to the document

#### Scenario: An Alt drag inside a Base duplicates the Base
- **WHEN** a Base holds a Crew bar as member and the user holds Alt, presses on the empty inside of the Base and drags 120 pixels
- **THEN** a second Base with a second Crew bar as member exists and is the only selected shape, the copy overlaps no other Base, and the first Base and its member have not moved

#### Scenario: An Alt drag on the background draws a rectangle
- **WHEN** a Base is selected, the user holds Alt, presses on the background and drags a rectangle over a Crew bar
- **THEN** a rectangle is drawn, only the Crew bar is selected, and no shape was added

#### Scenario: A copied Base starts beside the Bases it would overlap
- **WHEN** the non-overlap rule is on and the user holds Alt and drags a Base by a few pixels
- **THEN** the copy overlaps no other Base when it is inserted, keeps the same offset from its members as the original, and follows the pointer from there

#### Scenario: An Alt click selects the shape and adds no copy
- **WHEN** a Base is selected and the user holds Alt, presses on a Turf, moves the pointer 3 pixels and releases
- **THEN** the Turf is the only selected shape, no shape was added, and the document holds no new step

#### Scenario: Alt and Shift together duplicate
- **WHEN** a Base is selected and the user holds Alt and Shift, presses on a Crew bar and drags 100 pixels
- **THEN** a new Crew bar exists 100 pixels away, only the new bar is selected, and no rectangle is drawn

#### Scenario: An Alt press on a resize handle still resizes
- **WHEN** a Base is selected and the user holds Alt and drags its bottom right handle
- **THEN** the Base is resized and no rectangle is drawn

#### Scenario: A modifier changes nothing with a creation tool armed
- **WHEN** the user presses the Governance Crew tile and then holds Alt and clicks the empty canvas
- **THEN** one Governance Crew is created and no rectangle is drawn

#### Scenario: An Alt drag on a connector moves it and adds no copy
- **WHEN** a connector has a free start at (300, 300) and a free end at (500, 400), the magnet is off, and the user holds Alt, presses its line and drags 100 pixels to the right at 100 % zoom
- **THEN** no shape was added, the connector is the only selected shape, its ends are at (400, 300) and (600, 400), and one undo gives back its former ends

#### Scenario: An Alt drag on a selected connector moves the selection
- **WHEN** the same connector and a free Crew bar are selected, and the user holds Alt, presses the line of the connector and drags 100 pixels to the right
- **THEN** no shape was added and the connector and the Crew bar have both moved 100 document units to the right

#### Scenario: An Alt drag on another shape still duplicates the selected connector
- **WHEN** two rectangles and the connector that joins them are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right
- **THEN** two new rectangles and a new connector joining them exist, and only the three copies are selected

#### Scenario: An Alt drag on a selected right-angle connector moves it and adds no copy
- **WHEN** a right-angle connector has a free start at (300, 300) and a free end at (500, 400), is the only selected shape, the magnet is off, and the user holds Alt, presses its line at (340, 300), away from its handles, and drags 100 pixels to the right at 100 % zoom
- **THEN** no shape was added, no point was inserted, its ends are at (400, 300) and (600, 400), and one undo gives back its former ends

### Requirement: An additive region shows a plus next to the pointer

While a rectangle or a lasso that adds to the selection runs — Shift held at the press — the system SHALL show a small "+" next to the pointer, in screen pixels, above the drawing and taking no pointer events. The core SHALL relay whether the running region adds and the page SHALL draw the marker; the marker SHALL NOT be a shape, SHALL NOT be in the document and SHALL NOT be an undo step. It SHALL appear when the region gesture starts, that is when the press has moved past the drag threshold, and SHALL disappear when the gesture ends, is canceled with Escape, or the mode of the page ends. It SHALL NOT be shown before the press, for a region that replaces the selection, or for a duplicate drag.

#### Scenario: The plus shows during an additive rectangle
- **WHEN** the user holds Shift, presses on the background and drags a rectangle without releasing
- **THEN** a "+" is drawn next to the pointer while the rectangle is drawn

#### Scenario: The plus shows during an additive lasso
- **WHEN** the user holds Shift and Control, presses on a shape and draws a lasso without releasing
- **THEN** a "+" is drawn next to the pointer while the lasso is drawn

#### Scenario: The plus does not show for a replacing region
- **WHEN** the user presses on the background without a modifier and drags a rectangle
- **THEN** no "+" is drawn, and none is drawn for a lasso started without Shift

#### Scenario: The plus is not shown before the press
- **WHEN** the user holds Shift with the pointer over the board and has not pressed
- **THEN** no "+" is drawn

#### Scenario: The plus goes away at the end of the region
- **WHEN** the user holds Shift and drags a rectangle, then releases the pointer or presses Escape
- **THEN** no "+" is drawn and the region itself is gone

### Requirement: Selecting every shape with the keyboard

The system SHALL select every shape of the document when the user presses Cmd+A on macOS or Ctrl+A elsewhere, with the accelerator key of the platform and neither Shift nor Alt beside it, with no confirmation and whatever the shape under the pointer. The selection SHALL hold every shape of the paint order, back to front, each shape once, so that a shape contained in a container is selected as well as its container, and every group SHALL then be a selected group, because the selection holds every shape of it (see "A group is the unit of the selection" in `groups`). The command SHALL be one change of the selection: it SHALL move no shape, SHALL change no field of the document, camera, or armed tool, and SHALL add no undo step (see `undo-redo`). While a shape is open for editing, Cmd/Ctrl+A SHALL be the browser's own select-all of the text, so that the text editor selects its whole text and the selection of the board is unchanged. In laser mode (see `laser-pointer`), while a native dialog of the shell is open, or with the focus in a text field, in a menu or in another control of the page, the command SHALL do nothing to the board. The page SHALL cancel the key when it takes it, so that the browser's own select-all of the page text never runs. The same command SHALL be reachable from the Edit menu of the desktop app (see `desktop-shell`).

#### Scenario: Select all selects every shape

- **WHEN** the document holds a Base, a Crew bar inside the Base and a free Turf, and the user presses the select-all shortcut of the platform
- **THEN** the three shapes are selected, each once, and no other shape is

#### Scenario: Delete after select all removes every shape in one step

- **WHEN** the user presses the select-all shortcut and then Delete, and presses undo once
- **THEN** the whole document is back with every shape, and one redo removes all of them again

#### Scenario: Select all makes every group a selected group

- **WHEN** two Crew bars form a group and the user presses the select-all shortcut
- **THEN** both bars are selected and the dashed outline of their group is drawn

#### Scenario: Select all cancels the browser's own select all

- **WHEN** the user presses the select-all shortcut on the board with no shape open for editing
- **THEN** the key event is canceled by the page, so that the browser selects no text of the page

#### Scenario: Select all while a text is open selects the text

- **WHEN** a post-it holding "Plan the quarter" is open for editing and the user presses the select-all shortcut
- **THEN** the whole text is selected in the editor, and the selection of the board is unchanged

#### Scenario: Select all in a text field leaves the board alone

- **WHEN** a post-it is open for editing, the link field of its toolbar has the focus and holds an address, and the user presses the select-all shortcut
- **THEN** the address is selected in the field, no shape of the board is selected, and the text of the post-it is not selected

#### Scenario: Select all in laser mode changes nothing

- **WHEN** a Base is selected, the user turns the laser pointer on and presses the select-all shortcut
- **THEN** the Base is still the only selected shape and the history holds no step

### Requirement: The arrow keys move the selection

The system SHALL move the selected shapes with the arrow keys: one press of ArrowLeft, ArrowRight, ArrowUp or ArrowDown SHALL move the selection by one document unit along its axis, and by ten document units with Shift. The distance SHALL be in document units, whatever the zoom. While the magnet of `grid-snap` is on, the step SHALL be the one the magnet gives the arrow keys (see `grid-snap`), and the position the press produces SHALL NOT be snapped onto a grid point. The move SHALL be the same as a drag: the system SHALL move every shape contained in a moved container by the same offset at every depth of the containment tree, except the Crews and Forums that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place"), SHALL move a shape selected together with one of its ancestors once, SHALL let the non-overlap rule clamp the whole moved set as one rigid body so that a press that would make two Bases overlap stops at exact contact and moves by nothing when no part of the step is free, SHALL recompute the parent of a moved shape as the drop of a drag does (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`), and SHALL NOT apply the alignment guides of `alignment-guides`. Each press SHALL be one undo step of its own (see `undo-redo`), and the page SHALL cancel the key so that the window does not scroll. The commands SHALL do nothing with an empty selection, while a gesture runs, while a shape is open for editing, in laser mode, or with the focus in a text field, in a menu or in another control of the page; a key the user holds down SHALL be a press at each repeat.

#### Scenario: An arrow press moves the shape by one document unit

- **WHEN** a Crew bar at (100, 100) is selected and the user presses ArrowRight
- **THEN** the Crew bar is at (101, 100) and the history holds one step

#### Scenario: Shift and an arrow press move the shape by ten document units

- **WHEN** a Crew bar at (100, 100) is selected and the user holds Shift and presses ArrowDown
- **THEN** the Crew bar is at (100, 110)

#### Scenario: A container carries its subtree with the arrow keys

- **WHEN** a Crew bar that holds two avatars is selected and the user presses ArrowRight three times
- **THEN** the bar and both avatars have moved three document units to the right

#### Scenario: A Base stops at contact with another Base

- **WHEN** the non-overlap rule is on, two Bases lie side by side one unit apart, and the user selects the left one and presses ArrowRight twice
- **THEN** the left Base touches the right one without overlapping it, and no shape overlaps

#### Scenario: A member stops at contact with another Base

- **WHEN** a Crew bar is a member of a Base, another Base lies beside the bar, and the user selects the bar and presses ArrowRight past the point of contact
- **THEN** the bar stops at contact with the other Base without overlapping it, and the other Base has not moved

#### Scenario: A shape selected with its container moves once

- **WHEN** a Turf and the Crew bar it contains are selected and the user presses ArrowRight
- **THEN** the Turf and the bar have each moved one document unit, not two

#### Scenario: An arrow press with nothing selected does nothing

- **WHEN** nothing is selected and the user presses ArrowRight
- **THEN** no shape moves and the history holds no new step

#### Scenario: An arrow press while a text is open moves no shape

- **WHEN** a post-it is open for editing and the user presses ArrowRight
- **THEN** the caret moves in the text, no shape moves, and the history holds no new step

#### Scenario: An arrow press in laser mode moves nothing

- **WHEN** a Base is selected, the user turns the laser pointer on and presses ArrowRight
- **THEN** the Base has not moved and the history holds no step

#### Scenario: An arrow press with a menu open leaves the board alone

- **WHEN** a Crew bar is selected, the user opens the zoom menu and presses ArrowDown
- **THEN** the next entry of the menu has the focus and the Crew bar has not moved

#### Scenario: An arrow press is canceled by the page

- **WHEN** a Crew bar is selected and the user presses ArrowDown
- **THEN** the key event is canceled by the page

#### Scenario: A Crew with the arrow keys leaves its inner Crew
- **WHEN** a Crew bar that holds an avatar and an inner Crew bar is selected and the user presses ArrowRight three times
- **THEN** the Crew bar and the avatar have moved three document units to the right, the inner Crew bar has not moved, and the history holds three steps

#### Scenario: Two selected Crews move together with the arrow keys
- **WHEN** a Crew bar and the inner Crew bar it holds are selected and the user presses ArrowDown
- **THEN** both Crew bars have moved one document unit down

### Requirement: A Crew or a Forum leaves the Crews and Forums it holds in place

The system SHALL, when the shape that is moved is a Crew of any of the seven types or a Forum of any of the ten types, leave in place every shape it contains, at any depth, that is itself a Crew or a Forum, and everything those shapes contain; every other shape it contains, at every depth (avatars, free texts, a Turf), SHALL move with it by the same offset. The rule SHALL read the role of the moved shape and of each shape it contains, from the definition table (see `shape-definitions`), and never the name of a kind: a Crew or a Forum does not carry Crews or Forums. A Turf or a Base that is moved SHALL keep carrying its whole subtree, Crews and Forums included, and every Crew and Forum it holds SHALL move with it, with everything they hold, even when one of them holds another Crew. A shape that is selected SHALL always move, carried or not: when a Crew and a Crew it contains are selected together, both move by the same offset, and the inner Crew carries what it contains, except its own inner Crews and Forums. The rule SHALL hold for every way of moving a container: a drag with the mouse, a drag of a group, and the arrow keys; the alignment commands follow it too (see `selection-composition`). The Crews and Forums left in place SHALL lose their link to the moved shape at the end of the move (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). Duplicating by Alt and drag, copying, cutting and pasting SHALL NOT follow this rule: a copy carries its whole subtree (see `clipboard`), and a resize SHALL NOT follow it either (see `shape-resize`).

#### Scenario: A Crew bar carries its avatar and its free text but leaves its inner Crew
- **WHEN** a Crew bar holds an avatar, a free text and a smaller Crew bar, and the user drags the Crew bar 60 pixels to the right
- **THEN** the Crew bar, the avatar and the free text have moved by the same offset, and the inner Crew bar has not moved

#### Scenario: A Forum leaves its inner Forum and its inner Crew
- **WHEN** a Forum holds an avatar, another Forum and a Crew bar, and the user drags the outer Forum
- **THEN** the outer Forum and its avatar have moved by the same offset, and the inner Forum and the Crew bar have not moved

#### Scenario: What is inside a Crew that stays is not carried
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, and the user drags the outer Crew bar
- **THEN** the outer Crew bar has moved, and neither the inner Crew bar nor its avatar has moved

#### Scenario: A Crew under a Turf held by a Forum stays
- **WHEN** a Forum holds a Turf that holds a Crew bar, and the user drags the Forum
- **THEN** the Forum and the Turf have moved by the same offset, and the Crew bar has not moved

#### Scenario: A Turf still carries its Crews
- **WHEN** a Turf holds a Crew bar that holds an inner Crew bar and an avatar, and the user drags the Turf
- **THEN** the Turf, the Crew bar, the inner Crew bar and the avatar have moved by the same offset

#### Scenario: A Base still carries its Turf, Crews and Forums
- **WHEN** a Base holds a Turf, a Crew bar and a Forum, the Crew bar holds an inner Crew bar, and the user drags the Base
- **THEN** every one of them has moved by the same offset

#### Scenario: A Crew selected with its inner Crew moves it too
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, the user selects both Crew bars and drags one of them
- **THEN** both Crew bars and the avatar have moved by the same offset, and the inner Crew bar is still contained by the outer one

#### Scenario: A Crew selected with its Base carries the inner Crew with the Base
- **WHEN** a Base holds a Crew bar that holds an inner Crew bar, the user selects the Base and the outer Crew bar and drags the Base
- **THEN** the Base, the outer Crew bar and the inner Crew bar have moved by the same offset

#### Scenario: A group of Crews moves its shapes and leaves the inner Crew
- **WHEN** a group holds two Crew bars, the first holds an inner Crew bar that is not in the group, and the user drags the group
- **THEN** the two Crew bars have moved by the same offset and the inner Crew bar has not moved

#### Scenario: Escape during the drag leaves every link as it was
- **WHEN** the user drags a Crew bar that holds an inner Crew bar, presses Escape while the pointer is still down, and releases
- **THEN** both Crew bars are where they were and the inner Crew bar is still contained by the Crew bar

#### Scenario: A Post-it on a Crew bar stays where it is
- **WHEN** a Post-it lies over a Crew bar and the user drags the Crew bar
- **THEN** the Post-it has not moved

#### Scenario: An Alt drag duplicates the whole subtree
- **WHEN** a Crew bar holds an inner Crew bar and an avatar, and the user presses Alt on the Crew bar and drags
- **THEN** the copy of the Crew bar holds a copy of the inner Crew bar and a copy of the avatar, and the original shapes have not moved

#### Scenario: A pasted Crew bar keeps its inner Crew
- **WHEN** a Crew bar holds an inner Crew bar, and the user copies the Crew bar and pastes
- **THEN** the pasted Crew bar holds a pasted copy of the inner Crew bar

### Requirement: A connector is selected by its line or by both of its ends

The system SHALL hit a connector (see `connectors`) on its line and not on its box: a point is on the line when its distance to the line as drawn (through the points of its route) is at most 4 screen pixels, or half the stroke width of the connector on the screen when that is larger, so that the band that takes a click is about 8 screen pixels wide at every zoom. A click on the band SHALL select the connector by the rules of "Selecting shapes with a click" (alone, added with Shift, as its group), following the paint order from front to back as for any shape; a click elsewhere in the box of the connector SHALL go to what lies behind. A press on the band that becomes a drag SHALL move the connector (see "Moving a connector moves its free ends only" in `connectors`). A rectangle (see "Selecting with a rectangle") and a lasso (see "Selecting with a lasso from anywhere") SHALL take a connector when **both** of its ends, the points where its route starts and ends, are inside the region, and SHALL NOT take it otherwise, even when the region crosses its line: for a connector this rule replaces the rule that a shape is taken when the region touches any part of it. Every other rule of the rectangle and of the lasso — live selection, Shift, groups, the order of the units — SHALL apply to a connector unchanged. Select all SHALL select the connectors of the page with every other shape.

#### Scenario: A click on the line selects the connector
- **WHEN** at 100 % zoom a connector runs from (300, 300) to (500, 300) and the user clicks the point (400, 303)
- **THEN** the connector is the only selected shape

#### Scenario: A click beside the band takes nothing
- **WHEN** at 100 % zoom the same connector lies on an empty board and the user clicks the point (400, 307)
- **THEN** no shape is selected

#### Scenario: The band does not follow the zoom
- **WHEN** at 200 % zoom the same connector lies on an empty board and the user clicks 3 screen pixels below its line, then 7 screen pixels below it
- **THEN** the first click selects the connector and the second clears the selection

#### Scenario: A click inside the box of a connector away from its line reaches the shape behind
- **WHEN** an elbow connector runs (260, 150), (330, 150), (330, 350), (400, 350) over a Post-it at (200, 250) of 100 by 100, and the user clicks the point (280, 300), inside the box of the route and 50 units from its line
- **THEN** the Post-it is the only selected shape

#### Scenario: A rectangle that holds both ends takes the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user drags a rectangle from (280, 280) to (520, 420) on the background
- **THEN** the connector is selected

#### Scenario: A rectangle that holds one end does not take the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user drags a rectangle from (280, 280) to (450, 420), which crosses its line and holds its start only
- **THEN** the connector is not selected

#### Scenario: A lasso that holds both ends takes the connector
- **WHEN** a connector runs from (300, 300) to (500, 400) and the user holds Control and draws a loop around both of its ends
- **THEN** the connector is selected

#### Scenario: Shift-click adds a connector to the selection
- **WHEN** a Crew bar is selected and the user Shift-clicks the line of a connector
- **THEN** the Crew bar and the connector are selected, in that order

### Requirement: A press on a connection handle draws a connector

The system SHALL treat a press within 7 screen pixels of the centre of a connection handle of the selected shape (see "A selected element shows four connection handles" in `connectors`), and a press within 7 screen pixels of the centre of an end handle of a selected connector, as the start of a connector gesture of its own (see "Dragging a connection handle draws a connector" and "Dragging an end of a selected connector detaches and attaches it" in `connectors`). Such a press SHALL win over the shape under it, which it SHALL NOT select, move, resize or duplicate, and SHALL start no rectangle and no lasso, whatever modifier is held: Shift, Alt and Control SHALL change nothing to it. The handles SHALL be tried in this order at a press: the handles of the selected text box, the rotation handle, the eight resize handles, the end handles of a selected connector, the connection handles, and then the shapes. The gesture SHALL follow "Pointing before dragging": it starts once the pointer has moved 4 screen pixels or more, and a release before that is a click that changes nothing. Escape during the gesture SHALL give back the document and the selection of before the press — a connector being drawn is removed — and SHALL ignore the rest of the gesture, including the release. Hovering a shape that is not selected SHALL show no connection handle: the handles appear on a selected shape only, so that the board stays clean. While a connector is drawn or an end is moved, the non-overlap rules of `base-non-overlap` SHALL NOT apply (a connector is not a Base) and no element SHALL move or change size.

#### Scenario: A press on a connection handle over another shape draws
- **WHEN** a rectangle A is the only selected shape, a Post-it lies under its right connection handle, and the user presses that handle and drags the pointer 100 pixels to the right
- **THEN** a connector is drawn from the right anchor of A, and the Post-it is not selected and has not moved

#### Scenario: A small movement on a connection handle draws nothing
- **WHEN** a rectangle A is the only selected shape and the user presses its right connection handle, moves the pointer 3 pixels and releases
- **THEN** the document holds no connector, A is still the only selected shape, and the history holds no new step

#### Scenario: A modifier does not change a press on a connection handle
- **WHEN** a rectangle A is the only selected shape and the user draws from its right connection handle to an empty point three times, holding Alt the first time, Shift the second time and Control the third time, selecting A again before each gesture
- **THEN** the document holds three connectors attached to the right anchor of A, no copy of A, and no rectangle or lasso was drawn

#### Scenario: Escape cancels the drawing of a connector
- **WHEN** a rectangle A is the only selected shape, the user presses its right connection handle, drags 100 pixels, presses Escape before releasing, moves the pointer further and releases
- **THEN** the document holds no connector and A is the only selected shape

#### Scenario: Hovering an element shows no connection handle
- **WHEN** no shape is selected and the pointer rests over a rectangle
- **THEN** no connection handle is drawn

#### Scenario: Drawing between two Bases moves no Base
- **WHEN** the Base non-overlap rule is on, two empty Bases lie side by side, the first is selected, and the user draws from its right connection handle across the second Base and releases on the left connection handle of the second
- **THEN** both Bases have the place and the size they had before the gesture, and the connector is attached to the right anchor of the first and to the left anchor of the second

### Requirement: The board is read-only during a presentation

The system SHALL make the board read-only while a presentation runs (see `presentation`), for the presenter and for a participant who follows it (see "The presentation of an owner is followed by every participant" in `facilitation`): no press, drag, double press, right press, middle press or Alt, Shift or Control press on the screen SHALL select, deselect, create, move, resize, turn, connect, duplicate or open a shape, or draw a rectangle, a lasso or a "+" marker; no key and no clipboard event SHALL reach the board, the selection or the history; the wheel and the zoom gesture SHALL move neither the view of the slide nor the camera of the editor, in either navigation mode; Space SHALL NOT turn on the temporary Hand (see "Space and a drag pan the board with a temporary Hand"), a middle-button drag SHALL NOT pan (see "A middle-button drag pans the board"), and a primary drag SHALL NOT pan with the Hand tool on (see "The Hand tool pans the board with a primary drag"), whose state SHALL be kept for the end of the presentation; no hover cursor of a shape, no hand cursor and no tooltip SHALL be shown. The presses, the keys and the wheel of the presentation SHALL do only what `presentation` and `laser-pointer` give them. When the presentation ends, the board SHALL react again exactly as before it started.

#### Scenario: A drag on a shape moves nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar, the highlighter is off, and the user drags the Crew bar by 100 pixels
- **THEN** after Escape the Crew bar is at its place, the selection is the one before the presentation, and the history is unchanged

#### Scenario: A double press opens nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Post-it and the user double-presses the Post-it
- **THEN** no shape is open for editing, and after Escape no shape is open for editing either

#### Scenario: A right press opens no menu during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar and the user right-presses it
- **THEN** no context menu is shown and the presentation still shows the same slide

#### Scenario: The clipboard does nothing during a presentation
- **WHEN** a Crew bar was copied before the presentation, the presentation runs and the user presses the paste shortcut, the cut shortcut and the duplicate shortcut
- **THEN** after Escape the document holds the shapes it held before the presentation and the history is unchanged

#### Scenario: The wheel does nothing during a presentation
- **WHEN** the presentation shows a slide and the user turns the wheel by 300 pixels, then holds Control and turns it
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The Mouse mode wheel does nothing during a presentation
- **WHEN** the Mouse button was pressed before the presentation, the presentation shows a slide and the user turns the wheel up by 300 pixels
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: Space and a middle drag pan nothing during a presentation
- **WHEN** the presentation shows a slide, the user holds Space and drags by 100 pixels, releases Space, then drags by 100 pixels with the middle button
- **THEN** the slide is still fitted to the screen, no hand cursor was shown, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The wheel does nothing on a followed slide
- **GIVEN** Ada presents an online board and Bob follows the presentation, Bob's profile having chosen Mouse
- **WHEN** Bob turns the wheel up by 300 pixels and drags by 100 pixels with the middle button
- **THEN** Bob's slide is still fitted to the screen and shows the slide Ada shows

#### Scenario: The Hand pans nothing during a presentation
- **WHEN** the Hand tool is on, the presentation shows a slide and the user drags by 100 pixels
- **THEN** the slide is still fitted to the screen, the cursor over the board is not a hand, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The Hand pans nothing on a followed slide
- **GIVEN** Ada presents an online board and Bob, who turned the Hand tool on with its toggle before, follows the presentation
- **WHEN** Bob drags by 100 pixels over his slide
- **THEN** Bob's slide is still fitted to the screen and shows the slide Ada shows, and the cursor over Bob's board is not a hand

#### Scenario: The board reacts again after a presentation
- **WHEN** the user starts the presentation, presses Escape, and clicks a Crew bar
- **THEN** the Crew bar is selected

### Requirement: A locked element is selected but not changed

The system SHALL let the user select a locked element (see `shape-lock`) by a click, a Shift click, a rectangle, a lasso and select all, as an unlocked one, and SHALL NOT let any gesture or key of the board change it: a press and a drag on a locked element SHALL select it and move nothing; a locked element SHALL show no resize handle, no rotation handle and no connector end handle, so that it cannot be resized, turned or reconnected; a double press, Enter and typing on a locked element SHALL open no text for editing; Delete, Backspace and the arrow keys SHALL leave it as it is; no command of a toolbar, of the composition palette (align, same size, group, ungroup) or of the stacking order SHALL change its record or its place in the paint order; and no rule, no move of a Base or a container holding it and no drop SHALL move it or change its parent. A selection holding locked and unlocked elements SHALL apply each gesture and command to its unlocked elements only, as if the locked ones were not selected, and SHALL keep the locked ones selected. When the selection holds only locked elements, a gesture or a command SHALL add no undo step. Derived data that the board recomputes from other elements (the route of a connector whose end moves, the height of a frame name) SHALL still follow. Remote patches and undo and redo (see `undo-redo`) are not gestures and are not stopped by the lock.

#### Scenario: A drag on a locked Post-it moves nothing
- **WHEN** a Post-it is locked and the user drags it by 100 pixels
- **THEN** the Post-it is selected, at its place, and the history holds no new step

#### Scenario: A drag of a mixed selection moves the unlocked elements only
- **WHEN** a locked Post-it and an unlocked Post-it are selected and the user drags the unlocked one by 100 pixels
- **THEN** the unlocked Post-it moved by 100 pixels, the locked one is at its place, and both are still selected

#### Scenario: A locked shape has no handle
- **WHEN** the user selects a locked Capability Crew
- **THEN** no resize handle and no rotation handle is drawn on it, and a press on its bottom right corner followed by a drag resizes nothing

#### Scenario: A double press opens no text of a locked Post-it
- **WHEN** a Post-it holding "Plan" is locked and the user double presses it and types "x"
- **THEN** no text is open for editing and the Post-it still holds "Plan"

#### Scenario: Delete leaves a locked element
- **WHEN** a locked Post-it and an unlocked free text are selected and the user presses Delete
- **THEN** the free text is deleted and the locked Post-it is still on the board, selected

#### Scenario: The arrow keys leave a locked element
- **WHEN** a locked Post-it is selected and the user presses the right arrow key
- **THEN** the Post-it is at its place and the history holds no new step

#### Scenario: A locked member stays when its Base moves
- **WHEN** a Base holds a locked Governance Crew and the user drags the Base by 100 pixels
- **THEN** the Base moved by 100 pixels and the Crew is at its place

#### Scenario: A locked element keeps its place in the paint order
- **WHEN** a locked Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is still before the image in the paint order and the history holds no new step

#### Scenario: A selection of locked elements gives no step to any command
- **WHEN** a locked Post-it, a locked Capability Crew, a locked Base, a locked connector and a locked frame are selected, and the user applies in turn a fill, a font, a text color, a text size, an alignment of the composition palette, group, bring to front and Delete
- **THEN** every element keeps its record and its place in the paint order, and the history holds no new step

### Requirement: Escape clears the selection

Pressing Escape on the board SHALL clear the selection, as a click on the empty board does, in the local mode and on an online board: it is one gesture and SHALL record no undo step. Escape SHALL keep first every meaning it already has, and then SHALL NOT clear the selection: canceling a running gesture (see "Canceling a gesture"), closing a dialog, a menu, a list or a field of the page, closing the text editor of an open shape, leaving the presentation or the laser pointer, leaving the Hand tool (see "The Hand tool is left for the selection tool or a creation tool"), disarming an armed tool, and clearing a selected text box (see `text-box`). A press of Escape with nothing selected changes nothing.

#### Scenario: Escape clears the selection
- **WHEN** a Post-it is selected and the user presses Escape
- **THEN** no shape is selected

#### Scenario: Escape records no undo step
- **GIVEN** the user has created a Post-it from the toolbar, and it is selected
- **WHEN** the user presses Escape, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** no shape is selected after Escape, the Post-it is gone after the undo, and back after the redo

#### Scenario: Escape disarms an armed tool before it clears the selection
- **GIVEN** a Post-it is selected and the user has armed a Crew tool in the palette
- **WHEN** the user presses Escape, then Escape again
- **THEN** after the first Escape no tool is armed and the Post-it is still selected, and after the second no shape is selected

#### Scenario: Escape that closes the context menu keeps the selection
- **GIVEN** a Post-it is selected and its context menu is open
- **WHEN** the user presses Escape
- **THEN** the menu is closed and the Post-it is still selected

#### Scenario: Escape that closes the text editor keeps the shape selected
- **GIVEN** the text of a Post-it is open in the text editor
- **WHEN** the user presses Escape
- **THEN** the text editor is closed and the Post-it is the only selected shape

#### Scenario: Escape leaves the Hand before it clears the selection
- **GIVEN** a Post-it is selected and the user has turned the Hand tool on with its toggle
- **WHEN** the user presses Escape, then Escape again
- **THEN** after the first Escape the Hand toggle is not pressed and the Post-it is still selected, and after the second no shape is selected

### Requirement: The mouse and pen gestures stay the same on every device

The gestures of this spec SHALL be those of a mouse and of a pen, and SHALL stay unchanged on every device class of `touch-input`, a tablet and a phone included: a mouse or pen press on the background draws a rectangle, on a shape selects and drags it, the wheel moves the camera by the navigation mode of the profile (see "Camera"), Space and a drag pan with the temporary Hand, a middle-button drag pans, and a primary drag pans with the Hand tool on, as the other requirements of this spec state. A touch pointer SHALL follow `touch-input` instead, unchanged by the navigation mode, and the phone class, which is view only, SHALL also refuse every change a mouse gesture would make (see "A phone is view only" in `touch-input`); the camera gestures of the mouse (the wheel in both modes, Space and a drag, a middle-button drag, a primary drag with the Hand tool turned on by H, since a phone shows no zoom cluster) SHALL still move the camera of a phone, as they move the camera of a view-only board and of an online reader (see "A reader's board is read-only" in `online-client`).

#### Scenario: A mouse drag on the background of a tablet page draws a rectangle
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user presses the mouse on an empty place of the board and drags over the Post-it
- **THEN** a rectangle is drawn during the drag, the Post-it is selected, and the camera has not moved

#### Scenario: A mouse drag on a shape of a tablet page moves it
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user drags the Post-it 40 pixels to the right with the mouse
- **THEN** the Post-it has moved right by 40 screen pixels and Cmd/Ctrl+Z puts it back

#### Scenario: A Mouse mode wheel zooms on a tablet page
- **GIVEN** a browser emulating a tablet, on a board page whose profile chose Mouse
- **WHEN** the user turns the mouse wheel up by 100 pixels over the board
- **THEN** the zoom is above 100 % and the document point under the pointer is still under it

#### Scenario: A mouse wheel zooms and a middle drag pans on a phone page
- **GIVEN** a browser emulating a phone, on a board page whose profile chose Mouse
- **WHEN** the user turns the mouse wheel up by 100 pixels, then drags the board by 80 pixels with the middle button
- **THEN** the camera zoomed in and then panned by 80 screen pixels, and the document is unchanged

#### Scenario: A reader zooms with the wheel and pans with the Hand
- **GIVEN** an online board opened by a reader whose profile chose Mouse
- **WHEN** the reader turns the wheel up by 100 pixels, then holds Space and drags the board by 80 pixels
- **THEN** the reader's camera zoomed in and then panned by 80 screen pixels, and the board of the owner is unchanged

#### Scenario: A finger pan is the same in both navigation modes
- **GIVEN** a browser emulating a tablet, on a board page whose profile chose Mouse
- **WHEN** the user drags the background of the board by 80 pixels with one finger
- **THEN** the camera panned by 80 screen pixels and its zoom is unchanged

#### Scenario: A mouse drag pans with the Hand tool on a phone page
- **GIVEN** a browser emulating a phone, on a board page holding a Post-it
- **WHEN** the user presses H, then drags the Post-it 80 pixels to the right with the mouse
- **THEN** the camera panned by 80 screen pixels and the document is unchanged

### Requirement: Space and a drag pan the board with a temporary Hand

The system SHALL turn on a temporary Hand while the user holds Space with the focus on the board, that is anywhere but in an open text, a text field, a dialog, a menu or a focused control of the page; there Space SHALL keep its normal behavior (it types a space, presses the button, chooses the menu entry). While the Hand is on, the cursor over the board SHALL be an open hand, and a primary press of the mouse or of a pen anywhere on the board — on the background, on a shape, inside a Base, on a resize, rotation, connection or text box handle — SHALL start a pan instead of anything that press would otherwise do: the cursor SHALL be a closed hand while the button is held, and the camera SHALL move so that the document point under the pointer at the press stays under the pointer, at every zoom. While the Hand is on, the board SHALL receive no click, double press, right press, selection, creation, move, resize, rotation, connection, rectangle, lasso, duplicate or laser press, so that a press released without moving SHALL leave the selection as it was; the controls of the page (top bar, palette, toolbars, zoom cluster, panels) SHALL keep working, and a press on one of them SHALL do what it does without Space. Space SHALL NOT scroll the page nor reach the board as a key. When Space is released with no button held, the Hand SHALL turn off at once and the tool and the cursor of before SHALL come back, an armed tool still armed. When Space is released during a pan, the pan SHALL go on until the button is released, and the Hand SHALL then turn off. While Space stays held after the release of the button, the Hand SHALL stay on for another drag. Space pressed while another gesture of the board runs (a drag, a rectangle, a lasso, a resize, a connector, a finger) SHALL leave that gesture in control, and SHALL NOT turn the Hand on before Space is released and pressed again. The repeats of a held Space SHALL change nothing. When the window loses the focus or the browser cancels the pointer, the system SHALL end a running pan where it is and turn the Hand off, so that it never stays on with Space up. A touch pointer SHALL follow `touch-input` whether Space is held or not.

#### Scenario: Holding Space shows an open hand
- **WHEN** the pointer is over the board and the user holds Space
- **THEN** the cursor over the board is an open hand, and it is the cursor of before once Space is released

#### Scenario: A Space drag on the background pans the board
- **WHEN** the user holds Space, presses on the background, drags 120 pixels to the right and 40 pixels down and releases
- **THEN** every shape appears 120 screen pixels further right and 40 lower, the cursor was a closed hand during the drag, and no rectangle was drawn

#### Scenario: A Space drag on a shape pans and moves nothing
- **WHEN** a Base is selected and the user holds Space, presses on a Crew bar and drags it 100 pixels to the right
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A Space drag from a handle resizes nothing
- **WHEN** a Base is selected and the user holds Space, presses its bottom right resize handle and drags 80 pixels
- **THEN** the view moved by 80 screen pixels and the Base keeps its size and its place in the document

#### Scenario: The Space pan follows the pointer at any zoom
- **WHEN** the camera is at 200 % and the user holds Space, presses over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A Space press without a drag keeps the selection
- **WHEN** a Base is selected and the user holds Space, clicks the empty background, then clicks a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A Space double press and right press do nothing on the board
- **WHEN** the user holds Space, double-presses a Post-it, then right-presses it
- **THEN** no shape is open for editing and no context menu is shown

#### Scenario: Releasing Space restores the armed tool
- **WHEN** the user arms the Crew tile, holds Space, clicks the board, drags the board by 60 pixels, releases Space, and clicks the empty board
- **THEN** no Crew was created by the click or the drag with Space, the view moved by 60 screen pixels, and the click after Space created one Crew

#### Scenario: Releasing Space during a pan finishes the pan
- **WHEN** the user holds Space, presses on the background, drags 50 pixels, releases Space, drags 50 more pixels and releases the button
- **THEN** the view moved by 100 screen pixels, the cursor is no longer a hand, and a following drag on the background draws a rectangle

#### Scenario: The Hand stays while Space is held
- **WHEN** the user holds Space, drags the board by 50 pixels, releases the button, and drags by 50 pixels again without releasing Space
- **THEN** the view moved by 100 screen pixels and the cursor is an open hand

#### Scenario: Space during a drag leaves the drag in control
- **WHEN** the user presses on a Crew bar, drags it 40 pixels, presses Space, drags 40 more pixels and releases the button and then Space
- **THEN** the Crew bar moved by 80 screen pixels, the view did not move, and no hand cursor was shown

#### Scenario: A repeated Space keeps the Hand
- **WHEN** the user holds Space long enough for the key to repeat, then drags the board by 60 pixels
- **THEN** the view moved by 60 screen pixels and the cursor is an open hand until Space is released

#### Scenario: Focus loss turns the Hand off
- **WHEN** the user holds Space, presses on the background and drags 50 pixels, then the window loses the focus and Space is released elsewhere
- **THEN** the pan ended where it was, the cursor is no longer a hand when the window comes back, and a drag on the background draws a rectangle

#### Scenario: A canceled pointer ends the Hand pan
- **WHEN** the user holds Space, presses on the background, drags 50 pixels and the browser cancels the pointer
- **THEN** the view kept the 50 screen pixels of the pan, and a following move of the pointer does not pan

#### Scenario: Space in an open text types a space
- **WHEN** a Post-it is open for editing with "Plan" and the user presses Space and types "B"
- **THEN** the Post-it holds "Plan B" and no hand cursor was shown

#### Scenario: Space on a focused button presses it
- **WHEN** the plus button of the zoom cluster has the focus at 100 % and the user presses Space
- **THEN** the zoom is 110 % and no hand cursor was shown

#### Scenario: Space in a text field types a space
- **WHEN** the rename field of a page has the focus and the user types "My page"
- **THEN** the field holds "My page" and no hand cursor was shown

#### Scenario: A control still works while Space is held
- **WHEN** the camera is at 100 % and the user holds Space and clicks the plus button of the zoom cluster
- **THEN** the zoom is 110 % and the view did not pan

### Requirement: A middle-button drag pans the board

The system SHALL pan the camera when the user presses the middle mouse button over the board and drags, in both navigation modes and without Space: the cursor SHALL be a closed hand while the button is held, and the camera SHALL move exactly as a pan of the temporary Hand does (see "Space and a drag pan the board with a temporary Hand"). A middle press, a middle drag and a middle release over the board SHALL NOT select, deselect, move, resize, open or create a shape, SHALL NOT end an open text nor change its content, and SHALL leave the armed tool armed. The page SHALL cancel the browser's own handling of a middle press it takes over the board, so that neither the browser's autoscroll nor the middle-click paste of Linux happens. A middle press over a control of the page, outside the board, SHALL keep the behavior it has without this change. A middle press during another gesture of the board SHALL leave that gesture in control.

#### Scenario: A middle drag pans the board in Trackpad mode
- **WHEN** the Trackpad button is pressed and the user drags the background by 120 pixels to the right with the middle button
- **THEN** every shape appears 120 screen pixels further right and no rectangle was drawn

#### Scenario: A middle drag pans the board in Mouse mode
- **WHEN** the Mouse button is pressed and the user drags the background by 120 pixels to the right with the middle button
- **THEN** every shape appears 120 screen pixels further right and no rectangle was drawn

#### Scenario: A middle drag on a shape moves nothing
- **WHEN** a Base is selected and the user presses a Crew bar with the middle button and drags it 100 pixels
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A middle drag shows a closed hand
- **WHEN** the user presses the middle button over the board and drags without releasing
- **THEN** the cursor over the board is a closed hand, and it is the cursor of before after the release

#### Scenario: The middle drag follows the pointer at any zoom
- **WHEN** the camera is at 50 % and the user presses the middle button over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A middle click on a shape changes nothing
- **WHEN** a Base is selected and the user clicks a Post-it with the middle button
- **THEN** the Base is still the only selected shape, no shape is open for editing, and the history holds no new step

#### Scenario: The browser does not act on a middle press over the board
- **WHEN** the user presses and releases the middle button over the board
- **THEN** the page canceled the default action of the press and of the middle click, so that no autoscroll starts and no text is pasted

#### Scenario: A middle drag keeps an open text open
- **WHEN** a Post-it is open for editing with "Plan" and the user drags the board by 80 pixels with the middle button
- **THEN** the view moved by 80 screen pixels and the Post-it is still open for editing with "Plan"

#### Scenario: A middle press on a control keeps its behavior
- **WHEN** the user presses the middle button over the plus button of the zoom cluster and drags 80 pixels
- **THEN** the view did not pan and the zoom is unchanged

#### Scenario: A middle drag keeps the armed tool
- **WHEN** the user arms the Crew tile, drags the board by 60 pixels with the middle button, then clicks the empty board
- **THEN** the view moved by 60 screen pixels and the click created one Crew

### Requirement: Navigating is camera state and never an undo step

The system SHALL treat every pan and zoom made with the wheel, the trackpad, the temporary Hand, the Hand tool and the middle button as a change of the camera of the page alone: it SHALL NOT change the document or the selection, SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the camera. Turning the Hand tool on or off SHALL NOT change the document or the selection, SHALL NOT add an undo step and SHALL NOT clear the redo stack either. On an online board it SHALL send no document patch, so that the other participants' boards and the document of the server are unchanged. A participant led by a facilitator (see "Every participant follows the facilitator's page" in `facilitation`) SHALL move its own camera with these gestures outside a presentation, without leaving the facilitator's lead and without moving any other participant's camera.

#### Scenario: Navigating adds no undo step
- **WHEN** the user drags a Base, zooms with the wheel in Mouse mode, pans with Space and a drag, pans with the middle button, and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the camera is the one the last pan left

#### Scenario: Navigating keeps the redo stack
- **WHEN** the user drags a Base, presses the undo shortcut, pans with the wheel, with Space and a drag and with the middle button, and presses the redo shortcut
- **THEN** the Base is at its dragged position again and the camera is the one the last pan left

#### Scenario: Navigating sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob zooms with the wheel in Mouse mode, pans with Space and a drag and pans with the middle button
- **THEN** Bob's camera zoomed and then panned by both drags, Bob's page sent no document patch, and Ada's camera and document are unchanged

#### Scenario: A led participant navigates its own camera
- **GIVEN** Ada leads an online board of the pages "Today" and "Target", both shared with the guest link, and Bob, a guest whose profile chose Mouse, follows her on "Today"
- **WHEN** Bob turns the wheel up by 100 pixels and drags the board by 80 pixels with the middle button, then Ada switches to "Target"
- **THEN** Bob's camera zoomed and panned while Ada's did not move, and within one second Bob's page control shows "Target"

#### Scenario: The Hand tool adds no undo step
- **WHEN** the user drags a Base, presses H, drags the board by 80 pixels, presses V and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag, the camera is the one the Hand drag left, and the redo shortcut puts the Base at its dragged position again

#### Scenario: A Hand tool pan sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob turns the Hand tool on with its toggle and drags the board by 80 pixels
- **THEN** Bob's camera panned by 80 screen pixels, Bob's page sent no document patch, and Ada's camera and document are unchanged

### Requirement: The Hand tool pans the board with a primary drag

The system SHALL offer a Hand tool, turned on by the Hand toggle of the zoom cluster (see "The cluster holds the Hand toggle" in `zoom-controls`) or by the H key with no modifier and the focus on the board. While it is on, the cursor over the board SHALL be an open hand, and a primary mouse or pen press anywhere on the board SHALL pan exactly as the temporary Hand does (see "Space and a drag pan the board with a temporary Hand"), with the same cursors, and SHALL NOT select, deselect, open, create, resize, turn, connect or move anything. The controls of the page SHALL keep working. H and V SHALL leave the Hand state unchanged when focus is inside a menu. A touch pointer SHALL follow `touch-input`. While a presentation runs, presented or followed, the Hand tool SHALL NOT pan, SHALL show no hand cursor and H SHALL keep the role the presentation gives it (see "The board is read-only during a presentation"); the Hand tool SHALL keep its state through the presentation, so that it is on again when the presentation ends if it was on when it started.

#### Scenario: H turns the Hand on
- **WHEN** the pointer is over the board and the user presses H
- **THEN** the Hand toggle is marked `aria-pressed="true"` and the cursor over the board is an open hand

#### Scenario: A Hand drag on the background pans the board
- **WHEN** the Hand tool is on and the user presses on the background, drags 120 pixels to the right and 40 pixels down and releases
- **THEN** every shape appears 120 screen pixels further right and 40 lower, the cursor was a closed hand during the drag, and no rectangle was drawn

#### Scenario: A Hand drag on a shape pans and moves nothing
- **WHEN** a Base is selected, the Hand tool is on and the user presses on a Crew bar and drags it 100 pixels to the right
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A Hand drag from a handle resizes nothing
- **WHEN** a Base is selected, the Hand tool is on and the user presses its bottom right resize handle and drags 80 pixels
- **THEN** the view moved by 80 screen pixels and the Base keeps its size and its place in the document

#### Scenario: The Hand pan follows the pointer at any zoom
- **WHEN** the camera is at 200 %, the Hand tool is on and the user presses over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A Hand click keeps the selection
- **WHEN** a Base is selected, the Hand tool is on and the user clicks the empty background, then clicks a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A Hand double press and right press do nothing on the board
- **WHEN** the Hand tool is on and the user double-presses a Post-it, then right-presses it
- **THEN** no shape is open for editing and no context menu is shown

#### Scenario: The Hand stays on after a pan
- **WHEN** the Hand tool is on and the user drags the board by 50 pixels, releases the button and drags by 50 pixels again
- **THEN** the view moved by 100 screen pixels, the cursor over the board is an open hand and the Hand toggle is still pressed

#### Scenario: Releasing Space keeps the Hand tool
- **WHEN** the Hand tool is on and the user holds Space, releases it, and drags the board by 60 pixels
- **THEN** the view moved by 60 screen pixels, no rectangle was drawn and the Hand toggle is still pressed

#### Scenario: A middle drag keeps the Hand tool
- **WHEN** the Hand tool is on and the user drags the board by 60 pixels with the middle button, then by 60 pixels with the primary button
- **THEN** the view moved by 120 screen pixels and the Hand toggle is still pressed

#### Scenario: A control still works with the Hand on
- **WHEN** the camera is at 100 %, the Hand tool is on and the user clicks the plus button of the zoom cluster
- **THEN** the zoom is 110 %, the view did not pan and the Hand toggle is still pressed

#### Scenario: The Hand toggle keeps an open text open
- **WHEN** a Post-it is open for editing with "Plan", the user presses the Hand toggle and drags the board by 80 pixels
- **THEN** the view moved by 80 screen pixels and the Post-it is still open for editing with "Plan"

#### Scenario: H in an open text types a letter
- **WHEN** a Post-it is open for editing with "Plan" and the user types " H"
- **THEN** the Post-it holds "Plan H" and the Hand toggle is not pressed

#### Scenario: H and V in a text field type letters
- **WHEN** the rename field of a page has the focus and the user types "HV"
- **THEN** the field holds "HV" and the Hand toggle is not pressed

#### Scenario: H and V leave the Hand unchanged in the zoom menu
- **WHEN** a zoom menu item has focus and the user presses H with the Hand off, then presses V in the zoom menu with the Hand on
- **THEN** the Hand stays off after H and on after V, and the zoom menu stays open and keeps focus after each key

#### Scenario: H with the accelerator does not turn the Hand on
- **WHEN** the user presses the accelerator key with H over the board
- **THEN** the Hand toggle is not pressed

#### Scenario: The paste shortcut keeps its role with the Hand on
- **WHEN** a Post-it was copied, the Hand tool is on and the user presses the paste shortcut
- **THEN** the board holds one more Post-it and the Hand toggle is still pressed

#### Scenario: A reader pans with the Hand tool
- **GIVEN** an online board opened by a reader
- **WHEN** the reader presses the Hand toggle and drags the board by 80 pixels
- **THEN** the reader's camera panned by 80 screen pixels and the board of the owner is unchanged

#### Scenario: A mouse drag pans with the Hand on a tablet page
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user presses the Hand toggle and drags the Post-it 40 pixels to the right with the mouse
- **THEN** the view moved by 40 screen pixels and the Post-it has not moved in the document

#### Scenario: A finger drag on a shape keeps its touch behavior with the Hand on
- **GIVEN** a browser emulating a tablet, on a board page holding a selected Post-it
- **WHEN** the user taps the Hand toggle and drags the Post-it 40 pixels to the right with one finger
- **THEN** the Post-it moved as `touch-input` moves it without the Hand, and the Hand toggle is still pressed

#### Scenario: A finger pan on a phone is the same after H
- **GIVEN** a browser emulating a phone, on a board page
- **WHEN** the user presses H, then drags the background by 80 pixels with one finger
- **THEN** the camera panned by 80 screen pixels and the document is unchanged

#### Scenario: The Hand is still on after a presentation
- **WHEN** the Hand tool is on, the user starts the presentation, presses Escape, and drags the background by 60 pixels
- **THEN** the Hand toggle is pressed and the view moved by 60 screen pixels

#### Scenario: A reload starts with the selection tool
- **WHEN** the user turns the Hand tool on and reloads the page
- **THEN** the Hand toggle is not pressed and a drag on the background draws a rectangle

### Requirement: The Hand tool is left for the selection tool or a creation tool

The system SHALL turn the Hand tool off and return to the selection tool when the user presses V with no modifier and the focus on the board, presses Escape on the board, or presses the Hand toggle again; the selection SHALL stay as it is. Choosing a creation tool (a tile of the palette, the Post-it button of the tablet toolbar) SHALL turn the Hand off and arm that tool, and turning the Hand on SHALL disarm an armed creation tool. The Hand and the laser pointer SHALL exclude each other: turning the laser on SHALL turn the Hand off.

#### Scenario: V returns to the selection tool
- **WHEN** the Hand tool is on and the user presses V, then drags on the background over a Post-it
- **THEN** the Hand toggle is not pressed, a rectangle is drawn during the drag, and the Post-it is selected

#### Scenario: V with the Hand off keeps the armed tool
- **WHEN** the user arms the Crew tile, presses V and clicks the empty board
- **THEN** one Crew was created and the Hand toggle is not pressed

#### Scenario: A second press on the toggle leaves the Hand
- **WHEN** a Post-it is selected and the user presses the Hand toggle twice
- **THEN** the Hand toggle is not pressed, the cursor over the background is the cursor of before, and the Post-it is still selected

#### Scenario: A creation tile leaves the Hand and arms its tool
- **WHEN** the Hand tool is on and the user presses the Crew tile of the palette, then clicks the empty board
- **THEN** the Hand toggle is not pressed, the Crew tile was pressed, and the click created one Crew

#### Scenario: Turning the Hand on disarms the armed tool
- **WHEN** the user arms the Crew tile, presses H, drags the board by 60 pixels, presses V and clicks the empty board
- **THEN** no Crew was created, the Crew tile is not pressed, and the view moved by 60 screen pixels

#### Scenario: The laser toggle turns the Hand off
- **WHEN** the Hand tool is on and the user presses the laser toggle
- **THEN** the laser toggle is pressed and the Hand toggle is not pressed

#### Scenario: H during a presentation is the highlighter
- **WHEN** the presentation shows a slide, the user presses H, then ends the presentation
- **THEN** the highlighter was turned on by H and, after the presentation, the Hand toggle is not pressed

### Requirement: Shift and 1 fits the content of the page

The system SHALL fit the content of the current page in the visible board area (the board area to the right of the palette column, the rectangle about whose centre the zoom controls zoom, see `zoom-controls`; the top bar and the zoom cluster float over it and are not deducted) when the user presses Shift and 1: the camera SHALL show the union of the boxes of every shape and connector of the page at the largest zoom at which that union fits the area with 48 screen pixels on each side, within 5 % to 800 %, centred in the area. A page with no shape SHALL be fitted to exactly 100 % with the document origin at the centre of the area. The same fit SHALL be available from the zoom menu (see `zoom-controls`).

#### Scenario: Shift and 1 fits the content of the page
- **WHEN** a page holds two Bases far apart, the camera is at 100 % far from both, and the user presses Shift and 1
- **THEN** both Bases are fully inside the board area and the number reads the zoom of the new camera

#### Scenario: The fit keeps 48 pixels around the content
- **WHEN** a page holds two Bases far apart and the user presses Shift and 1
- **THEN** the content lies at least 48 screen pixels from every edge of the board area, and touches that margin, within one pixel, on the axis that limits the zoom

#### Scenario: The fit centres the content
- **WHEN** a page holds two Bases far apart and the user presses Shift and 1
- **THEN** the centre of the box of the content is at the centre of the board area, within one pixel

#### Scenario: A small content fits at most 800 %
- **WHEN** a page holds one Base of 10 by 10 document units and the user presses Shift and 1
- **THEN** the camera is at 800 % and the Base is at the centre of the board area

#### Scenario: A large content fits at least 5 %
- **WHEN** a page holds two Bases 100 000 document units apart and the user presses Shift and 1
- **THEN** the camera is at 5 %

#### Scenario: A connector with a free end is part of the content
- **WHEN** a page holds a Base and a connector whose free end lies far from the Base, and the user presses Shift and 1
- **THEN** the Base and the free end of the connector are both inside the board area, 48 pixels from its edges at the least

#### Scenario: An empty page fits to 100 %
- **WHEN** the current page holds no shape, the camera is at 250 % elsewhere, and the user presses Shift and 1
- **THEN** the camera is at 100 % and the document origin is at the centre of the board area

#### Scenario: The fit reads the current page only
- **WHEN** a document has two pages, the first holding two Bases far apart and the second one small Base, and the user switches to the second page and presses Shift and 1
- **THEN** the camera is fitted to the small Base alone

### Requirement: Shift and 2 fits the selection

The system SHALL fit the selection in the visible board area when the user presses Shift and 2, with the same rule, margin and bounds as the fit of the content of the page, the content being the union of the boxes of the selected shapes and connectors. With an empty selection the key SHALL do nothing: no change of the camera, of the selection or of the document.

#### Scenario: Shift and 2 fits the selection
- **WHEN** a page holds three Bases far apart, two of them are selected, and the user presses Shift and 2
- **THEN** the two selected Bases are fully inside the board area, 48 screen pixels from its edges at the least, centred, and the third Base is outside it

#### Scenario: Shift and 2 with an empty selection does nothing
- **WHEN** a page holds Bases, nothing is selected, the camera is at 130 %, and the user presses Shift and 2
- **THEN** the camera is still at 130 % at the same position

#### Scenario: Shift and 2 fits a selected group
- **WHEN** a group is selected and the user presses Shift and 2
- **THEN** the camera shows the whole group, as it shows the union of its members

### Requirement: The fit keys are the physical keys and act on the board

The system SHALL read the fit keys as the physical keys `Digit1` and `Digit2` with Shift and no other modifier, so that they work on every keyboard layout, an AZERTY keyboard included. They SHALL act on the board and on the buttons of the page, never in an open text, a text field or a dialog, which keep the keys, and never during a presentation (see "The board is read-only during a presentation"). A fit SHALL be camera state: it SHALL NOT change the document or the selection, SHALL NOT add an undo step, SHALL NOT clear the redo stack, and on an online board SHALL send no document patch.

#### Scenario: The fit keys work on an AZERTY keyboard
- **WHEN** a page holds two Bases far apart and the user presses the physical key `Digit1` with Shift on a keyboard that types `&` there
- **THEN** the content is fitted as with Shift and 1 on a US keyboard

#### Scenario: A fit key types in an open text
- **WHEN** a post-it is open for editing and the user types Shift and 1, then Shift and 2
- **THEN** the camera is unchanged and the text holds the characters typed

#### Scenario: A fit key types in a text field
- **WHEN** the focus is in the name field of the page control and the user types Shift and 1
- **THEN** the camera is unchanged and the field holds the character typed

#### Scenario: Another modifier is not a fit key
- **WHEN** the user presses the accelerator with Shift and 1, then Alt with Shift and 1
- **THEN** the camera is unchanged

#### Scenario: A fit key works with a button of the page focused
- **WHEN** the plus button has the focus and the user presses Shift and 1
- **THEN** the content is fitted and the focus is still on the plus button

#### Scenario: A fit adds no undo step
- **WHEN** the user drags a Base, presses Shift and 1 and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the camera is the fitted one

#### Scenario: A fit keeps the redo stack and the selection
- **WHEN** the user drags a Base, presses the undo shortcut, presses Shift and 1 and presses the redo shortcut
- **THEN** the Base is at its dragged position again, and the selection is the one before the fit

#### Scenario: A fit sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob presses Shift and 1 and Shift and 2
- **THEN** Bob's camera changed, Bob's page sent no document patch, and Ada's camera and document are unchanged

#### Scenario: A reader fits the content
- **GIVEN** an online board opened by a reader
- **WHEN** the reader presses Shift and 1
- **THEN** the reader's camera fits the content of the page

#### Scenario: The fit keys do nothing during a presentation
- **WHEN** the presentation shows a slide and the user presses Shift and 1 and Shift and 2
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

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
