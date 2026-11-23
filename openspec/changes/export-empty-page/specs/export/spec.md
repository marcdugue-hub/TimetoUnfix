## ADDED Requirements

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

## REMOVED Requirements

### Requirement: The Export button and its shortcut open the Export dialog

**Reason**: The button no longer follows the current page alone: it is enabled while any page of the document holds a shape other than frames (issue #177). Two scenario names, "An empty page disables the button" and "A page of frames only disables the button", now say the opposite of the rule, and a MODIFIED requirement cannot drop them, so the requirement is replaced under a new name.

**Migration**: See "The Export button and its shortcut open the Export dialog from any page", which keeps every other scenario word for word and replaces the two with "An empty page keeps the button enabled", "Every page empty disables the button" and "Deleting the last page that holds a shape disables the button". The tests of `e2e/export.spec.ts` move to a describe block of the new name.
