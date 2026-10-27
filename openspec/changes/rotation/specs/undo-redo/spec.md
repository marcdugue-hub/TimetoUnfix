# Spec Delta

## ADDED Requirements

### Requirement: Rotating a shape is one undo step

The system SHALL record one undo step for each rotation gesture (see `rotation`) that changed the angle of the shape, whatever the number of pointer moves it took, and SHALL add no step for a press on the handle released before it became a drag, for a rotation that leaves the angle where it was — a double click on the handle of a shape that is already upright, or a drag that brings the shape back to its angle — and for the selection of the handle. Undo SHALL restore the exact angle and position the shape had before the gesture, and redo SHALL restore exactly the angle and position it had after it, without moving the centre of the shape away from where the gesture put it. A rotation canceled with Escape SHALL add no step and SHALL keep the redo stack. Undo and redo SHALL NOT change the selection, the camera or a document setting, and they SHALL NOT touch the other fields of the shape: the angle and the position are the only ones a rotation changes.

#### Scenario: Undo gives the former angle back
- **WHEN** the user turns a Post-it from upright to 30 degrees, releases, and presses the undo shortcut once
- **THEN** the Post-it has no angle, it is drawn upright, its centre is where it was before the gesture, and one redo gives it the angle 30 and the position of the gesture back

#### Scenario: A canceled rotation adds no step and keeps the redo stack
- **WHEN** the user turns a Post-it, undoes the rotation, starts another rotation and cancels it with Escape, then presses redo
- **THEN** no angle is added by the canceled gesture, the Post-it is drawn upright, and the first rotation is done again with its angle and position
