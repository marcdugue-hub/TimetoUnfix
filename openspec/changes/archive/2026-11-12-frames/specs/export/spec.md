## MODIFIED Requirements

### Requirement: The Export button opens the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the current page holds no shape other than frames (see `pages` and `frames`) the button SHALL be disabled, also when another page of the document holds shapes, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing; the button SHALL follow the current page at once after a switch, an undo or a redo that makes another page current. The export of the selection and of a frame are chosen in the dialog by its Scope (see "The Selection scope exports the selected elements" and "The Frame scope exports the rectangle of a frame, clipped at its edge"), and the selection bar of a frame opens the dialog on that frame (see `frames`); a PDF file is not offered.

#### Scenario: The Export button is the last of the File group and opens the dialog
- **WHEN** the board holds a Crew bar and the user presses the Export button
- **THEN** the Export dialog opens, the Export button is the button immediately to the right of Properties and the one immediately to the left of Help (the scenario keeps its name, the last button of the group is now Help), and nothing in the document has changed

#### Scenario: The shortcut opens the dialog
- **WHEN** the board holds a Crew bar and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the Export dialog opens, and the browser shows no dialog of its own

#### Scenario: An empty document disables the button
- **WHEN** the board holds no shape
- **THEN** the Export button is disabled and its tooltip says that there is nothing to export, and pressing the shortcut opens no dialog

#### Scenario: The button is enabled with the first shape
- **WHEN** the board is empty and the user creates one shape
- **THEN** the Export button is enabled, and it is disabled again after the user undoes the creation

#### Scenario: An empty page disables the button
- **WHEN** the first page holds a Crew bar, the user creates a second page, which is empty and current, and then switches back to the first page
- **THEN** the Export button is disabled with the tooltip that says there is nothing to export while the second page is current, the shortcut opens no dialog there, and the button is enabled again on the first page

#### Scenario: A page of frames only disables the button
- **WHEN** the current page holds two frames and no other shape
- **THEN** the Export button is disabled with the tooltip that says there is nothing to export, and the shortcut opens no dialog

#### Scenario: Escape closes the dialog and writes nothing
- **WHEN** the Export dialog is open and the user presses Escape
- **THEN** the dialog closes, the focus is back on the Export button, no file is given to the host, and the document is as it was

#### Scenario: Cancel closes the dialog and writes nothing
- **WHEN** the user changes the format and the scale in the dialog and presses Cancel
- **THEN** the dialog closes, no file is given to the host, and the document records no export choice

#### Scenario: The dialog is operable with the keyboard
- **WHEN** the Export dialog is open and the user presses Tab from its last control, then Shift and Tab from its first control
- **THEN** the focus goes to the first control, then back to the last, and never leaves the dialog

#### Scenario: A second Export command changes nothing
- **WHEN** the Export dialog is open and the user presses Cmd+Shift+X or Ctrl+Shift+X again
- **THEN** exactly one Export dialog is open

#### Scenario: The key works while a text is open
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

#### Scenario: The command ends an open text edit
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses the Export button
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

### Requirement: The Export dialog offers the format, the scale, the background and the grid

The Export dialog SHALL hold four choices of how the file is drawn and nothing else that changes the drawing, plus the **Scope**, which chooses what part of the page is exported, and the **All pages** checkbox, which chooses which pages are exported and not how (see "The All pages checkbox exports every page, one file each"). The Scope SHALL come first, as a group of three radio buttons, **Whole drawing**, **Selection** and **Frame**, followed, while Frame is chosen, by a list of the frames of the current page, each named by its name, in the order of the page (see `frames`). Selection SHALL be disabled while the selection of the board holds no shape other than frames, and Frame SHALL be disabled while the current page holds no frame. The Scope SHALL be Whole drawing every time the dialog opens, except when the Export frame button of a frame opens it, which chooses Frame and that frame. Choosing Frame SHALL choose in the list the first selected frame in the order of the selection, or the first frame of the page when no frame is selected. The Scope and the chosen frame SHALL NOT be recorded in the document. While the Scope is not Whole drawing the All pages checkbox SHALL be unchecked and disabled. The **format** SHALL be SVG or PNG. The **scale** SHALL be x1, x2 or x4 and SHALL be shown only while the format is PNG, because an SVG has no pixels. The **Background** toggle SHALL say whether the file is filled with the color of the board (on) or transparent (off). The **Grid** toggle SHALL say whether the dot grid of the board is drawn in the file. The All pages checkbox SHALL come after the Grid toggle and before the size of a PNG, labeled "All pages" in English and "Toutes les pages" in French (see `i18n`).

The initial values SHALL be, for a document that records no export choice: the format SVG, the scale x2, the Background on and the Grid equal to the grid setting of the document at that moment (see `grid-snap`). For a document that records a choice (see "The choices of the dialog are kept in the document") the dialog SHALL start from the recorded values, and the Grid SHALL then start from the recorded value and not from the grid setting. The All pages checkbox SHALL be unchecked every time the dialog opens, whatever was chosen before. For a PNG the dialog SHALL also show the size in pixels that the file of the displayed page, of the selection or of the chosen frame, as the Scope says, would have with the current choices, so that the user sees it before confirming. Changing a choice SHALL change nothing but the dialog until the user confirms.

#### Scenario: The defaults of a document without a choice
- **WHEN** a document without an export choice and with the grid switch off is opened and the user presses the Export button
- **THEN** the format is SVG, the Background toggle is on, the Grid toggle is off, the All pages checkbox is unchecked, and no scale control is shown

#### Scenario: The scale is shown for PNG only
- **WHEN** the user opens the dialog, chooses PNG, and then chooses SVG again
- **THEN** the scale control with x1, x2 and x4 is shown for PNG, with x2 chosen, and it is not shown for SVG

#### Scenario: The toggles change their state
- **WHEN** the user presses the Background toggle and then the Grid toggle
- **THEN** the Background toggle is off and the Grid toggle is on, and each exposes its state to assistive technology

#### Scenario: The grid starts from the grid setting of the document
- **WHEN** the user turns the grid switch on, presses the Export button, closes the dialog, turns the grid switch off, and presses the Export button again
- **THEN** the Grid toggle is on the first time and off the second time

#### Scenario: The size of a PNG is shown
- **WHEN** a document whose export box is 400 by 200 document units is open in the dialog with the format PNG and the scale x2
- **THEN** the dialog shows 800 by 400 pixels, and it shows 1600 by 800 after the user chooses x4

#### Scenario: The scope starts on the whole drawing
- **WHEN** a frame is selected and the user presses the Export button, chooses Frame, presses Cancel and presses the Export button again
- **THEN** the Scope is Whole drawing each time the dialog opens, and the document records no scope

#### Scenario: The Selection scope needs a selection
- **WHEN** nothing is selected and the user presses the Export button, closes the dialog, selects a Post-it and presses the Export button again
- **THEN** the Selection radio button is disabled the first time and enabled the second time

#### Scenario: The Frame scope needs a frame on the page
- **WHEN** the current page holds a Crew bar and no frame and the user presses the Export button
- **THEN** the Frame radio button is disabled

#### Scenario: The frames are listed in the order of the page
- **WHEN** the page holds the frames "Intro", "Detail" and "End", created in that order, nothing is selected, and the user opens the Export dialog and chooses Frame
- **THEN** the list of frames shows "Intro", "Detail" and "End" in that order, and "Intro" is chosen

#### Scenario: The Frame scope preselects the selected frame
- **WHEN** the page holds the frames "Intro" and "Detail", the user selects "Detail" by its border, opens the Export dialog and chooses Frame
- **THEN** the frame "Detail" is chosen in the list

#### Scenario: The size follows the scope
- **WHEN** a page holds a frame of 1280 by 720 and a Crew bar outside it, and the user opens the dialog, chooses PNG and x2, and chooses Frame
- **THEN** the dialog shows 2560 by 1440 pixels

#### Scenario: Another scope disables All pages
- **WHEN** a document of two pages is open in the dialog, the user checks All pages and then chooses Selection
- **THEN** the All pages checkbox is unchecked and disabled, and it is enabled again when the user chooses Whole drawing

#### Scenario: The All pages checkbox follows the language
- **WHEN** a document whose language is French is open and the user presses the Export button
- **THEN** the dialog holds an unchecked checkbox labeled "Toutes les pages" after the Grid toggle, and the same document in English labels it "All pages"

### Requirement: The file holds the whole drawing and nothing else

The system SHALL export, while the Scope is Whole drawing, the whole drawing: the bounding box of all the shapes of the document but the frames plus a margin of 32 document units on each side. The bounding box SHALL take, for each shape, its outline as it is drawn (a turned shape by its turned outline, see `rotation`), the footprint of its text (a name drawn below a shape, a text that grows its shape) and, while the shadows switch is on, the extent of the shadow that the shape casts (see `shape-shadows`). The file SHALL draw every shape as the board draws it, in the paint order of the board, in document coordinates, without the camera: the same file SHALL result at every pan and zoom. It SHALL draw the Bases, the Forums, the Turf, the Crews, the avatars with their faces and their names, the stars, the lifecycle badges, the Teaming Options, the Post-its, the free texts, the images (see `image-import`) and the legend (see `legend`), and it SHALL draw nothing of the interface: no frame and no name of a frame (see `frames`), whatever the Scope, no selection outline, no handle, no alignment guide, no size marker, no creation tool, no laser trace, no text editor, no toolbar, no dialog, no scrollbar. The grid and the background are drawn only as the dialog says. The export SHALL read the drawing of the shapes from the one drawing path of the board and SHALL NOT draw a kind of its own, so that a kind added to the table is exported with no change to the export. Exporting SHALL change nothing in the document, the selection, the camera, the history or the modified state of the window.

#### Scenario: The view box is the bounding box plus 32 units
- **WHEN** the document holds one Crew bar at (100, 200) of size 300 by 44 with the shadows switch off, and the user exports an SVG
- **THEN** the root element of the file has the view box 68 168 364 108, and its width and height are 364 and 108

#### Scenario: The shadows widen the box
- **WHEN** the same document is exported with the shadows switch on
- **THEN** the view box is larger than the box without shadows on each side by the extent of the shadow, and the Crew bar is still inside it with at least 32 units on each side

#### Scenario: The name of an avatar counts in the box
- **WHEN** the document holds one avatar with a name drawn below its disc, and the user exports an SVG
- **THEN** the view box reaches 32 units below the lowest point of the drawn name

#### Scenario: The camera does not change the file
- **WHEN** the same document is exported at the zoom 100 %, and again after a pan and a zoom to 200 %
- **THEN** the two SVG files are identical

#### Scenario: Nothing of the interface is drawn
- **WHEN** a Crew bar is selected, the guides are on, a Post-it is open in the text editor, and the user ends the edit and exports an SVG
- **THEN** the file holds no selection outline, no handle, no guide and no editor, and it holds only the shapes of the document

#### Scenario: Shapes are drawn in the paint order of the board
- **WHEN** the document holds a Base, a Crew bar over it, and a Post-it over the Crew bar, and the user exports an SVG
- **THEN** the three shapes appear in the file in that order, each drawn in the same way as on the board

#### Scenario: Stars, badges and Teaming Options are exported
- **WHEN** the document holds an Improvement star, a lifecycle badge numbered 4 and a Dynamic Team stamp, and the user exports an SVG
- **THEN** the file draws a star filled with `#c29506`, a disc filled with `#033d61` with a white 4, and a circle with a dashed outline

#### Scenario: A new kind needs no change to the export
- **WHEN** every kind of the table that the palette offers is created once and the user exports an SVG
- **THEN** the file holds one drawn group for each shape of the document but the frame, in the same order as the board, and each group is the copy of the group that the board draws for it

#### Scenario: Frames are not drawn and do not widen the box
- **WHEN** with the shadows switch off a page holds one Crew bar at (100, 200) of size 300 by 44 and a frame of 1280 by 720 at (0, 0) named "Intro", and the user exports an SVG of the whole drawing
- **THEN** the view box is 68 168 364 108, and the file holds no dashed rectangle of the frame and no text "Intro"

#### Scenario: An export changes nothing in the document
- **WHEN** a Crew bar is selected, the user exports an SVG, and reads the document, the selection, the camera and the history
- **THEN** all four are as they were, the Crew bar is still selected, and the window is not shown as modified because of the export

### Requirement: The All pages checkbox exports every page, one file each

The system SHALL export, when the user confirms the dialog with the All pages checkbox checked, which the Scope Whole drawing alone allows, every page of the document that holds at least one shape other than a frame, in the order of the pages, as one file per page: each file SHALL be what an export of that page alone would give with the same choices — its own box, its own shapes in its own paint order, its own legend (see `legend`), and the format, the scale, the Background and the Grid chosen in the dialog, which apply to every page. A page that holds no shape, or only frames, SHALL give no file, as an empty drawing has nothing to export. A document of one page SHALL give one file, named as a file of a page is named (see "The files of all pages are named after the document and the page"). The page SHALL build every file before it gives any to the host, and SHALL give them to the host in one call (see `desktop-shell`, "Exporting all pages uses the native folder chooser of the shell"): in the web build the host SHALL download them one after the other, in the order of the pages. The dialog SHALL stay open, with its controls disabled, while the files are built and written, and SHALL close when the host has written them, when the user has canceled the folder chooser, or when a write failed. A write that fails SHALL stop the export at that file, the files already written stay, and an alert in the language of the interface SHALL say, after the name of the file that failed, that the export could not be written; the document SHALL be as it was. The choices of the dialog SHALL be recorded as "The choices of the dialog are kept in the document" says, when every file was written; the All pages checkbox SHALL NOT be recorded. Exporting every page SHALL change nothing in the document, SHALL leave the same page current, with the selection and the camera it had, SHALL add no undo step, SHALL keep the redo steps, and SHALL NOT mark the document as modified; the page control SHALL show the same page before and after.

#### Scenario: The checkbox is off by default
- **WHEN** a document of two pages is open, the user presses the Export button, checks All pages, exports, and presses the Export button again
- **THEN** the checkbox is unchecked when the dialog first opens and unchecked again when it opens the second time, and the document records no choice of pages

#### Scenario: All pages give one file per page
- **WHEN** a document titled "Plan" holds three pages named "Today", "Target" and "Detail", each with one shape, and the user checks All pages and exports an SVG
- **THEN** the host receives three files, `Plan-Today.svg`, `Plan-Target.svg` and `Plan-Detail.svg`, in that order, and each parses as an SVG

#### Scenario: Each file carries only the shapes of its page
- **WHEN** the first page holds a Governance Crew, the second a Market Forum, and the user checks All pages and exports an SVG
- **THEN** the file of the first page draws the Governance Crew, filled with `#5abdfa`, and no Market Forum, and the file of the second page draws the Market Forum and no Governance Crew

#### Scenario: Each file has the box of its own page
- **WHEN** the first page holds one Crew bar at (100, 200) of size 300 by 44 and the second page one Crew bar at (0, 0) of size 300 by 44, with the shadows switch off, and the user checks All pages and exports an SVG
- **THEN** the view box of the first file is 68 168 364 108 and the view box of the second file is -32 -32 364 108

#### Scenario: The choices apply to every page
- **WHEN** a document of two pages, each with a Crew bar, is exported with All pages, the format PNG, the scale x2 and the Background off
- **THEN** the host receives two PNG files, each twice the size in pixels of the box of its page, and the pixel at the top left corner of each has the alpha 0

#### Scenario: An empty page gives no file
- **WHEN** a document titled "Plan" holds three pages named "A", "B" and "C", "B" holds no shape, the first page is current, and the user checks All pages and exports an SVG
- **THEN** the host receives two files, `Plan-A.svg` and `Plan-C.svg`

#### Scenario: A page of frames only gives no file
- **WHEN** a document titled "Plan" holds the pages "A" with a Crew bar and "B" with a frame and no other shape, and the user checks All pages and exports an SVG
- **THEN** the host receives one file, `Plan-A.svg`

#### Scenario: All pages with one page gives one named file
- **WHEN** a document titled "Plan" holds one page named "Page 1" with a Crew bar, and the user checks All pages and exports an SVG
- **THEN** the host receives one file, named `Plan-Page 1.svg`

#### Scenario: Web: the files are downloaded one after the other
- **WHEN** in the web build a document titled "Plan" holds the pages "A" and "B", each with a shape, and the user checks All pages and exports a PNG
- **THEN** the browser downloads two files, `Plan-A.png` first and then `Plan-B.png`, and the dialog closes after the second

#### Scenario: Exporting all pages changes nothing
- **WHEN** a document holds three pages, the second is current with a Crew bar selected and a zoomed camera, and the user checks All pages and exports an SVG
- **THEN** the second page is still current, the page control shows its name, the Crew bar is still selected, the camera is as it was, the document, the history and the modified state are as they were, and the board draws the shapes of the second page only

#### Scenario: Exporting all pages is not an undo step
- **WHEN** the user creates a Crew bar on the second page, exports with All pages checked, and presses undo once
- **THEN** the Crew bar is removed, and the history holds no step for the export

#### Scenario: Exporting all pages records the choices
- **WHEN** the user checks All pages, chooses PNG and the scale x4, exports, and presses the Export button again
- **THEN** the dialog starts with the format PNG and the scale x4, and the All pages checkbox is unchecked

#### Scenario: A file of the set that cannot be written is reported
- **WHEN** a document titled "Plan" holds the pages "A" and "B", and the host fails to write the second file of an export of all pages in SVG
- **THEN** an alert written in the language of the interface says `Plan-B.svg: The export could not be written.`, the Export dialog is closed, the file `Plan-A.svg` was given to the host, the document is as it was and records no export choice


## ADDED Requirements

### Requirement: The Selection scope exports the selected elements

The system SHALL export, when the user confirms the dialog with the Scope Selection, one file that holds the selected shapes of the current page — the shapes selected directly and the shapes of a selected group (see `groups`) — and the members of every selected container at every depth (the shapes whose chain of parents reaches a selected shape, see `board-interaction`), but no frame, drawn as "The file holds the whole drawing and nothing else" says for the whole drawing: in the paint order of the board, each as the board draws it, through the one drawing path of the board. The box of the file SHALL be the bounding box of those shapes, by the same rule as the whole drawing (the outline as drawn, the footprint of the text, the extent of the shadow, the route and the heads of a connector), plus the margin of 32 document units on each side. A shape that is neither selected nor a member of a selected container SHALL NOT be drawn, even where it lies inside the box. The format, the scale, the Background, the Grid, the size limits of a PNG and the embedding of the fonts used (by the exported shapes only) SHALL be those of the dialog and of the whole drawing. The file SHALL be named after the document alone, with the rule of "The suggested name of an export follows the document". Exporting the selection SHALL keep the selection, the camera, the document, the history and the modified state as they were, and SHALL record the choices of the dialog as every export does.

#### Scenario: The selection is exported alone
- **WHEN** with the shadows switch off a page holds a Crew bar at (100, 200) of size 300 by 44 and a Post-it at (600, 600), the user selects the Crew bar, chooses the Scope Selection and exports an SVG
- **THEN** the file draws the Crew bar and not the Post-it, and its view box is 68 168 364 108

#### Scenario: A selected Base brings its members
- **WHEN** a Base holds a Crew bar that holds an avatar, a Post-it lies outside the Base, the user selects the Base alone, chooses the Scope Selection and exports an SVG
- **THEN** the file draws the Base, the Crew bar and the avatar, in the paint order of the board, and not the Post-it

#### Scenario: A selected group is exported whole
- **WHEN** a group holds two Post-its, the user clicks one of them, which selects the group, chooses the Scope Selection and exports an SVG
- **THEN** the file draws both Post-its

#### Scenario: A shape inside the box that is not selected is not drawn
- **WHEN** a Post-it lies between two selected Crew bars, inside their bounding box, and the user exports the selection as an SVG
- **THEN** the file draws the two Crew bars and not the Post-it

#### Scenario: A selected frame is not drawn in a selection export
- **WHEN** the user selects a frame and a Post-it, chooses the Scope Selection and exports an SVG
- **THEN** the file draws the Post-it, holds no rectangle of the frame and no name of it, and the box is the box of the Post-it plus 32 units

#### Scenario: The selection export is named after the document
- **WHEN** the title of the document is "Plan" and the user exports the selection as a PNG
- **THEN** the host receives one file named `Plan.png`

#### Scenario: The selection is kept after the export
- **WHEN** two Crew bars are selected and the user exports the selection as an SVG
- **THEN** the two Crew bars are still selected, and the document, the camera and the history are as they were

### Requirement: The Frame scope exports the rectangle of a frame, clipped at its edge

The system SHALL export, when the user confirms the dialog with the Scope Frame, one file of the rectangle of the chosen frame: its box SHALL be the box of the frame exactly, with no margin, so that its view box in an SVG is the position and the size of the frame and the size of a PNG is the size of the frame multiplied by the scale, rounded up to a whole pixel. The file SHALL draw every shape of the current page but the frames whose drawn extent (the rule of the box of the whole drawing) meets the rectangle of the frame, selected or not, in the paint order of the board, each as the board draws it, and SHALL draw nothing outside the rectangle: what crosses the edge SHALL be cut at the edge by a clip described in the file itself, with no reference outside it (see "The SVG file is self-contained"). A shape whose drawn extent lies wholly outside the rectangle SHALL NOT be written in the file, and a font that only such a shape uses SHALL NOT be embedded. The frame itself, its name and every other frame SHALL NOT be drawn. The Background and the Grid SHALL cover the rectangle of the frame. The format, the scale and the size limits of a PNG SHALL be those of the dialog. Exporting a frame SHALL keep the selection, the camera, the document, the history and the modified state as they were, and SHALL record the choices of the dialog as every export does.

#### Scenario: The view box is the rectangle of the frame
- **WHEN** a page holds a frame of 1280 by 720 at (0, 0) and a Crew bar inside it, and the user chooses the Scope Frame and exports an SVG
- **THEN** the view box of the file is 0 0 1280 720 and its width and height are 1280 and 720

#### Scenario: A shape across the edge is cut at the edge
- **WHEN** a Crew bar of 452 by 44 at (1100, 300) crosses the right edge of a frame of 1280 by 720 at (0, 0), and the user exports the frame as an SVG
- **THEN** the file draws the Crew bar inside a clip whose rectangle is 0 0 1280 720, defined in the same file

#### Scenario: The PNG of a frame is cut at its edge
- **WHEN** with the Background on a Governance Crew of 452 by 44 at (1100, 300), holding no text, crosses the right edge of a frame of 1280 by 720 at (0, 0), and the user exports the frame as a PNG at x1
- **THEN** the image is 1280 by 720 pixels, and its rightmost column of pixels at the height of the Crew is `#5abdfa`

#### Scenario: A shape outside the frame is not in the file
- **WHEN** a page holds a frame of 1280 by 720 at (0, 0), a Post-it inside it and a Post-it holding "Away" at (3000, 3000), and the user exports the frame as an SVG
- **THEN** the file draws one Post-it and holds no text "Away"

#### Scenario: The frames are not drawn in the file of a frame
- **WHEN** a frame "Intro" of 1280 by 720 at (0, 0) holds a smaller frame "Detail" and a Post-it, and the user exports "Intro" as an SVG
- **THEN** the file draws the Post-it, holds no text "Intro" and no text "Detail", and draws no dashed rectangle

#### Scenario: A shape inside the frame is exported whatever the selection
- **WHEN** a frame holds a Crew bar and a Post-it, only the Post-it is selected, and the user exports the frame as an SVG
- **THEN** the file draws the Crew bar and the Post-it

#### Scenario: The PNG of a frame has the size of the frame
- **WHEN** a frame of 1280 by 720 is exported as a PNG at x2
- **THEN** the image header says 2560 by 1440 pixels

#### Scenario: The background fills the frame
- **WHEN** with the Background on a frame of 1280 by 720 that holds one Post-it in its middle is exported as a PNG at x1
- **THEN** the pixel at the top left corner of the image is `#f2f2f2` and opaque

#### Scenario: Exporting a frame changes nothing
- **WHEN** a frame is selected by its border and the user exports it as an SVG
- **THEN** the frame is still selected, and the document, the camera, the history and the modified state are as they were

### Requirement: The file of a frame is named after the document and the frame

The system SHALL suggest, for the file of a frame, the base name of the document (the rule of "The suggested name of an export follows the document": the title, else the saved or opened file name without its last extension, else `TimeToUnfix`, cleaned, trimmed and cut to 120 characters), then a hyphen, then the name of the frame cleaned as the name of a page is in an export of all pages (the nine characters `\`, `/`, `:`, `*`, `?`, `"`, `<`, `>`, `|` and the control characters replaced by a hyphen, then trimmed), then the extension of the format. A frame whose name is empty after the cleaning SHALL give the base name alone. The host SHALL receive the name as for every single file export: in the web build the download takes it, and in the desktop app the native save dialog proposes it (see `desktop-shell`).

#### Scenario: The file of a frame is named after the document and the frame
- **WHEN** the title of the document is "Plan" and the user exports the frame "Intro" as an SVG and then as a PNG
- **THEN** the host receives `Plan-Intro.svg` and then `Plan-Intro.png`

#### Scenario: The name of the frame is cleaned
- **WHEN** the title of the document is "Plan" and the user exports the frame `Q1/Q2: plan?` as a PNG
- **THEN** the host receives `Plan-Q1-Q2- plan-.png`

#### Scenario: An untitled new document names the file of a frame
- **WHEN** a document that has no title and was never saved holds the frame "Frame 1" and the user exports it as an SVG
- **THEN** the host receives `TimeToUnfix-Frame 1.svg`

#### Scenario: Desktop: the save dialog proposes the name of the frame
- **WHEN** in the desktop app the title of the document is "Plan" and the user exports the frame "Intro" as a PNG
- **THEN** the native save dialog proposes the name `Plan-Intro.png`
