# Spec Delta

## ADDED Requirements

### Requirement: Flowchart symbol gestures use the edit history

The system SHALL treat each placement, drawing, move, resize, label edit, style change and removal of Start and Subprocess as one undoable gesture under the rules for free shapes. Redo SHALL restore the same result and identity.

#### Scenario: Undo and redo each flowchart placement and geometry gesture
- **WHEN** the user places Start with a click, draws Subprocess with a drag, moves each shape and resizes each shape, then undoes the six gestures and redoes them
- **THEN** each undo reverses exactly the preceding gesture, the two placements are removed in reverse order, and each redo restores its corresponding box and original shape id

#### Scenario: Undo and redo each flowchart label style and deletion gesture
- **WHEN** the user finishes editing both labels, applies one fill choice to the mixed selection and deletes both selected shapes, then undoes the four gestures and redoes them
- **THEN** the first undo restores both shapes, the next undo restores the individual pre-change fills, the next two undo one label each, and the redos restore the edits and finally remove both shapes
