## MODIFIED Requirements

### Requirement: A shape with a text box offers to reset it

The system SHALL show a reset button, named "Reset text position" in English and "Replacer le texte" in French, in the toolbar of a Base (see `base-toolbar`), of a Crew, a Forum or a Turf (see `shape-toolbar`), of an avatar (see `avatars`) and in the shape style bar of a free shape (see "Selecting free shapes shows the shape style bar" in `shapes`) when, and only when, the shape carries a text box. A box in the auto mode of "A shape without a text box hugs its text" is not a text box for this button, so a label that hugs its text SHALL show no reset button. A Base drawn as a marker SHALL show no reset button whatever its text box, since its text box does not apply to it. The button SHALL carry `data-testid="reset-text-box"`, SHALL have a tooltip and an accessible name in the language of the interface, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard. Pressing it SHALL remove the text box from the shape, which SHALL draw its text in the auto box of its text again, and SHALL be one undo step; it SHALL NOT change the kind, the position, the size, the text, the font, the text colour, the disc colour, the fill, the parent, the members or the place in the paint order of the shape. The button SHALL NOT be shown for a shape with no text box, nor for a Post-it or a free text.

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

#### Scenario: The shape style bar resets the text box of a free shape
- **WHEN** a rectangle holding "Plan" whose text box was moved is the only selected shape and the user presses the reset button of its shape style bar
- **THEN** the label is drawn centred in the rectangle again, in the box of its text, the document holds no text box for the rectangle, and the bar holds no reset button

### Requirement: A free shape has the text box of a label

The system SHALL give the label of a free shape of `shapes` — an oval, a rectangle, a diamond or a triangle — the text box of the label of a Crew, under every requirement of this capability written for a Base, a Turf, a Crew, a Forum or an avatar, with the same rules and the same gestures: the auto mode that hugs its text, the optional field of four fractions of the box of the shape, the box kept inside the box of the shape with its minimum size, the click on the text of the only selected shape that selects the box, the drag that moves it, the eight handles that resize it, the fit that never grows the shape, and one undo step per move or resize, Escape giving the box back. The **default text area** of a free shape SHALL be the rectangle inscribed in its figure, as its definition gives it in shares of its box (see "A free shape carries a label edited like a Crew label" in `shapes`), so that the area follows the shape when it is resized. The user MAY move the box out of the figure into a corner of the box of the shape: the box stays inside the box of the shape, not inside its figure, since the editor encodes no placement rule as a constraint. The shape style bar of a single selected free shape that carries a text box SHALL hold the reset button of "A shape with a text box offers to reset it" (see "Selecting free shapes shows the shape style bar" in `shapes`); undo also gives the former box back. The text box of a turned free shape SHALL turn with the shape (see `rotation`).

#### Scenario: A click on the text of a selected free shape selects its text box
- **WHEN** a rectangle holding "Plan" is the only selected shape and the user clicks its text
- **THEN** the text box is drawn with an outline in the accent colour and eight resize handles, it hugs the letters, and the rectangle is still the only selected shape

#### Scenario: The text box of a free shape hugs its text in the middle
- **WHEN** the user types "Plan" in a diamond of 140 by 100, leaves the edit mode and selects the label
- **THEN** the box hugs the letters, is centred on the centre of the diamond, lies inside its inscribed area, and the document holds no text box for the diamond

#### Scenario: The text box of a free shape is resized and refits its text
- **WHEN** an oval holds a sentence of 12 words and the user narrows its text box with the right handle, then widens it
- **THEN** the drawn font size is smaller after the narrowing and larger after the widening, the text lies inside the box each time, and the oval keeps its size

#### Scenario: The text box of a free shape stays in its box
- **WHEN** the user selects the text box of a triangle and drags it 500 pixels to the left and 500 pixels up
- **THEN** the left edge of the box is the left edge of the box of the triangle, its top edge is the top edge of that box, and it keeps its size

#### Scenario: The default area of a free shape follows a resize
- **WHEN** a diamond of 140 by 100 holding "Go" with no text box is resized to 280 by 200
- **THEN** its default text area is the rectangle of 140 by 100 centred in it, and the label is still centred in the diamond
