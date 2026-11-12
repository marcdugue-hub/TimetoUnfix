# presentation Specification

## Purpose

Defines the presentation of a document: one ordered sequence of slides, one per frame of any page, kept in the file, and the Presentation panel that lists the slides, goes to one, reorders and renames them, sets the transition and starts the presentation, so that a facilitator can prepare a talk that walks through the frames of every page.

## ADDED Requirements

### Requirement: The document holds one ordered sequence of slides

The system SHALL hold in every document one ordered sequence of slides, the presentation, in which every frame of every page of the document (see `frames` and `pages`) is one slide, exactly once, and which holds nothing else. A document whose order was never set (a new document, a file that records none, see `document-file`) SHALL have the default order: the pages in their order and, on each page, its frames in their paint order, which is the order of their creation (see "A frame lies behind every other shape" in `frames`). A frame that the document gains SHALL join the end of the sequence, whatever its page: a frame created by a click or drawn by a drag, pasted, duplicated, or copied by a drag with Alt. A frame that the document loses, deleted or cut, SHALL leave the sequence, and the slides after it SHALL move up by one. Moving, resizing or renaming a frame, a change of the frame ratio and switching the page SHALL leave the order as it is. The operations on the pages follow "The slides follow the operations on the pages" in `pages`, and undo and redo follow "The order of the slides follows undo and redo" in `undo-redo`. The order is data of the document and not of the interface: it SHALL NOT depend on the language, and it SHALL be the same in every window that opens the same file.

#### Scenario: The default order runs across two pages
- **WHEN** a file whose document records no order holds the frames "A" and "B", created in that order, on its first page and the frame "C" on its second page, and it is opened
- **THEN** the sequence is "A", "B", "C"

#### Scenario: A new frame joins the end
- **WHEN** the first page holds the frame "A", the second page holds the frame "B", and the user switches to the first page and creates a frame there
- **THEN** the sequence is "A", "B" and then the new frame, named "Frame 1"

#### Scenario: Deleting a frame removes its slide
- **WHEN** the sequence is "A", "B", "C" and the user deletes the frame "B"
- **THEN** the sequence is "A", "C"

#### Scenario: A pasted frame joins the end
- **WHEN** the sequence is "A", "B" and the user copies the frame "A" and pastes it
- **THEN** the sequence is "A", "B" and then the pasted copy, named "A"

#### Scenario: A duplicated frame joins the end
- **WHEN** the sequence is "A", "B" and the user selects the frame "A" and presses Cmd+D on macOS or Ctrl+D elsewhere
- **THEN** the sequence is "A", "B" and then the copy, named "A"

#### Scenario: Moving and renaming keep the order
- **WHEN** the sequence is "A", "B" and the user drags the frame "A" by its line, renames it "Intro" on the board and applies the ratio 4:3 in the Properties dialog
- **THEN** the sequence is "Intro", "B"

### Requirement: The Presentation button opens the Presentation panel

The system SHALL show a Presentation button in the Display group of the top bar, right before the settings button (see "The top bar holds a File group and a Display group" in `icon-toolbar`): an icon button with the presentation pictogram of `assets/pictos/`, no visible word, an accessible name and a tooltip in the language of the interface (see `i18n`), the test id `presentation-button`, `aria-expanded` (true while the panel is open, false otherwise) and `aria-controls` naming the panel. Pressing it SHALL open the Presentation panel when it is closed and SHALL close it when it is open, so that the button is a toggle that is never shown as pressed. Opening the panel SHALL close the cards dialog when it is open, and opening the cards dialog SHALL close the panel (see `unfix-cards`): the two are docked on the same edge and one of them is open at a time. A press on the button SHALL end a shape that is open for editing, as any control of the page does, and SHALL change nothing in the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. Opening the panel SHALL put the focus on the first slide of the list, or on the close button of the panel when the sequence is empty.

#### Scenario: The button opens the panel
- **WHEN** the user presses the Presentation button
- **THEN** the Presentation panel is shown, `aria-expanded` of the button is `true`, and no tile is pressed

#### Scenario: A second press closes the panel
- **WHEN** the Presentation panel is open and the user presses the Presentation button
- **THEN** the panel is closed, `aria-expanded` of the button is `false`, and the document and the history are unchanged

#### Scenario: The Presentation button works with the keyboard
- **WHEN** the focus is on the Presentation button and the user presses Enter, and then presses Escape
- **THEN** the panel is shown after Enter with the focus inside it, and after Escape the panel is closed and the focus is on the Presentation button

#### Scenario: Opening the panel leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed, and the user presses the Presentation button
- **THEN** the Crew bar is still selected, the tool is still armed, the document, the camera and the history are unchanged, and the panel is shown

#### Scenario: The panel and the cards dialog replace each other
- **WHEN** the cards dialog is open and the user presses the Presentation button, and then presses the Cards button
- **THEN** after the first press the panel is shown and the cards dialog is closed, and after the second the cards dialog is shown and the panel is closed

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Presentation button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the panel is shown

### Requirement: The panel lists the slides

The system SHALL show in the Presentation panel, under its heading, its close button, the Present button and the Transition choice, the list of the slides in the order of the sequence, one row per slide, each showing the number of the slide (1 for the first), the name of its frame and the name of the page that holds the frame, and no thumbnail. A frame with an empty name SHALL show an empty name and keep its number. The list SHALL follow the document while the panel is open: a frame created, deleted, pasted, renamed, a page renamed, duplicated or deleted, a reorder, an undo and a redo SHALL be shown at once. When the document holds no frame, the panel SHALL show, in place of the list, a message that says how to add a slide. When the panel is too short to show every row, the list SHALL scroll inside the panel while its heading, its close button, the Present button and the Transition choice stay visible.

#### Scenario: The panel lists the slides across the pages
- **WHEN** the first page "Today" holds the frames "Intro" and "Detail", the second page "Target" holds the frame "Plan", and the user opens the panel
- **THEN** the list holds three rows, "1", "Intro", "Today", then "2", "Detail", "Today", then "3", "Plan", "Target"

#### Scenario: The panel follows the document
- **WHEN** the panel is open on the slides "Intro" and "Detail", and the user renames the frame "Detail" to "Plan" on the board, creates a frame, and presses the undo shortcut
- **THEN** the list shows "Intro" and "Plan" after the rename, three rows with "Frame 1" last after the creation, and "Intro" and "Plan" again after the undo

#### Scenario: An empty presentation says how to add a slide
- **WHEN** the document holds no frame and the user opens the panel
- **THEN** the panel shows no row and a message that says to add a frame with the Frame tile

#### Scenario: A long list scrolls inside the panel
- **WHEN** the window is 800 pixels high, the document holds thirty frames and the user opens the panel and scrolls its list to the end
- **THEN** the row of the thirtieth slide is visible, and the close button, the Present button and the Transition choice are still visible

### Requirement: A click on a slide goes to it

The system SHALL go to a slide when the user presses its row in the panel anywhere but on one of its buttons, its field or its name while a field is open, or presses Enter or Space while its row has the focus: the page that holds its frame SHALL become the current page (see "Switching the current page" in `pages`), and the camera SHALL frame the frame in the part of the board that stays visible beside the palette, the top bar, the panel and the zoom controls: the frame centred in that part, at the largest zoom at which the whole frame fits in it with a margin of 24 screen pixels on each side, within the bounds of the zoom (5 % to 800 %). Going to a slide SHALL change no shape, SHALL select nothing more than what the page remembers (see "Each page remembers its camera and its selection" in `pages`), SHALL NOT be an undo step, SHALL NOT clear the redo stack and SHALL NOT mark the document modified: the page and the camera are session state. The panel SHALL stay open and the focus SHALL stay on the row. A shape open for editing SHALL be ended first, as a press on any control of the page does.

#### Scenario: Clicking a slide switches page and frames it
- **WHEN** the first page holds the frame "Intro" and the second page holds the frame "Plan" of 1280 by 720 at (3000, 2000), the first page is current at the zoom 100 %, the window is 1280 by 800, and the user clicks the slide "Plan" in the panel
- **THEN** the second page is current, the frame "Plan" is drawn whole inside the visible part of the board, its centre is the centre of that part within 1 screen pixel, its width or its height is the one of that part less 48 screen pixels within 1 screen pixel, and the panel is still open

#### Scenario: Going to a slide is not an undo step
- **WHEN** the user moves a Crew bar, saves, clicks a slide of another page in the panel, and presses the undo shortcut
- **THEN** the document was not modified by the click, the history held one step before and after it, and the undo moves the Crew bar back on its page

#### Scenario: A slide is reached with the keyboard
- **WHEN** the panel is open with the focus on the row of the first slide, and the user presses Tab until the row of the second slide has the focus and presses Enter
- **THEN** the page of the second slide is current and its frame is framed in the visible part of the board

### Requirement: Dragging a slide reorders the sequence

The system SHALL let the user reorder the slides with the mouse: a press on the row of a slide, away from its buttons and its field, followed by a vertical move of more than 4 pixels SHALL drag the row, a line SHALL show where the slide will go, and the release SHALL move the slide to that position of the sequence. A drag SHALL NOT go to the slide. A release at the place the row started SHALL change nothing, and Escape during the drag SHALL cancel it: the order is unchanged and no step is recorded. A drag that moves the slide SHALL be one undo step, SHALL change no frame, no page, no selection and no camera, and SHALL leave the panel open with the focus on the row of the slide that moved.

#### Scenario: A drag moves a slide to the front
- **WHEN** the sequence is "A", "B", "C" and the user drags the row "C" above the row "A" in the panel
- **THEN** the sequence is "C", "A", "B", in the document and in the list, the current page and the camera are unchanged, and the history holds one more step

#### Scenario: A slide drag released at its place changes nothing
- **WHEN** the user drags the row "B" a little and releases it at its own place
- **THEN** the sequence is unchanged and the history holds no new step

#### Scenario: Escape cancels a slide drag
- **WHEN** the user drags the row "C" above the row "A" and presses Escape before releasing
- **THEN** the sequence is still "A", "B", "C", no line is shown, and the history holds no new step

#### Scenario: A reorder by drag is one undo step
- **WHEN** the user drags the row "C" to the front, presses the undo shortcut and then the redo shortcut
- **THEN** the sequence is "A", "B", "C" after the undo and "C", "A", "B" after the redo

### Requirement: Move up and Move down reorder the sequence

The system SHALL give every row of the list a Move up button and a Move down button, icon buttons with an accessible name and a tooltip in the language of the interface (see `i18n`), reachable and operable with the keyboard. Move up SHALL move the slide one position toward the first and Move down one position toward the last. Move up SHALL be disabled on the first slide and Move down on the last (`aria-disabled="true"`, still in the keyboard path), each with a tooltip that says why, and a press on a disabled button SHALL do nothing. Each move SHALL be one undo step, SHALL change no frame, no page, no selection and no camera, and SHALL leave the focus on the same button of the row of the slide that moved.

#### Scenario: Move up and Move down
- **WHEN** the sequence is "A", "B", "C" and the user presses Move up on the row "C", and then Move down on the row "A"
- **THEN** the sequence is "A", "C", "B" after Move up and "C", "A", "B" after Move down

#### Scenario: Move up and Move down are disabled at the ends of the sequence
- **WHEN** the sequence is "A", "B", "C" and the user presses Move up on the row "A" and Move down on the row "C"
- **THEN** Move up of "A" and Move down of "C" carry `aria-disabled="true"` and a tooltip that says why, the sequence is unchanged and the history holds no new step

#### Scenario: A reorder by the buttons is one undo step
- **WHEN** the user presses Move up on the row "C" of "A", "B", "C", presses the undo shortcut and then the redo shortcut
- **THEN** the sequence is "A", "B", "C" after the undo and "A", "C", "B" after the redo

#### Scenario: The focus follows the moved slide
- **WHEN** the focus is on the Move up button of the row "C" of "A", "B", "C" and the user presses Enter twice
- **THEN** the sequence is "C", "A", "B" and the focus is on the Move up button of the row "C", which is now disabled

### Requirement: A reorder is announced

The system SHALL announce every reorder made in the panel, by a drag or by a button, in a polite live region of the panel (`aria-live="polite"`), with a text in the language of the interface that names the slide and gives its new position and the number of slides (see `i18n`). A reorder that changes nothing SHALL announce nothing.

#### Scenario: A reorder is announced
- **WHEN** the sequence is "A", "B", "C" and the user presses Move up on the row "C"
- **THEN** the live region of the panel reads "“C” is now at position 2 of 3" in English

#### Scenario: A drag is announced
- **WHEN** the sequence is "A", "B", "C" and the user drags the row "A" below the row "C"
- **THEN** the live region of the panel reads "“A” is now at position 3 of 3"

### Requirement: Renaming a slide in the panel

The system SHALL let the user rename the frame of a slide from the panel, by a double click on the name of its row or by its Rename button, an icon button with an accessible name and a tooltip in the language of the interface. Either way SHALL first go to the slide (see "A click on a slide goes to it"), and the name of the row SHALL then become a single-line text field, with an accessible name in the language of the interface, holding the name of the frame, with the focus and the whole name selected. Enter, and a press outside the field, SHALL apply the name with the rules of "Double clicking the name renames the frame" in `frames`: trimmed, cut at 80 characters, an empty result keeping the former name, the same name recording nothing; Escape SHALL close the field and keep the former name. After either the field SHALL close, the row SHALL show the name of the frame, the board SHALL draw the frame with that name, and the focus SHALL be on the row. The keys typed in the field SHALL belong to the field and SHALL NOT reach the board. A rename that changes the name SHALL be one undo step.

#### Scenario: Rename a slide by a double click
- **WHEN** the panel lists the slide "Frame 1" and the user double clicks its name, types "Intro" and presses Enter
- **THEN** the frame is named "Intro", the row and the board show "Intro", the field is closed, and the history holds one more step

#### Scenario: Rename a slide with the Rename button
- **WHEN** the second page holds the frame "Frame 1", the first page is current, and the user presses the Rename button of its row
- **THEN** the second page is current, a field holding "Frame 1", all selected, has the focus, and typing "Plan" and pressing Enter names the frame "Plan"

#### Scenario: Escape cancels a rename in the panel
- **WHEN** the rename field of the slide "Frame 1" is open, the user types "Other" and presses Escape
- **THEN** the frame is still named "Frame 1", the history holds no new step, and the panel is still open

#### Scenario: A rename in the panel is trimmed and an empty name is refused
- **WHEN** the user renames the slide "Frame 1" "  Intro  " in the panel, and then renames it with three spaces
- **THEN** the frame is named "Intro" after the first rename and still "Intro" after the second, which records no step

#### Scenario: The keys of the slide field stay in the field
- **WHEN** the frame of a slide is selected on the board, the rename field of the slide is open, and the user presses Backspace, Delete, the select-all shortcut and the left arrow and types "X"
- **THEN** the frame is still in the document at its place, the field holds "X", and the board did not receive the keys

#### Scenario: A rename in the panel is one undo step
- **WHEN** the user renames the slide "Frame 1" "Intro" in the panel, presses the undo shortcut and then the redo shortcut
- **THEN** the frame is named "Frame 1" after the undo and "Intro" after the redo, and the list follows

### Requirement: The transition is a setting of the document

The system SHALL hold one transition for the presentation of the document, **animated** or **cut**, animated when the document records none, which `presentation-mode` reads. The panel SHALL show it as a group of two radio buttons named "Transition", "Animated" and "Cut" (see `i18n`), the one of the document checked, operable with the keyboard as a radio group. Choosing the other value SHALL set the transition of the document at once. Like every setting of the document it SHALL NOT be an undo step, SHALL leave the undo and the redo stacks as they are, and SHALL mark the document modified (see "The document knows whether it has changed since it was saved" in `undo-redo`); choosing the value already checked SHALL change nothing. It travels in the file (see `document-file`).

#### Scenario: A new document is animated
- **WHEN** the user opens the panel of a new document
- **THEN** the radio button "Animated" is checked and "Cut" is not

#### Scenario: Choosing Cut sets the transition
- **WHEN** the user presses the radio button "Cut"
- **THEN** "Cut" is checked, the transition of the document is cut, and the document is modified

#### Scenario: The transition is not an undo step
- **WHEN** the user moves a Crew bar, chooses "Cut" in the panel, and presses the undo shortcut once
- **THEN** the Crew bar is back where it was, "Cut" is still checked, and the history held one step before and after the choice

#### Scenario: The transition is chosen with the keyboard
- **WHEN** the focus is on the checked radio button "Animated" and the user presses the down arrow
- **THEN** "Cut" is checked and has the focus, and the transition of the document is cut

### Requirement: The Present button starts the presentation

The system SHALL show in the panel a **Present** button, with a play pictogram of `assets/pictos/` and its word in the language of the interface (see `i18n`), reachable and operable with the keyboard. When the document holds no frame, the button SHALL be disabled (`aria-disabled="true"`, still in the keyboard path) with a tooltip that says a frame is needed, and a press on it SHALL do nothing. When the document holds a frame, the button SHALL be enabled and a press SHALL start the presentation of the sequence with its transition, as the later change `presentation-mode` defines; until that change, a press on the enabled button SHALL change nothing in the document, the selection, the camera, the current page or the history.

#### Scenario: The Present button is disabled without frames
- **WHEN** the document holds no frame and the user opens the panel
- **THEN** the Present button carries `aria-disabled="true"` and its tooltip says to add a frame, and pressing it changes nothing

#### Scenario: The Present button is enabled with a frame
- **WHEN** the document holds one frame, on its second page, and the user opens the panel
- **THEN** the Present button is enabled, and it becomes disabled when the user deletes that frame

#### Scenario: Present changes nothing in the document yet
- **WHEN** the document holds a frame and the user presses the Present button
- **THEN** the document, the selection, the camera, the current page and the history are unchanged

### Requirement: The panel leaves the board usable

The system SHALL show the Presentation panel as a non-modal region named "Presentation" in the language of the interface, with a heading and a close button named "Close" and "Fermer". It SHALL NOT make the board inert and SHALL NOT trap the focus: while it is open the board SHALL keep its pointer, its keys, its clipboard events and its history exactly as when it is closed, so that the user keeps editing (select, move, resize, create, delete, copy, paste, undo, redo, pan and zoom). With the focus on a button or a radio button of the panel, the keys of the board SHALL still act on the board, except Enter and Space, which press the button, the arrows of the radio group, which belong to the group, and Escape; with the focus in the rename field, the keys belong to the field. Escape with the focus inside the panel, outside the rename field, SHALL close the panel and put the focus on the Presentation button; Escape with the focus on the board SHALL keep its role on the board and SHALL NOT close the panel. The panel SHALL close by its close button, by the Presentation button, by Escape inside it and by the opening of the cards dialog, and by nothing else; closing it by its close button or by Escape SHALL put the focus on the Presentation button. A modal dialog of the page (Help, Properties, Export) SHALL leave the panel open and silent while the dialog is open, and the panel SHALL work again when the dialog closes. The panel SHALL be docked on the right of the board: under the top bar, its right edge 12 screen pixels from the right edge of the page, its bottom above the zoom controls, 280 screen pixels wide or less so that it never comes closer than 12 screen pixels to the palette, and SHALL NOT be moved by a pan or a zoom. Opening and closing the panel SHALL add no undo step.

#### Scenario: A shape can be moved while the panel is open
- **WHEN** the panel is open and the user drags a Crew bar 100 pixels to the right at the zoom 100 %, and presses the undo shortcut
- **THEN** the Crew bar moved 100 document units, the undo moves it back, and the panel is still open

#### Scenario: The keys of the board work with the focus in the panel
- **WHEN** a Crew bar is selected, the panel is open, the focus is on the Move down button of a slide, and the user presses Delete and then the undo shortcut
- **THEN** the Crew bar was deleted and is back, and the panel is still open

#### Scenario: Escape in the panel closes it
- **WHEN** a Crew bar is selected, the panel is open, the focus is on a row of it and the user presses Escape
- **THEN** the panel is closed, the focus is on the Presentation button, the Crew bar is still selected, and the document and the history are unchanged

#### Scenario: Escape on the board leaves the panel open
- **WHEN** the panel is open, the user drags a Crew bar and presses Escape before releasing the pointer
- **THEN** the drag is canceled and the panel is still open

#### Scenario: The close button closes the panel
- **WHEN** the panel is open and the user presses its close button
- **THEN** the panel is closed and the focus is on the Presentation button

#### Scenario: Tab is not trapped in the panel
- **WHEN** the panel is open and the user presses Tab until the last control of the panel has the focus and then Tab again
- **THEN** the focus is on an element that is not inside the panel, and the panel is still open

#### Scenario: A modal dialog leaves the panel open
- **WHEN** the panel is open, the board holds a Crew bar, and the user opens the Help dialog, presses a slide of the panel behind it, and closes the dialog
- **THEN** the press changed nothing, the panel is still open after the dialog closed, and a press on a slide then goes to it

#### Scenario: The panel sits on the right of the board
- **WHEN** the window is 1280 by 800 and the panel is open
- **THEN** the panel is 280 pixels wide, its right edge is 12 pixels from the right edge of the page, its top is below the top bar, its bottom is above the zoom controls, and it overlaps neither the top bar, the zoom controls nor the palette

#### Scenario: The panel fits a narrow window
- **WHEN** the window is 360 by 640, the document holds a frame and the user opens the panel
- **THEN** the panel is whole inside the window, at least 12 pixels right of the palette, and its close button, its Present button and its first row are visible

#### Scenario: Opening and closing the panel add no undo step
- **WHEN** the user moves a Crew bar, opens the panel, closes it, and presses the undo shortcut
- **THEN** the Crew bar is back where it was and the history holds the one step of the move to redo

### Requirement: The Presentation panel is accessible

The system SHALL expose the panel to assistive technology: the panel is a region (`role="region"`) named "Presentation", with a heading of the same word; the list of slides is a list named "Slides" whose rows are list items; the row of a slide is focusable and named "Slide <number>: <name>, <page>" in English and "Diapositive <number> : <name>, <page>" in French; the Rename, Move up and Move down buttons of a row carry the name of their action followed by the name of the slide; a disabled button carries `aria-disabled="true"`; the rename field is a text box named "Slide name"; the Transition choice is a radio group named "Transition"; the live region of the announcements has `aria-live="polite"`. Every control of the panel that takes the focus SHALL show a visible focus indicator. The text of the panel and of every enabled control SHALL have a contrast ratio of at least 4.5:1 against its background, and the focus indicator, the drop line of a drag and the pictograms SHALL have a contrast ratio of at least 3:1 against what surrounds them (WCAG 2.1 AA).

#### Scenario: The roles and the names of the panel are exposed
- **WHEN** the first page "Today" holds the frame "Intro" and the user opens the panel in English
- **THEN** the panel is a region named "Presentation", the list is named "Slides", its one row is named "Slide 1: Intro, Today", its buttons are named "Rename Intro", "Move up Intro" and "Move down Intro", the Transition choice is a radio group named "Transition", and the panel holds a live region with `aria-live="polite"`

#### Scenario: The focus is visible in the panel
- **WHEN** the user moves the focus with the keyboard to the close button, the Present button, a radio button, a row, a Rename button and a Move down button of the panel
- **THEN** each of them shows a focus indicator that is not shown when it does not have the focus

#### Scenario: The colors of the panel meet WCAG AA
- **WHEN** the panel is open on two slides with the focus on the second row
- **THEN** the text of each row, of the heading and of the enabled buttons has a contrast ratio of at least 4.5:1 against its background, and the focus indicator has a contrast ratio of at least 3:1 against the background of the panel

### Requirement: A session with slides replays without a browser

The system SHALL replay natively, with `cargo test`, a recorded session that creates frames on two pages, reorders the slides by a drag and by the buttons, renames a slide from the panel, sets the transition, deletes a frame, duplicates and deletes a page, undoes and redoes, and SHALL give the same document, the sequence and the transition included, as the browser gave (see `board-core`).

#### Scenario: Replay reproduces a session with slides
- **WHEN** the recorded session with slides is replayed natively
- **THEN** the document it gives, with its sequence and its transition, equals the document the browser gave

#### Scenario: Replay of a slides session needs no browser
- **WHEN** the replay of the session with slides runs with `cargo test`
- **THEN** it passes without a browser

### Requirement: The panel keeps the board fluid

The system SHALL keep the budget of `board-core` (8 ms at the 95th percentile for a pointer move) while a shape is dragged across a page that holds the baseline document and 40 frames, with the Presentation panel open on their 40 slides.

#### Scenario: Dragging a shape with the panel open on many slides
- **WHEN** the panel is open on 40 slides and the user drags a Crew bar of the baseline document across the page that holds the 40 frames
- **THEN** the 95th percentile of the time of a pointer move is under 8 ms
