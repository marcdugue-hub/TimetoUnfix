# Spec Delta

## Purpose

Defines the history: one gesture is one undo step, undo and redo reverse and reapply steps in order, and the state the history keeps for the modified marker. With this change the history is one for the whole document, whatever its pages.

## ADDED Requirements

### Requirement: Creating, renaming, deleting, duplicating and reordering a page are undo steps

The system SHALL record one undo step for each of the operations `createPage`, `renamePage`, `deletePage`, `duplicatePage` and `reorderPage` (see `pages`), in the one history of the document, and nothing else: an operation that changes nothing (a rename to the same name, a reorder to the same position, a refused deletion of the last page, an unknown page) SHALL record no step and SHALL NOT clear the redo stack. Undo of a creation or of a duplication SHALL remove the page with all its shapes and groups, and redo SHALL bring back the same page with the same id, name, position, shape ids and group ids. Undo of a deletion SHALL bring back the page at its former position with its name, its id, its shapes, their ids, their paint order and their groups; redo SHALL delete it again. Undo of a rename and of a reorder SHALL give back the former name and the former position. When undo or redo removes the current page, the current page SHALL become the page that was right before it in the list or, when it was the first, the page right after it; when undo or redo brings a page back by a creation, a duplication or a deletion, that page SHALL become the current page. A new step SHALL clear the redo stack like any step. One user gesture on a page, however many shapes it holds, SHALL be one step.

#### Scenario: Undo removes a created page
- **WHEN** the user creates a page and presses undo once
- **THEN** the document holds the pages it held before, the page that was current before is current, and nothing else changed

#### Scenario: Redo gives back a created page
- **WHEN** the user creates a page, presses undo and then redo
- **THEN** the page is back with the same id and name, and it is the current page

#### Scenario: Undo gives back a name
- **WHEN** the user renames the first page "Target" and presses undo once
- **THEN** the page is named "Page 1" again

#### Scenario: Redo applies a rename again
- **WHEN** the user renames the first page "Target", presses undo and then redo
- **THEN** the page is named "Target"

#### Scenario: Undo of a deletion gives back the page with its content
- **WHEN** the second page holds a Base, a Crew bar inside it and a group of two bars, and the user deletes the page and presses undo once
- **THEN** the page is back at its position with its name and id, the shapes have the same ids, places and paint order, the group has the same id, and it is the current page

#### Scenario: Redo deletes the page again
- **WHEN** the user deletes the second page, presses undo and then redo
- **THEN** the document holds no second page, and the first page is current

#### Scenario: Undo of a duplicate removes the whole copy in one step
- **WHEN** the user duplicates a page of five shapes and presses undo once
- **THEN** the copy is gone with its five shapes, and the history holds no other step to undo for it

#### Scenario: Redo of a duplicate gives back the same ids
- **WHEN** the user duplicates a page, presses undo and then redo
- **THEN** the copy is back with the same page id and the same shape ids as the first time

#### Scenario: Undo gives back an order
- **WHEN** the user moves the third page to the front and presses undo once
- **THEN** the pages are in their former order

#### Scenario: Redo applies a reorder again
- **WHEN** the user moves the third page to the front, presses undo and then redo
- **THEN** the third page is the first

#### Scenario: A refused deletion is no step
- **WHEN** a document holds one page, the user draws a shape, deletes the page (which is refused), and presses undo once
- **THEN** the shape is gone and the page is still there, which shows that the refused deletion added no step

#### Scenario: A rename to the same name is no step
- **WHEN** the user renames a page with the name it already has, after undoing a step
- **THEN** the redo stack is still available and brings the undone step back

#### Scenario: Undo of the creation removes the current page
- **WHEN** the user creates two pages, so that the third page is current, and presses undo once
- **THEN** the second page is current

#### Scenario: A page step clears the redo stack
- **WHEN** the user draws a shape, presses undo, creates a page, and presses redo
- **THEN** redo does nothing and the shape is not back

### Requirement: Switching the current page is not an undo step

The system SHALL NOT record an undo step for a switch of the current page (see "Switching the current page" in `pages`), SHALL NOT clear the redo stack by it and SHALL NOT change the length of the history, as the selection, the camera and the settings are not steps (see "Selection, camera and settings are not undo steps"). The history SHALL record no switch of page: only the steps that change the document.

#### Scenario: A switch adds no step
- **WHEN** the user draws a shape, switches to another page and back, and presses undo once
- **THEN** the shape is gone, which shows that the switches added no step

#### Scenario: A switch keeps the redo stack
- **WHEN** the user draws a shape, presses undo, switches to another page, switches back, and presses redo
- **THEN** the shape is back

### Requirement: An undo or a redo of a step of another page makes that page current

The system SHALL record, with every step that changes the shapes or the groups of a page, the page it belongs to. An undo or a redo of a step that belongs to a page other than the current page SHALL make that page the current page before applying the step, SHALL give back the selection and the camera that page remembered, and SHALL then leave the selection of that page as the step leaves it (a shape that the step removes leaves the selection), exactly as an undo or a redo does on the current page. An undo or a redo of a step that belongs to the current page SHALL NOT switch page. The history is one for the whole document: undo SHALL revert the last step in the order the steps were made, whatever the page, and SHALL never skip a step because it is on another page. The page switch made by an undo or a redo is not a step.

#### Scenario: Undo of a step on another page switches to it
- **WHEN** the user moves a Base on the first page, switches to the second page, and presses undo once
- **THEN** the first page is current, the Base is back at its position from before the move, and the second page was left as it was

#### Scenario: Redo of a step on another page switches to it
- **WHEN** the user moves a Base on the first page, presses undo, switches to the second page, and presses redo once
- **THEN** the first page is current and the Base is at its moved position

#### Scenario: The selection of that page is given back
- **WHEN** the user selects a Base on the first page and moves it, switches to the second page, selects a shape there, and presses undo once
- **THEN** the first page is current, the Base is selected, and nothing else is selected

#### Scenario: A step on the current page does not switch
- **WHEN** the user moves a Base on the second page and presses undo once
- **THEN** the second page is still current and the Base is back

#### Scenario: Undo follows the order of the gestures across pages
- **WHEN** the user moves a Base on the first page, then moves a Base on the second page, and presses undo twice
- **THEN** the first undo puts the Base of the second page back, the page being the second, and the second undo puts the Base of the first page back and makes the first page current

#### Scenario: The camera of that page is given back
- **WHEN** the user zooms the first page, moves a Base on it, switches to the second page, zooms there differently, and presses undo once
- **THEN** the first page is current with the zoom it had when the user left it

#### Scenario: A creation undone from another page
- **WHEN** the user draws a Crew bar on the first page, switches to the second page, and presses undo once
- **THEN** the first page is current and the Crew bar is gone

### Requirement: Page operations mark the document as modified

The system SHALL mark the document as modified by every page operation that records an undo step (create, rename, delete, duplicate, reorder), by the same history marker as any step (see "The document knows whether it has changed since it was saved"), and SHALL NOT mark it by a switch of page. An undo or a redo that brings the history back to the state of the last Save or Open SHALL leave the document unmodified, whatever the page it makes current. Saving, opening and Save As keep their rules.

#### Scenario: Creating a page marks the document
- **WHEN** the user creates a page in a document that is not modified
- **THEN** the document is modified

#### Scenario: Renaming, deleting, duplicating and reordering mark the document
- **WHEN** the user saves a document of three pages and renames a page, saves again and deletes a page, saves again and duplicates a page, saves again and reorders the pages
- **THEN** the document is modified after each of the four operations

#### Scenario: Switching a page does not mark the document
- **WHEN** the user switches page in a document that is not modified
- **THEN** the document is not modified and the page title of the web build has no dot

#### Scenario: Undoing back to the saved state clears the marker
- **WHEN** the user saves a document, creates a page, and presses undo once
- **THEN** the document is no longer modified

#### Scenario: Undoing past the saved state marks the document again
- **WHEN** the user creates a page, saves, deletes the page, and presses undo twice
- **THEN** the first undo leaves the document unmodified and the second, which removes the page created before the save, leaves it modified

#### Scenario: A rename to the same name leaves the marker
- **WHEN** the user saves a document and renames a page with the name it has
- **THEN** the document is not modified
