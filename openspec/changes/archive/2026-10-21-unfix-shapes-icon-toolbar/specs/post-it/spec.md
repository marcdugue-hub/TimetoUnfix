# Spec Delta

## REMOVED Requirements

### Requirement: Entering the edit mode
**Reason**: The edit mode now also opens the label of Bases, Turfs, Crews and Forums, so the scenario "A double click on a Turf does nothing" no longer holds; the requirement is replaced by the one below.
**Migration**: See "Entering the edit mode of a text".

## ADDED Requirements

### Requirement: Entering the edit mode of a text

The system SHALL open a shape that carries text for editing when the user double clicks it, and when the user presses Enter while it is the only selected shape: a post-it, and the Bases, Turfs, Crews and Forums for their label (see `shape-icons`). Two clicks on the same shape within 450 ms and within 4 screen pixels of each other SHALL count as a double click. On entering, the caret SHALL be placed at the end of the text with nothing selected, and the keyboard focus SHALL be in the text. Typing right after entering SHALL add to the end of the text and SHALL NOT replace or lose anything. Enter with no shape, with several shapes, or with a shape that carries no text SHALL do nothing. A double click on a shape that carries no text SHALL do nothing more than its two clicks.

#### Scenario: Double click opens the post-it
- **WHEN** the user double clicks a post-it that holds the text "Alpha"
- **THEN** the post-it is open for editing and the text "Alpha" is shown in the editor

#### Scenario: Enter opens the selected post-it
- **WHEN** a post-it is the only selected shape and the user presses Enter
- **THEN** the post-it is open for editing

#### Scenario: Enter does nothing with two shapes selected
- **WHEN** two post-its are selected and the user presses Enter
- **THEN** no post-it is open for editing and the selection is unchanged

#### Scenario: Two slow clicks are not a double click
- **WHEN** the user clicks a post-it, waits 600 ms, and clicks it again
- **THEN** the post-it is selected and is not open for editing

#### Scenario: A double click on a Turf opens its label
- **WHEN** the user double clicks a Turf
- **THEN** the Turf is selected and open for editing

#### Scenario: The caret starts at the end
- **WHEN** the user opens a post-it holding "Alpha" and types "!" at once
- **THEN** the text becomes "Alpha!" after leaving the edit mode

#### Scenario: Typing right after a double click loses nothing
- **WHEN** the user double clicks a post-it holding "Alpha" and types "Beta" at once, with no pause
- **THEN** the text becomes "AlphaBeta" after leaving the edit mode
