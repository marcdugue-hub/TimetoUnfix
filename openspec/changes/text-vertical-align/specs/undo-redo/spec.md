## ADDED Requirements

### Requirement: Changing the vertical alignment is one undo step

The system SHALL record one undo step for each change of the vertical alignment of a shape made with the buttons of the text toolbar (see `rich-text` and `text-style`), whether it sets a value or removes it by choosing the default of the kind. Undo SHALL restore the alignment the shape had before the gesture, or its absence, and redo SHALL restore the one it had after it, without changing the id, the kind, the fill, the disc color, the font, the text color, the position, the size, the text, the text box, the parent, the members or the place in the paint order of the shape, and without moving any other shape. A change of alignment and a change of font, of text color or of text SHALL be separate steps. Pressing the button of the alignment the shape already has SHALL add no step and SHALL NOT clear the redo stack. Showing the toolbar SHALL NOT be an undo step. The rule of the font and the text color applies without difference: a change made while the text is open for editing SHALL be its own step, recorded when it is made, the undo and redo shortcuts SHALL still act on the typing of the session only while it is open (see "Editing text and resizing are undo steps"), and once the session is closed one undo SHALL give the text back and the next SHALL give the former alignment back.

#### Scenario: Undo gives back the previous alignment
- **WHEN** the user gives a Turf holding "Field" the bottom alignment, leaves the edit mode, and presses undo once
- **THEN** the label is drawn at the top again and the document holds no vertical alignment for the Turf

#### Scenario: Redo gives back the new alignment
- **WHEN** the user gives a Turf the bottom alignment, undoes, and redoes
- **THEN** the label is drawn at the bottom again

#### Scenario: One click is one step among several choices
- **WHEN** the user presses the middle button then the bottom button of a Turf, leaves the edit mode, and presses undo once
- **THEN** the label is drawn in the middle again, and one more undo gives the top back

#### Scenario: The current alignment is no step
- **WHEN** the user creates a Crew bar, gives it the bottom alignment, presses the bottom button again, and presses undo once
- **THEN** the label is drawn at the top again: the undo reverted the choice of bottom, not a second step

#### Scenario: Showing the toolbar is no step
- **WHEN** the user creates a Turf, types "Plan" in its label, leaves the edit mode, opens the label again so that the toolbar shows, leaves the edit mode without changing anything, and presses undo once, then once more
- **THEN** the first undo takes the text "Plan" away and the second removes the Turf: opening the label again and showing the toolbar added no step

#### Scenario: An alignment during an edit session is its own step
- **WHEN** the user opens a Turf holding "Plan", chooses the bottom alignment, leaves the edit mode, and presses undo once, then once more
- **THEN** the first undo gives the text back as it was and the second gives the top alignment back

#### Scenario: The undo shortcut acts on the typing while an alignment change is in the history
- **WHEN** the user opens a Turf holding "a", chooses the bottom alignment, types "bc", and presses the undo shortcut once
- **THEN** the Turf shows "a" and is still open, and the alignment is still bottom

#### Scenario: An alignment change is separate from a font change
- **WHEN** the user gives a Turf the font Caveat, then the bottom alignment, and presses undo twice
- **THEN** the first undo gives the top alignment back and the second gives the system font back

#### Scenario: Undo of an alignment keeps the other fields and the paint order
- **WHEN** a Base holding a Governance Crew with the label "Ops" gives the Crew the bottom alignment, and the user presses undo
- **THEN** the Crew is still the member of the Base at the same place, the Base is still before it in the paint order, and the label is at the top again

#### Scenario: A no-step press keeps the redo stack
- **WHEN** the user gives a Turf the bottom alignment, undoes it, presses the top button, and presses redo
- **THEN** the Turf is bottom-aligned again
