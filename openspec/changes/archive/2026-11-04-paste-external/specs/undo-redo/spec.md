# Spec Delta

## ADDED Requirements

### Requirement: Pasting a picture or a text is one undo step

The system SHALL record one undo step for each paste of a picture and each paste of a text that this application did not copy (see `image-import`, "A picture on the system clipboard is pasted as an image", and `clipboard`, "Pasting what this application did not copy"), whatever the number of pictures the clipboard holds. Undoing it SHALL remove every image or the free Text that the paste added, redoing it SHALL bring back the same shapes with the same ids, places, sizes and places in the paint order, without placing them again, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). The asset of an undone image stays in the session, so that a redo can bring the image back; it is not written in a file as long as no shape uses it (see `document-file`). A paste that adds nothing (a clipboard that holds nothing the board can use, a blank text, a refused picture, a paste while a text is open, in the laser mode or during a gesture) SHALL add no step and SHALL NOT clear the redo stack. A text cut at 10 000 characters is still one step.

#### Scenario: Undo of a pasted picture removes the image
- **WHEN** the user pastes a PNG and presses undo once
- **THEN** the document holds no image, nothing is selected, and the history holds no other step of the paste

#### Scenario: Redo of a pasted picture brings back the same image
- **WHEN** the user pastes a PNG, presses undo and then redo
- **THEN** the image is back with the same id, the same place, the same size and the same picture

#### Scenario: Several pasted pictures are one step
- **WHEN** the clipboard holds a PNG and a JPEG, the user pastes and presses undo once
- **THEN** both images are gone

#### Scenario: Undo of a pasted text removes the free Text
- **WHEN** the user pastes the text "Plan" and presses undo once
- **THEN** the document holds no free Text, nothing is selected, and the history holds no other step of the paste

#### Scenario: Redo of a pasted text brings back the same free Text
- **WHEN** the user pastes the text "Plan", presses undo and then redo
- **THEN** the free Text is back with the same id, the same place, the same size and the text "Plan"

#### Scenario: A cut text is one step
- **WHEN** the user pastes a text of 12 000 characters and presses undo once
- **THEN** the free Text is gone and the history holds no other step of the paste

#### Scenario: A refused pasted picture adds no step
- **WHEN** the user creates a Crew bar, pastes a text file declared as `image/png`, and presses undo once
- **THEN** the Crew bar is gone, and no step of a paste was in the history

#### Scenario: A paste that adds nothing keeps the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and pastes a blank text
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: A paste after an undo clears the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and pastes the text "Plan"
- **THEN** the redo shortcut brings back nothing

#### Scenario: Undo of a paste restores the saved state
- **WHEN** the user saves a document, pastes a PNG, and presses undo once
- **THEN** the document is not marked as changed since the save
