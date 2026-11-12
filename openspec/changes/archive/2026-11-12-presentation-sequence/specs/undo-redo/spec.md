## MODIFIED Requirements

### Requirement: The document knows whether it has changed since it was saved

The system SHALL record whether the document is modified since it was last saved or opened. The
document SHALL be modified once a history step has been recorded, once a setting of the document has
changed — the seven switches of `base-non-overlap`, `shape-resize`, `shape-shadows`, `grid-snap` and
`alignment-guides`, the frame ratio of `frames` and `document-properties`, the transition of `presentation`, and the language of `i18n` — and once one of the three properties of
`document-properties` has changed; a change that gives a setting or a property the value it already
has SHALL NOT modify it. The document SHALL stop being modified when it returns to the state it had
at its last save or open: a Save, a Save As and an Open SHALL mark the state they leave, and an undo
or a redo that brings the history back to that state SHALL leave the document unmodified, because
the history keeps a saved revision marker; an undo that goes past that state, and any step recorded
after it, SHALL modify the document again. The state SHALL NOT be an undo step, SHALL NOT clear the
redo stack, SHALL NOT be written in the document or in the `.ttufx` file, and SHALL NOT be a change
of the shapes: undo and redo SHALL keep their rules whatever the state is. The web build SHALL show
the state in its `document.title` with the dot of `desktop-shell` ("A modified window shows it in
its title"), which SHALL NOT change the title the document holds. The state SHALL reach the shell of
the desktop app through the host adapter, which SHALL keep writing no path and no word of the
interface.

#### Scenario: A change marks the document as modified
- **WHEN** the user drags a Base on a stage whose document is not modified
- **THEN** the document is modified and the page title of the web build starts with the dot

#### Scenario: Saving clears the modified state
- **WHEN** the user draws a shape and saves
- **THEN** the document is no longer modified and the page title of the web build has no dot

#### Scenario: Save As clears the modified state
- **WHEN** the user changes a document that was saved and presses the save-as shortcut
- **THEN** the document is no longer modified and the page title of the web build has no dot

#### Scenario: Opening a file starts unmodified
- **WHEN** a window opens the file of a document that was saved after changes
- **THEN** its document is not modified, the page title of the new window has no dot, and the page title of the window where the user asked is unchanged

#### Scenario: Undoing back to the saved state clears the marker
- **WHEN** the user saves a document, drags a Base, and presses the undo shortcut once
- **THEN** the Base is back at its saved position and the document is no longer modified

#### Scenario: Undoing past the saved state marks the document again
- **WHEN** the user drags a Base, saves, drags the Base again, and presses the undo shortcut twice
- **THEN** the first undo leaves the document unmodified and the second, which goes back to the state before the save, leaves it modified

#### Scenario: Redo marks the document again
- **WHEN** the user saves a document, drags a Base, undoes the drag, and presses the redo shortcut
- **THEN** the document is modified again

#### Scenario: A change of a setting marks the document
- **WHEN** the user turns the grid switch on in a document that is not modified
- **THEN** the document is modified and one undo does not clear the marker, because the switch is not an undo step

#### Scenario: A setting brought back to its saved value leaves no marker
- **WHEN** the user turns the grid switch on and then off again in a document that is not modified
- **THEN** the document is not modified and the page title has no dot

#### Scenario: A change of the language marks the document
- **WHEN** the user switches the language of a document that is not modified, and then switches it back to the language the document recorded at its last save or open
- **THEN** the document is modified after the first switch and unmodified after the second

#### Scenario: A change of the properties marks the document
- **WHEN** the user sets the Title of a document that is not modified in the Properties dialog and presses Apply
- **THEN** the document is modified, and it is unmodified again once the Title is erased and applied

#### Scenario: A change of the frame ratio marks the document
- **WHEN** the user applies the frame ratio 4:3 in the Properties dialog of a document that is not modified, and then applies 16:9 again
- **THEN** the document is modified after the first Apply and unmodified after the second

#### Scenario: A change of the transition marks the document
- **WHEN** the user chooses "Cut" in the Presentation panel of a document that is not modified, and then chooses "Animated" again
- **THEN** the document is modified after the first choice and unmodified after the second, and the history holds no new step

## ADDED Requirements

### Requirement: The order of the slides follows undo and redo

The system SHALL make the order of the slides (see `presentation`) part of every undo step that changes it, so that undo gives back the order exactly as it was before the step and redo the order after it, every slide at its former position: a reorder from the Presentation panel, by a drag or by Move up or Move down; the creation, the drawing, the paste, the duplicate and the copy by a drag with Alt of a frame, which add a slide at the end; the deletion and the cut of a frame, which take its slide away; and the duplicate and the deletion of a page that holds frames (see "The slides follow the operations on the pages" in `pages`). A reorder of the slides SHALL be one undo step that belongs to no page: its undo and its redo SHALL NOT switch the current page and SHALL NOT change the camera. A step that does not change the order SHALL leave it as it is when it is undone or redone. The change of the transition, going to a slide, and opening or closing the panel SHALL NOT be undo steps.

#### Scenario: Undoing the deletion of a frame gives back its place
- **WHEN** the sequence is "A", "B", "C", the user deletes the frame "B" and presses the undo shortcut, then the redo shortcut
- **THEN** the sequence is "A", "B", "C" after the undo and "A", "C" after the redo

#### Scenario: Undoing the creation of a frame takes its slide away
- **WHEN** the sequence is "A", "B" and the user creates a frame and presses the undo shortcut, then the redo shortcut
- **THEN** the sequence is "A", "B" after the undo, and after the redo it is "A", "B" and the frame, with the same id

#### Scenario: Undoing the deletion of a page gives back its slides at their places
- **WHEN** the sequence is "A" of the first page, "C" of the second page and "B" of the first page, the user deletes the second page and presses the undo shortcut
- **THEN** the second page is back and the sequence is "A", "C", "B"

#### Scenario: Undoing the duplicate of a page takes its slides away
- **WHEN** the sequence is "A" of the page "Today" and "C" of another page, the user duplicates the page "Today" and presses the undo shortcut
- **THEN** the copy of the page is gone and the sequence is "A", "C"

#### Scenario: Undoing a reorder of the slides does not switch the page
- **WHEN** the sequence is "A" of the first page and "C" of the second page, the second page is current, the user presses Move up on the row "C", switches to the first page, and presses the undo shortcut
- **THEN** the sequence is "A", "C", the first page is still current, and the camera is unchanged

