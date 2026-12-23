## ADDED Requirements

### Requirement: Changing the tool set of a page is one undo step

The system SHALL record one undo step for each press of a switch of the Tools dialog (see "Setting the tool set of a page from its menu" in `pages`), by the pointer or by the keyboard, in the one history of the document: undo SHALL give the page both columns of the tool set it had before the press, and redo those after it, and the tools the page offers SHALL follow at once (see `icon-toolbar`, "The palette offers the families of the tool set of the current page"), an armed tool of a family that becomes hidden being disarmed. The step SHALL belong to the page whose tool set it changes, whether or not that page was current when it was made: an undo or a redo of it while another page is current SHALL make that page current first, with the selection and the camera it remembered, as for a background (see "Changing the background color of a page is one undo step"). Opening the menu of actions, opening and closing the Tools dialog, Escape and the Close button SHALL NOT be undo steps. The step SHALL mark the document modified by the history marker, as any step does, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved"). Creating and duplicating a page keep their one step, which holds the tool set the new page takes. Online, the step is the page's own: undo SHALL skip it when another participant changed the tool set of that page (either column) or deleted that page since, as it skips any step another participant changed since (see "Undo skips a step another participant changed since").

#### Scenario: Undo and redo of a switch of the Tools dialog
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, presses undo once and then redo once
- **THEN** the undo shows the Shapes group in the palette again and the redo hides it again

#### Scenario: Two presses are two steps
- **WHEN** the user turns the Diagram switch and then the unFIX switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and presses undo once
- **THEN** the palette shows the Crews group and no Shapes group

#### Scenario: Undo of a tool set of another page makes that page current
- **WHEN** "Page 1" is current, the user turns the Diagram switch of the Owner column off in the Tools dialog of "Page 2", closes the dialog and the page list, and presses undo once
- **THEN** "Page 2" is current and its palette shows the Shapes group, and a redo hides the Shapes group again without switching page

#### Scenario: The Tools dialog adds no step
- **WHEN** the user draws a rectangle, opens the Tools dialog of the current page, presses Escape, opens it again and presses Close, closes the page list, and presses undo once
- **THEN** the rectangle is gone, the dialog having added no step

#### Scenario: Changing a tool set marks the document
- **WHEN** the user saves a document, turns the Common switch of the Participants column off in the Tools dialog of the current page, and then presses undo once after closing the dialog and the page list
- **THEN** the document is modified after the change and no longer modified after the undo

#### Scenario: Undo of a created page removes its inherited tool set
- **WHEN** the current page hides the Diagram family in its Owner column, the user creates a page from the page list, closes the list, presses undo once and then redo once
- **THEN** the undo leaves one page, whose palette shows no Shapes group, and the redo gives back the second page, current, whose palette shows no Shapes group

#### Scenario: A change that changes nothing adds no step
- **GIVEN** a page that offers the Diagram family in its Owner column and a redo stack of one step
- **WHEN** the core is asked to show the Diagram family in the Owner column of that page
- **THEN** no step is recorded, the redo stack still holds its step, and the document is not modified

#### Scenario: Undo skips a tool set another owner changed since
- **GIVEN** a session on a board of the page "Today" whose last own step turned the Diagram family off in the Owner column of "Today"
- **WHEN** a remote patch of another owner then hides the Common family in the Participants column of "Today", and the session undoes once
- **THEN** the undo skips the step of the tool set, gives no patch, and "Today" still hides the Diagram family in its Owner column and the Common family in its Participants column
