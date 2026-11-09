## ADDED Requirements

### Requirement: Changing the stacking order is one undo step

The system SHALL record one undo step for each command of `stacking-order` (bring to front, bring forward, send backward, send to back) that changed the order of the document, whatever the number of free elements it moved and whether it came from its key or from the context menu. Undo SHALL give back the exact order from before the command, and redo SHALL give back the exact order the command made. A command that changes nothing — a selection already in place, a selection with no free element, nothing selected — SHALL add no step and SHALL NOT clear the redo stack. A command SHALL NOT change the selection, and opening or closing the context menu SHALL NOT be an undo step. A step that changed the order SHALL mark the document as modified, like any other step (see "The document knows whether it has changed since it was saved").

#### Scenario: Undo of bring to front gives the order back
- **WHEN** the free stack holds a Post-it, an image and a free text in that order, the user selects the Post-it, presses `]`, then presses undo once
- **THEN** the order is the Post-it, the image and the free text again, and one redo puts the Post-it last again

#### Scenario: Undo of bring forward gives the order back
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it, presses Alt+], then presses undo once
- **THEN** the Post-it is before the image again, and one redo puts it after the image again

#### Scenario: Undo of send backward gives the order back
- **WHEN** an image lies over a Post-it that it overlaps, the user selects the image, presses Alt+[, then presses undo once
- **THEN** the image is after the Post-it again, and one redo puts it before the Post-it again

#### Scenario: Undo of send to back gives the order back
- **WHEN** the free stack holds a Post-it, an image and a free text in that order, the user selects the image and the free text, presses `[`, then presses undo once
- **THEN** the order is the Post-it, the image and the free text again, and one redo makes it the image, the free text and the Post-it

#### Scenario: A stacking command from the context menu is one undo step
- **WHEN** the user right clicks a selected Post-it that lies under an image, chooses Bring to front in the context menu, and presses undo once
- **THEN** the Post-it is before the image again and the history holds no other step

#### Scenario: A stacking command that changes nothing adds no step
- **WHEN** the user drags a Post-it, then selects the free element that is already on top of the free stack, presses `]`, and presses undo once
- **THEN** the dragged Post-it is back at its position from before the drag

#### Scenario: A stacking command that changes nothing keeps the redo stack
- **WHEN** the user sends a Post-it to the back, undoes it, selects only a Crew bar, presses `]`, and presses redo
- **THEN** the Post-it is sent to the back again

#### Scenario: A stacking command marks the document as modified
- **WHEN** a document is saved, then the user brings a free element to the front
- **THEN** the document is marked as modified, and undoing the command marks it as unmodified again
