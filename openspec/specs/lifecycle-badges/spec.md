# lifecycle-badges Specification

## Purpose
The lifecycle badge: one kind of annotation shape that carries a number (the stage of a lifecycle), drawn as a dark disc with a white number and a stage icon, created with the next free number and changed from its own toolbar.

## Requirements

### Requirement: The lifecycle badge is one kind that carries a number

The system SHALL offer the lifecycle badge of the diagram (A3 to A5 in `unfix/02-lire-le-schema.md`, section 2 of `unfix/07-annotations-du-schema.md`) as **one kind of shape**, one row of the table of definitions, `lifecycleBadge`, in the family of the annotations with the Investment Horizon stars. Each badge SHALL carry a **number**, an integer of 1 or more, which the shape stores (see `document-file`) and which is not limited to 10: the number is the only thing that tells two badges apart, so the stages are not ten kinds. A badge SHALL be drawn as a dark disc with its number in white centred on it and, for the numbers 1 to 10, a small round icon touching the edge of the disc (A3); the colour of the disc and the icon follow the number (see "The look of a badge follows its number"). A badge SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A badge SHALL cast the shadow of every element under its disc and its small icon (see `shape-shadows`), its number casting none of its own, and SHALL NOT rotate. A rule SHALL read the definition of the kind and never its key, and the table is the only place that knows the row; the table of the ten stages (number, name key, icon and colour) is data of the model and is the only place that knows them, so that an eleventh stage would be a new row of that table.

#### Scenario: The table holds the lifecycle badge kind
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `lifecycleBadge`, which carries a number and no text, and no kind of the table holds a number other than it

#### Scenario: A badge is a dark disc with a white number and a small icon
- **WHEN** the user creates a lifecycle badge on an empty board
- **THEN** it is drawn as a disc filled with `#610348` with a white 1 centred on it and a small round icon touching the edge of the disc, and not as a rectangle or a star

#### Scenario: A badge has no text
- **WHEN** the user double clicks a lifecycle badge, then selects it and presses Enter
- **THEN** no text is open for editing and the badge holds no text

#### Scenario: A badge casts no shadow and does not rotate
- **WHEN** the user creates a lifecycle badge while the shadows switch is on and selects it
- **THEN** its disc is drawn with the shadow of every element and no rotation handle is shown (the scenario keeps its name, which the validator requires; since `image-shadow-rotation` the shape casts the shadow of every element)

### Requirement: The look of a badge follows its number

The system SHALL give a badge its colour and its icon from its number, by the table of the ten stages, which follows the cards of the Lifecycle Stages (`unfix/07-annotations-du-schema.md`, section 2; A4 and A5 of the norm). The **disc colours** are: 1 `#610348`, 2 `#580361`, 3 `#100361`, 4 `#033d61`, 7 `#0e6103` and 8 `#566103`, which are the colours observed on the kit (A4); and 5 `#036153`, 6 `#036118`, 9 `#613403` and 10 `#610303`, which the norm does not give and which are **editor choices**, dark colours that continue the hue of the observed ones along the cards (blue, teal, green, olive, brown, red), recorded in `design.md`. The **icons** are: 1 a light bulb, 2 a magnifier, 3 a video call, 4 a flask, 5 a scale, 6 a rising curve, 7 banknotes, 8 a globe, 9 a heartbeat and 10 a checkered flag (A5; the stage names are in `i18n`), each a small round white disc holding a dark open-license pictogram (see `assets/pictos/README.md`; never an icon of Microsoft Office). A badge of a number **above 10** SHALL be drawn as a neutral dark disc `#333333` with its number in white and **no icon**. The number SHALL stay readable and inside the disc whatever its length: a number of three or more digits SHALL be drawn smaller than one of two. A badge SHALL show its name as a tooltip when the pointer rests on it, and SHALL expose it as its accessible name (see `i18n`): "Lifecycle stage N: <name>" for 1 to 10 and "Stage N" above, in the language of the interface. The colours of 5, 6, 9 and 10 and the colour of the neutral disc are not established by `unfix/` ("Not established" in `unfix/02-lire-le-schema.md`) and are not requirements of the norm.

#### Scenario: The six observed colours
- **WHEN** a document holds one badge of each number 1, 2, 3, 4, 7 and 8
- **THEN** the discs are filled with `#610348`, `#580361`, `#100361`, `#033d61`, `#0e6103` and `#566103`, with the white numbers 1, 2, 3, 4, 7 and 8

#### Scenario: The four chosen colours
- **WHEN** a document holds one badge of each number 5, 6, 9 and 10
- **THEN** the discs are filled with `#036153`, `#036118`, `#613403` and `#610303`

#### Scenario: Each stage has its icon
- **WHEN** a document holds one badge of each number from 1 to 10
- **THEN** each of them draws one small round icon touching its disc, the ten icons are ten different drawings, and the icons of 1, 2, 3, 4, 5, 6, 7, 8, 9 and 10 are the bulb, the magnifier, the video call, the flask, the scale, the rising curve, the banknotes, the globe, the heartbeat and the checkered flag

#### Scenario: Above 10 the disc is neutral and has no icon
- **WHEN** a document holds a badge of the number 11 and a badge of the number 25
- **THEN** both discs are filled with `#333333`, show the white numbers 11 and 25, and draw no icon

#### Scenario: A long number stays inside the disc
- **WHEN** the user sets a badge to 1234
- **THEN** the number is drawn smaller than the number of a badge of 12, and it is inside the disc

#### Scenario: A badge shows its stage as a tooltip
- **WHEN** the interface is in English and the pointer rests on a badge of the number 3, and then on a badge of the number 12
- **THEN** the tooltips are "Lifecycle stage 3: Formation" and "Stage 12"

### Requirement: A new badge takes the next number

The system SHALL give a new badge, created with the tile (see "The badge tile creates a lifecycle badge"), the number **one more than the largest number carried by a badge of the document**, and the number 1 when the document holds no badge. The rule SHALL read the shapes of the document at the moment of the creation and SHALL NOT keep a counter: nothing is stored to remember the next number, so that deleting the last badge frees its number, deleting a badge in the middle renumbers no other badge, and a document that is opened gives the same next number as the document that was saved. A badge in any place counts, whatever its parent. Changing the number of a badge (see "The toolbar changes the number") SHALL NOT renumber another badge. A pasted or duplicated badge keeps its number and is not given a new one (see "Copy, paste and duplicate keep the number"). The user is free to hold several badges of the same number.

#### Scenario: The first badge is 1 and the second is 2
- **WHEN** the user creates a badge with the tile, then a second one
- **THEN** the first badge is 1 and the second is 2

#### Scenario: Deleting the last badge frees its number
- **WHEN** the user creates two badges, deletes the badge 2, and creates a badge
- **THEN** the new badge is 2

#### Scenario: Deleting a badge in the middle renumbers nothing
- **WHEN** the user creates three badges, deletes the badge 1, and creates a badge
- **THEN** the remaining badges are still 2 and 3 and the new badge is 4

#### Scenario: The next number follows the largest number
- **WHEN** the user creates a badge, sets it to 7, and creates a second badge
- **THEN** the second badge is 8

#### Scenario: Another number leaves the others alone
- **WHEN** the user creates the badges 1, 2 and 3, sets the badge 1 to 9, and creates a badge
- **THEN** the badges are 9, 2, 3 and 10, and none of the others changed

### Requirement: A badge is created small and keeps its ratio

The system SHALL create a badge at 28 by 28 document units, small enough to sit at the end of a Crew bar or on the edge of a Turf and still readable on a diagram, and SHALL let the user resize it with the eight handles of `shape-resize` under one rule, the one of the stars (see `investment-stars`): the box of a badge stays a square, with the corner and edge behavior and the minimum of 16 by 16 given there, with or without Shift, and with no maximum. The size is an editor choice: `unfix/` does not establish a size for the badge ("Not established" in `unfix/02-lire-le-schema.md`). The disc, the number and the icon SHALL scale with the box. The resize of a badge SHALL be one undo step and Escape SHALL cancel it like any resize (see `shape-resize`). The size commands of `selection-composition` (same width, same height) SHALL leave a badge as they leave an avatar and a star.

#### Scenario: A badge is created at 28 by 28
- **WHEN** the user presses the badge tile and clicks the empty canvas
- **THEN** one badge is created, 28 by 28, centred on the click, it is the only selected shape and no tile is pressed

#### Scenario: A corner handle keeps the square
- **WHEN** the user drags the bottom right handle of a 28 by 28 badge 40 pixels to the right and 10 down
- **THEN** the badge is a square, its top left corner has not moved, and its side is larger than 28

#### Scenario: An edge handle keeps the square
- **WHEN** the user drags the right handle of a 28 by 28 badge 20 pixels to the right
- **THEN** the badge is 48 wide and 48 high, its left edge has not moved and its vertical center has not moved

#### Scenario: A badge stops at 16 by 16
- **WHEN** the user drags the bottom right handle of a badge far towards its top left corner
- **THEN** the badge is 16 by 16 and its top left corner has not moved

#### Scenario: Resizing a badge is one undo step
- **WHEN** the user enlarges a badge with a handle, presses undo once, then redo once
- **THEN** the badge is back at 28 by 28 after the undo and at the enlarged square after the redo

#### Scenario: A size command leaves a badge as it is
- **WHEN** the user selects a Crew bar and Shift-clicks a badge, then presses "Same width"
- **THEN** the badge is still 28 by 28 and the Crew bar has not changed

### Requirement: A badge is contained like an avatar and is placed freely

The system SHALL treat a badge as a contained shape that contains nothing: it belongs to the topmost container drawn below it whose outline contains its center, a Base, a Turf, a Crew or a Forum, by the rule of "Membership of a created shape" in `shape-lifecycle` and "The parent of a shape is recomputed when a move ends", or to none, and it moves with its parent. A badge dropped on a Turf or on a Crew bar SHALL therefore follow it (A5 in `unfix/02-lire-le-schema.md`: the badge attaches to the edge of the Turf or of the group of streams that it describes), and SHALL NOT follow another container that lies below it. A badge SHALL be placed where the user puts it, with no automatic arrangement: it SHALL NOT snap to an edge, to a Crew, to a Turf or to another badge, nothing SHALL make room for it, and a container SHALL NOT limit the number of badges it holds, so that several badges (1 and 2, 3 and 4) may sit on one Turf or one Crew bar, as A5 allows for a line that spans stages. A badge SHALL be hit on its whole surface, which is its box, and not through its disc only, so that a click on the badge selects the badge and not the shape below it. A badge SHALL be drawn in the layer of the avatars and the stars, in front of the Crews (see `unfix-shapes`). The magnet of `grid-snap`, the guides of `alignment-guides` and the arrow keys of `board-interaction` SHALL apply to a badge as to any shape.

#### Scenario: A badge dropped on a Turf follows it
- **WHEN** the user creates a Base, a Turf inside it and a badge whose center lies on the Turf, then drags the Turf 100 pixels to the right
- **THEN** the badge has the Turf as its parent and has moved by the same offset

#### Scenario: A badge on a Crew bar follows the Crew bar
- **WHEN** the user creates a Base, a Crew bar inside it and a badge whose center lies on the Crew bar, then drags the Crew bar 100 pixels to the right
- **THEN** the badge has the Crew bar as its parent and has moved by the same offset

#### Scenario: A badge is placed freely
- **WHEN** the user creates a badge on a Turf, 100 document units from its edge
- **THEN** the badge stays where it was created, the Turf has not moved or changed size, and the badge does not snap to the edge

#### Scenario: Several badges on one Turf
- **WHEN** the user creates two badges on the same Turf
- **THEN** the Turf holds both as members, no message is shown, and dragging the Turf moves both

#### Scenario: A badge is hit on its whole surface
- **WHEN** a badge lies on a Crew bar and the user clicks the middle of the badge
- **THEN** the badge is the only selected shape and the Crew bar is not selected

#### Scenario: A badge dragged out of its Turf changes parent
- **WHEN** a badge belongs to a Turf inside a Base and the user drags it onto an empty part of the Base
- **THEN** the badge has the Base as its parent and the Turf no longer moves it

#### Scenario: A badge is drawn in front of a Crew
- **WHEN** a document holds a Capability Crew and the user creates a badge over it
- **THEN** the badge is after the Crew in the paint order, and a click on the badge selects the badge

### Requirement: A badge takes no part in the footprint of a Base

The system SHALL leave a badge out of the footprint of the Base it belongs to (B2 in `unfix/17-regles-implicites.md`; see `base-non-overlap`), as a star is left out: a badge adds nothing to it, whatever its place, so that an annotation at the end of a Crew that sticks out of the circle does not stop a Base against another one. The property is read from the definition of the kind and not from its name. A badge that has a Base ancestor SHALL still belong to that Base, follow it and be moved with it, and SHALL keep its size when the Base is resized, as an avatar and a star do.

#### Scenario: The footprint of a Base ignores a badge
- **WHEN** a badge lies partly outside the outline of its Base, and the user drags that Base toward another Base
- **THEN** the Base stops when its outline touches the other Base, as if the badge were not there

#### Scenario: A badge keeps its size when its Base is resized
- **WHEN** a Base holds a badge and the user enlarges the Base with a corner handle
- **THEN** the badge is still 28 by 28 and is still a member of the Base

### Requirement: The badge tile creates a lifecycle badge

The system SHALL add one tile to the **Annotations** group of the palette, after the Maintenance star tile of `investment-stars` (see `icon-toolbar`), and pressing it SHALL arm the creation tool of the lifecycle badge, with the rules of "Creating a shape with an armed tool" in `shape-lifecycle`: a click creates exactly one badge centred on the pointer, with the next number (see "A new badge takes the next number"), disarms the tool and selects the badge, Escape disarms it, a second press on the pressed tile disarms it, and creating the badge is one undo step. The tile SHALL show the badge of the first stage (see "The look of a badge follows its number") and no other text. It is the only tile of the kind: the number is changed from the toolbar of a selected badge. The tile test id SHALL be `palette-lifecycleBadge`.

#### Scenario: The badge tile creates a badge
- **WHEN** the user presses the badge tile and clicks the empty canvas
- **THEN** exactly one lifecycle badge is created at 28 by 28, it is the only selected shape and no tile is pressed

#### Scenario: Pressing the badge tile twice creates nothing
- **WHEN** the user presses the badge tile twice and clicks the empty canvas
- **THEN** no shape is created and the history holds no new step

#### Scenario: Creating a badge is one undo step
- **WHEN** the user creates a badge and presses undo once
- **THEN** the badge is gone and the history holds no more step than before the creation

### Requirement: Selecting one badge shows its toolbar

The system SHALL show the badge toolbar when exactly one lifecycle badge is selected and no gesture is running (no drag, no resize, no rectangle and no lasso). It SHALL follow the pattern of the Base toolbar and of the star toolbar (see `base-toolbar` and `investment-stars`): placed above the badge, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, following the badge when the camera moves and after a move or a resize, and leaving a gap of at least 12 screen pixels between itself and the edge of the badge it faces, farther than the 6 screen pixels within which a resize handle is hit. It SHALL carry `data-testid="badge-toolbar"` and an accessible name in the language of the interface (see `i18n`), and hold, in this order, a **minus** button (`data-testid="badge-number-minus"`), a **number field** (`data-testid="badge-number-input"`) showing the number of the badge, and a **plus** button (`data-testid="badge-number-plus"`). The two buttons SHALL show a pictogram and no visible word, with an accessible name and a tooltip in the language of the interface; the number field SHALL have an accessible name and show the number, which is a figure and not a word. The minus button SHALL be disabled when the number is 1. The toolbar SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is another kind, and a press on it SHALL NOT change the selection or start a drag, a click or a selection on the board. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space on a button, typing in the field). Keys typed in the number field SHALL NOT reach the board: Delete, Backspace and the arrows edit the field and do not delete or move the badge.

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks a badge
- **THEN** a toolbar is shown above it, centred on it, holding the minus button, the number field showing the number of the badge and the plus button, and the badge is the only selected shape

#### Scenario: The toolbar goes under the badge when there is no room
- **WHEN** a badge lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the badge, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The toolbar stays inside the board
- **WHEN** a badge lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the badge

#### Scenario: The toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected badge and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the badge, and the press starts a resize of the badge and not a press on the toolbar

#### Scenario: The toolbar buttons have no visible text
- **WHEN** the badge toolbar is shown
- **THEN** the minus button and the plus button have an accessible name and contain no visible text

#### Scenario: The minus button is disabled at 1
- **WHEN** the user selects a badge of the number 1, then a badge of the number 2
- **THEN** the minus button is disabled the first time and enabled the second time

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar, then a star
- **THEN** no badge toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects a badge and a Crew bar together
- **THEN** no badge toolbar is shown

#### Scenario: The toolbar hides during a drag and follows the badge after the drop
- **WHEN** the user presses a selected badge and drags it
- **THEN** no badge toolbar is shown during the drag and it is shown again above the badge at its new place after the release

#### Scenario: The toolbar follows the camera
- **WHEN** a badge is selected and the user pans the camera
- **THEN** the toolbar stays above the badge

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** a badge is selected and the user presses the plus button
- **THEN** the badge is still the only selected shape and the toolbar is still shown

#### Scenario: The toolbar works with the keyboard
- **WHEN** a badge of the number 1 is selected and the user presses Tab until the plus button has the focus, then presses Enter
- **THEN** the badge is 2

#### Scenario: Keys typed in the field do not reach the board
- **WHEN** a badge is selected, the number field has the focus and the user presses Backspace
- **THEN** the badge is still there and the field is edited

### Requirement: The toolbar changes the number

The system SHALL change the number of the selected badge in place from its toolbar: the shape keeps its id, its position, its size, its parent and its place in the paint order, and only its number changes, so that its colour, its icon and its name follow the new number (see "The look of a badge follows its number"). The **plus** button SHALL add 1 to the number and the **minus** button SHALL subtract 1, down to 1. The user SHALL be able to **type** a number in the field: the figures are the only characters the field takes, the value is **committed** with Enter or when the field loses the focus, and a value that is an integer of 1 or more, of at most four digits, replaces the number. A committed value that is empty, 0, or not a number SHALL be refused and the field SHALL show the number of the badge again, with no change and no undo step. Escape in the field SHALL give the number of the badge back and return the focus to the board. Each change SHALL be **one undo step**: undo gives the former number back and redo the new one, and committing the number that the badge already has SHALL change nothing and add no step. The badge SHALL stay selected and its toolbar SHALL stay shown, with the field showing the new number. A badge whose number changes SHALL NOT change parent, since the parent follows the position and not the number, and SHALL NOT renumber any other badge. The typed number above 10 SHALL give a neutral disc with no icon, and a typed number from 1 to 10 SHALL give the colour and the icon of its stage.

#### Scenario: The plus button adds one
- **WHEN** the user creates a badge and presses the plus button
- **THEN** the badge is 2, drawn in `#580361` with the magnifier, and its id, position, size and parent are the same

#### Scenario: The minus button subtracts one
- **WHEN** a badge is 3 and the user presses the minus button
- **THEN** the badge is 2

#### Scenario: A typed number changes the badge, its icon and its color
- **WHEN** the user selects a badge, types 4 in the number field and presses Enter
- **THEN** the badge is 4, drawn in `#033d61` with the flask, and the field shows 4

#### Scenario: A typed number above 10 removes the icon
- **WHEN** the user types 12 in the number field and presses Enter
- **THEN** the badge is 12, drawn in `#333333`, and it draws no icon

#### Scenario: A typed number from 10 down to 1 brings the icon back
- **WHEN** a badge is 12 and the user types 10 and presses Enter
- **THEN** the badge is drawn in `#610303` with the checkered flag

#### Scenario: A typed number is committed when the field loses the focus
- **WHEN** the user types 6 in the number field and then clicks the empty canvas
- **THEN** the badge, still the one that was selected, is 6

#### Scenario: A value that is not valid is refused
- **WHEN** the user empties the number field and presses Enter, then types 0 and presses Enter
- **THEN** the badge keeps its number, the field shows that number again, and the history holds no new step

#### Scenario: Escape gives the number back
- **WHEN** the user types 9 in the number field and presses Escape
- **THEN** the badge keeps its number, the field shows it again and the focus is back on the board

#### Scenario: The field takes only figures
- **WHEN** the user types "a" and "-" in the number field
- **THEN** the field holds no such character

#### Scenario: Pressing minus at 1 changes nothing
- **WHEN** a badge is 1 and the user presses the minus button
- **THEN** the badge is still 1 and the history holds no new step

#### Scenario: Committing the same number adds no step
- **WHEN** the user creates a badge and presses the plus button twice, so that it is 3, then types 3 in the field, presses Enter and presses undo once
- **THEN** the badge is 2, since the commit of the same number added no step

#### Scenario: A change of number is one undo step
- **WHEN** the user changes the number of a badge from 1 to 5 by typing, presses undo once, then redo once
- **THEN** the badge is 1, with its color and icon, after the undo, and 5 after the redo, with the same id each time

#### Scenario: A badge keeps its parent when its number changes
- **WHEN** a badge belongs to a Turf and the user changes its number, then drags the Turf
- **THEN** the badge is still a member of the Turf and moves with it

### Requirement: Copy, paste and duplicate keep the number

The system SHALL keep the badges, with their number, in every command that copies shapes (see `clipboard`): a copy of a Turf or of a Crew bar that holds badges copies its badges with it as members, with their number, size and place relative to it, and a paste or a duplicate of a selected badge alone gives a badge of the **same number** and size at the offset of the command. A pasted or duplicated badge SHALL NOT be renumbered, so that two badges of one number may exist. A pasted badge SHALL take the parent that its place calls for, by the rule of `shape-lifecycle`. Each command stays one undo step, as it does for any shape. The next number of a new badge counts the pasted badges like any other (see "A new badge takes the next number").

#### Scenario: Copying a Turf copies its badges
- **WHEN** a Turf holds the badges 3 and 4, and the user selects the Turf, copies and pastes
- **THEN** the pasted Turf holds a badge 3 and a badge 4, at the same offsets from it as the originals, and the originals have not moved

#### Scenario: Duplicating a badge keeps its number and size
- **WHEN** the user sets a badge to 6, enlarges it to 40 by 40, selects it and duplicates it
- **THEN** a second badge of the number 6 and of 40 by 40 exists at the offset of the duplicate, it is the only selected shape, and the first badge is still 6

#### Scenario: A pasted badge keeps its number
- **WHEN** the user creates the badges 1 and 2, copies the badge 1 and pastes it
- **THEN** the pasted badge is 1, the two others are still 1 and 2, and no badge was renumbered

#### Scenario: The next number counts a pasted badge
- **WHEN** the user copies a badge set to 9, pastes it, and creates a badge with the tile
- **THEN** the new badge is 10

#### Scenario: Pasting a badge is one undo step
- **WHEN** the user copies a badge, pastes it and presses undo once
- **THEN** the pasted badge is gone and the original is still there

#### Scenario: Pasting a badge on a Turf gives it that parent
- **WHEN** the user copies a badge and pastes it so that its center lies on a Turf
- **THEN** the pasted badge has the Turf as its parent

### Requirement: Creating, moving and changing a badge are covered by undo and redo

The system SHALL make each gesture that this capability adds one undo step, with redo restoring it exactly: creating a badge from the tile, changing its number with the toolbar (the plus button, the minus button or a typed number), resizing it, moving it (with the change of parent that the drop causes, see `shape-lifecycle`) and deleting it. Selecting a badge, showing or hiding its toolbar, typing in the number field without committing and arming the tile SHALL NOT be steps. The state read after an undo or a redo SHALL be the one before or after the gesture, for the id, the kind, the number, the position, the size, the parent and the place in the paint order. Deleting a badge and undoing the deletion SHALL give the number back, and so the next number is the one it was before the deletion.

#### Scenario: Undo and redo of a move that changes parent
- **WHEN** a badge lies on a Turf, the user drags it onto an empty part of the Base, presses undo, then redo
- **THEN** the badge is back on the Turf with the Turf as its parent after the undo, and on the Base with the Base as its parent after the redo

#### Scenario: Undo and redo of a deletion
- **WHEN** the user sets a badge to 5, deletes it, presses undo, then redo
- **THEN** the badge is back with the same id, number, position, size and parent after the undo, and gone after the redo

#### Scenario: Undo of the creation frees the number
- **WHEN** the user creates the badges 1 and 2, presses undo once, and creates a badge
- **THEN** the new badge is 2

#### Scenario: Selecting a badge adds no step
- **WHEN** the user creates a badge, clicks the empty canvas, clicks the badge again and presses undo once
- **THEN** the undo reverted the creation of the badge

#### Scenario: Typing without committing adds no step
- **WHEN** the user types 8 in the number field, then presses Escape and then undo once
- **THEN** the undo reverted the creation of the badge and not a change of the number
