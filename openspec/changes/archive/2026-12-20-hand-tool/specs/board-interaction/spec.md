## ADDED Requirements

### Requirement: The Hand tool pans the board with a primary drag

The system SHALL offer a Hand tool, turned on by the Hand toggle of the zoom cluster (see "The cluster holds the Hand toggle" in `zoom-controls`) or by the H key with no modifier and the focus on the board. While it is on, the cursor over the board SHALL be an open hand, and a primary mouse or pen press anywhere on the board SHALL pan exactly as the temporary Hand does (see "Space and a drag pan the board with a temporary Hand"), with the same cursors, and SHALL NOT select, deselect, open, create, resize, turn, connect or move anything. The controls of the page SHALL keep working. H and V SHALL leave the Hand state unchanged when focus is inside a menu. A touch pointer SHALL follow `touch-input`. While a presentation runs, presented or followed, the Hand tool SHALL NOT pan, SHALL show no hand cursor and H SHALL keep the role the presentation gives it (see "The board is read-only during a presentation"); the Hand tool SHALL keep its state through the presentation, so that it is on again when the presentation ends if it was on when it started.

#### Scenario: H turns the Hand on
- **WHEN** the pointer is over the board and the user presses H
- **THEN** the Hand toggle is marked `aria-pressed="true"` and the cursor over the board is an open hand

#### Scenario: A Hand drag on the background pans the board
- **WHEN** the Hand tool is on and the user presses on the background, drags 120 pixels to the right and 40 pixels down and releases
- **THEN** every shape appears 120 screen pixels further right and 40 lower, the cursor was a closed hand during the drag, and no rectangle was drawn

#### Scenario: A Hand drag on a shape pans and moves nothing
- **WHEN** a Base is selected, the Hand tool is on and the user presses on a Crew bar and drags it 100 pixels to the right
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A Hand drag from a handle resizes nothing
- **WHEN** a Base is selected, the Hand tool is on and the user presses its bottom right resize handle and drags 80 pixels
- **THEN** the view moved by 80 screen pixels and the Base keeps its size and its place in the document

#### Scenario: The Hand pan follows the pointer at any zoom
- **WHEN** the camera is at 200 %, the Hand tool is on and the user presses over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A Hand click keeps the selection
- **WHEN** a Base is selected, the Hand tool is on and the user clicks the empty background, then clicks a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A Hand double press and right press do nothing on the board
- **WHEN** the Hand tool is on and the user double-presses a Post-it, then right-presses it
- **THEN** no shape is open for editing and no context menu is shown

#### Scenario: The Hand stays on after a pan
- **WHEN** the Hand tool is on and the user drags the board by 50 pixels, releases the button and drags by 50 pixels again
- **THEN** the view moved by 100 screen pixels, the cursor over the board is an open hand and the Hand toggle is still pressed

#### Scenario: Releasing Space keeps the Hand tool
- **WHEN** the Hand tool is on and the user holds Space, releases it, and drags the board by 60 pixels
- **THEN** the view moved by 60 screen pixels, no rectangle was drawn and the Hand toggle is still pressed

#### Scenario: A middle drag keeps the Hand tool
- **WHEN** the Hand tool is on and the user drags the board by 60 pixels with the middle button, then by 60 pixels with the primary button
- **THEN** the view moved by 120 screen pixels and the Hand toggle is still pressed

#### Scenario: A control still works with the Hand on
- **WHEN** the camera is at 100 %, the Hand tool is on and the user clicks the plus button of the zoom cluster
- **THEN** the zoom is 110 %, the view did not pan and the Hand toggle is still pressed

#### Scenario: The Hand toggle keeps an open text open
- **WHEN** a Post-it is open for editing with "Plan", the user presses the Hand toggle and drags the board by 80 pixels
- **THEN** the view moved by 80 screen pixels and the Post-it is still open for editing with "Plan"

#### Scenario: H in an open text types a letter
- **WHEN** a Post-it is open for editing with "Plan" and the user types " H"
- **THEN** the Post-it holds "Plan H" and the Hand toggle is not pressed

#### Scenario: H and V in a text field type letters
- **WHEN** the rename field of a page has the focus and the user types "HV"
- **THEN** the field holds "HV" and the Hand toggle is not pressed

#### Scenario: H and V leave the Hand unchanged in the zoom menu
- **WHEN** a zoom menu item has focus and the user presses H with the Hand off, then presses V in the zoom menu with the Hand on
- **THEN** the Hand stays off after H and on after V, and the zoom menu stays open and keeps focus after each key

#### Scenario: H with the accelerator does not turn the Hand on
- **WHEN** the user presses the accelerator key with H over the board
- **THEN** the Hand toggle is not pressed

#### Scenario: The paste shortcut keeps its role with the Hand on
- **WHEN** a Post-it was copied, the Hand tool is on and the user presses the paste shortcut
- **THEN** the board holds one more Post-it and the Hand toggle is still pressed

#### Scenario: A reader pans with the Hand tool
- **GIVEN** an online board opened by a reader
- **WHEN** the reader presses the Hand toggle and drags the board by 80 pixels
- **THEN** the reader's camera panned by 80 screen pixels and the board of the owner is unchanged

#### Scenario: A mouse drag pans with the Hand on a tablet page
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user presses the Hand toggle and drags the Post-it 40 pixels to the right with the mouse
- **THEN** the view moved by 40 screen pixels and the Post-it has not moved in the document

#### Scenario: A finger drag on a shape keeps its touch behavior with the Hand on
- **GIVEN** a browser emulating a tablet, on a board page holding a selected Post-it
- **WHEN** the user taps the Hand toggle and drags the Post-it 40 pixels to the right with one finger
- **THEN** the Post-it moved as `touch-input` moves it without the Hand, and the Hand toggle is still pressed

#### Scenario: A finger pan on a phone is the same after H
- **GIVEN** a browser emulating a phone, on a board page
- **WHEN** the user presses H, then drags the background by 80 pixels with one finger
- **THEN** the camera panned by 80 screen pixels and the document is unchanged

#### Scenario: The Hand is still on after a presentation
- **WHEN** the Hand tool is on, the user starts the presentation, presses Escape, and drags the background by 60 pixels
- **THEN** the Hand toggle is pressed and the view moved by 60 screen pixels

#### Scenario: A reload starts with the selection tool
- **WHEN** the user turns the Hand tool on and reloads the page
- **THEN** the Hand toggle is not pressed and a drag on the background draws a rectangle

### Requirement: The Hand tool is left for the selection tool or a creation tool

The system SHALL turn the Hand tool off and return to the selection tool when the user presses V with no modifier and the focus on the board, presses Escape on the board, or presses the Hand toggle again; the selection SHALL stay as it is. Choosing a creation tool (a tile of the palette, the Post-it button of the tablet toolbar) SHALL turn the Hand off and arm that tool, and turning the Hand on SHALL disarm an armed creation tool. The Hand and the laser pointer SHALL exclude each other: turning the laser on SHALL turn the Hand off.

#### Scenario: V returns to the selection tool
- **WHEN** the Hand tool is on and the user presses V, then drags on the background over a Post-it
- **THEN** the Hand toggle is not pressed, a rectangle is drawn during the drag, and the Post-it is selected

#### Scenario: V with the Hand off keeps the armed tool
- **WHEN** the user arms the Crew tile, presses V and clicks the empty board
- **THEN** one Crew was created and the Hand toggle is not pressed

#### Scenario: A second press on the toggle leaves the Hand
- **WHEN** a Post-it is selected and the user presses the Hand toggle twice
- **THEN** the Hand toggle is not pressed, the cursor over the background is the cursor of before, and the Post-it is still selected

#### Scenario: A creation tile leaves the Hand and arms its tool
- **WHEN** the Hand tool is on and the user presses the Crew tile of the palette, then clicks the empty board
- **THEN** the Hand toggle is not pressed, the Crew tile was pressed, and the click created one Crew

#### Scenario: Turning the Hand on disarms the armed tool
- **WHEN** the user arms the Crew tile, presses H, drags the board by 60 pixels, presses V and clicks the empty board
- **THEN** no Crew was created, the Crew tile is not pressed, and the view moved by 60 screen pixels

#### Scenario: The laser toggle turns the Hand off
- **WHEN** the Hand tool is on and the user presses the laser toggle
- **THEN** the laser toggle is pressed and the Hand toggle is not pressed

#### Scenario: H during a presentation is the highlighter
- **WHEN** the presentation shows a slide, the user presses H, then ends the presentation
- **THEN** the highlighter was turned on by H and, after the presentation, the Hand toggle is not pressed

## MODIFIED Requirements

### Requirement: Escape clears the selection

Pressing Escape on the board SHALL clear the selection, as a click on the empty board does, in the local mode and on an online board: it is one gesture and SHALL record no undo step. Escape SHALL keep first every meaning it already has, and then SHALL NOT clear the selection: canceling a running gesture (see "Canceling a gesture"), closing a dialog, a menu, a list or a field of the page, closing the text editor of an open shape, leaving the presentation or the laser pointer, leaving the Hand tool (see "The Hand tool is left for the selection tool or a creation tool"), disarming an armed tool, and clearing a selected text box (see `text-box`). A press of Escape with nothing selected changes nothing.

#### Scenario: Escape clears the selection
- **WHEN** a Post-it is selected and the user presses Escape
- **THEN** no shape is selected

#### Scenario: Escape records no undo step
- **GIVEN** the user has created a Post-it from the toolbar, and it is selected
- **WHEN** the user presses Escape, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** no shape is selected after Escape, the Post-it is gone after the undo, and back after the redo

#### Scenario: Escape disarms an armed tool before it clears the selection
- **GIVEN** a Post-it is selected and the user has armed a Crew tool in the palette
- **WHEN** the user presses Escape, then Escape again
- **THEN** after the first Escape no tool is armed and the Post-it is still selected, and after the second no shape is selected

#### Scenario: Escape that closes the context menu keeps the selection
- **GIVEN** a Post-it is selected and its context menu is open
- **WHEN** the user presses Escape
- **THEN** the menu is closed and the Post-it is still selected

#### Scenario: Escape that closes the text editor keeps the shape selected
- **GIVEN** the text of a Post-it is open in the text editor
- **WHEN** the user presses Escape
- **THEN** the text editor is closed and the Post-it is the only selected shape

#### Scenario: Escape leaves the Hand before it clears the selection
- **GIVEN** a Post-it is selected and the user has turned the Hand tool on with its toggle
- **WHEN** the user presses Escape, then Escape again
- **THEN** after the first Escape the Hand toggle is not pressed and the Post-it is still selected, and after the second no shape is selected

### Requirement: Navigating is camera state and never an undo step

The system SHALL treat every pan and zoom made with the wheel, the trackpad, the temporary Hand, the Hand tool and the middle button as a change of the camera of the page alone: it SHALL NOT change the document or the selection, SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the camera. Turning the Hand tool on or off SHALL NOT change the document or the selection, SHALL NOT add an undo step and SHALL NOT clear the redo stack either. On an online board it SHALL send no document patch, so that the other participants' boards and the document of the server are unchanged. A participant led by a facilitator (see "Every participant follows the facilitator's page" in `facilitation`) SHALL move its own camera with these gestures outside a presentation, without leaving the facilitator's lead and without moving any other participant's camera.

#### Scenario: Navigating adds no undo step
- **WHEN** the user drags a Base, zooms with the wheel in Mouse mode, pans with Space and a drag, pans with the middle button, and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the camera is the one the last pan left

#### Scenario: Navigating keeps the redo stack
- **WHEN** the user drags a Base, presses the undo shortcut, pans with the wheel, with Space and a drag and with the middle button, and presses the redo shortcut
- **THEN** the Base is at its dragged position again and the camera is the one the last pan left

#### Scenario: Navigating sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob zooms with the wheel in Mouse mode, pans with Space and a drag and pans with the middle button
- **THEN** Bob's camera zoomed and then panned by both drags, Bob's page sent no document patch, and Ada's camera and document are unchanged

#### Scenario: A led participant navigates its own camera
- **GIVEN** Ada leads an online board of the pages "Today" and "Target", both shared with the guest link, and Bob, a guest whose profile chose Mouse, follows her on "Today"
- **WHEN** Bob turns the wheel up by 100 pixels and drags the board by 80 pixels with the middle button, then Ada switches to "Target"
- **THEN** Bob's camera zoomed and panned while Ada's did not move, and within one second Bob's page control shows "Target"

#### Scenario: The Hand tool adds no undo step
- **WHEN** the user drags a Base, presses H, drags the board by 80 pixels, presses V and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag, the camera is the one the Hand drag left, and the redo shortcut puts the Base at its dragged position again

#### Scenario: A Hand tool pan sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob turns the Hand tool on with its toggle and drags the board by 80 pixels
- **THEN** Bob's camera panned by 80 screen pixels, Bob's page sent no document patch, and Ada's camera and document are unchanged

### Requirement: The board is read-only during a presentation

The system SHALL make the board read-only while a presentation runs (see `presentation`), for the presenter and for a participant who follows it (see "The presentation of an owner is followed by every participant" in `facilitation`): no press, drag, double press, right press, middle press or Alt, Shift or Control press on the screen SHALL select, deselect, create, move, resize, turn, connect, duplicate or open a shape, or draw a rectangle, a lasso or a "+" marker; no key and no clipboard event SHALL reach the board, the selection or the history; the wheel and the zoom gesture SHALL move neither the view of the slide nor the camera of the editor, in either navigation mode; Space SHALL NOT turn on the temporary Hand (see "Space and a drag pan the board with a temporary Hand"), a middle-button drag SHALL NOT pan (see "A middle-button drag pans the board"), and a primary drag SHALL NOT pan with the Hand tool on (see "The Hand tool pans the board with a primary drag"), whose state SHALL be kept for the end of the presentation; no hover cursor of a shape, no hand cursor and no tooltip SHALL be shown. The presses, the keys and the wheel of the presentation SHALL do only what `presentation` and `laser-pointer` give them. When the presentation ends, the board SHALL react again exactly as before it started.

#### Scenario: A drag on a shape moves nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar, the highlighter is off, and the user drags the Crew bar by 100 pixels
- **THEN** after Escape the Crew bar is at its place, the selection is the one before the presentation, and the history is unchanged

#### Scenario: A double press opens nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Post-it and the user double-presses the Post-it
- **THEN** no shape is open for editing, and after Escape no shape is open for editing either

#### Scenario: A right press opens no menu during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar and the user right-presses it
- **THEN** no context menu is shown and the presentation still shows the same slide

#### Scenario: The clipboard does nothing during a presentation
- **WHEN** a Crew bar was copied before the presentation, the presentation runs and the user presses the paste shortcut, the cut shortcut and the duplicate shortcut
- **THEN** after Escape the document holds the shapes it held before the presentation and the history is unchanged

#### Scenario: The wheel does nothing during a presentation
- **WHEN** the presentation shows a slide and the user turns the wheel by 300 pixels, then holds Control and turns it
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The Mouse mode wheel does nothing during a presentation
- **WHEN** the Mouse button was pressed before the presentation, the presentation shows a slide and the user turns the wheel up by 300 pixels
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: Space and a middle drag pan nothing during a presentation
- **WHEN** the presentation shows a slide, the user holds Space and drags by 100 pixels, releases Space, then drags by 100 pixels with the middle button
- **THEN** the slide is still fitted to the screen, no hand cursor was shown, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The wheel does nothing on a followed slide
- **GIVEN** Ada presents an online board and Bob follows the presentation, Bob's profile having chosen Mouse
- **WHEN** Bob turns the wheel up by 300 pixels and drags by 100 pixels with the middle button
- **THEN** Bob's slide is still fitted to the screen and shows the slide Ada shows

#### Scenario: The Hand pans nothing during a presentation
- **WHEN** the Hand tool is on, the presentation shows a slide and the user drags by 100 pixels
- **THEN** the slide is still fitted to the screen, the cursor over the board is not a hand, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The Hand pans nothing on a followed slide
- **GIVEN** Ada presents an online board and Bob, who turned the Hand tool on with its toggle before, follows the presentation
- **WHEN** Bob drags by 100 pixels over his slide
- **THEN** Bob's slide is still fitted to the screen and shows the slide Ada shows, and the cursor over Bob's board is not a hand

#### Scenario: The board reacts again after a presentation
- **WHEN** the user starts the presentation, presses Escape, and clicks a Crew bar
- **THEN** the Crew bar is selected

### Requirement: The mouse and pen gestures stay the same on every device

The gestures of this spec SHALL be those of a mouse and of a pen, and SHALL stay unchanged on every device class of `touch-input`, a tablet and a phone included: a mouse or pen press on the background draws a rectangle, on a shape selects and drags it, the wheel moves the camera by the navigation mode of the profile (see "Camera"), Space and a drag pan with the temporary Hand, a middle-button drag pans, and a primary drag pans with the Hand tool on, as the other requirements of this spec state. A touch pointer SHALL follow `touch-input` instead, unchanged by the navigation mode, and the phone class, which is view only, SHALL also refuse every change a mouse gesture would make (see "A phone is view only" in `touch-input`); the camera gestures of the mouse (the wheel in both modes, Space and a drag, a middle-button drag, a primary drag with the Hand tool turned on by H, since a phone shows no zoom cluster) SHALL still move the camera of a phone, as they move the camera of a view-only board and of an online reader (see "A reader's board is read-only" in `online-client`).

#### Scenario: A mouse drag on the background of a tablet page draws a rectangle
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user presses the mouse on an empty place of the board and drags over the Post-it
- **THEN** a rectangle is drawn during the drag, the Post-it is selected, and the camera has not moved

#### Scenario: A mouse drag on a shape of a tablet page moves it
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user drags the Post-it 40 pixels to the right with the mouse
- **THEN** the Post-it has moved right by 40 screen pixels and Cmd/Ctrl+Z puts it back

#### Scenario: A Mouse mode wheel zooms on a tablet page
- **GIVEN** a browser emulating a tablet, on a board page whose profile chose Mouse
- **WHEN** the user turns the mouse wheel up by 100 pixels over the board
- **THEN** the zoom is above 100 % and the document point under the pointer is still under it

#### Scenario: A mouse wheel zooms and a middle drag pans on a phone page
- **GIVEN** a browser emulating a phone, on a board page whose profile chose Mouse
- **WHEN** the user turns the mouse wheel up by 100 pixels, then drags the board by 80 pixels with the middle button
- **THEN** the camera zoomed in and then panned by 80 screen pixels, and the document is unchanged

#### Scenario: A reader zooms with the wheel and pans with the Hand
- **GIVEN** an online board opened by a reader whose profile chose Mouse
- **WHEN** the reader turns the wheel up by 100 pixels, then holds Space and drags the board by 80 pixels
- **THEN** the reader's camera zoomed in and then panned by 80 screen pixels, and the board of the owner is unchanged

#### Scenario: A finger pan is the same in both navigation modes
- **GIVEN** a browser emulating a tablet, on a board page whose profile chose Mouse
- **WHEN** the user drags the background of the board by 80 pixels with one finger
- **THEN** the camera panned by 80 screen pixels and its zoom is unchanged

#### Scenario: A mouse drag pans with the Hand tool on a phone page
- **GIVEN** a browser emulating a phone, on a board page holding a Post-it
- **WHEN** the user presses H, then drags the Post-it 80 pixels to the right with the mouse
- **THEN** the camera panned by 80 screen pixels and the document is unchanged
