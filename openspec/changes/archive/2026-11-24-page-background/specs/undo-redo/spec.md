## ADDED Requirements

### Requirement: Changing the background color of a page is one undo step

The system SHALL record one undo step for each change of the background color of a page from its background dialog (see "Setting the background color of a page from its menu" in `pages`), a swatch, the system color chooser or the hex field alike, in the one history of the document: undo SHALL give the page the background color and the reference to a document color it had before the change, or the default, and redo those after it. A choice that leaves the page's background color and reference as they are SHALL record no step and SHALL NOT clear the redo stack. The step SHALL belong to the page whose background it changes, whether or not that page was current when it was made: an undo or a redo of it while another page is current SHALL make that page current first, with the selection and the camera it remembered, so that the user sees what is undone, as for a step of the shapes of another page (see "An undo or a redo of a step of another page makes that page current"). Opening the menu of actions, opening and closing the background dialog, Escape, the Close button and an invalid hex SHALL NOT be undo steps. The step SHALL mark the document modified by the history marker, as any step does, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved"). The step of an Apply of the document colors (see "Choosing and changing document colors are undo steps") SHALL also hold the background of every page that follows a changed slot, so that one undo gives back the slots, the elements and those backgrounds together and one redo gives them back after the Apply; that step still belongs to no page and switches none. Creating and duplicating a page keep their one step, which holds the background the new page takes.

#### Scenario: Undo and redo of a background
- **WHEN** the user gives the current page the background "Light blue" from its background dialog, presses undo once and then redo once
- **THEN** the undo draws the board on `#f2f2f2` and the redo on `#d6edfe`

#### Scenario: Undo of a background of another page makes that page current
- **WHEN** the user gives the second page the background "Light red" from the menu of actions of its row while the first page is current, closes the page list, and presses undo once
- **THEN** the second page is current and drawn on `#f2f2f2`, and a redo draws it on `#ffe2df` again without switching page

#### Scenario: The background dialog adds no step
- **WHEN** the user draws a rectangle, opens the background dialog of the current page, types `#zz` in the hex field and presses Enter, presses Escape, opens the dialog again and presses Close, and presses undo once
- **THEN** the rectangle is gone and the board is drawn on `#f2f2f2`: the undo reverted the drawing, the dialog having added no step

#### Scenario: Changing a background marks the document
- **WHEN** the user saves a document, gives the current page the background "Light green", and then presses undo once
- **THEN** the document is modified after the change and no longer modified after the undo

#### Scenario: Undo of an Apply gives back the backgrounds that follow the slot
- **WHEN** slot 2 holds `#336699`, the background of the first page references it, the second page is current, the user sets slot 2 to `#aa3300` in the Properties dialog, presses Apply, and presses undo once
- **THEN** the second page is still current, and switching to the first page shows the board on `#336699`

#### Scenario: Undo of a created page removes its inherited background
- **WHEN** the current page has the background `#d6edfe`, the user creates a page from the page list, presses undo once and then redo once
- **THEN** the undo leaves one page, drawn on `#d6edfe`, and the redo gives back the second page, current and drawn on `#d6edfe`
