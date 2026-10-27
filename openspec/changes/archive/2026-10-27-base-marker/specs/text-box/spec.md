# Spec Delta

## MODIFIED Requirements

### Requirement: The text box of a shape is an optional field

The system SHALL let a Base, a Turf, a Crew, a Forum and an avatar carry a text box of their own, held in an optional field of the shape with four numbers, `x`, `y`, `w` and `h`. For a kind whose text lies inside the shape, the four numbers SHALL be fractions of the box of the shape, from its top-left corner, so that the box follows the shape when the shape is resized. For an avatar, whose name lies under its disc and outside the shape, the four numbers SHALL be document units from the top-left corner of the disc; the exact representation is recorded in `design.md`. A shape SHALL carry no text box until the user moves or resizes the box it has, and a shape with no text box SHALL be in the **auto mode** of "A shape without a text box hugs its text": its box is the tight box of its text, computed and never stored. An empty text SHALL have no box: the shape keeps the default area of its kind, the area that avoids the pictogram and the disc (see `shape-icons`), which the user cannot select, and nothing is drawn for it. The field SHALL be written only when it is set, SHALL be read back as it was written, and SHALL NOT change the format version. A Post-it and a free text SHALL NOT carry a text box: their text is their box, and a click on their text SHALL select the shape as before, with no text box outline. A shape that carries a text box SHALL draw its text there instead of in the auto box, wherever the user put it, until the user resets it. A Base drawn as a marker SHALL NOT be given a text box, SHALL NOT draw the one it carries and SHALL NOT let it be moved or resized: while its box is under the threshold it draws its name below its ring (see `base-marker` and `shape-icons`), the four numbers it carries are kept as they are, and they apply again when it is a Base.

#### Scenario: A new shape has no text box
- **WHEN** the user creates a Governance Crew, types "Ops" and leaves the edit mode
- **THEN** the document holds no text box for the Crew and the label is drawn at the top left of the bar, in the box of its text

#### Scenario: A Post-it and a free text carry no text box
- **WHEN** the user creates a Post-it and a free text with a text, selects each in turn and clicks its text
- **THEN** no text box outline is drawn on either, each stays the only selected shape, and dragging its text moves the shape

#### Scenario: The document holds the box as four fractions
- **WHEN** the user selects a Governance Crew holding "Ops", clicks its label and drags it 40 pixels to the right
- **THEN** the document holds a text box for the Crew with four numbers between 0 and 1, and its `x` is larger than the `x` the tight box of the label had

#### Scenario: A shape with a text box draws its text there
- **WHEN** the user moves the label box of a Base holding "Payments" to the bottom of the shape
- **THEN** the label is drawn in the box at the bottom of the Base and no longer in the upper part of the shape

#### Scenario: A marker keeps the text box of its Base
- **WHEN** a Base whose label box was moved is shrunk under the threshold and then grown back into a Base
- **THEN** the marker draws its name below the ring, the document still holds the four numbers, and the Base draws its label in that box again

### Requirement: A click on the text of a single selected shape selects its text box

When exactly one Base, Turf, Crew, Forum or avatar is selected, no gesture is running, its text is not open for editing and its text is not empty, the system SHALL select the text box of that shape when the user makes a click — a press released after moving less than 4 screen pixels — inside the area where its text is drawn. A shape in the auto mode draws its text in the tight box of "A shape without a text box hugs its text", so that box, small and tight, is the area the click selects; a click on the empty part of the default area beside the text SHALL select the shape and SHALL NOT select its box. Selecting the text box SHALL draw its outline in the accent colour with eight resize handles, and SHALL change nothing else: the shape SHALL stay the only selected shape, its own outline and handles SHALL stay, and its toolbar SHALL stay shown. Selecting the text box SHALL NOT be an undo step and SHALL NOT move, resize or edit any shape. The selection SHALL be cleared when the selection of the board changes, when the user presses Escape outside a gesture, when the user clicks outside the text box and the shape, and by any gesture on the shape. A click on the text of a shape that is not selected SHALL select the shape as before and SHALL NOT select its text box. A click with Shift held SHALL NOT select a text box. A Base drawn as a marker SHALL have no selectable text box: a click on the name below its ring SHALL select the marker, SHALL draw no box outline and SHALL offer no handle. A double click on the text, and Enter while the shape is the only selected shape, SHALL still open the text for editing. The text box of a Post-it and of a free text SHALL NOT be selectable, since those kinds carry none.

#### Scenario: A click on the text of an unselected shape selects the shape
- **WHEN** a Governance Crew holding "Ops" is not selected and the user clicks its label
- **THEN** the Crew is the only selected shape and no text box outline is drawn

#### Scenario: A click on the text of the selected shape selects the text box
- **WHEN** a Governance Crew holding "Ops" is the only selected shape and the user clicks its label
- **THEN** the text box is drawn with an outline in the accent colour and eight resize handles, the box hugs the letters of the label, and the Crew is still the only selected shape

#### Scenario: A click beside the text selects the shape only
- **WHEN** a Governance Crew holding "Ops" is the only selected shape and the user clicks the bar in the empty part of its label area, to the right of the text
- **THEN** the Crew stays the only selected shape and no text box outline is drawn

#### Scenario: The toolbar of the shape stays while the text box is selected
- **WHEN** a Base holding "Payments" is the only selected shape and the user clicks its label
- **THEN** the Base toolbar is still shown, with its buttons, and the eight handles of the text box are drawn on the text box and not in the toolbar

#### Scenario: Selecting the text box adds no undo step
- **WHEN** the user creates a Governance Crew, types "Ops", leaves the edit mode, clicks the label, and presses undo once
- **THEN** the label is empty again: the undo reverted the edit session, not a step for the selection of the text box, and one more undo removes the Crew

#### Scenario: A shift-click does not select the text box
- **WHEN** a Governance Crew holding "Ops" and a Turf are selected and the user Shift-clicks the label of the Crew
- **THEN** the Crew leaves the selection, only the Turf remains selected, and no text box outline is drawn

#### Scenario: A press on the shape outside the text box moves the shape
- **WHEN** the text box of a selected Governance Crew is selected and the user presses the bar outside the box and drags it 60 pixels to the right
- **THEN** the Crew has moved 60 pixels, the text box selection is cleared, and the label has moved with the shape

#### Scenario: A click elsewhere clears the text box selection
- **WHEN** the text box of a selected Turf is selected and the user clicks the empty canvas
- **THEN** nothing is selected and no text box outline is drawn

#### Scenario: Escape clears the text box selection
- **WHEN** the text box of a selected Forum is selected and the user presses Escape
- **THEN** no text box outline is drawn, no undo step was added and the Forum is still the only selected shape

#### Scenario: A double click on the text still edits it
- **WHEN** the text box of a selected Crew holding "Ops" is selected and the user double clicks its label
- **THEN** the label is open for editing, with its text in the editor

#### Scenario: Enter still edits the text
- **WHEN** the text box of a selected Crew holding "Ops" is selected and the user presses Enter
- **THEN** the label is open for editing

#### Scenario: A click on the name of an avatar selects its text box
- **WHEN** an avatar named "Alice" is the only selected shape and the user clicks its name under the disc
- **THEN** the name is drawn with an outline in the accent colour and eight resize handles, the box hugs the letters of the name, and the avatar is still the only selected shape

#### Scenario: A click on the name of a marker selects no text box
- **WHEN** a marker with the name "Sales" is the only selected shape and the user clicks its name below the ring
- **THEN** the marker is still the only selected shape and no text box outline and no handle are drawn

### Requirement: A shape with a text box offers to reset it

The system SHALL show a reset button, named "Reset text position" in English and "Replacer le texte" in French, in the toolbar of a Base (see `base-toolbar`), of a Crew, a Forum or a Turf (see `shape-toolbar`) and of an avatar (see `avatars`) when, and only when, the shape carries a text box. A box in the auto mode of "A shape without a text box hugs its text" is not a text box for this button, so a label that hugs its text SHALL show no reset button. A Base drawn as a marker SHALL show no reset button whatever its text box, since its text box does not apply to it. The button SHALL carry `data-testid="reset-text-box"`, SHALL have a tooltip and an accessible name in the language of the interface, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard. Pressing it SHALL remove the text box from the shape, which SHALL draw its text in the auto box of its text again, and SHALL be one undo step; it SHALL NOT change the kind, the position, the size, the text, the font, the text colour, the disc colour, the fill, the parent, the members or the place in the paint order of the shape. The button SHALL NOT be shown for a shape with no text box, nor for a Post-it or a free text.

#### Scenario: The Base toolbar shows the reset button only with a text box
- **WHEN** the user creates a Base, types "Payments", selects the Base and looks at its toolbar, then selects the label box and moves it and looks at the toolbar again
- **THEN** the first toolbar holds no reset button, and the second holds one named "Reset text position"

#### Scenario: The Base toolbar resets the text box
- **WHEN** a Base holding "Payments" has a text box and the user presses the reset button
- **THEN** the label is drawn in the box of its text again and the document holds no text box for it

#### Scenario: The shape toolbar resets the text box
- **WHEN** a Crew, a Forum and a Turf have a text box and the user presses the reset button of each in turn
- **THEN** each label is drawn in the box of its text again and the document holds no text box for any of them

#### Scenario: The avatar toolbar resets the name box
- **WHEN** an avatar named "Alice" has a name box and the user presses the reset button
- **THEN** the name is drawn under the disc again, in the tight box of its name, and the document holds no text box for the avatar

#### Scenario: The reset button follows the language
- **WHEN** the interface is in French and the user selects a Base with a text box, then switches to English
- **THEN** the button is named "Replacer le texte" then "Reset text position"

#### Scenario: Resetting is one undo step
- **WHEN** the user resets the text box of a Crew and presses undo once, then redo once
- **THEN** the undo gives the box and its place back, and the redo removes it again

#### Scenario: A marker offers no reset button
- **WHEN** a Base with a text box is shrunk under the threshold, so that it is a marker
- **THEN** its toolbar holds no reset button, and the button is back once the Base is grown back
