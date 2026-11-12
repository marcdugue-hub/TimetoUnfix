## MODIFIED Requirements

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

## ADDED Requirements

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
