## MODIFIED Requirements

### Requirement: Changing the disc color is one undo step

The system SHALL record one undo step for each change of the disc color of a shape made with a toolbar (see `shape-toolbar` and `base-toolbar`), whether it sets a color or removes it by choosing White. Undo SHALL restore the disc color the shape had before the gesture, or the absence of a color, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the position, the size, the label, the parent, the members or the place in the paint order of the shape, and without moving any shape. Pressing the swatch of the color the shape already has, White included, SHALL add no step and SHALL NOT clear the redo stack. Selecting a shape, showing its toolbar and opening or closing the grid of disc colors SHALL NOT be undo steps. A change of the disc color and a change of the fill of a Base SHALL be two steps.

#### Scenario: Undo gives back the previous disc color
- **WHEN** the user gives a Turf the disc color Violet and presses undo once
- **THEN** the disc is white again and the document holds no disc color for the Turf

#### Scenario: Redo gives back the new disc color
- **WHEN** the user gives a Turf the disc color Violet, undoes, and redoes
- **THEN** the disc is drawn `#6c3faf` again

#### Scenario: Undo of White gives the color back
- **WHEN** a shape with the disc color Violet receives the color White and the user presses undo once
- **THEN** the disc is violet again, and one redo makes it white

#### Scenario: The current disc color is no step
- **WHEN** the user creates a Crew bar, gives it the disc color Violet, presses the Violet swatch again, and presses undo once
- **THEN** the disc is white: the undo reverted the choice of Violet, not a second step

#### Scenario: A disc color and a fill are two steps
- **WHEN** the user gives a Base the disc color Violet, then the fill `#bfbfbf`, and presses undo twice
- **THEN** the first undo removes the fill and the second gives the white disc back

#### Scenario: Selecting a shape and the palette are not steps
- **WHEN** the user creates a Turf, selects it, opens the grid of disc colors, closes it with Escape, and presses undo once
- **THEN** the Turf is gone: the selection and the grid were not steps

#### Scenario: A no-step color press keeps the redo stack
- **WHEN** the user gives a Turf the disc color Violet, undoes it, presses the White swatch, and presses redo
- **THEN** the disc is violet again

#### Scenario: Undo of a disc color keeps the members and the place in the paint order
- **WHEN** a Base holding a Governance Crew receives the disc color Black and the user presses undo once
- **THEN** the disc is white again, the Crew is still its member at the same place and is still in front of the Base in the paint order

### Requirement: Changing the font or the text color is one undo step

The system SHALL record one undo step for each change of the font of a shape and one for each change of its text color, made with a sub-menu (see `text-style`, `base-toolbar`, `shape-toolbar`, `post-it`, `free-text`, `avatars` and `rich-text`), whether it sets a value or removes it by choosing System or Automatic. Undo SHALL restore the font, or the text color, that the shape had before the gesture, or its absence, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the disc color, the position, the size, the text, the parent, the members or the place in the paint order of the shape, and without moving any shape. A change of font and a change of text color SHALL be two steps, and a change of font and a change of the text SHALL be two steps. Pressing the entry or the swatch of the value the shape already has SHALL add no step and SHALL NOT clear the redo stack. Selecting a shape, showing its toolbar and opening or closing a menu SHALL NOT be undo steps. A change made while the text is open for editing SHALL be its own step, recorded when it is made: the undo and redo shortcuts SHALL still act on the typing of the session only while it is open (see "Editing text and resizing are undo steps"), and once the session is closed one undo SHALL give the text back and the next SHALL give the former font or color back.

#### Scenario: Undo gives back the previous font
- **WHEN** the user gives a Post-it the font Caveat and presses undo once
- **THEN** the Post-it is drawn in the system font again and the document holds no font for it

#### Scenario: Redo gives back the new font
- **WHEN** the user gives a Post-it the font Caveat, undoes, and redoes
- **THEN** the Post-it is drawn in Caveat again

#### Scenario: Undo gives back the previous text color
- **WHEN** the user gives a Turf the text color Violet and presses undo once
- **THEN** its label is drawn in the kind color again and the document holds no text color for the Turf

#### Scenario: Redo gives back the new text color
- **WHEN** the user gives a Turf the text color Violet, undoes, and redoes
- **THEN** its label is drawn `#6c3faf` again

#### Scenario: Undo of Automatic gives the color back
- **WHEN** a shape whose text color is Violet receives the Automatic swatch and the user presses undo once
- **THEN** its text is drawn Violet again, and one redo makes it Automatic

#### Scenario: A font change and a text color change are two steps
- **WHEN** the user gives a Post-it the font Caveat, then the text color Violet, and presses undo twice
- **THEN** the first undo removes the color and the second gives the system font back

#### Scenario: The current font is no step
- **WHEN** the user creates a Post-it, gives it the font Caveat, presses the Caveat entry again, and presses undo once
- **THEN** the Post-it is drawn in the system font again: the undo reverted the choice of Caveat, not a second step

#### Scenario: The current text color is no step
- **WHEN** the user creates a Crew bar, gives it the text color Violet, presses the Violet swatch again, and presses undo once
- **THEN** the label is drawn in the kind color again: the undo reverted the choice of Violet, not a second step

#### Scenario: Opening a menu is no step
- **WHEN** the user creates a Turf, selects it, opens the font menu, closes it with Escape, opens the text color menu and closes it with Escape, and presses undo once
- **THEN** the Turf is gone: the selection and the menus were not steps

#### Scenario: A font change during an edit session is its own step
- **WHEN** the user opens a Post-it holding "Plan", chooses the font Caveat, leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo gives the text back as it was and the second gives the system font back

#### Scenario: The undo shortcut acts on the typing while a style change is in the history
- **WHEN** the user opens a Post-it holding "a", chooses the font Caveat, types "bc", and presses the undo shortcut once
- **THEN** the Post-it shows "a" and is still open, and the font is still Caveat

#### Scenario: Undo of a style change keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew with the label "Ops" receives the font Caveat and the text color Violet, and the user presses undo twice
- **THEN** the label is back in the system font and the kind color, the Crew is still the member of the Base at the same place, and the Base is still before it in the paint order

#### Scenario: A no-step style press keeps the redo stack
- **WHEN** the user gives a Post-it the font Caveat, undoes it, presses the System entry, and presses redo
- **THEN** the Post-it is drawn in Caveat again
