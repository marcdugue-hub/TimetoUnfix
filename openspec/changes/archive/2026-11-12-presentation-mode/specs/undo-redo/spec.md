## ADDED Requirements

### Requirement: A presentation leaves the history alone

The system SHALL leave the history untouched by a presentation (see `presentation`): starting it, moving through the slides, the transitions, the change of page they make, the laser, the highlighter and its strokes, erasing them and ending the presentation SHALL add no undo step, SHALL NOT clear the redo stack and SHALL NOT mark the document as changed. While the presentation runs, undo and redo SHALL be disabled: the undo and the redo shortcuts of the platform, and the Undo and Redo entries of the Edit menu of the desktop app, which press those shortcuts, SHALL do nothing. When the presentation ends, undo and redo SHALL work again on the steps made before it.

#### Scenario: Undo is disabled during a presentation
- **WHEN** the user moves a Crew bar, starts the presentation and presses the undo shortcut
- **THEN** the presentation still runs, and after Escape the Crew bar is still at its new place and the history holds the step of the move

#### Scenario: Redo is disabled during a presentation
- **WHEN** the user moves a Crew bar, presses the undo shortcut, starts the presentation and presses the redo shortcut
- **THEN** after Escape the Crew bar is at its former place and the history holds the move to redo

#### Scenario: A presentation adds no step and marks nothing
- **WHEN** the user saves a document of two pages that holds frames on both, starts the presentation, goes through every slide, draws with the highlighter, erases, and presses Escape
- **THEN** the history holds the same steps as before, the redo stack is unchanged, and the document is not marked as changed

#### Scenario: Undo works again after a presentation
- **WHEN** the user moves a Crew bar, starts the presentation, presses Escape and presses the undo shortcut
- **THEN** the Crew bar is back at its former place

#### Scenario: Desktop: Undo from the Edit menu does nothing during a presentation
- **WHEN** in the desktop app the user moves a Crew bar, starts the presentation and chooses Undo in the Edit menu
- **THEN** the presentation still runs, and after Escape the Crew bar is still at its new place
