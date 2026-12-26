# export Specification

## Purpose
Lets the user take the whole drawing out of the editor as a picture for a slide, a document or a chat: an SVG file that is self-contained, or a PNG file rasterized from it, chosen in one dialog whose choices the document remembers.

## Requirements

### Requirement: The Export dialog offers the format, the scale, the background and the grid

The Export dialog SHALL hold four choices of how the file is drawn and nothing else that changes the drawing, plus the **Scope**, which chooses what part of the page is exported, and the **All pages** checkbox, which chooses which pages are exported and not how (see "The All pages checkbox exports every page, one file each"). The Scope SHALL come first, as a group of four radio buttons, **Whole drawing**, **Selection**, **Frame** and **Presentation**, followed, while Frame is chosen, by a list of the frames of the current page, each named by its name, in the order of the page (see `frames`). Selection SHALL be disabled while the selection of the board holds no shape other than frames, Frame SHALL be disabled while the current page holds no frame, and Presentation SHALL be disabled while the format is not PDF or the document holds no slide on any page (see `presentation`). Choosing a format other than PDF while the Scope is Presentation SHALL choose Whole drawing. The Scope SHALL be Whole drawing every time the dialog opens, except when the Export frame button of a frame opens it, which chooses Frame and that frame. Choosing Frame SHALL choose in the list the first selected frame in the order of the selection, or the first frame of the page when no frame is selected. The Scope and the chosen frame SHALL NOT be recorded in the document. While the Scope is not Whole drawing, or the format is PDF, the All pages checkbox SHALL be unchecked and disabled. The **format** SHALL be SVG, PNG or PDF, three radio buttons in that order, labeled "SVG", "PNG" and "PDF" in both languages; PDF SHALL be disabled where the host cannot write a PDF (see "The PDF format needs the desktop application"). The **scale** SHALL be x1, x2 or x4 and SHALL be shown only while the format is PNG, because an SVG and a PDF have no pixels. The **Background** toggle SHALL say whether the file is filled with the color of the board (on) or transparent (off). The **Grid** toggle SHALL say whether the dot grid of the board is drawn in the file. The All pages checkbox SHALL come after the Grid toggle and before the size of a PNG, labeled "All pages" in English and "Toutes les pages" in French (see `i18n`).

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

#### Scenario: Desktop: the PDF format offers the Presentation scope
- **WHEN** in the desktop app a document holds a frame and a Crew bar, the user opens the Export dialog, sees the Presentation radio button disabled, and chooses PDF
- **THEN** the format radio buttons are SVG, PNG and PDF in that order, the Presentation radio button is enabled after PDF is chosen, no scale control is shown, and the All pages checkbox is unchecked and disabled

#### Scenario: Desktop: another format leaves the Presentation scope
- **WHEN** in the desktop app the user chooses PDF and the Scope Presentation, and then chooses SVG
- **THEN** the Scope is Whole drawing and the Presentation radio button is disabled

#### Scenario: Desktop: a document without a slide disables the Presentation scope
- **WHEN** in the desktop app a document holds a Crew bar and no frame on any page, and the user opens the Export dialog and chooses PDF
- **THEN** the Presentation radio button is disabled

#### Scenario: Desktop: the PDF format disables All pages
- **WHEN** in the desktop app a document of two pages is open in the dialog, the user checks All pages and then chooses PDF
- **THEN** the All pages checkbox is unchecked and disabled, and it is enabled again when the user chooses SVG

### Requirement: The choices of the dialog are kept in the document

The system SHALL record the four choices in the document (see "The export choices travel in the file" in `document-file`) when the user confirms the dialog with at least one choice that differs from the values the dialog started with, and SHALL record nothing when the user confirms with the values it started with or cancels. The record SHALL hold all four values, including the scale when the format is SVG. A PDF is not a format the document records: when the user confirms the dialog with the format PDF, the system SHALL compare and record the four choices with the format that the dialog started with in place of PDF, so that a change of the Background or the Grid is recorded and the recorded format stays SVG or PNG, and the dialog never starts with the format PDF. The values SHALL come back as the initial values of the dialog, in the same window, after a save and an open, and in a copy of the file. Recording the choices SHALL NOT be an undo step, SHALL NOT put anything in the history, SHALL NOT change a shape, the selection or the camera, and SHALL NOT mark the document as modified by itself (see `undo-redo`).

#### Scenario: A confirmed change is remembered by the dialog
- **WHEN** the user chooses PNG, the scale x4, turns the Background off, the Grid on, presses Export in the dialog, and presses the Export button again
- **THEN** the dialog starts with the format PNG, the scale x4, the Background off and the Grid on

#### Scenario: Confirming the values it started with records nothing
- **WHEN** the user presses the Export button, presses Export in the dialog without touching a control, and reads the document
- **THEN** the document records no export choice

#### Scenario: Recording the choices is not an undo step
- **WHEN** the user creates a Crew bar, exports with the format PNG, and presses undo once
- **THEN** the Crew bar is removed, the history holds no step for the export, and the document still records the format PNG

#### Scenario: Desktop: a PDF export keeps the recorded format
- **WHEN** in the desktop app a document records the format PNG and the scale x4, the user opens the dialog, chooses PDF, turns the Background off, exports, and presses the Export button again
- **THEN** the dialog starts with the format PNG, the scale x4 and the Background off

#### Scenario: Desktop: a PDF export with the values it started with records nothing
- **WHEN** in the desktop app a document records no export choice, and the user opens the dialog, chooses PDF without touching another control, exports, and reads the document
- **THEN** the document records no export choice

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

The system SHALL build the bytes of the file in the page and hand them to the host with a suggested file name, and the host SHALL only write them (see `desktop-shell`). The suggested name SHALL be the base name followed by `.svg`, `.png` or `.pdf` for the chosen format (a frame and the presentation add a part, see "The file of a frame is named after the document and the frame" and "The PDF file is named after the document, the frame or the presentation"). The base name SHALL be the title of the document (see `document-properties`) when it is not empty after trimming; otherwise the name of the file the document was saved in or opened from, without its extension (the part after the last dot, when the name has a dot that is not its first character); otherwise `TimeToUnfix`, for a document that was never saved and has no title. The characters that a file name cannot hold on the three systems (`\`, `/`, `:`, `*`, `?`, `"`, `<`, `>` and `|`) and the control characters in the base name SHALL be replaced by a hyphen, the result SHALL be trimmed, and it SHALL be cut to 120 characters, in that order; a base name that is empty after that falls back to the next source. In the web build the host SHALL download the file under that name. In the desktop app the host SHALL show the native save dialog with that name, attached to the window that asked. The page SHALL never receive a path. A dialog that the user cancels SHALL write nothing and change nothing, and a file that cannot be written SHALL be reported with a message in the language of the interface, without changing the document. An export SHALL NOT change the file of the window, SHALL NOT be added to the recent files and SHALL NOT change the name of the window. The Export dialog SHALL stay open while the file is being built and written, with its controls disabled, and SHALL close when the host has written the file or when the user has canceled the native dialog.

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

### Requirement: The displayed page is exported by default

The system SHALL export, while the All pages checkbox is unchecked, the page on display and no other: one file, built from the shapes of the current page as "The file holds the whole drawing and nothing else" says, given to the host under the name that "The suggested name of an export follows the document" gives, with no page name in it. The other pages SHALL NOT be read, drawn or written, and the export SHALL change nothing on any page.

#### Scenario: One page is exported by default
- **WHEN** a document titled "Plan" holds three pages, the first with a Governance Crew, the second with a Market Forum, the third with a Platform Crew, the second is current, and the user exports an SVG without touching the All pages checkbox
- **THEN** the host receives exactly one file, named `Plan.svg`, which holds the Market Forum and neither the Governance Crew nor the Platform Crew

#### Scenario: The default export is named after the document only
- **WHEN** a document without a title, saved as `workshop.ttufx`, holds two pages named "Today" and "Target", "Target" is current, and the user exports a PNG
- **THEN** the host receives one file named `workshop.png`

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

### Requirement: The files of all pages are named after the document and the page

The system SHALL name the file of a page, in an export of all pages, with the base name of the document (the rule of "The suggested name of an export follows the document": the title, else the saved or opened file name without its last extension, else `TimeToUnfix`, cleaned, trimmed and cut to 120 characters), then a hyphen, then the name of the page cleaned the same way (the nine characters `\`, `/`, `:`, `*`, `?`, `"`, `<`, `>`, `|` and the control characters replaced by a hyphen, then trimmed), then the extension of the format. The names SHALL be given in the order of the pages that give a file. A name that is equal, without regard to case, to a name already given to an earlier page of the same export SHALL get the suffix `-N` before its extension, with N the smallest whole number from 2 up that makes the name different, without regard to case, from every name already given. No two files of one export SHALL then have names that differ only by case.

#### Scenario: The page part of the name is cleaned
- **WHEN** a document titled "Plan" holds the pages "Today" and `Q1/Q2: plan?`, each with a shape, and the user exports all pages as PNG
- **THEN** the host receives `Plan-Today.png` and `Plan-Q1-Q2- plan-.png`

#### Scenario: A document without a title names its pages after its file
- **WHEN** a document without a title, opened from `team.ttufx`, holds the pages "Today" and "Target", each with a shape, and the user exports all pages as SVG
- **THEN** the host receives `team-Today.svg` and `team-Target.svg`

#### Scenario: A page name that collides gets a numeric suffix
- **WHEN** a document titled "Plan" holds three pages named "Target", "Target" and "Detail", each with a shape, and the user exports all pages as SVG
- **THEN** the host receives `Plan-Target.svg`, `Plan-Target-2.svg` and `Plan-Detail.svg`

#### Scenario: Names that differ only by case collide
- **WHEN** a document titled "Plan" holds two pages named "Target" and "TARGET", each with a shape, and the user exports all pages as SVG
- **THEN** the host receives `Plan-Target.svg` and `Plan-TARGET-2.svg`

#### Scenario: A suffix skips the names already given
- **WHEN** a document titled "Plan" holds four pages named "Target", "Target-2", "Target" and "Target", each with a shape, and the user exports all pages as SVG
- **THEN** the host receives `Plan-Target.svg`, `Plan-Target-2.svg`, `Plan-Target-3.svg` and `Plan-Target-4.svg`, in that order

### Requirement: A page too large for a PNG stops the export of all pages

The system SHALL check, when the user confirms an export of all pages as a PNG, the size in pixels of the file of every page that gives a file against the limits of "A PNG that would be too large is refused" (16 384 pixels on a side, 100 megapixels) at the chosen scale, before it gives any file to the host. When one page is over a limit the system SHALL give no file to the host, SHALL keep the dialog open, SHALL show a message, in the language of the interface, that names the first such page in the order of the pages and says that it is too large for a PNG at this scale and suggests a smaller scale or the SVG format, and SHALL disable the Export button of the dialog until the user changes the format, the scale or the All pages checkbox, which clears the message. The size shown in the dialog stays the size of the displayed page. The SVG format has no limit. The document SHALL be as it was and SHALL record no choice.

#### Scenario: A page too large stops the export
- **WHEN** the first page of a document holds a small Crew bar and the second page, named "Wide", has an export box of 5 000 by 3 000 document units, the first page is current, and the user checks All pages, chooses PNG and x4, and presses Export in the dialog
- **THEN** no file is given to the host, the dialog is still open, it shows a message that names "Wide" and says that it is too large, and its Export button is disabled

#### Scenario: A smaller scale clears the message of a page
- **WHEN** the same dialog shows that message and the user chooses x2 and presses Export
- **THEN** the message is gone before the press, and the host receives two PNG files

#### Scenario: The SVG format exports a large page
- **WHEN** the same dialog shows that message and the user chooses SVG and presses Export
- **THEN** the host receives two SVG files

### Requirement: Every shadow of the board is in the file

The system SHALL draw in an SVG file, while the shadows switch is on (see `shape-shadows`), the shadow of every shape of the exported page, as the board draws it: the same one shadow definition written once in the file, the same body of each shape casting it, the same offset, down and to the right, and the same fixed direction for a turned shape (see "The shadow keeps its direction when the element turns" in `shape-shadows`). A PNG file, rasterized from the same SVG, SHALL show the same shadows. The box of the export SHALL hold the extent of the shadow of every shape (see "The file holds the whole drawing and nothing else"), whatever its kind, on every side, the side of its horizontal offset included, and no part of a shadow that the board shows SHALL be cut in the file. While the shadows switch is off, the file SHALL hold no shadow and no shadow definition. The file SHALL stay self-contained (see "The SVG file is self-contained"): the shadow definition is written in the file and refers to nothing outside it.

#### Scenario: Every shape of the file refers to the one shadow
- **WHEN** the shadows switch is on, the document holds one shape of each kind of the palette, an image, a card and a legend, and the user exports an SVG
- **THEN** the file holds exactly one shadow filter, and the drawn group of every shape holds one body that refers to it

#### Scenario: The shadow of an image and of a free text is in the file
- **WHEN** the shadows switch is on, the document holds an image and a free text holding "Plan", and the user exports an SVG
- **THEN** the picture of the image and the text of the free text are each drawn in a body that refers to the shadow filter of the file

#### Scenario: The PNG shows the shadow
- **WHEN** the shadows switch is on, the document holds one Maintenance star on an empty board, and the user exports a PNG at x2 with the Background on
- **THEN** the pixel 4 document units below and 4 document units to the right of the bottom tip of the star, in the decoded image, is darker than `#f2f2f2`, and the pixel at the top left corner is `#f2f2f2`

#### Scenario: The shadow of a turned shape falls downwards in the file
- **WHEN** the shadows switch is on, a 200 by 200 Post-it carries the angle 90 on an empty board, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, the pixel 6 units below the bottom edge of the turned Post-it is darker than the pixel 6 units above its top edge

#### Scenario: No shadow is exported with the switch off
- **WHEN** the shadows switch is off, the document holds a Crew bar, an image and a free text, and the user exports an SVG
- **THEN** the file holds no shadow filter and no element that refers to one

#### Scenario: The SVG writes the shadow down and to the right
- **WHEN** the shadows switch is on, the document holds a Crew bar, and the user exports an SVG
- **THEN** the one shadow filter of the file offsets the shadow 4 units to the right and 4 units down, blurs it with a standard deviation of 5 units and paints it black at 15 % opacity

#### Scenario: The PNG shows every shadow down and to the right
- **WHEN** the shadows switch is on, a Base with no fill, a Crew bar, a Post-it, an image and a Post-it turned by 30 degrees lie apart from one another, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, for each of the five, the pixel 6 units right of the middle of the right side of its outline box is darker than the pixel 6 units left of the middle of its left side, and every pixel of the outer rows and columns of the image is `#f2f2f2`

### Requirement: The free shapes are in the file

The system SHALL draw the free shapes of `shapes` — the ovals, the rectangles, the diamonds and the triangles of the exported page — in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): the figure of each with its stroke color, its fill color, its stroke width, its dash style and, for a rectangle, its corner radius, its label in its font, its color and its vertical alignment, turned by its angle about its centre, with its shadow while the shadows switch is on (see "Every shadow of the board is in the file"), in the paint order of the board, in front of every unFIX element. The box of the export SHALL hold the box of every free shape (its turned box for a turned shape, see `rotation`). A free shape is not a symbol of the diagram: the exported legend SHALL list none (see `legend`).

#### Scenario: The four free shapes are in the SVG
- **WHEN** the document holds an oval, a rectangle, a diamond and a triangle with the shadows switch off, and the user exports an SVG
- **THEN** the file draws an ellipse, a rectangle, a four-point polygon and a three-point polygon, each with the stroke `#000000` and the fill `#ffffff`, in the order of the board, and the view box is the box of the four shapes plus 32 units on each side

#### Scenario: The label of a free shape is exported as text
- **WHEN** a diamond holds "Go" and the user exports an SVG
- **THEN** the file holds the characters "Go" as text of the diamond, centred in it as on the board

#### Scenario: The style of a free shape is exported
- **WHEN** a rectangle holds the stroke `#0470a5`, the dash `dashed` and the radius 12 read from a file, and the user exports an SVG
- **THEN** the rectangle of the file has the stroke `#0470a5`, a dash pattern and the corner radius 12

#### Scenario: The PNG shows a free shape
- **WHEN** the document holds one rectangle of 160 by 100 on an empty board with the shadows switch off, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixel at the centre of the rectangle is `#ffffff`, the pixel on its left edge is dark, and the pixel at the top left corner of the image is `#f2f2f2`

#### Scenario: A turned triangle is exported turned
- **WHEN** a triangle carries the angle 90 and the user exports an SVG
- **THEN** the triangle is drawn in a group that carries the rotation of 90 degrees, and the four corners of its turned box are inside the view box with at least 32 units to spare

### Requirement: Every style of a free shape is exported as drawn

The system SHALL export every style of a free shape that the shape style bar of `shapes` sets, in an SVG file and in a PNG file, as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else" and "The free shapes are in the file"): the stroke color, the fill color or no fill, the stroke width in document units, the dash pattern of the dashed and the dotted styles from the one constant of the stroke styles, with the round line ends of the dotted style, and the corner radius of a rectangle capped at half of its smaller side. The stroke width and the dash pattern SHALL be document units of the exported drawing, so that they are multiplied by the scale of a PNG like every other length, and SHALL NOT depend on the zoom of the board at the time of the export. A free shape with no fill SHALL be exported with no fill, and the pixels inside it in a PNG SHALL be those of what lies behind it (the background or the shapes behind). Its shadow SHALL be the shadow of its outline while the shadows switch is on (see "Every shadow of the board is in the file").

#### Scenario: The dash patterns are exported
- **WHEN** the document holds an oval with the dashed style and a triangle with the dotted style, both of the medium thickness, and the user exports an SVG
- **THEN** the outline of the oval has the dash pattern `30 18` and the outline of the triangle the dash pattern `3 12` with round line ends

#### Scenario: The thickness is exported in document units
- **WHEN** a rectangle holds the thick width 5, the board is at 200 % zoom, and the user exports an SVG and then a PNG at x2 with the Background on
- **THEN** the rectangle of the SVG has the stroke width 5 with no width that stays fixed on the screen, and in the PNG its left edge is about 10 pixels wide

#### Scenario: A free shape with no fill is exported transparent
- **WHEN** a rectangle of 160 by 100 with no fill lies on an empty board, the shadows switch is off, and the user exports an SVG and then a PNG at x1 with the Background on
- **THEN** the rectangle of the SVG has no fill and keeps its stroke, and in the PNG the pixel at the centre of the rectangle is `#f2f2f2` and the pixel on its left edge is dark

#### Scenario: The capped radius is exported
- **WHEN** a rectangle of 40 by 20 holds the radius 32 and the user exports an SVG
- **THEN** the rectangle of the file has the corner radius 10, half of its smaller side

#### Scenario: The fill and the stroke chosen in the bar are exported
- **WHEN** the user gives a diamond the stroke Blue `#0470a5` and the fill Light red `#ffe2df` in the shape style bar and exports an SVG
- **THEN** the diamond of the file has the stroke `#0470a5` and the fill `#ffe2df`

### Requirement: The connectors are in the file

The system SHALL draw the connectors of the exported page (see `connectors`) in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): the line of each along its route (straight segments, or the cubic curve of a curve route), in its stroke color, its stroke width in document units and its dash style, with no fill, with the arrowheads it holds or the default ones (see "Each end of a connector takes an arrowhead" in `connectors`), in its place in the paint order of the board, in front of every unFIX element. A connector SHALL cast no shadow in the file, the shadows switch being on or off (see `shape-shadows`). The box of the export SHALL hold the whole route of every connector, the half of its stroke width and its arrowheads included, even where the route passes outside every other shape. The end handles of a selected connector SHALL NOT be exported.

#### Scenario: A connector is in the SVG at its stack position
- **WHEN** a page holds two Crew bars joined by a connector and a Post-it created after the connector, and the user exports an SVG
- **THEN** the file draws the line of the connector through the points of its route, with the stroke `#000000` and the width 2, and the open arrow at its end, after the two Crew bars and before the Post-it

#### Scenario: A connector casts no shadow in the file
- **WHEN** the shadows switch is on, a page holds two rectangles joined by a connector, and the user exports an SVG
- **THEN** the drawn group of each rectangle holds a body that refers to the shadow filter, and the drawn group of the connector refers to no filter

#### Scenario: The view box holds the route of a connector
- **WHEN** with the shadows switch off a page holds rectangles A at (100, 100) and B at (400, 300), both 160 by 100, joined by an elbow connector from the right anchor of A to the right anchor of B, and the user exports an SVG
- **THEN** the view box reaches at least 32 units to the right of the point (581, 350), the outer edge of the line at the right of the U

#### Scenario: The PNG shows a connector
- **WHEN** a page holds a connector with two free ends at (100, 100) and (300, 100) on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel at the middle of the line is dark and the pixel 10 document units above it is `#f2f2f2`

#### Scenario: A selected connector is exported without its handles
- **WHEN** a connector is selected and the user exports an SVG
- **THEN** the file holds the line of the connector and no handle

### Requirement: Every style of a connector is exported as drawn

The system SHALL export every style of a connector that the connector style bar of `connectors` sets, in an SVG file and in a PNG file, as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else" and "The connectors are in the file"): the line color, the dash pattern of the dashed and the dotted styles from the one constant of the stroke styles, with the round line ends of the dotted style, each arrowhead at its end with its shape, its direction and its size in multiples of the line width, filled or stroked in the line color and never dashed, and the route, the curve route being exported as the same cubic curve the board draws. Every length of a connector SHALL be in document units of the exported drawing, so that it is multiplied by the scale of a PNG like every other length, and SHALL NOT depend on the zoom of the board at the time of the export. The box of the export SHALL hold every arrowhead and the whole curve of a curve route, not only its ends.

#### Scenario: The line color and the dash of a connector are exported
- **WHEN** a page holds a connector with the line color Red and the dashed style, and the user exports an SVG
- **THEN** the line of the connector in the file has the stroke `#bf3a39` and the dash pattern `20 12`, and its open arrow has the stroke `#bf3a39` and no dash pattern

#### Scenario: The arrowheads of a connector are exported
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B, with a filled triangle at its start and a filled diamond at its end, and the user exports an SVG
- **THEN** the file draws a filled triangle with the vertices (260, 150), (270, 145) and (270, 155) and a filled diamond with the vertices (400, 150), (394, 145), (388, 150) and (394, 155), both filled `#000000`, in the coordinates of the document

#### Scenario: Each head is exported at each end
- **WHEN** the user gives a connector in turn each of the five heads at its start and at its end, and exports an SVG after each choice
- **THEN** each file draws at that end the head chosen, an open arrow as two strokes with no fill, a triangle, a circle and a diamond filled, and nothing for none

#### Scenario: Each path is exported
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B, and the user exports an SVG with the right angle, then the straight, then the curve path
- **THEN** the line of the first file passes through (260, 150), (320, 150), (320, 310), (380, 310), the second is the segment from (260, 150) to (380, 310), and the third is one cubic curve from (260, 150) to (380, 310) with the control points (360, 150) and (280, 310)

#### Scenario: The PNG shows an arrowhead
- **WHEN** a page holds a connector with two free ends at (100, 100) and (300, 100) with a filled triangle at its end, on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel at the document point (292, 103), inside the triangle and off the line, is dark, and the pixel at (292, 110) is `#f2f2f2`

#### Scenario: The view box holds the curve and the heads
- **WHEN** with the shadows switch off a page holds rectangles A at (100, 100) and B at (100, 300), both 160 by 100, joined by a curve connector from the right anchor of A to the right anchor of B, and the user exports an SVG
- **THEN** the view box reaches at least 32 units to the right of x 335, the farthest point of the curve

### Requirement: The label of a connector is exported with its cut

The system SHALL export the label of every connector of the exported page (see "The label of a connector sits on its line" in `connectors`) in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"), with the same technique as the text of every other shape: its letters as text and not as a path or a picture (see "The SVG file is self-contained"), in its font, its size, its formatting and its text color, horizontal, in its field centred on the point of the label, at its place in the paint order with its connector. The cut of the line behind the label (see "The line of a connector is cut behind its label" in `connectors`) SHALL be in the file: the line and the arrowheads SHALL NOT be drawn in the box of the field grown by 4 document units on each side, and what lies behind the connector — the background, the grid or the shapes behind — SHALL show through there; the cut SHALL be described in the file itself, with no reference outside it, and SHALL NOT be a filled rectangle drawn over the line. The box of the export SHALL hold the field of every label, even where it lies outside every other shape. A connector with no label SHALL be exported whole, with no cut. A bundled font a label holds SHALL be embedded as every other used font (see "The bundled fonts used are embedded").

#### Scenario: The label is in the SVG as text
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by a connector from the right anchor of A to the left anchor of B that carries the label "Yes", and the user exports an SVG
- **THEN** the file holds the characters "Yes" as text in the drawn group of the connector, in a field centred on (330, 150), drawn `#000000` at the font size 14

#### Scenario: The cut is in the SVG
- **WHEN** the same connector carrying the label "Yes" is exported as an SVG
- **THEN** the line and the open arrow of the connector in the file are drawn through a cut defined in the same file, whose hole is the box of the field of the label grown by 4 document units on each side, and the drawn group of the connector holds no filled rectangle over its line

#### Scenario: The PNG shows the label and the cut
- **WHEN** a straight connector with two free ends at (100, 100) and (300, 100) carries the label "Yes" on an empty board with the shadows switch off, and the user exports a PNG at x2 with the Background on
- **THEN** in the decoded image the pixel on the line 2 document units to the left of the field of the label is `#f2f2f2`, the pixel on the line 20 document units to the left of the field is dark, and the field holds dark pixels of the letters

#### Scenario: The view box holds the label
- **WHEN** with the shadows switch off a page holds only a straight connector with two free ends at (100, 100) and (300, 100) that carries a label of three lines, and the user exports an SVG
- **THEN** the view box reaches 32 units above the top edge of the field of the label and 32 units below its bottom edge

#### Scenario: A connector with no label is exported whole
- **WHEN** a page holds a connector that carries no label and the user exports an SVG
- **THEN** the line of the connector in the file is drawn with no cut

### Requirement: The marks of a text are exported as drawn

The system SHALL draw the strikethrough and the links of every text (see "Strikethrough" and "Links" in `rich-text`) in an SVG file and in a PNG file as the board draws them, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"): a struck text with a line through its letters in the color of the text, and the text of a link underlined and in `#0470a5`, each with the other marks of the text, the same font size and the same line breaks as on the board. The letters SHALL stay text and the lines SHALL be drawn by the file itself (see "The SVG file is self-contained"). The file SHALL hold no address of a link: the text of a link is kept and its address is not, so that the file holds no reference to the outside. A mark held by a text of any kind SHALL be exported, the label of a connector included.

#### Scenario: The SVG draws the line through
- **WHEN** a Post-it holds `~~Alpha~~ beta` and the user exports an SVG
- **THEN** the file holds the characters "Alpha" and "beta" as text of the Post-it, "Alpha" in an element that the file itself draws with a line through it, and "beta" with no line through it

#### Scenario: The SVG draws a link as underlined blue text without its address
- **WHEN** a Post-it holds `[unFIX](https://unfix.com)` and the user exports an SVG
- **THEN** the file holds the characters "unFIX" in an element that the file itself draws underlined and `#0470a5`, and the file holds no `https:` address and no `unfix.com`

#### Scenario: The PNG draws the line through
- **WHEN** with the shadows switch off a free text holds `~~Alpha     Beta~~` and the user exports a PNG at x2 with the Background on, and then does the same with the free text holding `Alpha     Beta`
- **THEN** in the first image the columns of the gap between "Alpha" and "Beta" hold dark pixels on one row at the height of the letters, and in the second image they hold none

#### Scenario: The PNG draws a link underlined and blue
- **WHEN** with the shadows switch off a free text holds `[unFIX](https://unfix.com)` and the user exports a PNG at x2 with the Background on
- **THEN** the box of the text in the decoded image holds pixels of `#0470a5` within 8 of each channel, among them a row of such pixels under the letters as wide as the word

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

### Requirement: A PDF holds the pages of its scope, drawn as the SVG export draws them

The system SHALL export, when the user confirms the dialog with the format PDF, one PDF file whose pages are the pages of the Scope: one page for Whole drawing, for Selection and for Frame, and one page per slide for Presentation (see "The Presentation scope gives one page per slide"). Each page SHALL be drawn from the SVG that an SVG export of the same scope with the same Background and Grid gives (see "The file holds the whole drawing and nothing else", "The Selection scope exports the selected elements" and "The Frame scope exports the rectangle of a frame, clipped at its edge"), through the one drawing path of the board and with no drawing of its own: the shapes in the paint order of the board, their shadows while the shadows switch is on, the connectors with their heads and labels, the texts in their fonts with their marks, the images, the cards and the legend, and nothing of the interface. No frame and no name of a frame SHALL be drawn. The texts of the drawing SHALL stay text in the PDF, in the bundled fonts the SVG embeds, so that a viewer finds and copies them. With the Background on, the page SHALL be filled with the color of the board (`#f2f2f2`, V1 in `unfix/02-lire-le-schema.md`) under every shape; with the Background off, nothing SHALL be drawn under the shapes. The page SHALL build the SVG of every page before it gives anything to the host, and SHALL give the host the pages, each with its size (see "The pages of a PDF have the size of their scope"), and the suggested name in one call (see `desktop-shell`, "A PDF is printed by the shell from the pages the page built"). The file SHALL be a PDF file: it SHALL begin with `%PDF-`, end with the `%%EOF` marker (followed at most by an end of line), and hold one page per page of the Scope, in order. The Export dialog SHALL stay open, with its controls disabled, while the file is built, printed and written, and SHALL close when the host has written it, when the user has canceled the native save dialog, or when the export failed, a failure being reported by the alert of every export (see "The suggested name of an export follows the document"). A PDF export SHALL change nothing in the document, the current page, the selection, the camera or the modified state, SHALL add no undo step and SHALL keep the redo steps (see "An export is not an undo step").

#### Scenario: Desktop: a PDF of the whole drawing has one page
- **WHEN** in the desktop app a page holds a Crew bar and a Post-it holding "Alpha", and the user chooses PDF and exports the whole drawing
- **THEN** the file written begins with `%PDF-`, ends with `%%EOF`, holds exactly one page, and the text of that page holds "Alpha"

#### Scenario: Desktop: a PDF of the selection holds the selection only
- **WHEN** in the desktop app a page holds a Post-it holding "Alpha" and a Post-it holding "Beta", the user selects the first, chooses PDF and the Scope Selection, and exports
- **THEN** the file holds one page whose text holds "Alpha" and not "Beta"

#### Scenario: Desktop: a PDF of a frame holds the frame only
- **WHEN** in the desktop app a page holds a frame "Intro" of 1280 by 720 at (0, 0) with a Post-it holding "Inside" in it and a Post-it holding "Away" at (3000, 3000), and the user chooses PDF and the Scope Frame and exports
- **THEN** the file holds one page whose text holds "Inside" and holds neither "Away" nor "Intro"

#### Scenario: Desktop: the text of the drawing is searchable in the PDF
- **WHEN** in the desktop app a Post-it holds "Alpha" in the font Lora and a free text holds "Beta" in the default font, and the user exports the whole drawing as a PDF
- **THEN** the text extracted from the page of the file holds "Alpha" and "Beta", and the file embeds a font whose name holds "Lora"

#### Scenario: Desktop: the background fills the page with the color of the board
- **WHEN** in the desktop app the user exports the whole drawing as a PDF with the Background on, and again with the Background off
- **THEN** the drawing of the first page sets the fill color `#f2f2f2` (0.949 on each channel, within 0.005) before it draws the Crew bar, and the drawing of the second page never sets that fill color

#### Scenario: Desktop: a canceled save dialog writes no PDF
- **WHEN** in the desktop app the user confirms the Export dialog with the format PDF and cancels the native save dialog
- **THEN** no file is written, the Export dialog is closed, no alert is shown, and the document, its history and its modified state are as they were

#### Scenario: Desktop: a PDF export is not an undo step
- **WHEN** in the desktop app the user creates a Crew bar, selects it, exports the whole drawing as a PDF, and presses undo once
- **THEN** the Crew bar was still selected and the camera unchanged after the export, the undo removes the Crew bar, and a second undo has nothing to undo

### Requirement: The pages of a PDF have the size of their scope

The system SHALL give each page of a PDF a size in points (1/72 inch) that follows its scope. The page of a frame, in the Scope Frame and for every slide of the Scope Presentation, SHALL be 960 by 540 points when the frame ratio of the document is 16:9 and 960 by 720 points when it is 4:3 (see `frames`), and the rectangle of the frame SHALL fill the page exactly, the drawing scaled with it, so that every slide of a document has one page size whatever the size of its frame. The page of the Whole drawing and of the Selection SHALL take the box of the export (the box of the SVG of that scope, its margin of 32 units included), at 0.75 point per document unit, one document unit being one CSS pixel; when its larger side would pass 14 400 points (200 inches, the largest page size that every PDF viewer opens) the page and its drawing SHALL be scaled down together, the ratio kept, so that the larger side is 14 400 points. A size read in the file SHALL be the expected one to within one point. The drawing SHALL stay vector at every size: no page is a picture.

#### Scenario: Desktop: a frame of a 16:9 document gives a page of 960 by 540 points
- **WHEN** in the desktop app a document whose frame ratio is 16:9 holds a frame of 640 by 360 with a Post-it in it, and the user exports the frame as a PDF
- **THEN** the page of the file is 960 by 540 points, within one point

#### Scenario: Desktop: a frame of a 4:3 document gives a page of 960 by 720 points
- **WHEN** in the desktop app the user applies the frame ratio 4:3 in the Properties dialog, creates a frame with a Post-it in it, and exports the frame as a PDF
- **THEN** the page of the file is 960 by 720 points, within one point

#### Scenario: Desktop: the whole drawing gives a page of its box
- **WHEN** in the desktop app, with the shadows switch off, a page holds one Crew bar at (100, 200) of size 300 by 44, and the user exports the whole drawing as a PDF
- **THEN** the page of the file is 273 by 81 points, within one point (the box of 364 by 108 units)

#### Scenario: Desktop: a very large drawing is scaled down to the largest page
- **WHEN** in the desktop app, with the shadows switch off, a page holds a Post-it holding "West" at (0, 0) and a Post-it holding "East" at (39 800, 0), and the user exports the whole drawing as a PDF
- **THEN** the page of the file is 14 400 points wide and its height is the height of the export box multiplied by 14 400 divided by the width of the box, each within one point, and the text of the page holds "West" and "East"

### Requirement: The Presentation scope gives one page per slide

The system SHALL export, when the user confirms the dialog with the format PDF and the Scope Presentation, one PDF file with one page per slide of the presentation, in the order of the sequence (see `presentation`), across every page of the document, whatever page is current. The page of a slide SHALL be what a PDF of the Scope Frame of its frame gives, read on the page that holds the frame: the shapes of that page whose drawn extent meets the rectangle of the frame, clipped at its edge, no frame and no name of a frame, with the Background and the Grid of the dialog. A slide whose frame meets no shape SHALL give a page that holds only the background and the grid that the dialog chose, so that the file always has one page per slide. The file SHALL be built from the state of the document when the user confirms. Reading the slides of the other pages SHALL leave the same page current, with the selection and the camera it had, SHALL show no other page on the board or in the page control, and SHALL change nothing in the document, the history or the modified state.

#### Scenario: Desktop: three slides across two pages give three pages in the order of the sequence
- **WHEN** in the desktop app the first page holds the frames "A" and "B", created in that order, with the Post-its "One" in "A" and "Two" in "B", the second page holds the frame "C" with the Post-it "Three", the first page is current, and the user chooses PDF and the Scope Presentation and exports
- **THEN** the file holds three pages of 960 by 540 points, whose texts hold "One", "Two" and "Three" in that order, each page holding the text of its own slide only

#### Scenario: Desktop: an empty slide gives an empty page
- **WHEN** in the desktop app a page holds the frame "A" with the Post-it "One" and the frame "B" with nothing in it, and the user exports the presentation as a PDF
- **THEN** the file holds two pages, the first holds "One" and the second holds no text

#### Scenario: Desktop: exporting the presentation changes nothing
- **WHEN** in the desktop app a document of two pages holds a frame on each, the second page is current with a Crew bar selected and a zoomed camera, and the user exports the presentation as a PDF
- **THEN** the second page is still current, the page control shows its name, the Crew bar is still selected, the camera is as it was, and the document, the history and the modified state are as they were

### Requirement: The PDF file is named after the document, the frame or the presentation

The system SHALL suggest, for a PDF, the base name of the document (the rule of "The suggested name of an export follows the document": the title, else the saved or opened file name without its last extension, else `TimeToUnfix`, cleaned, trimmed and cut to 120 characters) followed by the extension `.pdf`, for the Whole drawing and the Selection; the base name, a hyphen, the name of the frame cleaned as for an SVG of a frame (see "The file of a frame is named after the document and the frame") and `.pdf` for the Scope Frame, the base name alone when the cleaned name of the frame is empty; and the base name followed by `-presentation.pdf` for the Scope Presentation, the word `presentation` being the same in every language of the interface. The host SHALL receive the name as for every single file export: in the desktop app the native save dialog proposes it (see `desktop-shell`).

#### Scenario: Desktop: the PDF of the whole drawing is named after the document
- **WHEN** in the desktop app the title of the document is "Plan" and the user exports the whole drawing as a PDF
- **THEN** the native save dialog proposes the name `Plan.pdf`

#### Scenario: Desktop: the PDF of a frame is named after the document and the frame
- **WHEN** in the desktop app the title of the document is "Plan" and the user exports the frame `Q1/Q2: plan?` as a PDF
- **THEN** the native save dialog proposes the name `Plan-Q1-Q2- plan-.pdf`

#### Scenario: Desktop: the PDF of the presentation is named after the document
- **WHEN** in the desktop app a document titled "Plan" and then a French document that has no title and was never saved hold a frame, and the user exports the presentation of each as a PDF
- **THEN** the native save dialog proposes `Plan-presentation.pdf` the first time and `TimeToUnfix-presentation.pdf` the second time

### Requirement: The PDF format needs the desktop application

The system SHALL offer the PDF format only where the host can write a PDF, which the desktop app does. In the web build, a test bench that cannot print a PDF, the PDF radio button SHALL be shown, after PNG, disabled, with a tooltip shown on hover that says that the PDF export needs the desktop application, in the language of the interface ("PDF export needs the desktop application." in English, « L'export PDF nécessite l'application de bureau. » in French, see `i18n`); the Presentation radio button SHALL then stay disabled. The other formats and scopes SHALL work in the web build as before. In the desktop app the PDF radio button SHALL be enabled and SHALL show no such tooltip.

#### Scenario: Web: the PDF format is disabled with a tooltip
- **WHEN** in the web build a page holds a Crew bar and a frame, and the user opens the Export dialog and moves the pointer over the PDF option
- **THEN** the PDF radio button is disabled and not checked, a tooltip says "PDF export needs the desktop application.", the Presentation radio button is disabled, and SVG is still chosen

#### Scenario: Web: the tooltip of the PDF format follows the language
- **WHEN** in the web build a document whose language is French is open and the user opens the Export dialog and moves the pointer over the PDF option
- **THEN** the tooltip says « L'export PDF nécessite l'application de bureau. »

#### Scenario: Desktop: the PDF format is enabled
- **WHEN** in the desktop app a page holds a Crew bar and the user opens the Export dialog
- **THEN** the PDF radio button is enabled, and choosing it checks it

### Requirement: The Export button and its shortcut open the Export dialog from any page

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. The button SHALL be enabled while any page of the document holds a shape other than frames (see `pages` and `frames`), the current page or another one, so that the dialog opened from an empty page can export the other pages (see "The Export dialog opened on an empty page exports the other pages"). When no page of the document holds a shape other than frames the button SHALL be disabled, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing. The button SHALL follow the document at once after every change of it, a creation, a deletion, a page deleted or duplicated, an undo and a redo included; a switch of page SHALL NOT change it, as a switch changes no page. The export of the selection and of a frame are chosen in the dialog by its Scope (see "The Selection scope exports the selected elements" and "The Frame scope exports the rectangle of a frame, clipped at its edge"), and the selection bar of a frame opens the dialog on that frame (see `frames`). A PDF file is offered by the format of the dialog, for these three scopes and for the presentation (see "A PDF holds the pages of its scope, drawn as the SVG export draws them"); the rule of the disabled button is the same for every format, a PDF of the presentation included: while no page holds a shape other than frames, nothing is exported, whatever the format.

#### Scenario: The Export button sits between Properties and Help and opens the dialog
- **WHEN** the board holds a Crew bar and the user presses the Export button
- **THEN** the Export dialog opens, the Export button is the button immediately to the right of Properties and the one immediately to the left of Help, and nothing in the document has changed

#### Scenario: The shortcut opens the dialog
- **WHEN** the board holds a Crew bar and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the Export dialog opens, and the browser shows no dialog of its own

#### Scenario: An empty document disables the button
- **WHEN** the board holds no shape
- **THEN** the Export button is disabled and its tooltip says that there is nothing to export, and pressing the shortcut opens no dialog

#### Scenario: The button is enabled with the first shape
- **WHEN** the board is empty and the user creates one shape
- **THEN** the Export button is enabled, and it is disabled again after the user undoes the creation

#### Scenario: An empty page keeps the button enabled
- **WHEN** the first page holds a Crew bar, and the user creates a second page, which is empty and current, and presses the shortcut
- **THEN** the Export button is enabled while the second page is current, its tooltip does not say that there is nothing to export, and the shortcut opens the Export dialog on the second page

#### Scenario: Every page empty disables the button
- **WHEN** a document holds two pages, the first with two frames and no other shape and the second with no shape, the second is current, and the user switches to the first page
- **THEN** the Export button is disabled with the tooltip that says there is nothing to export on each page, and the shortcut opens no dialog on either page

#### Scenario: Deleting the last page that holds a shape disables the button
- **WHEN** a document holds the pages "A" with a Crew bar and "B" with no shape, "B" is current, and the user deletes "A", presses undo and then presses redo
- **THEN** the Export button is enabled before the deletion, disabled after it, enabled after the undo, and disabled again after the redo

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

### Requirement: The Export dialog opened on an empty page exports the other pages

The system SHALL open the Export dialog on a page that holds no shape other than frames (see `pages` and `frames`), while another page of the document holds one, as it opens on any page: with the same controls, the same initial values and the same rules for each control. While the Scope is Whole drawing and the All pages checkbox is unchecked, in every format, the PDF included, the export would give no file, as an empty drawing has nothing to export: the dialog SHALL then show a message, in the language of the interface, with the text that the Export button shows when there is nothing to export ("Nothing to export" in English, « Rien à exporter » in French, see `i18n`), SHALL disable its Export button, so that pressing it gives no file to the host, and SHALL show no size of a PNG, as the displayed page has no file. The message SHALL go and the Export button of the dialog SHALL be enabled as soon as the choices give a file, and the message SHALL come back as soon as they give none again. The choices that give a file from such a page are: the All pages checkbox checked, which exports every page that holds a shape other than a frame (see "The All pages checkbox exports every page, one file each"); the Scope Presentation of a PDF, while the document holds a slide, which exports every slide (see "The Presentation scope gives one page per slide"); and the Scope Frame, while the current page holds a frame, which exports the rectangle of the chosen frame as "The Frame scope exports the rectangle of a frame, clipped at its edge" says, the background and the grid of the dialog alone when the frame meets no shape, as an empty slide gives an empty page. The Selection scope keeps its rule: it stays disabled while the selection holds no shape other than frames, which is always so on such a page. The size shown for a PNG of the Scope Frame SHALL be the size of the chosen frame, as on any page. A confirm that gives no file SHALL record nothing; a confirm that writes the files SHALL record the choices of the dialog as every export does (see "The choices of the dialog are kept in the document"). An export from such a page SHALL change nothing in the document, SHALL leave the same page current, with the selection and the camera it had, SHALL add no undo step, SHALL keep the redo steps, and SHALL NOT mark the document as modified (see "An export is not an undo step").

#### Scenario: The dialog opens on an empty page and says there is nothing to export
- **WHEN** a document holds the pages "A" with a Crew bar and "B" with no shape, "B" is current, and the user presses the Export button, presses the Export button of the dialog, and then chooses PNG
- **THEN** the Export dialog is open with the Scope Whole drawing and the All pages checkbox unchecked and enabled, it shows the message "Nothing to export", its Export button is disabled, no file is given to the host, the dialog stays open, and no size is shown after PNG is chosen

#### Scenario: All pages from an empty page gives the files of the other pages
- **WHEN** a document titled "Plan" holds the pages "A" with a Governance Crew, "B" with no shape and "C" with a Market Forum, "B" is current, and the user opens the Export dialog, checks All pages and exports an SVG
- **THEN** the message is gone and the Export button of the dialog is enabled once the checkbox is checked, the host receives `Plan-A.svg` and `Plan-C.svg`, in that order, the first draws the Governance Crew and the second the Market Forum, and "B" is still current, with the page control showing its name

#### Scenario: All pages as PNG from an empty page
- **WHEN** a document titled "Plan" holds the pages "A" and "B", each with a Crew bar, and the page "C" with no shape, "C" is current, and the user opens the Export dialog, checks All pages, chooses PNG and the scale x2, and exports
- **THEN** the host receives `Plan-A.png` and `Plan-B.png`, in that order, each begins with the eight bytes of the PNG signature and is twice the size in pixels of the box of its page

#### Scenario: Unchecking All pages brings the message back
- **WHEN** a document holds the pages "A" with a Crew bar and "B" with no shape, "B" is current, and the user opens the Export dialog, checks All pages and unchecks it
- **THEN** the message is gone and the Export button of the dialog is enabled while the checkbox is checked, and the message "Nothing to export" is back and the Export button of the dialog is disabled after it is unchecked

#### Scenario: A page of frames only exports one of its frames
- **WHEN** a document titled "Plan" holds the page "A" with a Crew bar and the page "B" with a frame "Intro" of 1280 by 720 at (0, 0) and no other shape, "B" is current, and the user opens the Export dialog, sees the message, chooses the Scope Frame and exports an SVG
- **THEN** the message is gone and the Export button of the dialog is enabled once Frame is chosen, the host receives one file, `Plan-Intro.svg`, whose view box is 0 0 1280 720 and which draws no shape, no dashed rectangle and no text "Intro"

#### Scenario: The empty page message follows the language
- **WHEN** a document whose language is French holds a page with a Crew bar and a current page with no shape, and the user presses the Export button
- **THEN** the dialog shows the message « Rien à exporter », and the same document in English shows "Nothing to export"

#### Scenario: Exporting from an empty page is not an undo step
- **WHEN** the user creates a Crew bar on the first page, creates a second page, which is empty and current, exports all pages as an SVG, and presses undo once and then once more
- **THEN** the first undo removes the second page and leaves the first page current with its Crew bar, the second undo removes the Crew bar, and the history held no step for the export

#### Scenario: Desktop: a PDF of the empty page exports nothing
- **WHEN** in the desktop app a document holds the pages "A" with a Crew bar and "B" with no shape, "B" is current, and the user opens the Export dialog and chooses PDF
- **THEN** the All pages checkbox is unchecked and disabled, the Presentation radio button is disabled, the dialog shows the message "Nothing to export", and its Export button is disabled

#### Scenario: Desktop: the presentation is exported from an empty page
- **WHEN** in the desktop app the first page holds the frames "A" and "B", created in that order, with the Post-its "One" in "A" and "Two" in "B", the second page holds no shape and is current, and the user opens the Export dialog, chooses PDF and the Scope Presentation, and exports
- **THEN** the message is gone and the Export button of the dialog is enabled once Presentation is chosen, the file written holds two pages of 960 by 540 points whose texts hold "One" and "Two" in that order, and the second page is still current

### Requirement: The Background of a file is the background color of its page

The system SHALL take, for the Background of an exported file, the background color of the page that the exported shapes belong to (see "Each page has a background color" in `pages`), wherever this specification says that the Background fills the file with the color of the board: the color of the board is the background color of that page, `#f2f2f2` for a page with the default background. With the Background on: the rectangle of the background of an SVG SHALL be filled with that color; the pixels of a PNG where no shape is drawn SHALL be of that color and opaque; a page of a PDF SHALL be filled with that color under every shape. The page of the color SHALL be: the current page for the Scopes Whole drawing, Selection and Frame; each page for its own file in an export of all pages (see "The All pages checkbox exports every page, one file each"); and, in a PDF of the Scope Presentation, the page that holds the frame of each slide, so that each page of the PDF has the color of the page of its slide. With the Background off, the file SHALL hold no background whatever the color of the page: an SVG holds no rectangle of the background and a PNG is transparent where no shape is drawn, as before this change. The dots of the Grid of a file SHALL have the color that the background color of that page gives the dots of the board (see "The color of the dots follows the background of the page" in `grid-snap`), whether the Background is on or off, so that the file draws the dots of the board. A document whose pages all have the default background SHALL give files identical to those given before this change. The choices of the dialog, their record in the document and the size of a PNG SHALL NOT change.

#### Scenario: An SVG is filled with the color of its page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is on, and the user exports an SVG
- **THEN** the first drawn element of the file is a rectangle filled with `#d6edfe` over the whole view box

#### Scenario: A PNG is filled with the color of its page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is on, and the user exports a PNG at x1
- **THEN** the pixel at the top left corner of the decoded image is `#d6edfe` and opaque

#### Scenario: A transparent export ignores the color of the page
- **WHEN** the current page has the background `#d6edfe` and holds a Crew bar, the Background toggle is off, and the user exports an SVG and then a PNG
- **THEN** the SVG holds no rectangle over the whole view box and no `#d6edfe`, and the pixel at the top left corner of the PNG has an alpha of 0

#### Scenario: The grid of a file follows the color of its page
- **WHEN** the current page has the background `#000000` and holds a Crew bar, the Background and the Grid toggles are on, and the user exports an SVG
- **THEN** the background rectangle is filled with `#000000` and the dot of the grid pattern of the file is filled with `#2f2f2f`

#### Scenario: Every page of an export of all pages has its own color
- **WHEN** the first page has the background `#ffe2df` and holds a Crew bar, the second page has the default background and holds a Post-it, and the user exports all pages as SVG with the Background on
- **THEN** the file of the first page has a background rectangle filled with `#ffe2df` and the file of the second page one filled with `#f2f2f2`

#### Scenario: A frame export takes the color of its page
- **WHEN** the current page has the background `#ece5fe` and holds a frame of 1280 by 720 with one Post-it in its middle, and the user exports the frame as a PNG at x1 with the Background on
- **THEN** the pixel at the top left corner of the image is `#ece5fe` and opaque

#### Scenario: Desktop: a PDF is filled with the color of its page
- **WHEN** in the desktop app the current page has the background `#d6edfe` and holds a Crew bar, and the user exports the whole drawing as a PDF with the Background on
- **THEN** the drawing of the page of the PDF sets the fill color `#d6edfe` (0.839, 0.929 and 0.996, within 0.005) before it draws the Crew bar, and never sets the fill color `#f2f2f2`

#### Scenario: Desktop: each slide of the presentation PDF takes the color of its page
- **WHEN** in the desktop app the first page has the background `#ffe2df` and holds the frame "A" with a Post-it in it, the second page has the default background and holds the frame "B" with a Post-it in it, the sequence is "B", "A", and the user exports the presentation as a PDF with the Background on
- **THEN** the drawing of the first page of the PDF sets the fill color `#f2f2f2` (0.949 on each channel, within 0.005) and the drawing of the second page sets the fill color `#ffe2df` (1.0, 0.886 and 0.875, within 0.005), each before its Post-it

### Requirement: A turned picture is drawn turned in a PNG

The system SHALL draw, in a PNG file, the picture of an image or of a card that carries an angle (see "An image and a card turn like a note" in `rotation`) as the board and the SVG export draw it: turned by its angle about the centre of the shape, at its own size and with its own ratio, at its place, the picture of a card in the top of the frame of the card with the banner strip under it in that frame (see `unfix-cards`), at every scale of the dialog. The picture SHALL NOT be drawn upright, and SHALL NOT be stretched into the axis-aligned box of its turned outline. While the shadows switch is on, the shadow of a turned picture SHALL fall 4 units to the right and 4 units down, as on the board and in the SVG export, whatever the angle: the body that casts it turns with the shape, its offset does not (see "The shadow keeps its direction when the element turns" in `shape-shadows`). Every PNG file SHALL follow this rule: the PNG of the Scopes Whole drawing, Selection and Frame, and each file of an export of all pages. The box of the export SHALL hold the turned outline and its shadow (see "The box of the export follows the turned outline" in `rotation`), so that no part of a turned picture or of its shadow is cut, but by the edge of the frame in a Frame export. The picture of an image or a card whose angle is 0 SHALL be drawn exactly as before this change. The SVG and the PDF export, the size of a PNG, the choices of the dialog and the document SHALL NOT change.

#### Scenario: A picture turned by 30 degrees is drawn turned and whole
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 whose picture is entirely red, centred at (500, 400) and turned by 30 degrees, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixel at the centre of the image is red, the pixel 6 units inside each of the four corners of its turned outline, towards its centre, is red, the pixel 6 units inside each of the four corners of the box of its turned outline, towards its centre, is `#f2f2f2`, and every pixel of the outer rows and columns of the image is `#f2f2f2`

#### Scenario: A picture turned by 90 degrees keeps its ratio
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 whose picture has a red left half and a blue right half, centred at (500, 400) and turned by 90 degrees, and the user exports a PNG at x1 and then at x2 with the Background on
- **THEN** in each decoded image, measured in document units at the scale of the file, the pixel 50 units above and 25 units right of the centre of the image is red, the pixel 50 units below and 25 units left of its centre is blue, the pixels 95 units above and 95 units below its centre are not `#f2f2f2`, the pixels 40 units left and 40 units right of its centre are not `#f2f2f2`, and the pixels 60 units left and 60 units right of its centre are `#f2f2f2`

#### Scenario: The shadow of a turned picture falls down and to the right
- **WHEN** the shadows switch is on, the document holds two images of 200 by 100 whose pictures are entirely red, lying apart, one turned by 30 degrees and one by 180 degrees, and the user exports a PNG at x1 with the Background on
- **THEN** in the decoded image, for each image, the pixel 6 units right of the middle of the side of its turned outline that faces right is darker than the pixel 6 units left of the middle of the side that faces left, the pixel 6 units below the middle of the side that faces down is darker than the pixel 6 units above the middle of the side that faces up, and, for the image turned by 30 degrees, the pixel 6 units inside each corner of the box of its turned outline, towards its centre, is `#f2f2f2`

#### Scenario: A turned card is drawn turned in a PNG
- **WHEN** the shadows switch is off, the user adds a card on an empty board, turns it by 90 degrees with its rotation handle, and exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixels 5 units inside the middles of the top, the bottom and the right sides of the turned outline of the card are not `#f2f2f2`, as the picture reaches these three sides once turned

#### Scenario: An unturned image is drawn as before
- **WHEN** the shadows switch is off, the document holds only an image of 200 by 100 with the angle 0 whose picture has a red left half and a blue right half, and the user exports a PNG at x1 and then at x2 with the Background on
- **THEN** in each decoded image, every pixel more than 1 unit inside the left half of the image is red, every pixel more than 1 unit inside its right half is blue, and every pixel more than 1 unit outside the image is `#f2f2f2`

#### Scenario: An unturned card is drawn as before
- **WHEN** the shadows switch is off, the user adds a card on an empty board without turning it, and exports a PNG at x1 with the Background on
- **THEN** in the decoded image the pixels 5 units inside the middles of the top, the left and the right sides of the picture of the card are not `#f2f2f2`, the pixels 5 units outside them are `#f2f2f2`, and the pixels under the picture, at the place of the strip, are the color of the strip

#### Scenario: The PNG of a frame draws a turned picture turned
- **WHEN** the shadows switch is off, a page holds a frame of 1280 by 720 at (0, 0) and, inside it, an image of 200 by 100 whose picture has a red left half and a blue right half, centred at (640, 360) and turned by 90 degrees, and the user exports the frame as a PNG at x1 with the Background on
- **THEN** in the decoded image, measured from the point (640, 360), the pixel 50 units above and 25 units right is red, the pixel 50 units below and 25 units left is blue, and the pixels 60 units left and 60 units right are `#f2f2f2`

#### Scenario: The PNG of a selection draws a turned picture turned
- **WHEN** the shadows switch is off, a page holds a Crew bar and, apart from it, an image of 200 by 100 whose picture has a red left half and a blue right half, turned by 90 degrees, only the image is selected, and the user exports the selection as a PNG at x1 with the Background on
- **THEN** the decoded image is 164 by 264 pixels (the turned outline of 100 by 200 plus 32 units on each side), and, measured from its centre, the pixel 50 units above and 25 units right is red and the pixel 50 units below and 25 units left is blue

#### Scenario: Every file of all pages draws a turned picture turned
- **WHEN** the shadows switch is off, a document titled "Plan" holds the page "A" with a Crew bar and the page "B" with only an image of 200 by 100 whose picture has a red left half and a blue right half, turned by 90 degrees, and the user exports all pages as PNG at x1 with the Background on
- **THEN** the host receives `Plan-A.png` and `Plan-B.png`, and in the decoded `Plan-B.png`, measured from the centre of the image, the pixel 50 units above and 25 units right is red and the pixel 50 units below and 25 units left is blue

### Requirement: An imposed text size is exported as drawn

The system SHALL draw every text of an element that holds an imposed text size (see `text-style`) in an SVG, a PNG and a PDF file at that size, with the same line breaks as on the board, through the one drawing path of the board (see "The file holds the whole drawing and nothing else"). A text drawn beyond its box on the board (see "An imposed text size is fixed and never fitted" in `text-style`) SHALL be drawn beyond its box in the file too, **never clipped by its box or by its shape**; the box of the file SHALL be computed as before, from the elements, and the Frame scope SHALL still cut the drawing at the edge of the frame (see "The Frame scope exports the rectangle of a frame, clipped at its edge"). An element with no size SHALL be exported as before.

#### Scenario: A Crew label at 30 overflows its box in the SVG export
- **WHEN** a Value Stream Crew of 452 by 44 holds the label "Payments and invoicing" at the size 30, and the user exports the page as SVG
- **THEN** the label is drawn at 30 in the file, with the same line breaks as on the board, and the text below the bottom edge of the Crew is in the file and not clipped

#### Scenario: A Post-it at an imposed size is exported at that size
- **WHEN** a Post-it holding "Plan" has the size 24 and the user exports the page as PNG at the scale 1
- **THEN** "Plan" is drawn in the PNG with the same height of letters as on the board at 100 % zoom

#### Scenario: A document with no size exports as before
- **WHEN** a document with no imposed size is exported as SVG
- **THEN** every text of the file has the font size it had before this change

### Requirement: A render gives the files of the Export dialog

The system SHALL build the files of a render (see `agent-cli`, "Render draws the target into its output") in the page, with the same building as the Export dialog and no drawing of its own: a page as the Scope Whole drawing of that page, a frame as the Scope Frame, the elements named as the Scope Selection of those elements, and the presentation as the Scope Presentation, with the same format, scale, Background and Grid. A render SHALL change nothing in the document and SHALL record no choice.

#### Scenario: Desktop: a rendered SVG is the SVG of the Export dialog
- **WHEN** a file holding a Base, a Governance Crew and a Post-it holding "Alpha" in the font Lora is opened in the desktop app and exported as an SVG of the whole drawing with the Background on and the Grid off, and the same file is rendered by `ttufx render` with `--page 1 --format svg`
- **THEN** the two files are byte for byte identical

#### Scenario: Desktop: a rendered PNG has the size and the pixels of the Export dialog
- **WHEN** the same file is exported from the desktop app as a PNG at x2 and rendered with `--page 1 --scale 2`
- **THEN** the two images have the same width and height, and the pixels at the middle of the right end of the Governance Crew, inside the text of the Post-it and at the top left corner are the same in both

#### Scenario: Desktop: a rendered frame is the frame of the Export dialog
- **WHEN** a file whose page holds a frame "Intro" with a Post-it in it and a Crew bar across its edge is exported from the desktop app with the Scope Frame as an SVG, and rendered with `--frame Intro --format svg`
- **THEN** the two files are byte for byte identical

### Requirement: The presentation of a render in PNG or SVG gives one file per slide

The system SHALL give, for the presentation of a render in PNG or SVG, one file per slide in the order of the sequence (see `presentation`), across every page, each the file that the Scope Frame of the frame of that slide gives with the same choices: its rectangle, clipped at its edge, no frame and no name of a frame, a slide that meets no shape giving the background and the grid alone.

#### Scenario: Desktop: each slide file is the file of its frame
- **WHEN** a file whose first page holds the frames "A" with the Post-it "One" and "B" with nothing in it, and whose second page holds the frame "C" with the Post-it "Three", is rendered with `--presentation --format svg --out slides`
- **THEN** `slide-01.svg` holds "One", `slide-02.svg` holds no text, `slide-03.svg` holds "Three", and each is byte for byte the SVG that the Scope Frame of its frame gives in the desktop app

### Requirement: A participant who joined by a link never exports

A page joined to an online board with a guest link or a reader link SHALL NOT export: the Export button SHALL be disabled and the Export shortcut SHALL open no dialog, as for any guest or reader (spec `online-client`, "Guests and readers cannot export"). The page holds only the shared pages (spec `sharing`), so no other page could be exported anyway.

#### Scenario: A guest of a link cannot export
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Export shortcut
- **THEN** the Export button of the guest page is disabled and no Export dialog opens

#### Scenario: A reader of a link cannot export
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who opened its reader link
- **WHEN** the reader page shows the Post-it and its user presses the Export shortcut
- **THEN** the Export button of the reader page is disabled and no Export dialog opens

### Requirement: A participant who joined by a link never saves the board as a file

A page joined to an online board with a guest link or a reader link SHALL NOT give the board as a `.ttufx` file either (spec `document-file`, "Saving an online board is reserved to its owners"), and the server SHALL give the document of a board to no link token (spec `documents-page`, "An owner downloads a board as a .ttufx file from the documents page"): the rule of the image export covers the board file too.

#### Scenario: A guest of a link gets neither an export nor a file
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Export shortcut, then the Save shortcut
- **THEN** no Export dialog opens and no file is downloaded

### Requirement: An edited curve is exported as drawn

The system SHALL export a connector that holds a manual path in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The connectors are in the file"): one cubic segment per pair of consecutive knots, its arrowheads along the tangents at its ends, its label at its fraction, and a view box that holds the whole curve. No knot, control handle, arm or path reminder SHALL be exported.

#### Scenario: The SVG draws the segments of an edited curve
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B that holds the knot (320, 230) with the handles (315, 190) and (325, 270) and the end handles (310, 150) and (330, 310), and the user exports an SVG
- **THEN** the line of the connector in the file is two cubic curves, from (260, 150) through (310, 150) and (315, 190) to (320, 230), then through (325, 270) and (330, 310) to (380, 310), in the coordinates of the document

#### Scenario: A selected edited curve is exported without its handles
- **WHEN** the same connector is selected, shows its knot and its control handles, and the user exports an SVG
- **THEN** the file holds the line of the connector and no knot, no control handle and no arm

#### Scenario: The view box holds an edited curve
- **WHEN** with the shadows switch off a page holds only a curve connector with free ends at (300, 300) and (500, 300) holding the knot (400, 200) with the handles (375, 200) and (425, 200), and the user exports an SVG
- **THEN** the view box reaches at least from y 200 less half the stroke width to y 300 plus half the stroke width

### Requirement: An edited right-angle route is exported as drawn

The system SHALL export a right-angle connector that holds a manual route in an SVG file and in a PNG file as the board draws it, through the one drawing path of the board (see "The connectors are in the file"): one straight segment between each pair of consecutive points of its route, its arrowheads along its first and last segments, its label at its fraction, and a view box that holds the whole route. No point handle, segment handle or path reminder SHALL be exported.

#### Scenario: The SVG draws the points of an edited right-angle route
- **WHEN** rectangles A at (100, 100) and B at (400, 300), both 160 by 100, are joined by a right-angle connector from the right anchor of A to the left anchor of B that holds the manual route (260, 150), (370, 150), (370, 350), (400, 350), and the user exports an SVG
- **THEN** the line of the connector in the file passes through (260, 150), (370, 150), (370, 350) and (400, 350), in the coordinates of the document

#### Scenario: A selected edited right-angle route is exported without its handles
- **WHEN** the same connector is selected, shows its point and segment handles, and the user exports an SVG
- **THEN** the file holds the line of the connector and no point handle and no segment handle

#### Scenario: The view box holds an edited right-angle route
- **WHEN** with the shadows switch off a page holds only a right-angle connector with free ends at (300, 300) and (500, 300) that holds the manual route (300, 300), (300, 200), (500, 200), (500, 300), and the user exports an SVG
- **THEN** the view box reaches at least from y 200 less half the stroke width to y 300 plus half the stroke width
