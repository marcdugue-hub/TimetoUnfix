# presentation Specification

## Purpose
Defines the presentation of a document: one ordered sequence of slides, one per frame of any page, kept in the file, and the Presentation panel that lists the slides, goes to one, reorders and renames them, sets the transition and starts the presentation, so that a facilitator can prepare a talk that walks through the frames of every page.

## Requirements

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

The system SHALL show a Presentation button in the Display group of the top bar, right before the settings button (see "The top bar is split into a File group and a Display group" in `icon-toolbar`): an icon button with the presentation pictogram of `assets/pictos/`, no visible word, an accessible name and a tooltip in the language of the interface (see `i18n`), the test id `presentation-button`, `aria-expanded` (true while the panel is open, false otherwise) and `aria-controls` naming the panel. Pressing it SHALL open the Presentation panel when it is closed and SHALL close it when it is open, so that the button is a toggle that is never shown as pressed. Opening the panel SHALL close the cards dialog when it is open, and opening the cards dialog SHALL close the panel (see `unfix-cards`): the two are docked on the same edge and one of them is open at a time. A press on the button SHALL end a shape that is open for editing, as any control of the page does, and SHALL change nothing in the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. Opening the panel SHALL put the focus on the first slide of the list, or on the close button of the panel when the sequence is empty.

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

The system SHALL show in the panel a **Present** button, with a play pictogram of `assets/pictos/` and its word in the language of the interface (see `i18n`), reachable and operable with the keyboard. When the document holds no frame, the button SHALL be disabled (`aria-disabled="true"`, still in the keyboard path) with a tooltip that says a frame is needed, and a press on it SHALL do nothing. When the document holds a frame, the button SHALL be enabled and a press, or Enter or Space while it has the focus, SHALL start the presentation at the first slide of the sequence, with the transition of the document (see "The presentation starts from the panel, the keyboard and the menu"). A press on the button SHALL change nothing in the document or the history.

#### Scenario: The Present button is disabled without frames
- **WHEN** the document holds no frame and the user opens the panel
- **THEN** the Present button carries `aria-disabled="true"` and its tooltip says to add a frame, and pressing it changes nothing

#### Scenario: The Present button is enabled with a frame
- **WHEN** the document holds one frame, on its second page, and the user opens the panel
- **THEN** the Present button is enabled, and it becomes disabled when the user deletes that frame

#### Scenario: Present changes nothing in the document yet
- **WHEN** the document holds a frame and the user presses the Present button, and then presses Escape
- **THEN** the document, the selection, the camera, the current page and the history are the ones before the press (the scenario keeps its name from `presentation-sequence`; the press now starts the presentation)

#### Scenario: Present starts the presentation at the first slide
- **WHEN** the sequence is "A", "B", "C", the frame "B" is selected, and the user presses the Present button
- **THEN** the presentation runs and shows the slide "A", and the document and the history are unchanged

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

### Requirement: The presentation starts from the panel, the keyboard and the menu

The system SHALL start the presentation of the sequence in four ways: the Present button of the panel (see "The Present button starts the presentation"), the shortcut **Cmd+Enter** on macOS and **Ctrl+Enter** on every other system, and the two entries **Present** and **Present from here** of the View menu of the desktop app (see `desktop-shell`, "The View menu starts the presentation"). The Present button, the shortcut and the entry Present SHALL start at the first slide of the sequence. The entry Present from here SHALL start at the first slide, in the order of the sequence, whose frame is selected; when no frame is selected, at the slide whose frame shows the largest area in the visible part of the board, the earlier slide of the sequence on a tie; when no frame of the current page is visible, at the first slide of the current page; when the current page holds no frame, at the first slide of the sequence. When the document holds no frame, none of the four SHALL do anything. The shortcut SHALL act when it is pressed with the accelerator key alone (no Shift, no Alt), with the focus on the board, on the page or on a button of the page, and SHALL do nothing, leaving the key to its owner, while a shape is open for editing, while the focus is in a text field, while a modal dialog of the page is open, and while the laser pointer mode is on. The browser SHALL do nothing else with the shortcut. The menu entries SHALL act whatever has the focus in the window, an open text included, and SHALL do nothing while a modal dialog of the page is open. Starting SHALL first end a shape open for editing, as a press on any control of the page does, keeping what was typed, and SHALL turn the laser pointer mode off (see `laser-pointer`). A start while the presentation already runs SHALL change nothing.

#### Scenario: The shortcut starts at the first slide
- **WHEN** the sequence is "A", "B", "C", the second page, which holds "C", is current, the focus is on the board and the user presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the presentation runs and shows the slide "A" on the first page

#### Scenario: Present from here starts at the selected frame
- **WHEN** the sequence is "A", "B", "C", the frame "B" is selected and the user chooses Present from here
- **THEN** the presentation runs and shows the slide "B"

#### Scenario: Present from here starts at the frame in view
- **WHEN** the sequence is "A", "B", nothing is selected, the camera shows the whole frame "B" and a corner of the frame "A", and the user chooses Present from here
- **THEN** the presentation runs and shows the slide "B"

#### Scenario: Present from here on a page without a visible frame
- **WHEN** the first page holds the frame "A", the second page holds the frames "B" and "C", the second page is current with its camera far from both frames, and the user chooses Present from here
- **THEN** the presentation runs and shows the slide "B"

#### Scenario: Present from here on a page without frames starts at the first slide
- **WHEN** the first page holds the frame "A", the second page holds no frame and is current, and the user chooses Present from here
- **THEN** the presentation runs and shows the slide "A"

#### Scenario: Nothing starts without a frame
- **WHEN** the document holds no frame and the user presses the presentation shortcut and chooses Present and Present from here
- **THEN** no presentation runs and the board is shown as before

#### Scenario: The shortcut belongs to an open text
- **WHEN** the document holds a frame, a Post-it is open for editing and the user presses the presentation shortcut
- **THEN** no presentation runs and the Post-it is still open for editing

#### Scenario: Starting ends an open text
- **WHEN** the document holds a frame, a Post-it is open for editing with the text "Plan", and the user chooses Present
- **THEN** the presentation runs, no shape is open for editing, and the Post-it holds "Plan"

#### Scenario: The shortcut does nothing under a modal dialog
- **WHEN** the document holds a frame, the Help dialog is open and the user presses the presentation shortcut
- **THEN** no presentation runs and the dialog is still open

### Requirement: The presentation shows the slide alone, full screen

The system SHALL, while the presentation runs, ask the host to put the window full screen (see `desktop-shell`, "The window goes full screen for a presentation"; in the web build the page asks the browser and a refusal SHALL leave the presentation running in the window), and SHALL show no interface: no palette, no top bar, no page control, no Presentation panel, no cards dialog, no zoom controls, no toolbar or menu of a shape or of the selection, no tooltip, no selection outline, no handle, no group outline, no rectangle or lasso, no guide, no grid, no frame line and no frame name, and no hint. The shapes of the page of the slide SHALL be drawn as in the editor. The view SHALL fit the frame of the slide to the screen: the frame centred, at the largest zoom at which the whole frame fits in the board area, which then covers the whole window; this zoom SHALL NOT be bound by the zoom range of the editor (5 % to 800 %). Everything outside the frame SHALL be covered with the board background `#f2f2f2`, shapes and parts of shapes included, so that only the frame and what lies inside it are seen, as a slide. When the size of the window changes (when it enters full screen, for instance), the view SHALL fit the frame to the new size at once. The camera of the editor, the selection and the armed tool SHALL NOT be changed by the presentation.

#### Scenario: No interface element is visible
- **WHEN** the panel and the cards dialog were open, a Crew bar inside the frame "A" is selected, the grid switch is on, and the user starts the presentation
- **THEN** no palette, top bar, page control, panel, cards dialog, zoom control, toolbar, handle, selection outline, grid dot, frame line or frame name is visible, and the Crew bar is drawn

#### Scenario: The slide fills the screen
- **WHEN** the window is 1280 by 800, the frame "A" is 1280 by 720 at (0, 0), and the user starts the presentation
- **THEN** the frame "A" is drawn from x 0 to x 1280 and from y 40 to y 760 of the window, within 1 pixel

#### Scenario: The outside of the frame is hidden
- **WHEN** a Crew bar lies outside the frame "A", close enough to be on the screen at the zoom of the slide, a Crew bar crosses the bottom edge of "A", and the user starts the presentation
- **THEN** the pixels where the first Crew bar would be drawn are `#f2f2f2`, and the second Crew bar is drawn down to the bottom edge of "A" and not below it

#### Scenario: The zoom of a slide is not bound by the editor
- **WHEN** the window is 1280 by 800, the frame "A" is 80 by 45, and the user starts the presentation
- **THEN** the frame "A" is drawn 1280 pixels wide and 720 pixels high, a zoom of 1600 %, within 1 pixel

#### Scenario: The slide follows a resize of the window
- **WHEN** the presentation shows the slide "A" in a window of 1280 by 800 and the window becomes 1000 by 800
- **THEN** the frame "A" is drawn 1000 pixels wide and centred in the window, within 1 pixel

#### Scenario: A refused full screen leaves the presentation running
- **WHEN** in the web build the browser refuses to go full screen and the user starts the presentation
- **THEN** the presentation runs in the window, shows the slide "A" fitted to the window, and no message is shown

#### Scenario: Presenting leaves the camera of the editor as it was
- **WHEN** the camera of the editor is at 50 % and the user starts the presentation
- **THEN** the camera of the editor, read from the board, is still at 50 % while the slide is shown at the zoom that fits it

### Requirement: The keys and the click move through the slides

The system SHALL, while the presentation runs, go to the next slide of the sequence on Right, Down, Page Down and Space, and on a primary click on the screen while the highlighter is off (see "The highlighter draws over the slides until the end"); go to the previous slide on Left, Up, Page Up and Backspace; go to the first slide on Home and to the last slide on End. The keys SHALL act when pressed with no modifier. Next on the last slide and previous on the first slide SHALL do nothing: the presentation does not wrap and does not end there. Going to a slide whose frame is on another page SHALL make that page current, as "Switching the current page" of `pages` does, before the slide is shown. The presentation SHALL own every key while it runs: every other key, the shortcuts of the editor and of the page included (undo, redo, select all, delete, copy, cut, paste, save, open, the `?` of Help), SHALL do nothing and SHALL NOT reach the board or the browser, except Escape (see "Escape ends the presentation and gives the session back") and the keys H and E (see "The highlighter draws over the slides until the end"). A right click SHALL do nothing and SHALL open no menu.

#### Scenario: Right, Down, Page Down and Space go to the next slide
- **WHEN** the sequence is "A", "B", "C", "D", "E", the presentation shows "A", the transition is cut, and the user presses Right, Down, Page Down and Space
- **THEN** the presentation shows "B", "C", "D" and "E", one after the other

#### Scenario: Left, Up, Page Up and Backspace go to the previous slide
- **WHEN** the sequence is "A", "B", "C", "D", "E", the presentation shows "E", the transition is cut, and the user presses Left, Up, Page Up and Backspace
- **THEN** the presentation shows "D", "C", "B" and "A", one after the other

#### Scenario: A click goes to the next slide
- **WHEN** the presentation shows "A" of "A", "B" with the transition cut and the user clicks the slide
- **THEN** the presentation shows "B"

#### Scenario: Home and End go to the first and the last slide
- **WHEN** the presentation shows "B" of "A", "B", "C" with the transition cut, and the user presses End and then Home
- **THEN** the presentation shows "C" after End and "A" after Home

#### Scenario: The ends do not wrap
- **WHEN** the presentation shows "A" of "A", "B", the user presses Left, then End, then Right
- **THEN** the presentation still shows "A" after Left, shows "B" after End, still shows "B" after Right, and still runs

#### Scenario: A slide on another page switches the page
- **WHEN** the first page holds "A" and the second page holds "B", the presentation shows "A" and the user presses Right
- **THEN** the second page is current and the presentation shows "B" with its shapes

#### Scenario: Other keys do nothing
- **WHEN** the presentation shows "A" and the user presses Delete, the select-all shortcut, the save shortcut, Tab and `?`
- **THEN** the presentation still shows "A", no dialog and no file chooser is shown, and the document and the history are unchanged

### Requirement: The transition follows the setting of the document

The system SHALL go from one slide to the next with the transition of the document (see "The transition is a setting of the document"). With **animated**, the view SHALL glide from the fitted view of the slide it leaves to the fitted view of the slide it reaches in 700 milliseconds, with an ease-in-out: the centre of the view SHALL move with the eased progress, and the zoom SHALL be interpolated in log space with the same eased progress, so that at the middle of the transition the zoom is the geometric mean of the two zooms. With **cut**, the slide SHALL be shown at once. A key or a click that moves through the slides while a transition runs SHALL first finish it at once, at the slide it was reaching, and then start the next transition from there. A slide on another page SHALL always be reached with a cut, and so SHALL every slide when the system asks for reduced motion (`prefers-reduced-motion: reduce`). The slide number, the progress bar and the announcement SHALL give the slide being reached as soon as the transition starts.

#### Scenario: An animated transition glides to the next frame
- **WHEN** the transition is animated, the presentation shows "A", the frame "B" is on the same page, and the user presses Right
- **THEN** 350 milliseconds later the view is between the fitted views of "A" and "B", and 700 milliseconds after the key it is the fitted view of "B"

#### Scenario: The zoom of a transition is even
- **WHEN** the transition is animated, the fitted zoom of "A" is 100 % and that of "B" is 400 %, on the same page, and the user presses Right
- **THEN** 350 milliseconds later the zoom of the view is 200 %, within 1 %

#### Scenario: A key during a transition jumps to its end
- **WHEN** the transition is animated, the presentation shows "A" of "A", "B", "C" on one page, the user presses Right, and presses Right again 200 milliseconds later
- **THEN** right after the second key the view is the fitted view of "B", and 700 milliseconds after the second key it is the fitted view of "C"

#### Scenario: A cut transition is immediate
- **WHEN** the transition is cut, the presentation shows "A" and the user presses Right
- **THEN** the view is the fitted view of "B" right after the key

#### Scenario: Reduced motion cuts
- **WHEN** the system asks for reduced motion, the transition is animated, the presentation shows "A" and the user presses Right
- **THEN** the view is the fitted view of "B" right after the key

#### Scenario: Another page is reached with a cut
- **WHEN** the transition is animated, the first page holds "A", the second holds "B", the presentation shows "A" and the user presses Right
- **THEN** right after the key the second page is current and the view is the fitted view of "B"

### Requirement: The slide number and the progress bar show the position

The system SHALL show, while the presentation runs, the number of the slide shown and the number of slides, written "3 / 12", at the bottom right of the screen, 12 screen pixels from the right and bottom edges, at 13 screen pixels, in `#1f1f1f` at 70 % opacity, and a progress bar along the bottom edge of the screen, 3 screen pixels high, starting at its left edge, whose width is the screen width times the number of the slide divided by the number of slides, in `#2f80ed` at 60 % opacity. Both SHALL stay visible for the whole presentation, with no timer that hides them, SHALL follow every move through the slides at once, and SHALL take no pointer events. The number SHALL keep a contrast ratio of at least 4.5:1 against `#f2f2f2`.

#### Scenario: The number and the bar show the position
- **WHEN** the window is 1200 by 800, the sequence holds 4 slides and the presentation shows the first
- **THEN** the number reads "1 / 4" at the bottom right and the progress bar is 300 pixels wide at the bottom left

#### Scenario: The number and the bar follow the navigation
- **WHEN** the presentation shows the first of 4 slides and the user presses End
- **THEN** the number reads "4 / 4" and the progress bar is as wide as the window

#### Scenario: The number and the bar stay visible
- **WHEN** the presentation shows a slide and 10 seconds pass with no input
- **THEN** the number and the progress bar are still visible

### Requirement: Escape ends the presentation and gives the session back

The system SHALL end the presentation when the user presses Escape, and when the window leaves full screen by another way than the end of the presentation (the browser or the system), at once, even during a transition. Ending SHALL give back the session as it was when the presentation started: the page that was current, the camera of the editor, the selection and the armed tool, the interface (the panel, the cards dialog, the palette and the open groups of the top bar as they were), and the focus on the element that had it, or on the board when that element is gone. The window SHALL leave full screen when the presentation put it there, and SHALL stay full screen when it already was before the presentation. Ending SHALL erase the strokes of the highlighter (see "The highlighter draws over the slides until the end") and SHALL remove the laser drawing. The Escape that ends the presentation SHALL NOT reach the board.

#### Scenario: Escape gives back the camera, the selection and the tool
- **WHEN** the camera of the editor is at 50 %, a Crew bar is selected, the Crew tile is armed, the user starts the presentation, presses Right twice and presses Escape
- **THEN** the presentation no longer runs, the camera is at 50 % at the same place, the Crew bar is the only selected shape, the Crew tile is still armed, and the history is unchanged

#### Scenario: Escape gives back the page
- **WHEN** the first page holds "A" and a selected Crew bar and is current with its camera at 50 %, the second page holds "B", the user starts the presentation, presses Right so that the second page is current, and presses Escape
- **THEN** the first page is current again, its camera is at 50 % at the same place, and the Crew bar is selected

#### Scenario: Escape gives back the interface
- **WHEN** the Presentation panel is open, the user presses its Present button and then presses Escape
- **THEN** the palette, the top bar, the zoom controls and the panel are shown again and the focus is on the Present button

#### Scenario: Escape during a transition ends at once
- **WHEN** the transition is animated, the user presses Right and presses Escape 200 milliseconds later
- **THEN** the presentation no longer runs and the board shows the camera of the editor

#### Scenario: Leaving full screen ends the presentation
- **WHEN** the presentation runs full screen and the window leaves full screen by the browser or the system
- **THEN** the presentation no longer runs and the interface is shown again

### Requirement: The highlighter draws over the slides until the end

The system SHALL offer, while the presentation runs, a highlighter that the key **H** turns on and off, with no modifier. While it is on, a small indicator, the highlighter pictogram of `assets/pictos/`, SHALL be shown right before the slide number, the pointer over the screen SHALL show a crosshair cursor, and a drag with the primary button SHALL draw a stroke that follows the pointer: the color `#ffe14d`, 18 screen pixels wide at the zoom of the slide on which it is drawn, round caps and round joins, and every stroke of the screen SHALL be composited as one group at 45 % opacity, so that the places where strokes or parts of a stroke overlap are not darker. A click without a move SHALL draw a round dot of the same width. While the highlighter is on, a click SHALL NOT go to the next slide; the keys keep moving through the slides. A stroke SHALL be anchored in the coordinates of the document, on the page of the slide on which it was drawn: it SHALL keep its place on the content when the view changes, SHALL be drawn again when the user comes back to that slide or reaches another slide that shows the same place, SHALL be drawn above the shapes and SHALL be covered, like the shapes, outside the frame. The key **E** SHALL erase every stroke of the presentation, of every page, without ending it. Ending the presentation SHALL erase every stroke. A stroke SHALL never be part of the document: it SHALL NOT be written in the file, SHALL NOT be an undo step and SHALL NOT be in an export.

#### Scenario: H turns the highlighter on and off
- **WHEN** the presentation runs and the user presses H, and then presses H again
- **THEN** the highlighter indicator is shown after the first press and hidden after the second

#### Scenario: A drag draws a yellow stroke
- **WHEN** the presentation runs, the user presses H and drags 200 pixels across the slide
- **THEN** a stroke of `#ffe14d`, 18 pixels wide with round caps, follows the drag, the group of the strokes is drawn at 45 % opacity, and the presentation still shows the same slide

#### Scenario: Overlapping strokes do not darken
- **WHEN** the highlighter is on and the user draws two strokes that cross each other
- **THEN** the pixel at the crossing has the same color as a pixel of one stroke alone

#### Scenario: A stroke stays with its slide
- **WHEN** the highlighter is on, the user draws a stroke on the slide "A", presses Right to show "B", and presses Left to show "A" again
- **THEN** the stroke is drawn again at the same place on the content of "A"

#### Scenario: E erases every stroke
- **WHEN** the user drew a stroke on "A" and a stroke on "B" and presses E
- **THEN** no stroke is drawn on "B", none is drawn on "A" when the user goes back to it, and the presentation still runs

#### Scenario: The strokes go with the presentation
- **WHEN** the user drew a stroke during a presentation, presses Escape and starts the presentation again
- **THEN** no stroke is drawn on the board after Escape, and none is drawn in the new presentation

#### Scenario: The strokes are never saved
- **WHEN** the user draws a stroke during a presentation, presses Escape, saves, and presses the undo shortcut
- **THEN** the saved document is the one before the presentation, with no stroke, and the undo undoes the step made before the presentation

### Requirement: The presentation is accessible and speaks both languages

The system SHALL expose the presentation to assistive technology as a region (`role="region"`) named "Presentation" in English and "Présentation" in French, holding a polite live region (`aria-live="polite"`) that announces each slide when it is reached, the first one included: "Slide 3 of 12: Intro" in English and "Diapositive 3 sur 12 : Intro" in French, with the number, the number of slides and the name of the frame. The highlighter indicator SHALL be named "Highlighter" in English and "Surligneur" in French. The words SHALL follow the language of the interface (see `i18n`).

#### Scenario: The slide is announced
- **WHEN** the sequence is "Intro", "Plan" in English, the user starts the presentation and presses Right
- **THEN** the live region read "Slide 1 of 2: Intro" at the start and reads "Slide 2 of 2: Plan" after Right

#### Scenario: The presentation speaks French
- **WHEN** the interface is in French, the sequence is "Intro", "Plan", the user starts the presentation and presses H
- **THEN** the region is named "Présentation", the live region reads "Diapositive 1 sur 2 : Intro", and the indicator is named "Surligneur"

### Requirement: The sequence gives the pages of the PDF of the presentation

The system SHALL take the order of the pages of a PDF of the presentation (see "The Presentation scope gives one page per slide" in `export`) from the sequence of slides as it is when the user confirms the Export dialog: a reorder in the panel, by a drag or by Move up and Move down, SHALL change the order of the pages, an undo or a redo of a reorder SHALL give the order it restores, a frame that the document lost SHALL give no page, and a frame that the document gained SHALL give the last page. Renaming a slide SHALL change no page of the file, since the name of a frame is not drawn. Exporting the presentation SHALL NOT change the sequence, the transition or the panel: an open panel SHALL stay open with the same rows, and the export SHALL add no undo step.

#### Scenario: Desktop: a reordered sequence is the order of the PDF
- **WHEN** in the desktop app a page holds the frames "A", "B" and "C", created in that order, holding the Post-its "One", "Two" and "Three", the user opens the Presentation panel, selects the row of "C", presses Move up twice, and exports the presentation as a PDF
- **THEN** the file holds three pages whose texts hold "Three", "One" and "Two" in that order, and the panel is still open and lists "C", "A", "B"

#### Scenario: Desktop: an undone reorder gives back the order of the PDF
- **WHEN** in the desktop app the same document is reordered to "C", "A", "B", the user presses undo once, and exports the presentation as a PDF
- **THEN** the file holds three pages whose texts hold "One", "Two" and "Three" in that order

### Requirement: A slide shows the background color of its page

The system SHALL draw each slide of a running presentation on the background color of the page that holds its frame (see "Each page has a background color" in `pages`): inside the frame, every point that no shape covers SHALL be of that color, `#f2f2f2` for a page with the default background. Going to a slide of another page SHALL show the background color of that page at once. The cover that hides the outside of the frame (see "The presentation shows the slide alone, full screen") SHALL stay the board grey `#f2f2f2` whatever the background of the page, so that the slide reads as a rectangle on the screen. No grid is drawn on a slide, whatever the color of its page. Ending the presentation SHALL show the board of the page that becomes current on its own background color. The presentation SHALL NOT change the background color of any page.

#### Scenario: The slide is drawn on the color of its page
- **WHEN** the page that holds the frame "A" has the background `#d6edfe`, a Crew bar lies in the left half of "A", and the user starts the presentation
- **THEN** the pixel at the middle of the right half of the frame, where no shape is drawn, is `#d6edfe`

#### Scenario: The cover around the slide stays the board grey
- **WHEN** the window is 1280 by 800, the page that holds the frame "A" of 1280 by 720 has the background `#000000`, and the user starts the presentation
- **THEN** the pixels of the band from y 0 to y 40 of the window are `#f2f2f2`, and the pixel at the middle of the window, where no shape is drawn, is `#000000`

#### Scenario: Each slide takes the color of its own page
- **WHEN** the first page has the background `#ffe2df` and holds the frame "A", the second page has the default background and holds the frame "B", the transition is cut, the presentation shows "A", and the user presses the right arrow
- **THEN** the empty middle of the slide "A" was `#ffe2df`, and the empty middle of the slide "B" is `#f2f2f2`

#### Scenario: Escape gives back the board on the color of its page
- **WHEN** the first page has the background `#ffe2df`, holds no frame and is current, the second page has the default background and holds the frame "B", the only slide, and the user starts the presentation and presses Escape
- **THEN** the first page is current and the board is drawn on `#ffe2df`

### Requirement: Online, only an owner starts the presentation

On a page joined to an online board as a guest or a reader, the Presentation button SHALL stay hidden (archived spec `sharing`), so the Presentation panel and its Present button are out of reach, and the shortcut Cmd/Ctrl+Enter SHALL NOT start a presentation. A page joined as an owner, and a page that is not online, SHALL start it as before; an owner's presentation is followed by the others (spec `facilitation`).

#### Scenario: A guest cannot present
- **GIVEN** a signed-in owner and a guest on an online board holding one frame
- **WHEN** the guest, with the focus on the board, presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the guest's page shows no Presentation button and no Present button, and neither the guest's page nor the owner's shows a presentation

#### Scenario: A reader's shortcut starts nothing
- **GIVEN** a signed-in owner and a reader on an online board holding one frame
- **WHEN** the reader, with the focus on the board, presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the reader's page shows no presentation, and neither does the owner's

#### Scenario: An owner presents online
- **GIVEN** a signed-in owner on an online board holding one frame
- **WHEN** the owner presses Cmd+Enter on macOS or Ctrl+Enter elsewhere
- **THEN** the owner's page shows the presentation of the frame

### Requirement: The Presentation button follows the Presentation family

The system SHALL show the Presentation button of the Display group (see "The Presentation button opens the Presentation panel") only while the tool set of the current page offers the Presentation family to the session (see "Each page has a tool set of four families in two columns" in `pages`), in addition to the rule of "Online, only an owner starts the presentation". When the family stops being offered while the Presentation panel is open — by a switch of the Tools dialog, an undo or a redo, a remote change or a switch of page — the panel SHALL close. Hiding the family SHALL NOT change the sequence of the slides or the frames, and SHALL NOT prevent playing an existing presentation: the shortcut Cmd+Enter on macOS and Ctrl+Enter elsewhere and the entries Present and Present from here of the View menu of the desktop app SHALL start it as before (see "The presentation starts from the panel, the keyboard and the menu"), and a running presentation SHALL behave as before. The Frame tile follows the same family (see `icon-toolbar`, "The palette offers the families of the tool set of the current page").

#### Scenario: Hiding Presentation hides the Presentation button
- **WHEN** the current page of a local document hides the Presentation family in its Owner column
- **THEN** the Display group shows no Presentation button and the palette shows no Frame tile

#### Scenario: Hiding Presentation closes the open panel
- **WHEN** the Presentation panel is open, and the user opens the Tools dialog of the current page, turns the Presentation switch of the Owner column off and closes the dialog
- **THEN** the Presentation panel is closed and no Presentation button is shown

#### Scenario: An existing presentation still plays with Presentation hidden
- **WHEN** the document holds the frames "A" and "B" in its sequence, the current page hides the Presentation family in its Owner column, the focus is on the board, and the user presses Cmd+Enter on macOS or Ctrl+Enter elsewhere, then the right arrow key
- **THEN** the presentation runs and shows the slide "A", then the slide "B"

#### Scenario: A frame stays selectable with Presentation hidden
- **WHEN** the current page holds the frame "A", hides the Presentation family in its Owner column, and the user clicks the border of the frame
- **THEN** the frame "A" is the only selected shape
