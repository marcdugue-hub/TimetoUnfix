## ADDED Requirements

### Requirement: A locked element is selected but not changed

The system SHALL let the user select a locked element (see `shape-lock`) by a click, a Shift click, a rectangle, a lasso and select all, as an unlocked one, and SHALL NOT let any gesture or key of the board change it: a press and a drag on a locked element SHALL select it and move nothing; a locked element SHALL show no resize handle, no rotation handle and no connector end handle, so that it cannot be resized, turned or reconnected; a double press, Enter and typing on a locked element SHALL open no text for editing; Delete, Backspace and the arrow keys SHALL leave it as it is; no command of a toolbar, of the composition palette (align, same size, group, ungroup) or of the stacking order SHALL change its record or its place in the paint order; and no rule, no move of a Base or a container holding it and no drop SHALL move it or change its parent. A selection holding locked and unlocked elements SHALL apply each gesture and command to its unlocked elements only, as if the locked ones were not selected, and SHALL keep the locked ones selected. When the selection holds only locked elements, a gesture or a command SHALL add no undo step. Derived data that the board recomputes from other elements (the route of a connector whose end moves, the height of a frame name) SHALL still follow. Remote patches and undo and redo (see `undo-redo`) are not gestures and are not stopped by the lock.

#### Scenario: A drag on a locked Post-it moves nothing
- **WHEN** a Post-it is locked and the user drags it by 100 pixels
- **THEN** the Post-it is selected, at its place, and the history holds no new step

#### Scenario: A drag of a mixed selection moves the unlocked elements only
- **WHEN** a locked Post-it and an unlocked Post-it are selected and the user drags the unlocked one by 100 pixels
- **THEN** the unlocked Post-it moved by 100 pixels, the locked one is at its place, and both are still selected

#### Scenario: A locked shape has no handle
- **WHEN** the user selects a locked Capability Crew
- **THEN** no resize handle and no rotation handle is drawn on it, and a press on its bottom right corner followed by a drag resizes nothing

#### Scenario: A double press opens no text of a locked Post-it
- **WHEN** a Post-it holding "Plan" is locked and the user double presses it and types "x"
- **THEN** no text is open for editing and the Post-it still holds "Plan"

#### Scenario: Delete leaves a locked element
- **WHEN** a locked Post-it and an unlocked free text are selected and the user presses Delete
- **THEN** the free text is deleted and the locked Post-it is still on the board, selected

#### Scenario: The arrow keys leave a locked element
- **WHEN** a locked Post-it is selected and the user presses the right arrow key
- **THEN** the Post-it is at its place and the history holds no new step

#### Scenario: A locked member stays when its Base moves
- **WHEN** a Base holds a locked Governance Crew and the user drags the Base by 100 pixels
- **THEN** the Base moved by 100 pixels and the Crew is at its place

#### Scenario: A locked element keeps its place in the paint order
- **WHEN** a locked Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is still before the image in the paint order and the history holds no new step

#### Scenario: A selection of locked elements gives no step to any command
- **WHEN** a locked Post-it, a locked Capability Crew, a locked Base, a locked connector and a locked frame are selected, and the user applies in turn a fill, a font, a text color, a text size, an alignment of the composition palette, group, bring to front and Delete
- **THEN** every element keeps its record and its place in the paint order, and the history holds no new step
