# export Specification

## Purpose
Lets the user take the whole drawing out of the editor as a picture for a slide, a document or a chat: an SVG file that is self-contained, or a PNG file rasterized from it, chosen in one dialog whose choices the document remembers.

## Requirements

### Requirement: The Export button opens the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the document holds no shape the button SHALL be disabled, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing. The export of a selection, of a frame and a PDF file are not offered.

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

The Export dialog SHALL hold four choices and nothing else that changes the file. The **format** SHALL be SVG or PNG. The **scale** SHALL be x1, x2 or x4 and SHALL be shown only while the format is PNG, because an SVG has no pixels. The **Background** toggle SHALL say whether the file is filled with the color of the board (on) or transparent (off). The **Grid** toggle SHALL say whether the dot grid of the board is drawn in the file.

The initial values SHALL be, for a document that records no export choice: the format SVG, the scale x2, the Background on and the Grid equal to the grid setting of the document at that moment (see `grid-snap`). For a document that records a choice (see "The choices of the dialog are kept in the document") the dialog SHALL start from the recorded values, and the Grid SHALL then start from the recorded value and not from the grid setting. For a PNG the dialog SHALL also show the size in pixels that the file would have with the current choices, so that the user sees it before confirming. Changing a choice SHALL change nothing but the dialog until the user confirms.

#### Scenario: The defaults of a document without a choice
- **WHEN** a document without an export choice and with the grid switch off is opened and the user presses the Export button
- **THEN** the format is SVG, the Background toggle is on, the Grid toggle is off, and no scale control is shown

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

### Requirement: The choices of the dialog are kept in the document

The system SHALL record the four choices in the document (see "The export choices travel in the file" in `document-file`) when the user confirms the dialog with at least one choice that differs from the values the dialog started with, and SHALL record nothing when the user confirms with the values it started with or cancels. The record SHALL hold all four values, including the scale when the format is SVG. The values SHALL come back as the initial values of the dialog, in the same window, after a save and an open, and in a copy of the file. Recording the choices SHALL NOT be an undo step, SHALL NOT put anything in the history, SHALL NOT change a shape, the selection or the camera, and SHALL NOT mark the document as modified by itself (see `undo-redo`).

#### Scenario: A confirmed change is remembered by the dialog
- **WHEN** the user chooses PNG, the scale x4, turns the Background off, the Grid on, presses Export in the dialog, and presses the Export button again
- **THEN** the dialog starts with the format PNG, the scale x4, the Background off and the Grid on

#### Scenario: Confirming the values it started with records nothing
- **WHEN** the user presses the Export button, presses Export in the dialog without touching a control, and reads the document
- **THEN** the document records no export choice

#### Scenario: Recording the choices is not an undo step
- **WHEN** the user creates a Crew bar, exports with the format PNG, and presses undo once
- **THEN** the Crew bar is removed, the history holds no step for the export, and the document still records the format PNG

### Requirement: The file holds the whole drawing and nothing else

The system SHALL export the whole drawing: the bounding box of all the shapes of the document plus a margin of 32 document units on each side. The bounding box SHALL take, for each shape, its outline as it is drawn (a turned shape by its turned outline, see `rotation`), the footprint of its text (a name drawn below a shape, a text that grows its shape) and, while the shadows switch is on, the extent of the shadow that the shape casts (see `shape-shadows`). The file SHALL draw every shape as the board draws it, in the paint order of the board, in document coordinates, without the camera: the same file SHALL result at every pan and zoom. It SHALL draw the Bases, the Forums, the Turf, the Crews, the avatars with their faces and their names, the stars, the lifecycle badges, the Teaming Options, the Post-its, the free texts, the images (see `image-import`) and the legend (see `legend`), and it SHALL draw nothing of the interface: no selection outline, no handle, no alignment guide, no size marker, no creation tool, no laser trace, no text editor, no toolbar, no dialog, no scrollbar. The grid and the background are drawn only as the dialog says. The export SHALL read the drawing of the shapes from the one drawing path of the board and SHALL NOT draw a kind of its own, so that a kind added to the table is exported with no change to the export. Exporting SHALL change nothing in the document, the selection, the camera, the history or the modified state of the window.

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
- **THEN** the file holds one drawn group for each shape of the document, in the same order as the board, and each group is the copy of the group that the board draws for it

#### Scenario: An export changes nothing in the document
- **WHEN** a Crew bar is selected, the user exports an SVG, and reads the document, the selection, the camera and the history
- **THEN** all four are as they were, the Crew bar is still selected, and the window is not shown as modified because of the export

### Requirement: The SVG file is self-contained

The system SHALL give an SVG file that is a well-formed XML document with an `svg` root element that holds a view box, a width and a height in document units, and that needs nothing outside itself to be drawn. The file SHALL hold no `script` element, no event handler attribute, no reference to a web address, a file or a relative path, and no `import` of a style sheet. The fonts actually used by the texts of the drawing SHALL be embedded as base64 `@font-face` rules, so that the text is drawn in the same typeface on a machine that has not got the font (see "The bundled fonts used are embedded"), the pictures of the images SHALL be embedded as `data:` addresses (see `image-import`), and the text of a shape SHALL stay text and not become a path or a picture. The elements and the style rules that the drawing of a text needs SHALL be written in the file itself. The Background SHALL be one rectangle of the color of the board (`#f2f2f2`, see V1 in `unfix/02-lire-le-schema.md`) over the whole view box when it is on and SHALL be absent when it is off, and the Grid SHALL be a dot pattern of the board (a dot every 20 document units) over the whole view box when it is on and SHALL be absent when it is off. Both SHALL be drawn under every shape.

#### Scenario: The SVG parses as XML and has the expected view box
- **WHEN** the user exports an SVG of a document with a Crew bar
- **THEN** the file parses as XML, the root element is `svg`, and its view box is the box of the shape plus 32 units on each side

#### Scenario: The SVG holds no script and no external reference
- **WHEN** the user exports an SVG of a document with a Post-it, an avatar and an imported SVG image
- **THEN** the file holds no `script` element, no attribute that starts with `on`, no `http:` or `https:` address, no `file:` address, and no `href` that is not an element of the same file or a `data:` address

#### Scenario: The fonts actually used are embedded
- **WHEN** a Post-it uses the font Lora and a free text uses the font JetBrains Mono, and the user exports an SVG
- **THEN** the file holds `@font-face` rules for the families Lora and JetBrains Mono with `data:` sources, and none for Inter or Caveat

#### Scenario: A document that uses no bundled font embeds none
- **WHEN** the document holds a Post-it with the default font and the user exports an SVG
- **THEN** the file holds no `@font-face` rule

#### Scenario: The text stays text
- **WHEN** a Post-it holds the text "Alpha" and the user exports an SVG
- **THEN** the file holds the characters "Alpha" as text of the Post-it, in the typeface and the size that the board draws it

#### Scenario: The background is one rectangle of the color of the board
- **WHEN** the Background toggle is on and the user exports an SVG
- **THEN** the first drawn element of the file is a rectangle filled with `#f2f2f2` over the whole view box

#### Scenario: A transparent SVG has no background
- **WHEN** the Background toggle is off and the user exports an SVG
- **THEN** the file holds no rectangle over the whole view box and no background color

#### Scenario: The grid adds the dot pattern
- **WHEN** the Grid toggle is on and the user exports an SVG
- **THEN** the file holds a pattern of dots every 20 document units, a rectangle over the view box that uses it, and the same file with the Grid toggle off holds neither

#### Scenario: The grid and the background are under the shapes
- **WHEN** the Background and the Grid toggles are on and the user exports an SVG of a document with a Crew bar
- **THEN** the rectangle of the background comes first, the rectangle of the grid second, and the Crew bar after them

### Requirement: The bundled fonts used are embedded

The system SHALL embed, in an SVG file, the bundled font families (Inter, Lora, Caveat, JetBrains Mono, see `text-style`) that the texts of the drawing use and no other, each with all its faces (the regular and the bold, upright and italic, that the application bundles for it) as base64 `@font-face` rules with the weight and the style of the face, taken from the font files of the application. A font used only by a shape that is not in the document SHALL NOT be embedded, and a family is embedded once however many shapes use it. The system font of the interface is not a bundled font and SHALL NOT be embedded: a text that has no font of its own keeps the system stack that the board draws it with. The fonts SHALL be embedded in the PNG path too, because the PNG is rasterized from the same SVG.

#### Scenario: Only the used families are embedded
- **WHEN** one Post-it uses Caveat and no other shape uses a font, and the user exports an SVG
- **THEN** every `@font-face` rule of the file names the family Caveat

#### Scenario: A deleted shape embeds nothing
- **WHEN** the user gives a Post-it the font Lora, deletes it, creates a Post-it with the default font, and exports an SVG
- **THEN** the file holds no `@font-face` rule for Lora

### Requirement: A PNG is rasterized from the same SVG at the chosen scale

The system SHALL give a PNG file that is the rasterization of the SVG that the same choices would give: the same box, the same drawing, the same fonts and the same pictures, so that the text of the PNG is drawn in the typefaces of the shapes and not in a fallback. The size of the PNG SHALL be the width and the height of the box in document units multiplied by the scale and rounded up to a whole pixel. The Background off SHALL give a transparent PNG (the alpha of a pixel that no shape covers is 0) and the Background on SHALL give opaque pixels of the color of the board where no shape is drawn. The PNG SHALL be an ordinary PNG file (its first eight bytes are the PNG signature). The rasterization SHALL read the pixels back without the browser refusing it for a tainted canvas, and SHALL need no network, no widening of the Content Security Policy of the desktop app (see `desktop-shell`) and no extra dependency.

#### Scenario: The PNG has the signature and the size at x1
- **WHEN** a document whose export box is 364 by 108 document units is exported as a PNG at x1
- **THEN** the file begins with the eight bytes of the PNG signature and its image header says 364 by 108 pixels

#### Scenario: The PNG has twice the size at x2
- **WHEN** the same document is exported as a PNG at x2
- **THEN** the image header says 728 by 216 pixels

#### Scenario: A transparent PNG has alpha zero at a corner
- **WHEN** the Background toggle is off and the user exports a PNG
- **THEN** the pixel at the top left corner of the decoded image has the alpha 0

#### Scenario: An opaque PNG has the board color at a corner
- **WHEN** the Background toggle is on and the user exports a PNG
- **THEN** the pixel at the top left corner of the decoded image is `#f2f2f2` and opaque

#### Scenario: The PNG draws the shapes and their text
- **WHEN** the document holds a Governance Crew and a Post-it that holds the text "Alpha" in black, and the user exports a PNG at x2
- **THEN** the pixel at the middle of the right end of the Crew bar is `#5abdfa`, and the area of the Post-it that holds the text has pixels darker than the fill of the Post-it

#### Scenario: The PNG draws an imported picture
- **WHEN** the document holds an imported PNG picture that is entirely red and the user exports a PNG
- **THEN** the pixel at the middle of the picture in the decoded image is red

#### Scenario: The PNG reads back from the canvas on the desktop
- **WHEN** in the desktop app the user exports a PNG of a document with a Post-it that holds a text and an image
- **THEN** a file is written, it decodes as a PNG, and the page reports no policy violation

### Requirement: A PNG that would be too large is refused

The system SHALL refuse a PNG whose size would exceed 16 384 pixels on a side or 100 megapixels (100 000 000 pixels) at the chosen scale. The Export dialog SHALL show, as soon as the user chooses such a scale, a message that says that this size is too large for a PNG and that suggests a smaller scale or the SVG format, and the Export button of the dialog SHALL be disabled until the choice changes. The message and the shown size SHALL follow the language of the interface. A scale that is within the limits SHALL stay available. If even x1 is over a limit, PNG SHALL stay choosable but its Export button SHALL stay disabled with the message, and the SVG format SHALL stay available. The SVG has no pixel limit.

#### Scenario: A scale that is too large is refused with a message
- **WHEN** the document's export box is 5 000 by 3 000 document units and the user chooses PNG and x4
- **THEN** the dialog shows the size 20 000 by 12 000 pixels, shows a message that this size is too large, and its Export button is disabled

#### Scenario: A smaller scale clears the message
- **WHEN** the same dialog shows that message and the user chooses x2
- **THEN** the message is gone, the dialog shows 10 000 by 6 000 pixels, and its Export button is enabled

#### Scenario: The megapixel limit is checked too
- **WHEN** the document's export box is 12 000 by 9 000 document units and the user chooses PNG and x1
- **THEN** the dialog shows a message that the size is too large and its Export button is disabled, although neither side passes 16 384 pixels

#### Scenario: The SVG has no limit
- **WHEN** the same document is open in the dialog and the user chooses SVG
- **THEN** the message is gone and the Export button of the dialog is enabled

### Requirement: An export is not an undo step

The system SHALL treat the export as a command that reads the document: it SHALL add no step to the history, SHALL leave the redo steps as they are, and SHALL NOT change the document, the selection, the camera or the armed tool. An undo after an export SHALL undo the gesture that came before it.

#### Scenario: An export adds no undo step
- **WHEN** the user creates a Crew bar, exports an SVG, and presses undo once
- **THEN** the Crew bar is removed, and a second undo has nothing to undo

#### Scenario: An export keeps the redo steps
- **WHEN** the user creates two Crew bars, presses undo once, opens the Export dialog, exports an SVG, and presses redo
- **THEN** the redo gives the second Crew bar back

### Requirement: The suggested name of an export follows the document

The system SHALL build the bytes of the file in the page and hand them to the host with a suggested file name, and the host SHALL only write them (see `desktop-shell`). The suggested name SHALL be the base name followed by `.svg` or `.png` for the chosen format. The base name SHALL be the title of the document (see `document-properties`) when it is not empty after trimming; otherwise the name of the file the document was saved in or opened from, without its extension (the part after the last dot, when the name has a dot that is not its first character); otherwise `TimeToUnfix`, for a document that was never saved and has no title. The characters that a file name cannot hold on the three systems (`\`, `/`, `:`, `*`, `?`, `"`, `<`, `>` and `|`) and the control characters in the base name SHALL be replaced by a hyphen, the result SHALL be trimmed, and it SHALL be cut to 120 characters, in that order; a base name that is empty after that falls back to the next source. In the web build the host SHALL download the file under that name. In the desktop app the host SHALL show the native save dialog with that name, attached to the window that asked. The page SHALL never receive a path. A dialog that the user cancels SHALL write nothing and change nothing, and a file that cannot be written SHALL be reported with a message in the language of the interface, without changing the document. An export SHALL NOT change the file of the window, SHALL NOT be added to the recent files and SHALL NOT change the name of the window. The Export dialog SHALL stay open while the file is being built and written, with its controls disabled, and SHALL close when the host has written the file or when the user has canceled the native dialog.

#### Scenario: The name is the title and the extension
- **WHEN** the title of the document is "Plan 2027" and the user exports an SVG and then a PNG
- **THEN** the host receives a file named `Plan 2027.svg` and then a file named `Plan 2027.png`

#### Scenario: A document without a title takes the name of its saved file
- **WHEN** the document has no title, was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `workshop.svg`

#### Scenario: A document opened from a file takes its name
- **WHEN** the document has no title, was opened from `team.ttufx`, and the user exports a PNG
- **THEN** the host receives a file named `team.png`

#### Scenario: The title wins over the file name
- **WHEN** the title of the document is "Plan 2027", it was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `Plan 2027.svg`

#### Scenario: A document never saved and untitled is named TimeToUnfix
- **WHEN** the document has no title and was never saved or opened from a file, and the user exports an SVG
- **THEN** the host receives a file named `TimeToUnfix.svg`

#### Scenario: A title of spaces counts as no title
- **WHEN** the title of the document is three spaces, it was saved as `workshop.ttufx`, and the user exports an SVG
- **THEN** the host receives a file named `workshop.svg`

#### Scenario: A file name with several dots loses only its last extension
- **WHEN** the document has no title, was saved as `plan.v2.ttufx`, and the user exports a PNG
- **THEN** the host receives a file named `plan.v2.png`

#### Scenario: A title with forbidden characters is cleaned
- **WHEN** the title of the document is `Q1/Q2: plan?` and the user exports a PNG
- **THEN** the host receives a file named `Q1-Q2- plan-.png`

#### Scenario: A long title is cut
- **WHEN** the title of the document is 150 letters and the user exports an SVG
- **THEN** the host receives a file whose base name is the first 120 letters, followed by `.svg`

#### Scenario: A canceled native dialog writes nothing
- **WHEN** in the desktop app the user confirms the Export dialog and cancels the native save dialog
- **THEN** no file is written, the document, its history and the name of the file of the window are as they were, and the Export dialog is closed

#### Scenario: A file that cannot be written is reported
- **WHEN** the host fails to write the export file
- **THEN** an alert written in the language of the interface says that the file could not be written, the Export dialog is closed, and the document is as it was

#### Scenario: An export is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx`, the user exports a PNG, and the native dialog answers a path whose name is `plan.png`
- **THEN** the window is still named `plan.ttufx`, a Save writes into `plan.ttufx`, and the recent files hold no `plan.png`

### Requirement: The vertical alignment of a label is exported

The system SHALL draw the label of a Base, a Turf, a Crew and a Forum in an SVG file at the vertical place the board draws it, whatever its vertical alignment (see "The text sits at the top, the middle or the bottom of its text frame" in `text-box`): the same frame, the same block of lines, the same font size and line breaks, so that the file shows the label at the top, in the middle or at the bottom of its frame as the board does. A PNG file, which is rasterized from the same SVG, SHALL show it at the same place. The placement of the text in the file SHALL use the one rule of the board and SHALL NOT draw a different one. The label SHALL stay text in the file. The bounding box of the export SHALL still hold the footprint of the text. A shape with no vertical alignment SHALL be exported exactly as before this requirement, byte for byte for the same document at the same time. Exporting SHALL change nothing in the document, the selection, the camera, the history or the modified state, as for every export.

#### Scenario: The SVG draws the label at the bottom
- **WHEN** a Strongly Aligned Base holds "Payments" with the bottom alignment and the user exports an SVG
- **THEN** the text "Payments" of the file lies lower in the Base than the same text with the top alignment, and ends at the bottom of the default area of the Base less the padding of the kind

#### Scenario: The SVG draws the label in the middle
- **WHEN** a Turf holds "Field" with the middle alignment and the user exports an SVG
- **THEN** the text "Field" of the file is centered in the default area of the Turf, to within one document unit

#### Scenario: The file agrees with the board
- **WHEN** a Turf, a Regional Forum and an Experience Crew hold a label with the bottom alignment, and the user exports an SVG
- **THEN** for each of the three, the position of the text relative to its shape in the file equals the position of the drawn text relative to the shape on the board

#### Scenario: The PNG shows the alignment
- **WHEN** a Strongly Aligned Base holds "Payments" with the bottom alignment and the user exports a PNG
- **THEN** the dark pixels of the text lie in the lower part of the default area of the Base and none in its upper part

#### Scenario: A document with no alignment is exported as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Turf, none of them with a vertical alignment, is exported twice as an SVG
- **THEN** the two files are byte for byte identical and the labels are at the top of their frames

#### Scenario: A text box and an alignment export together
- **WHEN** a Turf holds a text box twice as high as its text and the middle alignment, and the user exports an SVG
- **THEN** the text of the file is centered in that box
