# teaming-options Specification

## Purpose
Defines the four Teaming Option stamps (Steady, Dynamic, Mission and Liquid Team) that annotate a team (`unfix/07-annotations-du-schema.md`, section 3, cards 111 to 114): the kinds and their fixed drawing, the Annotations tile, the toolbar that changes the kind in place, the two to one resize, the containment like an avatar, the copy, the file and the undo.

## Requirements

### Requirement: The four Teaming Options are four kinds of one table

The system SHALL offer the Teaming Options of the unFIX cards (cards 111 to 114, `unfix/cartes/README.md`, section 3 of `unfix/07-annotations-du-schema.md`) as four kinds of shape, each one row of the table of definitions: **Steady Team** (`teamSteady`), **Dynamic Team** (`teamDynamic`), **Mission Team** (`teamMission`) and **Liquid Team** (`teamLiquid`). The kinds are the two axes of the cards: the **boundary** of the circle, plain when the members change rarely and dashed when they change frequently, and the **length of the arrows**, long when the team is long-lived and short when it is short-lived. Steady SHALL be plain with long arrows, Dynamic dashed with long arrows, Mission plain with short arrows and Liquid dashed with short arrows. A stamp SHALL be drawn from vector primitives of its definition, never from an image of the cards, as: a circle outline in black, filled white, plain or dashed; four black dots inside the circle, the same for the four kinds, which stand for the members; and two black arrows, one on each side of the circle, pointing away from it, of the same length on both sides. A long arrow SHALL run from the circle to the edge of the box of the shape, and a short arrow SHALL be 40 percent as long as a long one. A stamp SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A stamp SHALL cast the shadow of every element under its circle, its dots and its arrows (see `shape-shadows`) and SHALL NOT rotate. The four kinds SHALL share one behaviour: they are one annotation with four types, not four different shapes, and a rule SHALL read the definition of the kind and never its key. The table is the only place that knows the four rows. The norm lists the Teaming Options among the cards that are not drawn on the diagram (A6 in `unfix/02-lire-le-schema.md`): the stamp is a choice of the editor, drawn after the cards (`unfix/cartes/en/teaming-options/`, documentation only, never bundled), and its proportions are editor choices where `unfix/` is silent.

#### Scenario: The table holds the four team kinds
- **WHEN** the board is opened
- **THEN** the definitions hold the kinds `teamSteady`, `teamDynamic`, `teamMission` and `teamLiquid`, each with the boundary and the arrows listed above, and none of them carries text

#### Scenario: A Steady Team is a plain circle with long arrows
- **WHEN** the user creates a Steady Team
- **THEN** it is drawn as a circle outlined in black with a plain outline and four black dots inside, and two arrows that run from the circle to the left and the right edges of its box

#### Scenario: The four stamps differ by boundary and arrow length
- **WHEN** a document holds one stamp of each of the four kinds
- **THEN** the circle outline is plain for Steady and Mission and dashed for Dynamic and Liquid, the arrows are long for Steady and Dynamic and short for Mission and Liquid, and every stamp has four dots

#### Scenario: A short arrow is shorter than a long one
- **WHEN** a document holds a Steady Team and a Mission Team of the same size
- **THEN** each arrow of the Mission Team is 40 percent as long as an arrow of the Steady Team, and the two arrows of each stamp have the same length

#### Scenario: A team stamp has no text
- **WHEN** the user double clicks a stamp, then selects it and presses Enter
- **THEN** no text is open for editing and the stamp holds no text

#### Scenario: A team stamp casts no shadow and does not rotate
- **WHEN** the user creates a stamp while the shadows switch is on and selects it
- **THEN** its circle, its dots and its arrows are drawn with the shadow of every element and no rotation handle is shown (the scenario keeps its name, which the validator requires; since `image-shadow-rotation` the shape casts the shadow of every element)

### Requirement: A team stamp is created small and keeps its two to one ratio

The system SHALL create a team stamp at 56 by 28 document units, small enough to sit next to a Crew bar and still readable on a diagram, and SHALL let the user resize it with the eight handles of `shape-resize` under one rule: the box of a stamp keeps its ratio of 2 to 1, width over height. A corner handle SHALL keep the opposite corner in place and give the box the size asked along its diagonal, with the ratio kept; a left or right edge handle SHALL keep the opposite edge in place, give the box the width asked and grow the height equally on both sides of its vertical centre; a top or bottom edge handle SHALL keep the opposite edge in place, give the box the height asked and grow the width equally on both sides of its horizontal centre. The ratio is kept with or without Shift. The minimum size SHALL be 32 by 16. There SHALL be no maximum. The size is an editor choice: `unfix/` does not establish a size for the stamp ("Not established" in `unfix/02-lire-le-schema.md`). The resize SHALL be one undo step and Escape SHALL cancel it like any resize (see `shape-resize`). The size commands of `selection-composition` (same width, same height) SHALL leave a stamp as they leave an avatar or a star, so that no command changes its ratio. The drawing SHALL follow the box: the circle stays a circle and the arrows keep their share of the width.

#### Scenario: A team stamp is created at 56 by 28
- **WHEN** the user presses the Steady Team tile and clicks the empty canvas
- **THEN** one stamp of the kind Steady Team is created, 56 by 28, centred on the click, it is the only selected shape and no tile is pressed

#### Scenario: A corner handle keeps the ratio
- **WHEN** the user drags the bottom right handle of a 56 by 28 stamp 40 pixels to the right and 10 down
- **THEN** the stamp is twice as wide as high, its top left corner has not moved, and its width is larger than 56

#### Scenario: A side handle keeps the ratio
- **WHEN** the user drags the right handle of a 56 by 28 stamp 20 pixels to the right
- **THEN** the stamp is 76 wide and 38 high, its left edge has not moved and its vertical centre has not moved

#### Scenario: A top or bottom handle keeps the ratio
- **WHEN** the user drags the bottom handle of a 56 by 28 stamp 10 pixels down
- **THEN** the stamp is 76 wide and 38 high, its top edge has not moved and its horizontal centre has not moved

#### Scenario: A team stamp stops at 32 by 16
- **WHEN** the user drags the bottom right handle of a stamp far towards its top left corner
- **THEN** the stamp is 32 by 16 and its top left corner has not moved

#### Scenario: Resizing a team stamp is one undo step
- **WHEN** the user enlarges a stamp with a handle, presses undo once, then redo once
- **THEN** the stamp is back at 56 by 28 after the undo and at the enlarged size after the redo

#### Scenario: A size command leaves a team stamp as it is
- **WHEN** the user selects a Crew bar and Shift-clicks a stamp, then presses "Same width"
- **THEN** the stamp is still 56 by 28 and the Crew bar has not changed

### Requirement: A team stamp is contained like an avatar and is placed freely

The system SHALL treat a team stamp as a contained shape that contains nothing: it belongs to the topmost container drawn below it whose outline contains its centre, a Base, a Turf, a Crew or a Forum, by the rule of "Membership of a created shape" in `shape-lifecycle` and "The parent of a shape is recomputed when a move ends", or to none, and it moves with its parent. A stamp dropped on a Crew bar SHALL therefore follow that Crew bar, and SHALL NOT follow another Crew bar that lies below the first one. A stamp SHALL be placed where the user puts it, with no automatic arrangement: it SHALL NOT snap to a Crew, its name or another stamp, a Crew bar SHALL NOT make room for it, and a Crew SHALL NOT limit the number of stamps it holds. A stamp SHALL be hit on its whole surface, which is its box, and not through its outline only, so that a click on the stamp selects the stamp and not the Crew bar below it. A stamp SHALL be drawn in the layer of the avatars, the stars and the badges, in front of the Crews (see `unfix-shapes`). The magnet of `grid-snap`, the guides of `alignment-guides` and the arrow keys of `board-interaction` SHALL apply to a stamp as to any shape.

#### Scenario: A team stamp dropped on a Crew bar follows it
- **WHEN** the user creates a Base, a Crew bar inside it and a stamp whose centre lies on the Crew bar, then drags the Crew bar 100 pixels to the right
- **THEN** the stamp has the Crew bar as its parent and has moved by the same offset

#### Scenario: A team stamp does not follow a Crew bar below its own
- **WHEN** two Crew bars overlap, a stamp lies on both and the user drags the Crew bar that is drawn under the Crew bar holding the stamp
- **THEN** the stamp has not moved

#### Scenario: A team stamp is placed freely
- **WHEN** the user creates a stamp on a Crew bar, 200 document units to the right of its name
- **THEN** the stamp stays where it was created and the Crew bar has not moved or changed size

#### Scenario: Several team stamps on one Crew
- **WHEN** the user creates a Steady Team and a Liquid Team on the same Crew bar
- **THEN** the Crew bar holds both as members, no message is shown, and dragging the Crew bar moves both

#### Scenario: A team stamp is hit on its whole surface
- **WHEN** a stamp lies on a Crew bar and the user clicks the middle of the stamp, between the circle and an arrow
- **THEN** the stamp is the only selected shape and the Crew bar is not selected

#### Scenario: A team stamp dragged out of its Crew changes parent
- **WHEN** a stamp belongs to a Crew bar and the user drags it onto an empty part of the Base
- **THEN** the stamp has the Base as its parent and the Crew bar no longer moves it

#### Scenario: A team stamp is drawn in front of a Crew
- **WHEN** a document holds a Capability Crew and the user creates a stamp over it
- **THEN** the stamp is after the Crew in the paint order, and a click on the stamp selects the stamp

### Requirement: A team stamp takes no part in the footprint of a Base

The system SHALL leave a team stamp out of the footprint of the Base it belongs to (B2 in `unfix/17-regles-implicites.md`; see `base-non-overlap`), as it does for a star and a lifecycle badge: a stamp adds nothing to it, whatever its place, so that an annotation next to a Crew that sticks out of the circle does not stop a Base against another one. The property is read from the definition of the kind and not from its name. A stamp that has a Base ancestor SHALL still belong to that Base, follow it and be scaled with it as a member (see `shape-resize`), except that it keeps its size as an avatar does when its Base is resized.

#### Scenario: The footprint of a Base ignores a team stamp
- **WHEN** a stamp lies partly outside the outline of its Base, and the user drags that Base toward another Base
- **THEN** the Base stops when its outline touches the other Base, as if the stamp were not there

#### Scenario: A team stamp keeps its size when its Base is resized
- **WHEN** a Base holds a stamp and the user enlarges the Base with a corner handle
- **THEN** the stamp is still 56 by 28 and is still a member of the Base

### Requirement: The Annotations group offers a Steady Team tile

The system SHALL add one tile to the Annotations group of the palette, after the lifecycle badge tile (see `icon-toolbar`), and pressing it SHALL arm the creation tool of the kind Steady Team, with the rules of "Creating a shape with an armed tool" in `shape-lifecycle`: a click creates exactly one stamp centred on the pointer, disarms the tool and selects the stamp, Escape disarms it, a second press on the pressed tile disarms it, and creating the stamp is one undo step. The tile SHALL show the drawing of a Steady Team, the same figure as the board draws, with no text, no pictogram and no disc. The three other kinds have no tile: they are reached from the toolbar of a selected stamp. The tile test id SHALL be `palette-teamSteady`.

#### Scenario: The Steady Team tile creates a Steady Team
- **WHEN** the user presses the Steady Team tile and clicks the empty canvas
- **THEN** exactly one stamp of the kind Steady Team is created at 56 by 28, it is the only selected shape and no tile is pressed

#### Scenario: Pressing the Steady Team tile twice creates nothing
- **WHEN** the user presses the Steady Team tile twice and clicks the empty canvas
- **THEN** no shape is created and the history holds no new step

#### Scenario: Creating a team stamp is one undo step
- **WHEN** the user creates a stamp and presses undo once
- **THEN** the stamp is gone and the history holds no more step than before the creation

### Requirement: Selecting one team stamp shows its toolbar

The system SHALL show the team toolbar when exactly one team stamp, of any of the four kinds, is selected, no gesture is running (no drag, no resize, no rectangle and no lasso). It SHALL follow the pattern of the star toolbar (see `investment-stars`): placed above the stamp, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, following the stamp when the camera moves and after a move or a resize, and leaving a gap of at least 12 screen pixels between itself and the edge of the stamp it faces, farther than the 6 screen pixels within which a resize handle is hit. It SHALL carry `data-testid="team-toolbar"` and an accessible name in the language of the interface, and hold exactly four icon buttons, in the order of the cards: Steady, Dynamic, Mission, Liquid, with the test ids `team-type-teamSteady`, `team-type-teamDynamic`, `team-type-teamMission` and `team-type-teamLiquid`. Each button SHALL show the drawing of its kind, SHALL have an accessible name and a tooltip in the language of the interface and no visible word, and the button of the kind of the selected stamp SHALL be pressed (`aria-pressed`). The toolbar SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is another kind (a star, a badge or any other shape), and a press on it SHALL NOT change the selection or start a drag, a click or a selection on the board. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). The star toolbar and the badge toolbar SHALL NOT be shown for a team stamp.

#### Scenario: The team toolbar appears on selection
- **WHEN** the user clicks a stamp
- **THEN** a toolbar is shown above it, centred on it, holding the four type buttons in the order Steady, Dynamic, Mission, Liquid, and the stamp is the only selected shape

#### Scenario: The button of the current kind is pressed
- **WHEN** the user selects, in turn, a Steady Team and a Liquid Team
- **THEN** the Steady button is the only pressed button the first time and the Liquid button is the only pressed button the second time

#### Scenario: The team toolbar goes under the stamp when there is no room
- **WHEN** a stamp lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the stamp, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The team toolbar stays inside the board
- **WHEN** a stamp lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the stamp

#### Scenario: The team toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected stamp and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the stamp, and the press starts a resize of the stamp and not a press on the toolbar

#### Scenario: The team toolbar has no visible text
- **WHEN** the team toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The team toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar, then a star
- **THEN** no team toolbar is shown, and the star toolbar is shown for the star

#### Scenario: The star toolbar is not shown for a team stamp
- **WHEN** the user selects a stamp
- **THEN** the team toolbar is shown and neither the star toolbar nor the badge toolbar is

#### Scenario: The team toolbar is not shown for two shapes
- **WHEN** the user selects a stamp and a Crew bar together
- **THEN** no team toolbar is shown

#### Scenario: The team toolbar hides during a drag and follows the stamp after the drop
- **WHEN** the user presses a selected stamp and drags it
- **THEN** no team toolbar is shown during the drag and it is shown again above the stamp at its new place after the release

#### Scenario: The team toolbar follows the camera
- **WHEN** a stamp is selected and the user pans the camera
- **THEN** the toolbar stays above the stamp

#### Scenario: A press on the team toolbar keeps the selection
- **WHEN** a stamp is selected and the user presses a type button
- **THEN** the stamp is still the only selected shape and the toolbar is still shown

#### Scenario: The team toolbar works with the keyboard
- **WHEN** a stamp is selected and the user presses Tab until the Mission button has the focus, then presses Enter
- **THEN** the stamp is a Mission Team

### Requirement: The team type buttons change the kind in place

The system SHALL change the kind of the selected team stamp to the kind of the button that is pressed, **in place**: the shape keeps its id, its position, its size, its parent and its place in the paint order, and only its kind changes, so that its boundary and its arrows follow the new kind. The change SHALL be one undo step: undo gives the former kind back and redo the new one. Pressing the button of the current kind SHALL change nothing and add no undo step. The stamp SHALL stay selected and its toolbar SHALL stay shown, with the pressed state moved to the new button. A stamp whose kind changes SHALL NOT change parent, since the parent follows the position and not the kind. The four kinds SHALL be reachable from each other: the change is not limited to a neighbour of the current kind.

#### Scenario: A button changes the team type in place
- **WHEN** the user creates a Steady Team, notes its id, position, size and parent, and presses the Liquid button
- **THEN** the stamp is a Liquid Team drawn with a dashed circle and short arrows, and its id, position, size and parent are the same

#### Scenario: The four buttons give the four drawings
- **WHEN** the user selects a stamp and presses, in turn, the Dynamic, Mission, Liquid and Steady buttons
- **THEN** after each press the stamp is drawn with, in this order, a dashed circle and long arrows, a plain circle and short arrows, a dashed circle and short arrows, a plain circle and long arrows

#### Scenario: A team type change is one undo step
- **WHEN** the user changes the type of a stamp to Mission, presses undo once, then redo once
- **THEN** the stamp is a Steady Team after the undo and a Mission Team after the redo, with the same id each time

#### Scenario: Pressing the current team type adds no step
- **WHEN** the user creates a stamp, presses the Steady button and presses undo once
- **THEN** the undo reverted the creation of the stamp and not a type change

#### Scenario: A team stamp keeps its parent when its type changes
- **WHEN** a stamp belongs to a Crew bar and the user changes its type, then drags the Crew bar
- **THEN** the stamp is still a member of the Crew bar and moves with it

#### Scenario: A type change keeps the size
- **WHEN** the user enlarges a Steady Team to 84 by 42 and presses the Dynamic button
- **THEN** the stamp is a Dynamic Team of 84 by 42

### Requirement: Copy, paste and duplicate keep the team stamps

The system SHALL keep the team stamps in every command that copies shapes (see `clipboard`): a copy of a Crew bar that holds stamps copies its stamps with it as members, with their kind, size and place relative to the Crew bar, and a paste or a duplicate of a selected stamp alone gives a stamp of the same kind and size at the offset of the command. A pasted stamp SHALL take the parent that its place calls for, by the rule of `shape-lifecycle`. Each command stays one undo step, as it does for any shape.

#### Scenario: Copying a Crew copies its team stamps
- **WHEN** a Crew bar holds a Dynamic Team and a Liquid Team, and the user selects the Crew bar, copies and pastes
- **THEN** the pasted Crew bar holds a Dynamic Team and a Liquid Team, at the same offsets from it as the originals, and the originals have not moved

#### Scenario: Duplicating a team stamp keeps its kind and size
- **WHEN** the user enlarges a Mission Team to 84 by 42, selects it and duplicates it
- **THEN** a second Mission Team of 84 by 42 exists at the offset of the duplicate and is the only selected shape

#### Scenario: Pasting a team stamp is one undo step
- **WHEN** the user copies a stamp, pastes it and presses undo once
- **THEN** the pasted stamp is gone and the original is still there

#### Scenario: Pasting a team stamp on a Crew gives it that parent
- **WHEN** the user copies a stamp and pastes it so that its centre lies on a Crew bar
- **THEN** the pasted stamp has the Crew bar as its parent

### Requirement: Creating, moving and changing a team stamp are covered by undo and redo

The system SHALL make each gesture that this capability adds one undo step, with redo restoring it exactly: creating a stamp from the tile, changing its type with the toolbar, resizing it, moving it (with the change of parent that the drop causes, see `shape-lifecycle`) and deleting it. Selecting a stamp, showing or hiding its toolbar and arming the tile SHALL NOT be steps. The state read after an undo or a redo SHALL be the one before or after the gesture, for the id, the kind, the position, the size, the parent and the place in the paint order.

#### Scenario: Undo and redo of a team stamp move that changes parent
- **WHEN** a stamp lies on a Crew bar, the user drags it onto an empty part of the Base, presses undo, then redo
- **THEN** the stamp is back on the Crew bar with the Crew bar as its parent after the undo, and on the Base with the Base as its parent after the redo

#### Scenario: Undo and redo of a team stamp deletion
- **WHEN** the user deletes a selected stamp, presses undo, then redo
- **THEN** the stamp is back with the same id, kind, position, size and parent after the undo, and gone after the redo

#### Scenario: Selecting a team stamp adds no step
- **WHEN** the user creates a stamp, clicks the empty canvas, clicks the stamp again and presses undo once
- **THEN** the undo reverted the creation of the stamp
