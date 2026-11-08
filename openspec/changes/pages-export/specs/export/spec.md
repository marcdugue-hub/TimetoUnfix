## MODIFIED Requirements

### Requirement: The Export button opens the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the current page holds no shape (see `pages`) the button SHALL be disabled, also when another page of the document holds shapes, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing; the button SHALL follow the current page at once after a switch, an undo or a redo that makes another page current. The export of a selection, of a frame and a PDF file are not offered.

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

The Export dialog SHALL hold four choices of how the file is drawn and nothing else that changes the drawing, plus the **All pages** checkbox, which chooses which pages are exported and not how (see "The All pages checkbox exports every page, one file each"). The **format** SHALL be SVG or PNG. The **scale** SHALL be x1, x2 or x4 and SHALL be shown only while the format is PNG, because an SVG has no pixels. The **Background** toggle SHALL say whether the file is filled with the color of the board (on) or transparent (off). The **Grid** toggle SHALL say whether the dot grid of the board is drawn in the file. The All pages checkbox SHALL come after the Grid toggle and before the size of a PNG, labeled "All pages" in English and "Toutes les pages" in French (see `i18n`).

The initial values SHALL be, for a document that records no export choice: the format SVG, the scale x2, the Background on and the Grid equal to the grid setting of the document at that moment (see `grid-snap`). For a document that records a choice (see "The choices of the dialog are kept in the document") the dialog SHALL start from the recorded values, and the Grid SHALL then start from the recorded value and not from the grid setting. The All pages checkbox SHALL be unchecked every time the dialog opens, whatever was chosen before. For a PNG the dialog SHALL also show the size in pixels that the file of the displayed page would have with the current choices, so that the user sees it before confirming. Changing a choice SHALL change nothing but the dialog until the user confirms.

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

#### Scenario: The All pages checkbox follows the language
- **WHEN** a document whose language is French is open and the user presses the Export button
- **THEN** the dialog holds an unchecked checkbox labeled "Toutes les pages" after the Grid toggle, and the same document in English labels it "All pages"

## ADDED Requirements

### Requirement: The displayed page is exported by default

The system SHALL export, while the All pages checkbox is unchecked, the page on display and no other: one file, built from the shapes of the current page as "The file holds the whole drawing and nothing else" says, given to the host under the name that "The suggested name of an export follows the document" gives, with no page name in it. The other pages SHALL NOT be read, drawn or written, and the export SHALL change nothing on any page.

#### Scenario: One page is exported by default
- **WHEN** a document titled "Plan" holds three pages, the first with a Governance Crew, the second with a Market Forum, the third with a Platform Crew, the second is current, and the user exports an SVG without touching the All pages checkbox
- **THEN** the host receives exactly one file, named `Plan.svg`, which holds the Market Forum and neither the Governance Crew nor the Platform Crew

#### Scenario: The default export is named after the document only
- **WHEN** a document without a title, saved as `workshop.ttufx`, holds two pages named "Today" and "Target", "Target" is current, and the user exports a PNG
- **THEN** the host receives one file named `workshop.png`

### Requirement: The All pages checkbox exports every page, one file each

The system SHALL export, when the user confirms the dialog with the All pages checkbox checked, every page of the document that holds at least one shape, in the order of the pages, as one file per page: each file SHALL be what an export of that page alone would give with the same choices — its own box, its own shapes in its own paint order, its own legend (see `legend`), and the format, the scale, the Background and the Grid chosen in the dialog, which apply to every page. A page that holds no shape SHALL give no file, as an empty drawing has nothing to export. A document of one page SHALL give one file, named as a file of a page is named (see "The files of all pages are named after the document and the page"). The page SHALL build every file before it gives any to the host, and SHALL give them to the host in one call (see `desktop-shell`, "Exporting all pages uses the native folder chooser of the shell"): in the web build the host SHALL download them one after the other, in the order of the pages. The dialog SHALL stay open, with its controls disabled, while the files are built and written, and SHALL close when the host has written them, when the user has canceled the folder chooser, or when a write failed. A write that fails SHALL stop the export at that file, the files already written stay, and an alert in the language of the interface SHALL say, after the name of the file that failed, that the export could not be written; the document SHALL be as it was. The choices of the dialog SHALL be recorded as "The choices of the dialog are kept in the document" says, when every file was written; the All pages checkbox SHALL NOT be recorded. Exporting every page SHALL change nothing in the document, SHALL leave the same page current, with the selection and the camera it had, SHALL add no undo step, SHALL keep the redo steps, and SHALL NOT mark the document as modified; the page control SHALL show the same page before and after.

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
