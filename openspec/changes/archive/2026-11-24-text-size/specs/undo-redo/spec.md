## ADDED Requirements

### Requirement: Changing the text size is one undo step

The system SHALL record one undo step for each change of the text size made with the text size control (see `text-style`): each press on minus, each press on plus, each typed value applied by Enter or by the loss of the focus, and each press on Auto that removes a size. A gesture on a multi-selection SHALL be one step for every element it changes. Undo SHALL restore the size that each element held before the gesture, or its absence, together with the height that the gesture gave a Post-it or a free text, and redo SHALL restore the size and the height after it, without changing the id, the kind, the position, the width, the text, the font, the text color or the place in the paint order of the element. A gesture that changes no element — the current value applied again, Auto on elements that hold no size, a press on a disabled button, an empty or invalid entry, Escape in the field — SHALL add no step and SHALL NOT clear the redo stack. Typing in the field before the value is applied SHALL NOT be a step. A change made while the text is open for editing SHALL be its own step, recorded when it is made, as for a font (see "Changing the font or the text color is one undo step").

#### Scenario: Undo and redo of a typed size
- **WHEN** a Post-it with no size is selected, the user types 24 in the size field and presses Enter, presses undo once and then redo once
- **THEN** the undo gives the Post-it no size and its fitted text back, and the redo gives it the size 24 again

#### Scenario: Each press on plus is one step
- **WHEN** a Post-it with the size 24 is selected, the user presses plus three times and then undo twice
- **THEN** the Post-it holds the size 25, and a redo gives it 26

#### Scenario: Undo and redo of minus
- **WHEN** a Governance Crew with the size 20 is selected, the user presses minus, then undo, then redo
- **THEN** the Crew holds 19, then 20, then 19

#### Scenario: Undo and redo of Auto
- **WHEN** a Post-it with the size 24 is selected, the user presses Auto, then undo, then redo
- **THEN** the Post-it holds no size, then the size 24, then no size

#### Scenario: Undo of a size on a multi-selection restores every element
- **WHEN** the user selects a Post-it with the size 20 and a Governance Crew with no size, types 30 in the field of the composition palette, presses Enter, then undo, then redo
- **THEN** after the undo the Post-it holds 20 and the Crew no size, and after the redo both hold 30

#### Scenario: Undo of a size gives back the height of a grown Post-it
- **WHEN** a Post-it 200 high holds a paragraph of 80 words, the user gives it the size 24 so that it grows, presses undo, then redo
- **THEN** the Post-it is 200 high with no size after the undo, and holds the size 24 at its grown height after the redo

#### Scenario: The current size is no step
- **WHEN** a Post-it with the size 24 is selected, the user presses undo after another change so that the redo stack holds a step, then types 24 in the field and presses Enter
- **THEN** no step was added and the redo stack still holds its step

#### Scenario: Escape in the size field is no step
- **WHEN** a Post-it with the size 24 is selected, the user types 30 in the field, presses Escape and then undo
- **THEN** the undo acts on the step that came before, and the Post-it holds 24 before and after the Escape

#### Scenario: A size change during an edit session is its own step
- **WHEN** the user types "Plan" in an open Post-it, presses plus in its formatting toolbar, leaves the edit mode, then presses undo twice
- **THEN** the first undo gives the Post-it its former size and the second gives its text back
