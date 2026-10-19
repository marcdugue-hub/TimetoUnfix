# Spec Delta

## Purpose

Defines undo and redo: one user gesture is one undoable step, and text editing and canvas editing do not interfere. Undo is a headline requirement of the product and is verified end to end.

## ADDED Requirements

### Requirement: One gesture is one undo step

The system SHALL record each complete user gesture as exactly one undoable step, and one undo SHALL revert exactly that gesture. Undo is Cmd+Z on macOS and Ctrl+Z elsewhere.

#### Scenario: Move is one step
- **WHEN** the user drags a shape across the canvas and presses undo once
- **THEN** the shape is back at its position from before the drag

#### Scenario: Resize is one step
- **WHEN** the user resizes a shape with a handle and presses undo once
- **THEN** the shape has its size from before the resize

#### Scenario: Create is one step
- **WHEN** the user creates a shape and presses undo once
- **THEN** the shape no longer exists

#### Scenario: Delete is one step
- **WHEN** the user deletes a selection of several shapes and presses undo once
- **THEN** all the deleted shapes are back

#### Scenario: Multi-selection move is one step
- **WHEN** the user moves a selection of several shapes in one drag and presses undo once
- **THEN** all the shapes are back at their positions from before the drag

#### Scenario: Paste is one step
- **WHEN** the user pastes a selection of several shapes and presses undo once
- **THEN** none of the pasted shapes remains

#### Scenario: Layer command is one step
- **WHEN** the user sends a shape backward with an arrange command and presses undo once
- **THEN** the shape is drawn at the layer it had before the command

#### Scenario: Drop onto another Base is one step
- **WHEN** the user drags a member of Base A and drops it inside Base B, then presses undo once
- **THEN** the shape is back in Base A at its previous position and moving Base A moves it again

#### Scenario: Stopped move is one step
- **WHEN** the user drags a Base into contact with another Base, keeps dragging past contact, releases, and presses undo once
- **THEN** the Base is back at its position from before the drag

### Requirement: Redo

The system SHALL redo the step that was undone, with Cmd+Shift+Z on macOS and Ctrl+Shift+Z or Ctrl+Y elsewhere.

#### Scenario: Redo with the primary shortcut
- **WHEN** the user moves a shape, presses undo, then presses the redo shortcut for the platform
- **THEN** the shape is at its position after the move

#### Scenario: Redo with Ctrl+Y
- **WHEN** the user moves a shape, presses undo, then presses Ctrl+Y on a non-macOS platform
- **THEN** the shape is at its position after the move

#### Scenario: A new gesture clears redo
- **WHEN** the user presses undo and then makes a different gesture, then presses the redo shortcut
- **THEN** nothing is redone

### Requirement: Text editing and canvas undo do not interfere

While a text field is in edit mode, undo and redo SHALL apply to the text edit only. After the user leaves edit mode, the whole edit session SHALL be one canvas undo step.

#### Scenario: Undo inside text edit reverts typing only
- **WHEN** the user moves a shape, edits the text of a post-it by typing two words, and presses undo while still in edit mode
- **THEN** the typing is reverted, the edit mode is kept, and the earlier move is not undone

#### Scenario: Undo after leaving edit mode reverts the edit session
- **WHEN** the user types text in a post-it, leaves edit mode, and presses undo once
- **THEN** the whole text typed in that session is removed in one step

#### Scenario: Undo after the edit session reaches the previous gesture
- **WHEN** the user moves a shape, edits a post-it, leaves edit mode, and presses undo twice
- **THEN** the first undo reverts the text edit session and the second undo reverts the move
