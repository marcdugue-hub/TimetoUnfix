## MODIFIED Requirements

### Requirement: The Base toolbar holds the font and the text color sub-menus

The system SHALL hold, in the Base toolbar, the Font and the Text color sub-menus of `text-style` and the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style` as its last controls, in this order and after the icon color button, with a divider before the font button. The font button SHALL show the font of the Base and SHALL open the same list as the shape toolbars, with the same entries, the same order, the same marking of the current font and the same closing rules; the text color button SHALL show the text color of the Base and SHALL open the same grid as the shape toolbars, Automatic included. Choosing a font or a text color SHALL change the label of the Base only, as one undo step each (see `undo-redo`), and SHALL NOT change its type, its fill, its disc color, its position, its size, its parent, its members or its place in the paint order. Choosing Automatic SHALL remove the text color, which draws the label in the color of the kind: white for a Facilitation or a Capability Crew, black for a Base, a Turf, a Forum or another Crew. Choosing a text size SHALL change the label of the Base only, as one undo step (see `undo-redo`), and, for a Base drawn as a marker (see `base-marker`), the name under its ring. Choosing the value the Base already holds SHALL add no undo step.

#### Scenario: The Base toolbar holds the font and text color buttons
- **WHEN** a Base is selected
- **THEN** the last controls of its toolbar are the font button, the text color button and the text size control, with the test ids `text-font`, `text-color` and `text-size`, after the icon color button

#### Scenario: Choosing a font changes the label of the Base
- **WHEN** a Base with the label "Payments" is selected and the user presses the font button then the Caveat entry
- **THEN** the label is drawn in Caveat and the Base is still selected

#### Scenario: Choosing a text color changes the label of the Base
- **WHEN** a Base with the label "Payments" receives the text color Violet
- **THEN** the label is drawn `#6c3faf`

#### Scenario: Automatic gives the label its kind color
- **WHEN** a Base whose label is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** the label is drawn black again and the document holds no text color for the Base

#### Scenario: The two buttons change no fill
- **WHEN** a Base with no fill is selected and the user chooses the font Lora and the text color Violet
- **THEN** the Base still has no fill and its type and disc color are unchanged

#### Scenario: Choosing a text size changes the label of the Base
- **WHEN** a Base with the label "Payments" is selected and the user types 24 in the size field of its toolbar and presses Enter
- **THEN** the label is drawn at 24, the Base keeps its type, its fill, its position and its size, and it is still selected
