# frames Specification

## Purpose
Defines the frame: a named rectangle with a locked ratio that marks one slide of a presentation on a page, drawn as a discreet marker while editing and never in a file, created from the palette, selected by its border and its name, renamed in place and exported on its own, so that a facilitator can cut a board into the views of a talk.

## Requirements

### Requirement: A frame is a discreet marker drawn only while editing

The system SHALL offer the **frame**, a kind of the table of definitions (see `shape-definitions`) that is not an element of the diagram: it SHALL cast no shadow, whatever the shadows switch (see `shape-shadows`), SHALL NOT be turned and SHALL show no rotation handle (see `rotation`), SHALL show no connection handle and SHALL be no target of a connector end (see `connectors`), SHALL never be the parent of a shape nor have a parent (see `board-interaction`), SHALL take no part in the footprint of a Base (see `base-non-overlap`) and SHALL NOT be listed in the legend (see `legend`). The board SHALL draw a frame as its rectangle alone, with no fill: a dashed line 1 screen pixel wide, with dashes of 6 screen pixels and gaps of 4 screen pixels, in the blue of the interface `#2f80ed` (the color of the selection handles), and its name written above its top left corner, left-aligned on its left edge, its baseline 4 screen pixels above its top edge, in the font of the interface at 12 screen pixels, in the same blue. The width of the line, the dashes and the size of the name SHALL stay the same on the screen at every zoom, so that the name is readable whatever the zoom. A frame with an empty name SHALL draw no name. A frame SHALL be drawn only while editing: it SHALL NOT be drawn in an export of any scope (see `export`). A frame SHALL carry, as every shape of the board, the name of its kind as its tooltip and its accessible name (see `i18n`).

#### Scenario: The frame is a thin dashed blue rectangle
- **WHEN** the board is at 100 % and holds one frame of 1280 by 720 at (0, 0)
- **THEN** the board draws a rectangle with no fill on the box of the frame, stroked `#2f80ed` with a width of 1 screen pixel and the dash pattern 6 4

#### Scenario: The name sits above the top left corner
- **WHEN** the board holds a frame named "Intro"
- **THEN** the text "Intro" is drawn in `#2f80ed` at 12 screen pixels, its left end on the left edge of the frame and its baseline 4 screen pixels above the top edge

#### Scenario: The line and the name keep their screen size at every zoom
- **WHEN** the board holds a frame named "Intro" and the user zooms to 200 % and then to 25 %
- **THEN** at both zooms the line is 1 screen pixel wide with the dash pattern 6 4 on the screen and the name is drawn at 12 screen pixels

#### Scenario: A frame casts no shadow
- **WHEN** the shadows switch is on and the board holds a frame and a Post-it
- **THEN** the Post-it is drawn with the shadow and the frame is drawn with none

#### Scenario: A selected frame shows no rotation handle and no connection handle
- **WHEN** the user selects a frame by its border
- **THEN** the frame shows no rotation handle and no connection handle

### Requirement: A frame lies behind every other shape

The system SHALL draw every frame of a page behind every other shape of the page, the Bases included, whatever the order in which they were created, and the frames among themselves in the order of their creation. A frame SHALL keep that place: no command of `stacking-order` SHALL move it, and a shape created, pasted or duplicated later SHALL be drawn in front of it.

#### Scenario: A frame is drawn behind a Base
- **WHEN** the user creates a Base and then a frame over it
- **THEN** the frame comes before the Base in the paint order

#### Scenario: A frame created after a Post-it stays behind it
- **WHEN** a page holds a Post-it and the user creates a frame around it
- **THEN** the frame comes before the Post-it in the paint order, and a click on the Post-it selects the Post-it

### Requirement: The Frame tile creates a frame of the document ratio

The system SHALL create a frame with the Frame tile of the Facilitation tools group (see `icon-toolbar`), with the rules of every tile (one tool at a time, Escape disarms, see `shape-lifecycle`). With the tool armed, a click on the board SHALL create a frame of the default size, **1280 by 720** document units when the frame ratio of the document is 16:9 and **960 by 720** when it is 4:3, centred on the click. A drag of 4 screen pixels or more SHALL draw the frame instead: the press sets one corner, the box extends from it towards the pointer with the ratio of the document, its width being the larger of the horizontal distance and the vertical distance multiplied by the ratio, and it is redrawn while the pointer moves. A frame SHALL be at least 160 document units wide, its height following the ratio, so that a short drag gives that minimum. The created frame SHALL be the only selected shape and the tool SHALL be disarmed. Escape during a drag SHALL cancel the drawing: no frame is created and the tool is disarmed. The magnet of `grid-snap` SHALL apply to the corners as it does when a free shape is drawn.

#### Scenario: A click places a frame of the default size
- **WHEN** the user presses the Frame tile and clicks the document point (2000, 1000) in a document whose ratio is 16:9
- **THEN** one frame is created at (1360, 640) of size 1280 by 720, it is the only selected shape, and no tile is pressed

#### Scenario: A click in a 4:3 document places a 960 by 720 frame
- **WHEN** the frame ratio of the document is 4:3 and the user presses the Frame tile and clicks the document point (2000, 1000)
- **THEN** one frame is created at (1520, 640) of size 960 by 720

#### Scenario: A drag draws a frame with the locked ratio
- **WHEN** the user presses the Frame tile, presses at the document point (100, 100) and drags to (900, 200) at the zoom 100 % in a 16:9 document
- **THEN** one frame is created at (100, 100) of size 800 by 450, and it is the only selected shape

#### Scenario: A tall drag takes its width from the height
- **WHEN** the user presses the Frame tile, presses at (100, 100) and drags to (200, 700) at the zoom 100 % in a 16:9 document
- **THEN** one frame is created at (100, 100) whose height is 600 and whose width is 600 multiplied by 16 / 9

#### Scenario: A drag towards the top left draws from the press
- **WHEN** the user presses the Frame tile, presses at (900, 550) and drags to (100, 100) in a 16:9 document
- **THEN** one frame is created whose bottom right corner is (900, 550), of size 800 by 450

#### Scenario: A short drag gives the minimum size
- **WHEN** the user presses the Frame tile, presses at (100, 100) and drags 20 screen pixels right and 10 down at the zoom 100 % in a 16:9 document
- **THEN** one frame is created at (100, 100) of size 160 by 90

#### Scenario: Escape cancels the drawing of a frame
- **WHEN** the user presses the Frame tile, starts a drag and presses Escape before releasing
- **THEN** no frame is created, no tile is pressed, and the history holds no new step

### Requirement: A frame is selected by its border and its name

The system SHALL hit a frame only on its line and on its name: within 6 screen pixels of its line, on either side, and inside the box of its name as drawn, whatever the zoom. The surface of a frame, for a click, a rectangle selection and a lasso (see `board-interaction`), SHALL be that band and that box and nothing else. A press inside a frame, away from its line and its name, SHALL go to what lies there as if the frame were not drawn: a shape under it is hit, and the background starts a rectangle selection, which selects no frame unless it reaches its line or its name. A click on the line or the name SHALL select the frame with the rules of every shape (Shift adds or removes it, a group selects its unit, see `groups`). A shape drawn in front of the line of a frame SHALL be hit before it. Select all SHALL select the frames with every other shape.

#### Scenario: A click on the border selects the frame
- **WHEN** the board holds a frame at the zoom 100 % and the user clicks 3 screen pixels inside its left edge, away from any shape
- **THEN** the frame is the only selected shape

#### Scenario: A click on the name selects the frame
- **WHEN** the board holds a frame named "Intro" and the user clicks the middle of its drawn name
- **THEN** the frame is the only selected shape

#### Scenario: A click inside the frame selects what lies under it
- **WHEN** a frame surrounds a Crew bar and the user clicks the middle of the Crew bar
- **THEN** the Crew bar is the only selected shape

#### Scenario: A click inside an empty frame clears the selection
- **WHEN** a frame is selected and the user clicks a point inside it, 100 screen pixels from its line, where no shape lies
- **THEN** nothing is selected

#### Scenario: A rectangle inside a frame does not select it
- **WHEN** a frame surrounds two Post-its and the user drags a selection rectangle from a point inside the frame around the two Post-its, staying inside the frame
- **THEN** the two Post-its are selected and the frame is not

#### Scenario: A rectangle around the frame selects it
- **WHEN** the user drags a selection rectangle from outside a frame that holds a Post-it to a point beyond its opposite corner
- **THEN** the frame and the Post-it are selected

#### Scenario: The hit band keeps its screen size
- **WHEN** the board holds a frame at the zoom 200 % and the user clicks 5 screen pixels inside its top edge, and then clicks 10 screen pixels inside it, away from any shape
- **THEN** the first click selects the frame and the second clears the selection

#### Scenario: Select all selects the frames
- **WHEN** a page holds a frame and a Crew bar and the user presses the select-all shortcut of the platform
- **THEN** the frame and the Crew bar are selected

### Requirement: Moving a frame moves nothing else

The system SHALL move a frame by a drag from its line or its name and by the arrow keys, with the rules of every shape (the threshold of 4 screen pixels, the magnet, Escape, see `board-interaction` and `grid-snap`), and SHALL move it alone: the shapes that lie inside it SHALL stay where they are, since a frame contains nothing. A shape moved into or out of a frame SHALL keep its parent as if the frame were not there. A Base with the non-overlap rule on SHALL move across a frame without stopping, and a frame SHALL move across a Base without stopping, since a frame has no footprint.

#### Scenario: Dragging the border moves the frame alone
- **WHEN** a frame surrounds a Crew bar and the user drags the left edge of the frame 100 screen pixels to the right at the zoom 100 %
- **THEN** the frame has moved 100 units to the right and the Crew bar has not moved

#### Scenario: The arrow keys move a selected frame
- **WHEN** a frame is selected and the user presses the right arrow key
- **THEN** the frame has moved to the right by the step of the arrow keys, and no other shape has moved

#### Scenario: A Base moves across a frame
- **WHEN** the non-overlap switch is on, a page holds a frame and a Base outside it, and the user drags the Base into the middle of the frame
- **THEN** the Base follows the pointer into the frame, and the frame has not moved

#### Scenario: A frame is never a parent
- **WHEN** a frame surrounds a free text and the user drags the frame by its line
- **THEN** the free text has not moved and has no parent

### Requirement: A frame keeps the ratio of the document when it is resized

The system SHALL show, on a selected frame that is the only selected shape, its four corner handles and no handle in the middle of an edge (see `shape-resize`). Dragging a corner SHALL resize the frame with the ratio of the document: the opposite corner stays in place and the dragged corner follows the pointer projected on the diagonal of the box, as on a corner of every kind whose box keeps a ratio (see `shape-resize`), with the minimum width of 160 document units. Shift and Alt SHALL keep the meaning they have on a corner of any shape (Alt resizes about the centre), and the ratio SHALL be kept whatever they are. A resize SHALL change no other shape, since a frame contains nothing.

#### Scenario: A selected frame shows four corner handles
- **WHEN** the user selects a frame by its border
- **THEN** four handles are shown, one at each corner, and none in the middle of an edge

#### Scenario: Dragging a corner keeps the ratio
- **WHEN** a frame of 1280 by 720 at (0, 0) in a 16:9 document is selected at the zoom 100 % and the user drags its bottom right handle 320 screen pixels to the right and 180 down
- **THEN** the frame is at (0, 0) of size 1600 by 900

#### Scenario: Dragging a corner inwards keeps the ratio
- **WHEN** a frame of 1280 by 720 at (0, 0) in a 16:9 document is selected at the zoom 100 % and the user drags its bottom right handle 640 screen pixels to the left and 360 up
- **THEN** the frame is at (0, 0) of size 640 by 360

#### Scenario: The minimum size of a frame
- **WHEN** a frame of a 4:3 document is selected and the user drags its bottom right handle far towards its top left corner
- **THEN** the frame is 160 by 120

### Requirement: The frame ratio of the document re-fits every frame

The system SHALL hold one frame ratio for the whole document, 16:9 or 4:3 (see "The Properties dialog sets the frame ratio of the document" in `document-properties`), 16:9 when the document records none. Every frame of every page SHALL have a height equal to its width divided by that ratio. When the ratio changes, the system SHALL give every frame of every page the height that its width and the new ratio give, its width and its top left corner unchanged. The change of the ratio is a change of a setting: it SHALL NOT be an undo step, SHALL leave the undo and the redo stacks as they are, and SHALL mark the document modified (see `undo-redo`). An undo or a redo of an earlier step on a frame SHALL give it back the width that step recorded and the height that the current ratio gives. A frame read from a file or pasted from another document SHALL take the height that its width and the ratio of the document give.

#### Scenario: Changing the ratio re-fits every frame
- **WHEN** a document of two pages holds a frame of 1280 by 720 at (0, 0) on each page, and the user applies the ratio 4:3 in the Properties dialog
- **THEN** each frame is at (0, 0) of size 1280 by 960, on both pages

#### Scenario: Changing the ratio is not an undo step
- **WHEN** the user moves a frame, applies the ratio 4:3 in the Properties dialog, and presses undo once
- **THEN** the frame is back at the position it had before the move and keeps the ratio 4:3, and the history held one step before and after the change of the ratio

#### Scenario: Changing the ratio marks the document modified
- **WHEN** the user saves a document that holds a frame and applies the ratio 4:3 in the Properties dialog
- **THEN** the document is modified

#### Scenario: A new frame follows the ratio of the document
- **WHEN** the user applies the ratio 4:3 and draws a frame by a drag from (100, 100) to (900, 200) at the zoom 100 %
- **THEN** the frame is at (100, 100) of size 800 by 600

#### Scenario: An undone resize takes the current ratio
- **WHEN** the user resizes a frame of 1280 by 720 to 1600 by 900, applies the ratio 4:3, and presses undo once
- **THEN** the frame is 1280 wide and 960 high

### Requirement: A new frame is named Frame N in the language of the document

The system SHALL give a created frame the name "Frame N" when the language of the document is English and "Cadre N" when it is French (see `i18n`), where N is the smallest whole number from 1 up such that no frame of the same page is already named with that word and that number. The name SHALL be written in the document as the name of the frame, once, at its creation: a later change of language SHALL NOT change it. The name SHALL be the text of the frame shown above it, and SHALL be the name the export and the later presentation give it.

#### Scenario: The first frame is named Frame 1
- **WHEN** a document in English holds no frame and the user creates a frame
- **THEN** the frame is named "Frame 1"

#### Scenario: A French document names it Cadre 1
- **WHEN** a document whose language is French holds no frame and the user creates a frame
- **THEN** the frame is named "Cadre 1"

#### Scenario: The number is the smallest one free on the page
- **WHEN** the user creates three frames, deletes the first one, "Frame 1", and creates another frame
- **THEN** the new frame is named "Frame 1", and the page holds "Frame 2", "Frame 3" and "Frame 1"

#### Scenario: Each page counts its own frames
- **WHEN** the first page holds a frame named "Frame 1" and the user creates a frame on a second page
- **THEN** the frame of the second page is named "Frame 1"

#### Scenario: The name keeps its language
- **WHEN** a document in English holds a frame named "Frame 1" and the user applies the language French in the Properties dialog
- **THEN** the frame is still named "Frame 1", and the next frame created is named "Cadre 1"

### Requirement: Double clicking the name renames the frame

The system SHALL open a single-line field over the name of a frame when the user double clicks that name, the field holding the whole name selected, with an accessible name in the language of the interface (see `i18n`). A double click on the line of a frame SHALL select it and open nothing. While the field is open, the keys SHALL type into it and SHALL NOT act on the board. Enter, and a press anywhere outside the field, SHALL apply the name; Escape SHALL close the field and keep the former name. The applied name SHALL be trimmed of the spaces at both ends and cut at 80 characters; a name that is empty after the trim SHALL keep the former name and record nothing. Applying a name different from the former one SHALL be one undo step; applying the same name SHALL record nothing. Two frames MAY share a name. The frame SHALL stay selected after the field closes. The name SHALL also be changed from the Presentation panel, with the same rules (see "Renaming a slide in the panel" in `presentation`), and a rename from either place SHALL be shown at once in the other: the board draws the name the panel applied, and the panel lists the name the board applied.

#### Scenario: A double click on the name opens the field
- **WHEN** the board holds a frame named "Frame 1" and the user double clicks its name
- **THEN** a text field holding "Frame 1", all selected, is shown over the name, and the frame is selected

#### Scenario: Enter applies the name
- **WHEN** the field of a frame named "Frame 1" is open and the user types "Intro" and presses Enter
- **THEN** the field is closed, the frame is named "Intro" and is drawn with the name "Intro", and it is still selected

#### Scenario: Escape keeps the name
- **WHEN** the field of a frame named "Frame 1" is open and the user types "Intro" and presses Escape
- **THEN** the field is closed, the frame is still named "Frame 1", and the history holds no new step

#### Scenario: A press outside the field applies the name
- **WHEN** the field of a frame is open and the user types "Target" and clicks an empty place of the board
- **THEN** the field is closed and the frame is named "Target"

#### Scenario: The name is trimmed and cut at 80 characters
- **WHEN** the user renames a frame "  Target  ", and then renames it with a text of 100 characters
- **THEN** the frame is named "Target", and then it is named with the first 80 characters of the text

#### Scenario: An empty name keeps the former name
- **WHEN** the user opens the field of a frame named "Intro", erases the text, types three spaces and presses Enter
- **THEN** the frame is still named "Intro" and the history holds no new step

#### Scenario: The keys of the board do nothing while the field is open
- **WHEN** the field of a frame is open and the user presses Delete and the select-all shortcut
- **THEN** the frame is still in the document, the field still holds its text, and the selection of the board has not changed

#### Scenario: A double click on the line opens nothing
- **WHEN** the user double clicks the left edge of a frame, away from its name
- **THEN** the frame is selected and no field is open

#### Scenario: Renaming is one undo step
- **WHEN** the user renames a frame "Intro" and presses undo once, then redo once
- **THEN** the frame is named "Frame 1" after the undo and "Intro" after the redo

#### Scenario: A rename on the board is shown in the panel
- **WHEN** the Presentation panel is open on the slide "Frame 1" and the user renames the frame "Intro" by a double click on its name on the board
- **THEN** the row of the slide in the panel shows "Intro"

### Requirement: Copying, pasting, duplicating and deleting a frame

The system SHALL delete, copy, cut, paste and duplicate a frame (with the shortcuts, the Edit menu and the drag with Alt, see `clipboard` and `board-interaction`) as any shape. A copy SHALL keep the name, the width and the ratio of the document it lands in, and SHALL go behind every other shape of the page, after the frames already there. Deleting a frame SHALL leave every shape that lies inside it. A copy of a frame SHALL be pasted on the current page, as every copy.

#### Scenario: Delete removes a frame and leaves what lies in it
- **WHEN** a frame surrounds a Crew bar, the user selects the frame by its border and presses Delete
- **THEN** the frame is gone and the Crew bar is still in place

#### Scenario: A pasted frame keeps its name and goes behind every shape
- **WHEN** a page holds a frame named "Intro" and a Post-it, and the user selects the frame, copies it and pastes
- **THEN** the page holds two frames named "Intro", the pasted one is selected, and both frames come before the Post-it in the paint order

#### Scenario: Duplicating a frame
- **WHEN** a frame named "Intro" is selected and the user presses Cmd+D on macOS or Ctrl+D elsewhere
- **THEN** a second frame named "Intro", of the same size, is selected

#### Scenario: Alt and a drag duplicate a frame
- **WHEN** the user holds Alt and drags the line of a frame named "Intro"
- **THEN** a copy named "Intro" follows the pointer and the frame stays in place

### Requirement: Every frame gesture is one undo step

The system SHALL record each of these as one undo step, undone and redone as one (see `undo-redo`): creating a frame by a click, drawing a frame by a drag, moving a frame, resizing a frame, renaming a frame, deleting a frame, pasting, duplicating and cutting a frame. Undo and redo SHALL give back the frame with its id, its box and its name.

#### Scenario: Creating a frame by a click is one undo step
- **WHEN** the user creates a frame with a click and presses undo once, then redo once
- **THEN** the frame is gone after the undo and back with the same id, box and name after the redo

#### Scenario: Drawing a frame is one undo step
- **WHEN** the user draws a frame by a drag and presses undo once
- **THEN** the frame is gone and the history holds no other step for the gesture

#### Scenario: Moving a frame is one undo step
- **WHEN** the user drags a frame by its line and presses undo once
- **THEN** the frame is back at the position it had before the drag

#### Scenario: Resizing a frame is one undo step
- **WHEN** the user drags a corner of a frame and presses undo once
- **THEN** the frame has the box it had before the drag

#### Scenario: Deleting a frame is one undo step
- **WHEN** the user deletes a frame named "Intro" and presses undo once
- **THEN** the frame named "Intro" is back at its place, behind every other shape

#### Scenario: Pasting a frame is one undo step
- **WHEN** the user copies a frame, pastes it and presses undo once
- **THEN** the page holds the original frame only

### Requirement: The selection bar of a frame offers its export

The system SHALL show, when exactly one frame is selected and no gesture runs and no field is open, a selection bar above the frame (placed as the bars of the other shapes, see `shape-toolbar`) holding one button, **Export frame**, an icon button with the pictogram of the Export button of the top bar, an accessible name and a tooltip in the language of the interface (see `i18n`), reachable and operable with the keyboard. Pressing it SHALL open the Export dialog (see `export`) with the scope Frame and that frame chosen. No bar SHALL be shown for a selection of several shapes that holds a frame.

#### Scenario: A selected frame shows the Export frame button
- **WHEN** the user selects a frame by its border
- **THEN** a bar is shown above the frame with one button named "Export frame"

#### Scenario: Export frame opens the dialog on the frame
- **WHEN** a page holds the frames "Intro" and "Detail", the user selects "Detail" and presses its Export frame button
- **THEN** the Export dialog is open with the scope Frame and the frame "Detail" chosen

#### Scenario: A frame among several selected shapes shows no frame bar
- **WHEN** the user selects a frame and a Post-it
- **THEN** no Export frame button is shown

### Requirement: A session with frames replays without a browser

The system SHALL replay natively, with `cargo test`, a recorded session that creates a frame by a click and by a drag, selects one by its border and one by its name, moves and resizes a frame, renames it, changes the frame ratio, duplicates and deletes a frame, undoes and redoes, and SHALL give the same document as the browser gave (see `board-core`). The measured size of a name SHALL be data of the recorded session, as every measured text is.

#### Scenario: Replay reproduces a session with frames
- **WHEN** the recorded session with frames is replayed natively
- **THEN** the document it gives equals the document the browser gave

#### Scenario: Replay of a frames session needs no browser
- **WHEN** the replay of the session with frames runs with `cargo test`
- **THEN** it passes without a browser

### Requirement: Frames keep the board fluid

The system SHALL keep the budget of `board-core` (8 ms at the 95th percentile for a pointer move) while a shape is dragged across a page that holds the baseline document and 40 frames, and while a frame is drawn by a drag on that page.

#### Scenario: Dragging a shape across a page of many frames
- **WHEN** the user drags a Crew bar of the baseline document across a page that also holds 40 frames
- **THEN** the 95th percentile of the time of a pointer move is under 8 ms

#### Scenario: Drawing a frame on a page of many frames
- **WHEN** the user draws a frame by a drag across a page that holds the baseline document and 40 frames
- **THEN** the 95th percentile of the time of a pointer move is under 8 ms

### Requirement: The name of a frame follows the frame names size of the document

The name of a frame SHALL be drawn at the size the document gives to the frame names (see "The document gives a text size to each family of elements" in `text-style`), and at 12 screen pixels when the document gives none, as "A frame is a discreet marker drawn only while editing" states. That size SHALL be a **screen size**, in screen pixels and not in document units, so that the name keeps it on the screen at every zoom, as the 12 of today does; the gap of 4 screen pixels between its baseline and the top edge of the frame, its font, its color and its place SHALL NOT change. A frame holds no size of its own: the frame names size is the only size of its name. The part of the name that a press hits (see "A frame is selected by its border and its name") SHALL follow the size of the drawn name. The name SHALL still be drawn in no export.

#### Scenario: Frame names at 16 are drawn at 16 screen pixels at any zoom
- **WHEN** the board holds a frame named "Intro", the user sets the frame names size to 16 in the Properties dialog and presses Apply, and zooms to 200 % and then to 25 %
- **THEN** at 100 %, at 200 % and at 25 % the name "Intro" is drawn at 16 screen pixels, its baseline 4 screen pixels above the top edge

#### Scenario: Without a frame names size the name keeps 12
- **WHEN** the document gives the frame names no size and the board holds a frame named "Intro"
- **THEN** the name is drawn at 12 screen pixels

#### Scenario: A larger name is hit on its whole width
- **WHEN** the frame names size is 24 and the user clicks the last letter of the name "Introduction" of a frame
- **THEN** the frame becomes the only selected shape
