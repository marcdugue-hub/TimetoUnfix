## MODIFIED Requirements

### Requirement: Double clicking the name renames the frame

The system SHALL open a single-line field over the name of a frame when the user double clicks that name, the field holding the whole name selected, with an accessible name in the language of the interface (see `i18n`). A double click on the line of a frame SHALL select it and open nothing. While the field is open, the keys SHALL type into it and SHALL NOT act on the board. Enter, and a press anywhere outside the field, SHALL apply the name; Escape SHALL close the field and keep the former name. The applied name SHALL be trimmed of the spaces at both ends and cut at 80 characters; a name that is empty after the trim SHALL keep the former name and record nothing. Applying a name different from the former one SHALL be one undo step; applying the same name SHALL record nothing. Two frames MAY share a name. The frame SHALL stay selected after the field closes. The name SHALL also be changed from the Presentation panel, with the same rules (see "Renaming a slide in the panel" in `presentation`), and a rename from either place SHALL be shown at once in the other: the board draws the name the panel applied, and the panel lists the name the board applied.

#### Scenario: A double click on the name opens the field
- **WHEN** the board holds a frame named "Frame 1" and the user double clicks its name
- **THEN** a text field holding "Frame 1", all selected, is shown over the name, and the frame is selected

#### Scenario: Enter applies the name
- **WHEN** the field of a frame named "Frame 1" is open and the user types "Intro" and presses Enter
- **THEN** the field is closed, the frame is named "Intro" and is drawn with the name "Intro", and it is still selected

#### Scenario: Escape keeps the name
- **WHEN** the field of a frame named "Frame 1" is open and the user types "Intro" and presses Escape
- **THEN** the field is closed, the frame is still named "Frame 1", and the history holds no new step

#### Scenario: A press outside the field applies the name
- **WHEN** the field of a frame is open and the user types "Target" and clicks an empty place of the board
- **THEN** the field is closed and the frame is named "Target"

#### Scenario: The name is trimmed and cut at 80 characters
- **WHEN** the user renames a frame "  Target  ", and then renames it with a text of 100 characters
- **THEN** the frame is named "Target", and then it is named with the first 80 characters of the text

#### Scenario: An empty name keeps the former name
- **WHEN** the user opens the field of a frame named "Intro", erases the text, types three spaces and presses Enter
- **THEN** the frame is still named "Intro" and the history holds no new step

#### Scenario: The keys of the board do nothing while the field is open
- **WHEN** the field of a frame is open and the user presses Delete and the select-all shortcut
- **THEN** the frame is still in the document, the field still holds its text, and the selection of the board has not changed

#### Scenario: A double click on the line opens nothing
- **WHEN** the user double clicks the left edge of a frame, away from its name
- **THEN** the frame is selected and no field is open

#### Scenario: Renaming is one undo step
- **WHEN** the user renames a frame "Intro" and presses undo once, then redo once
- **THEN** the frame is named "Frame 1" after the undo and "Intro" after the redo

#### Scenario: A rename on the board is shown in the panel
- **WHEN** the Presentation panel is open on the slide "Frame 1" and the user renames the frame "Intro" by a double click on its name on the board
- **THEN** the row of the slide in the panel shows "Intro"
