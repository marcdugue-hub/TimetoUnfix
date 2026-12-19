## MODIFIED Requirements

### Requirement: Camera

The system SHALL move the camera with the wheel and the trackpad by the navigation mode that the user chose with the Trackpad and Mouse buttons of the zoom cluster (see "The cluster opens with the navigation choice" in `zoom-controls`), Trackpad being the mode of a profile that never chose one. In Trackpad mode, a wheel or trackpad scroll SHALL pan the camera by both of its reported axes, and Ctrl with the wheel, or a pinch, SHALL zoom around the pointer position so that the point under the pointer stays where it is. In Mouse mode, every wheel input that reports a vertical delta SHALL zoom around the pointer position, with or without Shift, Ctrl, Alt or Cmd held, by exactly the zoom that Ctrl with the same wheel input gives in Trackpad mode, and its horizontal delta SHALL be ignored; a wheel input that reports a horizontal delta only SHALL leave the camera as it is. The mode alone SHALL decide the rule: the system SHALL NOT guess the device from the events, their sizes or their rhythm. Zoom SHALL stay between 5 % and 800 %. The system SHALL also be able to zoom to a level that the user chooses, about the centre of the visible board area (the controls are in `zoom-controls`): the document point under that centre SHALL stay under it, and the level SHALL be kept within the same bounds. A change of the camera SHALL NOT change the document. Shapes keep their document coordinates whatever the camera does. A recorded session and a file SHALL replay a wheel input exactly as it was recorded, whatever navigation mode the profile that replays it has chosen, so that the sessions recorded before the navigation choice existed replay unchanged.

#### Scenario: Wheel pans the canvas
- **WHEN** the user scrolls the wheel down by 100 pixels over the canvas
- **THEN** every shape appears 100 screen pixels higher and no shape has moved in the document

#### Scenario: Ctrl and wheel zoom around the pointer
- **WHEN** the user zooms in with Ctrl and the wheel while the pointer is over a given point of a Base
- **THEN** the Base appears larger and that point of the Base is still under the pointer

#### Scenario: Zoom is bounded
- **WHEN** the user zooms out repeatedly with Ctrl and the wheel
- **THEN** the zoom stops at 5 %, and likewise stops at 800 % when zooming in

#### Scenario: Trackpad mode pans on both axes
- **WHEN** the Trackpad button is pressed and the user scrolls 60 pixels to the right and 100 pixels down at once over the canvas
- **THEN** every shape appears 60 screen pixels further left and 100 screen pixels higher, and the zoom is unchanged

#### Scenario: Mouse mode zooms around the pointer
- **WHEN** the user presses the Mouse button and turns the wheel up by 100 pixels, with no key held, while the pointer is over a given point of a Base
- **THEN** the Base appears larger, that point of the Base is still under the pointer, and the zoom is the one that Ctrl and a wheel turn of 100 pixels up give in Trackpad mode

#### Scenario: Mouse mode zooms out on a wheel turn down
- **WHEN** the Mouse button is pressed and the user turns the wheel down by 100 pixels over the canvas
- **THEN** the zoom is below 100 % and the document point under the pointer is still under it

#### Scenario: Mouse mode zooms with a modifier held
- **WHEN** the Mouse button is pressed and the user turns the wheel up by 100 pixels three times, once with Shift held, once with Ctrl held and once with Alt held
- **THEN** each turn zooms in by the same factor around the pointer, and no shape is selected, moved or copied

#### Scenario: Mouse mode ignores a horizontal scroll
- **WHEN** the Mouse button is pressed and the user scrolls 100 pixels to the right with no vertical delta
- **THEN** the camera has neither panned nor zoomed

#### Scenario: Mouse mode zoom is bounded
- **WHEN** the Mouse button is pressed and the user turns the wheel down many times, then up many times
- **THEN** the zoom stops at 5 %, then stops at 800 %

#### Scenario: A recorded wheel pan replays as a pan in Mouse mode
- **GIVEN** a session recorded in Trackpad mode in which the wheel panned the camera
- **WHEN** the session is replayed in a page whose profile chose Mouse
- **THEN** the replayed camera is exactly the recorded one, panned and not zoomed

#### Scenario: A Mouse mode zoom replays in Trackpad mode
- **GIVEN** a session recorded in Mouse mode in which the wheel zoomed the camera
- **WHEN** the session is replayed in a page whose profile chose Trackpad
- **THEN** the replayed camera is exactly the recorded one, zoomed and not panned

### Requirement: The board is read-only during a presentation

The system SHALL make the board read-only while a presentation runs (see `presentation`), for the presenter and for a participant who follows it (see "The presentation of an owner is followed by every participant" in `facilitation`): no press, drag, double press, right press, middle press or Alt, Shift or Control press on the screen SHALL select, deselect, create, move, resize, turn, connect, duplicate or open a shape, or draw a rectangle, a lasso or a "+" marker; no key and no clipboard event SHALL reach the board, the selection or the history; the wheel and the zoom gesture SHALL move neither the view of the slide nor the camera of the editor, in either navigation mode; Space SHALL NOT turn on the temporary Hand (see "Space and a drag pan the board with a temporary Hand") and a middle-button drag SHALL NOT pan (see "A middle-button drag pans the board"); no hover cursor of a shape, no hand cursor and no tooltip SHALL be shown. The presses, the keys and the wheel of the presentation SHALL do only what `presentation` and `laser-pointer` give them. When the presentation ends, the board SHALL react again exactly as before it started.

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

#### Scenario: The board reacts again after a presentation
- **WHEN** the user starts the presentation, presses Escape, and clicks a Crew bar
- **THEN** the Crew bar is selected

### Requirement: The mouse and pen gestures stay the same on every device

The gestures of this spec SHALL be those of a mouse and of a pen, and SHALL stay unchanged on every device class of `touch-input`, a tablet and a phone included: a mouse or pen press on the background draws a rectangle, on a shape selects and drags it, the wheel moves the camera by the navigation mode of the profile (see "Camera"), Space and a drag pan with the temporary Hand, and a middle-button drag pans, as the other requirements of this spec state. A touch pointer SHALL follow `touch-input` instead, unchanged by the navigation mode, and the phone class, which is view only, SHALL also refuse every change a mouse gesture would make (see "A phone is view only" in `touch-input`); the camera gestures of the mouse (the wheel in both modes, Space and a drag, a middle-button drag) SHALL still move the camera of a phone, as they move the camera of a view-only board and of an online reader (see "A reader's board is read-only" in `online-client`).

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

## ADDED Requirements

### Requirement: Space and a drag pan the board with a temporary Hand

The system SHALL turn on a temporary Hand while the user holds Space with the focus on the board, that is anywhere but in an open text, a text field, a dialog, a menu or a focused control of the page; there Space SHALL keep its normal behavior (it types a space, presses the button, chooses the menu entry). While the Hand is on, the cursor over the board SHALL be an open hand, and a primary press of the mouse or of a pen anywhere on the board — on the background, on a shape, inside a Base, on a resize, rotation, connection or text box handle — SHALL start a pan instead of anything that press would otherwise do: the cursor SHALL be a closed hand while the button is held, and the camera SHALL move so that the document point under the pointer at the press stays under the pointer, at every zoom. While the Hand is on, the board SHALL receive no click, double press, right press, selection, creation, move, resize, rotation, connection, rectangle, lasso, duplicate or laser press, so that a press released without moving SHALL leave the selection as it was; the controls of the page (top bar, palette, toolbars, zoom cluster, panels) SHALL keep working, and a press on one of them SHALL do what it does without Space. Space SHALL NOT scroll the page nor reach the board as a key. When Space is released with no button held, the Hand SHALL turn off at once and the tool and the cursor of before SHALL come back, an armed tool still armed. When Space is released during a pan, the pan SHALL go on until the button is released, and the Hand SHALL then turn off. While Space stays held after the release of the button, the Hand SHALL stay on for another drag. Space pressed while another gesture of the board runs (a drag, a rectangle, a lasso, a resize, a connector, a finger) SHALL leave that gesture in control, and SHALL NOT turn the Hand on before Space is released and pressed again. The repeats of a held Space SHALL change nothing. When the window loses the focus or the browser cancels the pointer, the system SHALL end a running pan where it is and turn the Hand off, so that it never stays on with Space up. A touch pointer SHALL follow `touch-input` whether Space is held or not.

#### Scenario: Holding Space shows an open hand
- **WHEN** the pointer is over the board and the user holds Space
- **THEN** the cursor over the board is an open hand, and it is the cursor of before once Space is released

#### Scenario: A Space drag on the background pans the board
- **WHEN** the user holds Space, presses on the background, drags 120 pixels to the right and 40 pixels down and releases
- **THEN** every shape appears 120 screen pixels further right and 40 lower, the cursor was a closed hand during the drag, and no rectangle was drawn

#### Scenario: A Space drag on a shape pans and moves nothing
- **WHEN** a Base is selected and the user holds Space, presses on a Crew bar and drags it 100 pixels to the right
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A Space drag from a handle resizes nothing
- **WHEN** a Base is selected and the user holds Space, presses its bottom right resize handle and drags 80 pixels
- **THEN** the view moved by 80 screen pixels and the Base keeps its size and its place in the document

#### Scenario: The Space pan follows the pointer at any zoom
- **WHEN** the camera is at 200 % and the user holds Space, presses over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A Space press without a drag keeps the selection
- **WHEN** a Base is selected and the user holds Space, clicks the empty background, then clicks a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A Space double press and right press do nothing on the board
- **WHEN** the user holds Space, double-presses a Post-it, then right-presses it
- **THEN** no shape is open for editing and no context menu is shown

#### Scenario: Releasing Space restores the armed tool
- **WHEN** the user arms the Crew tile, holds Space, clicks the board, drags the board by 60 pixels, releases Space, and clicks the empty board
- **THEN** no Crew was created by the click or the drag with Space, the view moved by 60 screen pixels, and the click after Space created one Crew

#### Scenario: Releasing Space during a pan finishes the pan
- **WHEN** the user holds Space, presses on the background, drags 50 pixels, releases Space, drags 50 more pixels and releases the button
- **THEN** the view moved by 100 screen pixels, the cursor is no longer a hand, and a following drag on the background draws a rectangle

#### Scenario: The Hand stays while Space is held
- **WHEN** the user holds Space, drags the board by 50 pixels, releases the button, and drags by 50 pixels again without releasing Space
- **THEN** the view moved by 100 screen pixels and the cursor is an open hand

#### Scenario: Space during a drag leaves the drag in control
- **WHEN** the user presses on a Crew bar, drags it 40 pixels, presses Space, drags 40 more pixels and releases the button and then Space
- **THEN** the Crew bar moved by 80 screen pixels, the view did not move, and no hand cursor was shown

#### Scenario: A repeated Space keeps the Hand
- **WHEN** the user holds Space long enough for the key to repeat, then drags the board by 60 pixels
- **THEN** the view moved by 60 screen pixels and the cursor is an open hand until Space is released

#### Scenario: Focus loss turns the Hand off
- **WHEN** the user holds Space, presses on the background and drags 50 pixels, then the window loses the focus and Space is released elsewhere
- **THEN** the pan ended where it was, the cursor is no longer a hand when the window comes back, and a drag on the background draws a rectangle

#### Scenario: A canceled pointer ends the Hand pan
- **WHEN** the user holds Space, presses on the background, drags 50 pixels and the browser cancels the pointer
- **THEN** the view kept the 50 screen pixels of the pan, and a following move of the pointer does not pan

#### Scenario: Space in an open text types a space
- **WHEN** a Post-it is open for editing with "Plan" and the user presses Space and types "B"
- **THEN** the Post-it holds "Plan B" and no hand cursor was shown

#### Scenario: Space on a focused button presses it
- **WHEN** the plus button of the zoom cluster has the focus at 100 % and the user presses Space
- **THEN** the zoom is 110 % and no hand cursor was shown

#### Scenario: Space in a text field types a space
- **WHEN** the rename field of a page has the focus and the user types "My page"
- **THEN** the field holds "My page" and no hand cursor was shown

#### Scenario: A control still works while Space is held
- **WHEN** the camera is at 100 % and the user holds Space and clicks the plus button of the zoom cluster
- **THEN** the zoom is 110 % and the view did not pan

### Requirement: A middle-button drag pans the board

The system SHALL pan the camera when the user presses the middle mouse button over the board and drags, in both navigation modes and without Space: the cursor SHALL be a closed hand while the button is held, and the camera SHALL move exactly as a pan of the temporary Hand does (see "Space and a drag pan the board with a temporary Hand"). A middle press, a middle drag and a middle release over the board SHALL NOT select, deselect, move, resize, open or create a shape, SHALL NOT end an open text nor change its content, and SHALL leave the armed tool armed. The page SHALL cancel the browser's own handling of a middle press it takes over the board, so that neither the browser's autoscroll nor the middle-click paste of Linux happens. A middle press over a control of the page, outside the board, SHALL keep the behavior it has without this change. A middle press during another gesture of the board SHALL leave that gesture in control.

#### Scenario: A middle drag pans the board in Trackpad mode
- **WHEN** the Trackpad button is pressed and the user drags the background by 120 pixels to the right with the middle button
- **THEN** every shape appears 120 screen pixels further right and no rectangle was drawn

#### Scenario: A middle drag pans the board in Mouse mode
- **WHEN** the Mouse button is pressed and the user drags the background by 120 pixels to the right with the middle button
- **THEN** every shape appears 120 screen pixels further right and no rectangle was drawn

#### Scenario: A middle drag on a shape moves nothing
- **WHEN** a Base is selected and the user presses a Crew bar with the middle button and drags it 100 pixels
- **THEN** the view moved by 100 screen pixels, the Crew bar has not moved in the document, and the Base is still the only selected shape

#### Scenario: A middle drag shows a closed hand
- **WHEN** the user presses the middle button over the board and drags without releasing
- **THEN** the cursor over the board is a closed hand, and it is the cursor of before after the release

#### Scenario: The middle drag follows the pointer at any zoom
- **WHEN** the camera is at 50 % and the user presses the middle button over a given point of a Base and drags 100 pixels
- **THEN** that point of the Base is under the pointer at the end of the drag

#### Scenario: A middle click on a shape changes nothing
- **WHEN** a Base is selected and the user clicks a Post-it with the middle button
- **THEN** the Base is still the only selected shape, no shape is open for editing, and the history holds no new step

#### Scenario: The browser does not act on a middle press over the board
- **WHEN** the user presses and releases the middle button over the board
- **THEN** the page canceled the default action of the press and of the middle click, so that no autoscroll starts and no text is pasted

#### Scenario: A middle drag keeps an open text open
- **WHEN** a Post-it is open for editing with "Plan" and the user drags the board by 80 pixels with the middle button
- **THEN** the view moved by 80 screen pixels and the Post-it is still open for editing with "Plan"

#### Scenario: A middle press on a control keeps its behavior
- **WHEN** the user presses the middle button over the plus button of the zoom cluster and drags 80 pixels
- **THEN** the view did not pan and the zoom is unchanged

#### Scenario: A middle drag keeps the armed tool
- **WHEN** the user arms the Crew tile, drags the board by 60 pixels with the middle button, then clicks the empty board
- **THEN** the view moved by 60 screen pixels and the click created one Crew

### Requirement: Navigating is camera state and never an undo step

The system SHALL treat every pan and zoom made with the wheel, the trackpad, the temporary Hand and the middle button as a change of the camera of the page alone: it SHALL NOT change the document or the selection, SHALL NOT add an undo step, SHALL NOT clear the redo stack, and undo or redo SHALL NOT change the camera. On an online board it SHALL send no document patch, so that the other participants' boards and the document of the server are unchanged. A participant led by a facilitator (see "Every participant follows the facilitator's page" in `facilitation`) SHALL move its own camera with these gestures outside a presentation, without leaving the facilitator's lead and without moving any other participant's camera.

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
