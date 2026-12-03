## ADDED Requirements

### Requirement: Undo skips a step another participant changed since

The system SHALL skip, on an undo, the last own step of the session when another participant changed, after that step was recorded or last redone, something the step changed (a remote patch applied to the session, see "A remote patch applies without history" in `board-core`), and on a redo, the next step to redo when another participant changed, after that step was undone, something the step changed. A skipped step SHALL be dropped from its stack (it goes neither to the redo nor to the undo stack), SHALL change nothing in the document and SHALL give no patch; the same press SHALL then go on with the next step of the same stack, skipping it in turn when it was overtaken too, until it takes back (or gives again) one step or the stack is empty. The partial cases SHALL follow these rules: a step that changed several shapes is skipped whole when another participant changed any one of them; a step that changed shapes of a page another participant deleted is skipped; the creation or the deletion of a page is skipped when another participant changed that page (its name, place, background or deletion) or any shape or group on it; the rename, the move or the background of a page is skipped when another participant changed the same property of that page or deleted it; a step of the document level (a reorder of the slides alone, the document colours, the text sizes, the settings of a command) is skipped when another participant changed that same part of the document. A change of another shape, another page or another part of the document SHALL NOT skip a step. Alone in a document, where no remote patch is ever applied, no step SHALL be skipped.

#### Scenario: Undo skips a move of a shape another participant moved since
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the Post-it, the user of the second page then drags it elsewhere, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the Post-it where the second user put it, the first page gives no patch, and undo and redo are not available on the first page

#### Scenario: The same undo goes on below a skipped step
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Base from the palette, then drags the Post-it, the user of the second page then drags the Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Z once
- **THEN** neither page draws the Base, both pages draw the Post-it where the second user put it, and Cmd/Ctrl+Shift+Z on the first page draws the Base again on both pages

#### Scenario: A step over several shapes is skipped whole
- **GIVEN** two pages of the app open on the same board holding two Post-its, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page selects both Post-its and drags them, the user of the second page then drags the second Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the first Post-it where the first user's drag put it and the second where the second user put it

#### Scenario: A change of another shape does not skip the step
- **GIVEN** two pages of the app open on the same board holding two Post-its, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the first Post-it, the user of the second page then drags the second Post-it, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages draw the first Post-it back at its former place and the second where the second user put it

#### Scenario: A step on a page another participant deleted is skipped
- **GIVEN** two pages of the app open on the same board of two pages, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Post-it on the second page of the board, the user of the second page deletes that page of the board, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages hold one page of the board only, and undo is not available on the first page

#### Scenario: Undoing a page creation is skipped when another participant drew on it
- **GIVEN** two pages of the app open on the same board, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a page of the board, the user of the second page creates a Post-it on that page of the board, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages still hold the created page of the board with the Post-it on it

#### Scenario: A rename of a page another participant renamed since is skipped
- **GIVEN** two pages of the app open on the same board of two pages, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page renames the second page of the board "Plan" and creates a page of the board, the user of the second page then renames those two pages "Ideas" and "Notes", and the user of the first page presses Cmd/Ctrl+Z twice
- **THEN** both pages hold the pages of the board "Page 1", "Ideas" and "Notes", and undo is not available on the first page

#### Scenario: A move or a background of a page another participant changed since is skipped
- **GIVEN** two pages of the app open on the same board of three pages "Page 1", "Page 2" and "Page 3", the patches of each handed to the other through the test hook
- **WHEN** the user of the first page moves "Page 3" up and gives "Page 1" a background, the user of the second page then moves "Page 3" up again and gives "Page 1" another background, and the user of the first page presses Cmd/Ctrl+Z twice
- **THEN** both pages hold the pages of the board in the order "Page 3", "Page 1", "Page 2" with the second user's background on "Page 1", and undo is not available on the first page

#### Scenario: Redo skips a step another participant changed since
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page drags the Post-it and presses Cmd/Ctrl+Z, the user of the second page then drags the Post-it elsewhere, and the user of the first page presses Cmd/Ctrl+Shift+Z
- **THEN** both pages draw the Post-it where the second user put it, and redo is not available on the first page

#### Scenario: A reorder of the slides another participant changed since is skipped
- **GIVEN** two pages of the app open on the same board holding the frames "A", "B" and "C" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page presses Move down on the row "A" of the Presentation panel, the user of the second page then presses Move up on the row "C", and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence the second user's reorder left, "B", "C", "A"

### Requirement: Undo keeps the order of the slides another participant changed

The system SHALL take back (or give again) the shapes of an own step that changed both shapes and the order of the slides when another participant changed only the order of the slides since that step: the undo or the redo SHALL leave the order of the slides as the document holds it, with the frames that the step removes taken out of it and the frames that it brings back added at its end. An own step recorded after a remote change of the order of the slides SHALL record that order as its `before`, so that its undo gives it back exactly.

#### Scenario: Undo after a remote reorder of the slides keeps the remote order
- **GIVEN** two pages of the app open on the same board holding the frames "A" and "B" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the second page presses Move up on the row "B" of the Presentation panel, the user of the first page then draws a frame "C" and presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence "B", "A" and draw no frame "C"

#### Scenario: Undo of a frame creation overtaken by a remote reorder keeps the remote order
- **GIVEN** two pages of the app open on the same board holding the frames "A" and "B" in that sequence, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page draws a frame "C", the user of the second page then presses Move up on the row "B" of the Presentation panel, and the user of the first page presses Cmd/Ctrl+Z
- **THEN** both pages show the sequence "B", "A" and draw no frame "C"

## MODIFIED Requirements

### Requirement: A remote patch is never an undo step

The system SHALL keep the undo and redo stacks of a session unchanged when a remote patch is applied, except for the own steps the patch overtook, which the next undo or redo skips (see "Undo skips a step another participant changed since"): undo and redo only take back and give again the session's own steps, and they leave the shapes the remote patches created or changed where those patches put them, even when an own step recorded before the remote patch changed the same shape.

#### Scenario: Undo after a remote patch takes back the own step only
- **GIVEN** two pages of the app open on the same board, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page creates a Base, the user of the second creates a Post-it, and the user of the first presses Cmd/Ctrl+Z
- **THEN** both pages draw the Post-it and neither draws the Base, and Cmd/Ctrl+Shift+Z on the first page draws the Base again on both pages

#### Scenario: A remote patch keeps the redo stack
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, a remote patch puts another Post-it, and the user presses Cmd/Ctrl+Shift+Z
- **THEN** the board draws both Post-its
