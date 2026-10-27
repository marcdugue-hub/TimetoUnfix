# Spec Delta

## ADDED Requirements

### Requirement: A turned text is edited in place

The system SHALL edit the text of a shape that carries an angle (see `rotation`) in an editor turned with the shape about its centre, so that the editor covers exactly the turned area the drawing shows, at every zoom level and camera position. The caret and the pointer SHALL agree inside the turned editor: a press on a letter SHALL put the caret at that letter, a drag SHALL select along the turned lines, and the text drawn before and after the edit mode SHALL be the same string with the same font size, the same line breaks and the same formatting as an unrotated shape of the same size. Entering and leaving the edit mode, the keyboard, the growth in height, the font and the text color SHALL be those of `post-it`, `free-text` and `rich-text`, with no rule of their own. The formatting toolbar of a turned text SHALL be anchored to the axis-aligned bounding box of its turned outline, above it or below it inside the board as for an unrotated shape, and SHALL follow the box when the camera moves or the shape turns. A rotation SHALL NOT open, close or change the edit mode.

#### Scenario: A turned text is edited in place
- **WHEN** the user double clicks a free text that holds "Alpha" and carries the angle 30, types "Beta" at once and presses Escape
- **THEN** the free text holds "AlphaBeta", it is still drawn turned by 30 degrees, and the drawn font size is the one the same box gives upright

#### Scenario: The formatting toolbar follows a turned text
- **WHEN** a free text that carries the angle 30 is open for editing
- **THEN** the formatting toolbar is shown above the axis-aligned bounding box of its turned outline, its bottom edge at least 12 screen pixels above the top edge of that box, and the whole toolbar is inside the board
