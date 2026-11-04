# Spec Delta

## ADDED Requirements

### Requirement: Importing images is one undo step

The system SHALL record one undo step for an import of images, whether it comes from the Import image button or from a drop (see `image-import`), whatever the number of files that were imported. Undoing it SHALL remove every image that the import added, redoing it SHALL bring back the same shapes with the same ids, the same places, the same sizes and the same places in the paint order, and a shape that an undo removes SHALL leave the selection, like any shape (see "Creating and deleting shapes are undo steps"). The asset of an undone image stays in the session, so that a redo or a paste can bring the image back; it is not written in a file as long as no shape uses it (see `document-file`). An import in which every file is refused, and a chooser that is canceled, SHALL add no step and SHALL keep the redo stack. Deleting, moving, resizing, copying and pasting an image are steps like those of any shape.

#### Scenario: Undo removes the imported image
- **WHEN** the user imports a PNG and presses undo once
- **THEN** the document holds no image and nothing is selected

#### Scenario: Redo brings back the same image
- **WHEN** the user imports a PNG, presses undo and then redo
- **THEN** the image is back with the same id, the same place, the same size and the same picture, and it is selected as an inserted shape is

#### Scenario: Importing a JPEG is one step
- **WHEN** the user imports a JPEG, presses undo once, then redo once
- **THEN** the JPEG image is gone after the undo and back after the redo

#### Scenario: Importing an SVG is one step
- **WHEN** the user imports an SVG, presses undo once, then redo once
- **THEN** the SVG image is gone after the undo and back after the redo

#### Scenario: Several files are one step
- **WHEN** the user imports a PNG, a JPEG and an SVG in one import and presses undo once
- **THEN** the three images are gone and the history holds no other step of the import

#### Scenario: A drop is one step
- **WHEN** the user drops two image files on the board and presses undo once
- **THEN** both images are gone

#### Scenario: A refused import adds no step
- **WHEN** the user creates a Crew bar, chooses a text file named `notes.png` in the Import image chooser, and presses undo once
- **THEN** the Crew bar is gone, and no step of an import was in the history

#### Scenario: A canceled chooser keeps the redo stack
- **WHEN** the user creates a Crew bar, presses undo, presses the Import image button and cancels the chooser
- **THEN** the redo shortcut is still available and brings the Crew bar back

#### Scenario: An import after an undo clears the redo stack
- **WHEN** the user creates a Crew bar, presses undo, and imports a PNG
- **THEN** the redo shortcut brings back nothing

#### Scenario: Undo of an import restores the saved state
- **WHEN** the user saves a document, imports a PNG, and presses undo once
- **THEN** the document is not marked as changed since the save

#### Scenario: Undo of the deletion of an image brings the image back
- **WHEN** the user imports a PNG, deletes it and presses undo once
- **THEN** the image is back with its former id, place and size, and it shows its picture
