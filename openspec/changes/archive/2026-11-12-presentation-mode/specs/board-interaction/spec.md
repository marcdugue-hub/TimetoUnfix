## ADDED Requirements

### Requirement: The board is read-only during a presentation

The system SHALL make the board read-only while a presentation runs (see `presentation`): no press, drag, double press, right press or Alt, Shift or Control press on the screen SHALL select, deselect, create, move, resize, turn, connect, duplicate or open a shape, or draw a rectangle, a lasso or a "+" marker; no key and no clipboard event SHALL reach the board, the selection or the history; the wheel and the zoom gesture SHALL move neither the view of the slide nor the camera of the editor; no hover cursor of a shape and no tooltip SHALL be shown. The presses, the keys and the wheel of the presentation SHALL do only what `presentation` and `laser-pointer` give them. When the presentation ends, the board SHALL react again exactly as before it started.

#### Scenario: A drag on a shape moves nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar, the highlighter is off, and the user drags the Crew bar by 100 pixels
- **THEN** after Escape the Crew bar is at its place, the selection is the one before the presentation, and the history is unchanged

#### Scenario: A double press opens nothing during a presentation
- **WHEN** the presentation shows a slide that holds a Post-it and the user double-presses the Post-it
- **THEN** no shape is open for editing, and after Escape no shape is open for editing either

#### Scenario: A right press opens no menu during a presentation
- **WHEN** the presentation shows a slide that holds a Crew bar and the user right-presses it
- **THEN** no context menu is shown and the presentation still shows the same slide

#### Scenario: The clipboard does nothing during a presentation
- **WHEN** a Crew bar was copied before the presentation, the presentation runs and the user presses the paste shortcut, the cut shortcut and the duplicate shortcut
- **THEN** after Escape the document holds the shapes it held before the presentation and the history is unchanged

#### Scenario: The wheel does nothing during a presentation
- **WHEN** the presentation shows a slide and the user turns the wheel by 300 pixels, then holds Control and turns it
- **THEN** the slide is still fitted to the screen, and after Escape the camera of the editor is the one before the presentation

#### Scenario: The board reacts again after a presentation
- **WHEN** the user starts the presentation, presses Escape, and clicks a Crew bar
- **THEN** the Crew bar is selected
