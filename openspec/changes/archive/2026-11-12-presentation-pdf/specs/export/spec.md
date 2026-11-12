## MODIFIED Requirements

### Requirement: The Export button opens the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the current page holds no shape other than frames (see `pages` and `frames`) the button SHALL be disabled, also when another page of the document holds shapes, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing; the button SHALL follow the current page at once after a switch, an undo or a redo that makes another page current. The export of the selection and of a frame are chosen in the dialog by its Scope (see "The Selection scope exports the selected elements" and "The Frame scope exports the rectangle of a frame, clipped at its edge"), and the selection bar of a frame opens the dialog on that frame (see `frames`). A PDF file is offered by the format of the dialog, for these three scopes and for the presentation (see "A PDF holds the pages of its scope, drawn as the SVG export draws them"); the rule of the disabled button is the same for every format, a PDF of the presentation included: while the current page holds no shape other than frames, nothing is exported, whatever the format.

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

## ADDED Requirements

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
