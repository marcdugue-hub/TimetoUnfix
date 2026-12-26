## ADDED Requirements

### Requirement: Shift and 1 fits the content of the page

The system SHALL fit the content of the current page in the visible board area (the board area to the right of the palette column, the rectangle about whose centre the zoom controls zoom, see `zoom-controls`; the top bar and the zoom cluster float over it and are not deducted) when the user presses Shift and 1: the camera SHALL show the union of the boxes of every shape and connector of the page at the largest zoom at which that union fits the area with 48 screen pixels on each side, within 5 % to 800 %, centred in the area. A page with no shape SHALL be fitted to exactly 100 % with the document origin at the centre of the area. The same fit SHALL be available from the zoom menu (see `zoom-controls`).

#### Scenario: Shift and 1 fits the content of the page
- **WHEN** a page holds two Bases far apart, the camera is at 100 % far from both, and the user presses Shift and 1
- **THEN** both Bases are fully inside the board area and the number reads the zoom of the new camera

#### Scenario: The fit keeps 48 pixels around the content
- **WHEN** a page holds two Bases far apart and the user presses Shift and 1
- **THEN** the content lies at least 48 screen pixels from every edge of the board area, and touches that margin, within one pixel, on the axis that limits the zoom

#### Scenario: The fit centres the content
- **WHEN** a page holds two Bases far apart and the user presses Shift and 1
- **THEN** the centre of the box of the content is at the centre of the board area, within one pixel

#### Scenario: A small content fits at most 800 %
- **WHEN** a page holds one Base of 10 by 10 document units and the user presses Shift and 1
- **THEN** the camera is at 800 % and the Base is at the centre of the board area

#### Scenario: A large content fits at least 5 %
- **WHEN** a page holds two Bases 100 000 document units apart and the user presses Shift and 1
- **THEN** the camera is at 5 %

#### Scenario: A connector with a free end is part of the content
- **WHEN** a page holds a Base and a connector whose free end lies far from the Base, and the user presses Shift and 1
- **THEN** the Base and the free end of the connector are both inside the board area, 48 pixels from its edges at the least

#### Scenario: An empty page fits to 100 %
- **WHEN** the current page holds no shape, the camera is at 250 % elsewhere, and the user presses Shift and 1
- **THEN** the camera is at 100 % and the document origin is at the centre of the board area

#### Scenario: The fit reads the current page only
- **WHEN** a document has two pages, the first holding two Bases far apart and the second one small Base, and the user switches to the second page and presses Shift and 1
- **THEN** the camera is fitted to the small Base alone

### Requirement: Shift and 2 fits the selection

The system SHALL fit the selection in the visible board area when the user presses Shift and 2, with the same rule, margin and bounds as the fit of the content of the page, the content being the union of the boxes of the selected shapes and connectors. With an empty selection the key SHALL do nothing: no change of the camera, of the selection or of the document.

#### Scenario: Shift and 2 fits the selection
- **WHEN** a page holds three Bases far apart, two of them are selected, and the user presses Shift and 2
- **THEN** the two selected Bases are fully inside the board area, 48 screen pixels from its edges at the least, centred, and the third Base is outside it

#### Scenario: Shift and 2 with an empty selection does nothing
- **WHEN** a page holds Bases, nothing is selected, the camera is at 130 %, and the user presses Shift and 2
- **THEN** the camera is still at 130 % at the same position

#### Scenario: Shift and 2 fits a selected group
- **WHEN** a group is selected and the user presses Shift and 2
- **THEN** the camera shows the whole group, as it shows the union of its members

### Requirement: The fit keys are the physical keys and act on the board

The system SHALL read the fit keys as the physical keys `Digit1` and `Digit2` with Shift and no other modifier, so that they work on every keyboard layout, an AZERTY keyboard included. They SHALL act on the board and on the buttons of the page, never in an open text, a text field or a dialog, which keep the keys, and never during a presentation (see "The board is read-only during a presentation"). A fit SHALL be camera state: it SHALL NOT change the document or the selection, SHALL NOT add an undo step, SHALL NOT clear the redo stack, and on an online board SHALL send no document patch.

#### Scenario: The fit keys work on an AZERTY keyboard
- **WHEN** a page holds two Bases far apart and the user presses the physical key `Digit1` with Shift on a keyboard that types `&` there
- **THEN** the content is fitted as with Shift and 1 on a US keyboard

#### Scenario: A fit key types in an open text
- **WHEN** a post-it is open for editing and the user types Shift and 1, then Shift and 2
- **THEN** the camera is unchanged and the text holds the characters typed

#### Scenario: A fit key types in a text field
- **WHEN** the focus is in the name field of the page control and the user types Shift and 1
- **THEN** the camera is unchanged and the field holds the character typed

#### Scenario: Another modifier is not a fit key
- **WHEN** the user presses the accelerator with Shift and 1, then Alt with Shift and 1
- **THEN** the camera is unchanged

#### Scenario: A fit key works with a button of the page focused
- **WHEN** the plus button has the focus and the user presses Shift and 1
- **THEN** the content is fitted and the focus is still on the plus button

#### Scenario: A fit adds no undo step
- **WHEN** the user drags a Base, presses Shift and 1 and presses the undo shortcut
- **THEN** the Base is back at its position from before the drag and the camera is the fitted one

#### Scenario: A fit keeps the redo stack and the selection
- **WHEN** the user drags a Base, presses the undo shortcut, presses Shift and 1 and presses the redo shortcut
- **THEN** the Base is at its dragged position again, and the selection is the one before the fit

#### Scenario: A fit sends no patch
- **GIVEN** an online board opened by Ada and Bob
- **WHEN** Bob presses Shift and 1 and Shift and 2
- **THEN** Bob's camera changed, Bob's page sent no document patch, and Ada's camera and document are unchanged

#### Scenario: A reader fits the content
- **GIVEN** an online board opened by a reader
- **WHEN** the reader presses Shift and 1
- **THEN** the reader's camera fits the content of the page

#### Scenario: The fit keys do nothing during a presentation
- **WHEN** the presentation shows a slide and the user presses Shift and 1 and Shift and 2
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation
