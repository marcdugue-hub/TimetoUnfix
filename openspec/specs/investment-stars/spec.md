# investment-stars Specification

## Purpose
Defines the four Investment Horizon stars (Maintenance, Improvement, Extension, Disruption) that annotate a Crew (`unfix/07-annotations-du-schema.md`, rules A1 and A2): the kinds and their colours and letters, the Annotations tile, the toolbar that changes the kind in place, the square resize, the containment like an avatar, the copy, the file and the undo.

## Requirements

### Requirement: The four Investment Horizon stars are four kinds of one table

The system SHALL offer the Investment Horizon annotation of the diagram (A1 and A2 in `unfix/02-lire-le-schema.md`, section 1 of `unfix/07-annotations-du-schema.md`) as four kinds of shape, each one row of the table of definitions: **Maintenance** (`starMaintenance`, the letter **M**, the fill `#c20606`), **Improvement** (`starImprovement`, **I**, `#c29506`), **Extension** (`starExtension`, **E**, `#1cc206`) and **Disruption** (`starDisruption`, **D**, `#0633c2`), from horizon 0 to horizon 3. A star SHALL be drawn as an 8-point star filled with the colour of its kind, outlined in black, with its letter in white centred on it (A1). The letter is a property of the kind and SHALL NOT depend on the language of the interface: the card of the green star says E and the visual kit of the official diagrams says A, and the French library writes A on the gold star (`unfix/07-annotations-du-schema.md`, section 1), so the colour and the rank are the stable marker and the letters are fixed to M, I, E and D whatever the language. The four kinds SHALL share one behaviour: they are one annotation with four types, not four different shapes, and a rule SHALL read the definition of the kind and never its key. A star SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A star SHALL cast the shadow of every element under its 8-point star (see `shape-shadows`), its letter casting none of its own, and SHALL NOT rotate. The table is the only place that knows the four rows; a fifth horizon would be a new row.

#### Scenario: The table holds the four star kinds
- **WHEN** the board is opened
- **THEN** the definitions hold the kinds `starMaintenance`, `starImprovement`, `starExtension` and `starDisruption`, each with its letter and its colour as listed above, and none of them carries text

#### Scenario: A Maintenance star is a red 8-point star with a white M
- **WHEN** the user creates a Maintenance star
- **THEN** it is drawn as an 8-point star filled with `#c20606` and outlined in black, with a white letter M centred on it

#### Scenario: The four stars differ by colour and letter
- **WHEN** a document holds one star of each of the four kinds
- **THEN** they are drawn with the fills `#c20606`, `#c29506`, `#1cc206` and `#0633c2` and the letters M, I, E and D

#### Scenario: The letters do not depend on the language
- **WHEN** a document holds an Extension star and the interface is switched from English to French
- **THEN** the star still shows the letter E and its colour is unchanged

#### Scenario: A star has no text
- **WHEN** the user double clicks a star, then selects it and presses Enter
- **THEN** no text is open for editing and the star holds no text

#### Scenario: A star casts no shadow and does not rotate
- **WHEN** the user creates a star while the shadows switch is on and selects it
- **THEN** its 8-point star is drawn with the shadow of every element and no rotation handle is shown (the scenario keeps its name, which the validator requires; since `image-shadow-rotation` the shape casts the shadow of every element)

### Requirement: A star is created small and keeps its square

The system SHALL create a star at 28 by 28 document units, small enough to sit next to the name of a Crew bar and still readable on a diagram, and SHALL let the user resize it with the eight handles of `shape-resize` under one rule: the box of a star stays a square. A corner handle SHALL keep the opposite corner in place and give the box the side asked along the diagonal; an edge handle SHALL keep the opposite edge in place, give the box the side asked on its axis and grow the other axis equally on both sides of its centre, so that the star always keeps its ratio of 1 to 1, with or without Shift. The minimum size SHALL be 16 by 16. There SHALL be no maximum. The size is an editor choice: `unfix/` does not establish a size for the star ("Not established" in `unfix/02-lire-le-schema.md`). The resize of a star SHALL be one undo step and Escape SHALL cancel it like any resize (see `shape-resize`). The size commands of `selection-composition` (same width, same height) SHALL leave a star as they leave an avatar, so that no command makes a star a rectangle.

#### Scenario: A star is created at 28 by 28
- **WHEN** the user presses the Annotations tile and clicks the empty canvas
- **THEN** one star of the kind Maintenance is created, 28 by 28, centred on the click, it is the only selected shape and no tile is pressed

#### Scenario: A corner handle keeps the square
- **WHEN** the user drags the bottom right handle of a 28 by 28 star 40 pixels to the right and 10 down
- **THEN** the star is a square, its top left corner has not moved, and its side is larger than 28

#### Scenario: An edge handle keeps the square
- **WHEN** the user drags the right handle of a 28 by 28 star 20 pixels to the right
- **THEN** the star is 48 wide and 48 high, its left edge has not moved and its vertical centre has not moved

#### Scenario: A star stops at 16 by 16
- **WHEN** the user drags the bottom right handle of a star far towards its top left corner
- **THEN** the star is 16 by 16 and its top left corner has not moved

#### Scenario: Resizing a star is one undo step
- **WHEN** the user enlarges a star with a handle, presses undo once, then redo once
- **THEN** the star is back at 28 by 28 after the undo and at the enlarged square after the redo

#### Scenario: A size command leaves a star as it is
- **WHEN** the user selects a Crew bar and Shift-clicks a star, then presses "Same width"
- **THEN** the star is still 28 by 28 and the Crew bar has not changed

### Requirement: A star is contained like an avatar and is placed freely

The system SHALL treat a star as a contained shape that contains nothing: it belongs to the topmost container drawn below it whose outline contains its centre, a Base, a Turf, a Crew or a Forum, by the rule of "Membership of a created shape" in `shape-lifecycle` and "The parent of a shape is recomputed when a move ends", or to none, and it moves with its parent. A star dropped on a Crew bar SHALL therefore follow that Crew bar, and SHALL NOT follow another Crew bar that lies below the first one. A star SHALL be placed where the user puts it, with no automatic arrangement: it SHALL NOT snap to the name of a Crew, to its bar or to another star, a Crew bar SHALL NOT make room for it, and a Crew SHALL NOT limit the number of stars it holds, so that several stars (the same kind or different kinds) may sit on one Crew bar, as A2 allows when a Crew splits its effort. A star SHALL be hit on its whole surface, which is its box, and not through its outline only, so that a click on the star selects the star and not the Crew bar below it. A star SHALL be drawn in the layer of the avatars, just in front of the Crews (see `unfix-shapes`). The magnet of `grid-snap`, the guides of `alignment-guides` and the arrow keys of `board-interaction` SHALL apply to a star as to any shape.

#### Scenario: A star dropped on a Crew bar follows it
- **WHEN** the user creates a Base, a Crew bar inside it and a star whose centre lies on the Crew bar, then drags the Crew bar 100 pixels to the right
- **THEN** the star has the Crew bar as its parent and has moved by the same offset

#### Scenario: A star does not follow a Crew bar below its own
- **WHEN** two Crew bars overlap, a star lies on both and the user drags the Crew bar that is drawn under the Crew bar holding the star
- **THEN** the star has not moved

#### Scenario: A star is placed freely
- **WHEN** the user creates a star on a Crew bar, 200 document units to the right of its name
- **THEN** the star stays where it was created, the Crew bar has not moved or changed size, and no star snaps to the name

#### Scenario: Several stars on one Crew
- **WHEN** the user creates a Maintenance star and an Improvement star on the same Crew bar
- **THEN** the Crew bar holds both as members, no message is shown, and dragging the Crew bar moves both

#### Scenario: A star is hit on its whole surface
- **WHEN** a star lies on a Crew bar and the user clicks the middle of the star
- **THEN** the star is the only selected shape and the Crew bar is not selected

#### Scenario: A star dragged out of its Crew changes parent
- **WHEN** a star belongs to a Crew bar and the user drags it onto an empty part of the Base
- **THEN** the star has the Base as its parent and the Crew bar no longer moves it

#### Scenario: A star is drawn in front of a Crew
- **WHEN** a document holds a Capability Crew and the user creates a star over it
- **THEN** the star is after the Crew in the paint order, and a click on the star selects the star

### Requirement: A star takes no part in the footprint of a Base

The system SHALL leave a star out of the footprint of the Base it belongs to (B2 in `unfix/17-regles-implicites.md`; the scenario is in `base-non-overlap`): a star adds nothing to it, whatever its place, so that an annotation next to a Crew that sticks out of the circle does not stop a Base against another one. The property is read from the definition of the kind and not from its name. A star that has a Base ancestor SHALL still belong to that Base, follow it and be scaled with it as a member (see `shape-resize`), except that it keeps its size as an avatar does when its Base is resized.

#### Scenario: The footprint of a Base ignores a star
- **WHEN** a star lies partly outside the outline of its Base, and the user drags that Base toward another Base
- **THEN** the Base stops when its outline touches the other Base, as if the star were not there

#### Scenario: A star keeps its size when its Base is resized
- **WHEN** a Base holds a star and the user enlarges the Base with a corner handle
- **THEN** the star is still 28 by 28 and is still a member of the Base

### Requirement: The Annotations tile creates a Maintenance star

The system SHALL add one tile to the palette, in a group named **Annotations** that follows the Avatars group and is followed by the Facilitation tools group (see `icon-toolbar`), and pressing it SHALL arm the creation tool of the kind Maintenance, with the rules of "Creating a shape with an armed tool" in `shape-lifecycle`: a click creates exactly one star centred on the pointer, disarms the tool and selects the star, Escape disarms it, a second press on the pressed tile disarms it, and creating the star is one undo step. The tile SHALL show an open-license star pictogram (see `assets/pictos/README.md`) in the colour of the Maintenance star, with no text. The three other kinds have no tile: they are reached from the toolbar of a selected star. The tile test id SHALL be `palette-starMaintenance`.

#### Scenario: The Annotations tile creates a Maintenance star
- **WHEN** the user presses the Annotations tile and clicks the empty canvas
- **THEN** exactly one star of the kind Maintenance is created at 28 by 28, it is the only selected shape and no tile is pressed

#### Scenario: Pressing the Annotations tile twice creates nothing
- **WHEN** the user presses the Annotations tile twice and clicks the empty canvas
- **THEN** no shape is created and the history holds no new step

#### Scenario: Creating a star is one undo step
- **WHEN** the user creates a star and presses undo once
- **THEN** the star is gone and the history holds no more step than before the creation

### Requirement: Selecting one star shows its toolbar

The system SHALL show the star toolbar when exactly one star, of any of the four kinds, is selected, no gesture is running (no drag, no resize, no rectangle and no lasso). It SHALL follow the pattern of the Base toolbar (see `base-toolbar`): placed above the star, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, following the star when the camera moves and after a move or a resize, and leaving a gap of at least 12 screen pixels between itself and the edge of the star it faces, farther than the 6 screen pixels within which a resize handle is hit. It SHALL carry `data-testid="star-toolbar"` and an accessible name in the language of the interface, and hold exactly four icon buttons, in the order of the horizons: Maintenance, Improvement, Extension, Disruption, with the test ids `star-type-starMaintenance`, `star-type-starImprovement`, `star-type-starExtension` and `star-type-starDisruption`. Each button SHALL show the star pictogram in the colour of its kind, SHALL have an accessible name and a tooltip in the language of the interface and no visible word, and the button of the kind of the selected star SHALL be pressed (`aria-pressed`). The toolbar SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is another kind, and a press on it SHALL NOT change the selection or start a drag, a click or a selection on the board. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks a star
- **THEN** a toolbar is shown above it, centred on it, holding the four type buttons in the order Maintenance, Improvement, Extension, Disruption, and the star is the only selected shape

#### Scenario: The button of the current kind is pressed
- **WHEN** the user selects, in turn, a Maintenance star and a Disruption star
- **THEN** the Maintenance button is the only pressed button the first time and the Disruption button is the only pressed button the second time

#### Scenario: The toolbar goes under the star when there is no room
- **WHEN** a star lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the star, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The toolbar stays inside the board
- **WHEN** a star lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the star

#### Scenario: The toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected star and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the star, and the press starts a resize of the star and not a press on the toolbar

#### Scenario: The toolbar has no visible text
- **WHEN** the star toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no star toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects a star and a Crew bar together
- **THEN** no star toolbar is shown

#### Scenario: The toolbar hides during a drag and follows the star after the drop
- **WHEN** the user presses a selected star and drags it
- **THEN** no star toolbar is shown during the drag and it is shown again above the star at its new place after the release

#### Scenario: The toolbar follows the camera
- **WHEN** a star is selected and the user pans the camera
- **THEN** the toolbar stays above the star

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** a star is selected and the user presses a type button
- **THEN** the star is still the only selected shape and the toolbar is still shown

#### Scenario: The toolbar works with the keyboard
- **WHEN** a star is selected and the user presses Tab until the Extension button has the focus, then presses Enter
- **THEN** the star is an Extension star

### Requirement: The type buttons change the kind in place

The system SHALL change the kind of the selected star to the kind of the button that is pressed, **in place**: the shape keeps its id, its position, its size, its parent and its place in the paint order, and only its kind changes, so that its fill and its letter follow the new kind. The change SHALL be one undo step: undo gives the former kind back and redo the new one. Pressing the button of the current kind SHALL change nothing and add no undo step. The star SHALL stay selected and its toolbar SHALL stay shown, with the pressed state moved to the new button. A star whose kind changes SHALL NOT change parent, since the parent follows the position and not the kind.

#### Scenario: A button changes the type in place
- **WHEN** the user creates a Maintenance star, notes its id, position, size and parent, and presses the Disruption button
- **THEN** the star is a Disruption star drawn in `#0633c2` with the letter D, and its id, position, size and parent are the same

#### Scenario: The four buttons reach the four kinds
- **WHEN** the user selects a star and presses, in turn, the Improvement, Extension, Disruption and Maintenance buttons
- **THEN** the star is, after each press, an Improvement, an Extension, a Disruption and a Maintenance star, with the fills `#c29506`, `#1cc206`, `#0633c2` and `#c20606`

#### Scenario: A type change is one undo step
- **WHEN** the user changes the type of a star to Extension, presses undo once, then redo once
- **THEN** the star is a Maintenance star after the undo and an Extension star after the redo, with the same id each time

#### Scenario: Pressing the current type adds no step
- **WHEN** the user creates a star, presses the Maintenance button and presses undo once
- **THEN** the undo reverted the creation of the star and not a type change

#### Scenario: A star keeps its parent when its type changes
- **WHEN** a star belongs to a Crew bar and the user changes its type, then drags the Crew bar
- **THEN** the star is still a member of the Crew bar and moves with it

### Requirement: Copy, paste and duplicate keep the stars

The system SHALL keep the stars in every command that copies shapes (see `clipboard`): a copy of a Crew bar that holds stars copies its stars with it as members, with their kind, size and place relative to the Crew bar, and a paste or a duplicate of a selected star alone gives a star of the same kind and size at the offset of the command. A pasted star SHALL take the parent that its place calls for, by the rule of `shape-lifecycle`. Each command stays one undo step, as it does for any shape.

#### Scenario: Copying a Crew copies its stars
- **WHEN** a Crew bar holds an Improvement star and a Disruption star, and the user selects the Crew bar, copies and pastes
- **THEN** the pasted Crew bar holds an Improvement star and a Disruption star, at the same offsets from it as the originals, and the originals have not moved

#### Scenario: Duplicating a star keeps its kind and size
- **WHEN** the user enlarges an Extension star to 40 by 40, selects it and duplicates it
- **THEN** a second Extension star of 40 by 40 exists at the offset of the duplicate and is the only selected shape

#### Scenario: Pasting a star is one undo step
- **WHEN** the user copies a star, pastes it and presses undo once
- **THEN** the pasted star is gone and the original is still there

#### Scenario: Pasting a star on a Crew gives it that parent
- **WHEN** the user copies a star and pastes it so that its centre lies on a Crew bar
- **THEN** the pasted star has the Crew bar as its parent

### Requirement: Creating, moving and changing a star are covered by undo and redo

The system SHALL make each gesture that this capability adds one undo step, with redo restoring it exactly: creating a star from the tile, changing its type with the toolbar, resizing it, moving it (with the change of parent that the drop causes, see `shape-lifecycle`) and deleting it. Selecting a star, showing or hiding its toolbar and arming the tile SHALL NOT be steps. The state read after an undo or a redo SHALL be the one before or after the gesture, for the id, the kind, the position, the size, the parent and the place in the paint order.

#### Scenario: Undo and redo of a move that changes parent
- **WHEN** a star lies on a Crew bar, the user drags it onto an empty part of the Base, presses undo, then redo
- **THEN** the star is back on the Crew bar with the Crew bar as its parent after the undo, and on the Base with the Base as its parent after the redo

#### Scenario: Undo and redo of a deletion
- **WHEN** the user deletes a selected star, presses undo, then redo
- **THEN** the star is back with the same id, kind, position, size and parent after the undo, and gone after the redo

#### Scenario: Selecting a star adds no step
- **WHEN** the user creates a star, clicks the empty canvas, clicks the star again and presses undo once
- **THEN** the undo reverted the creation of the star
