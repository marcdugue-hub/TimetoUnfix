# shape-lock Specification

## Purpose

Lets the user lock elements of the board (shapes, connectors, frames, texts, Post-its, images) so that they cannot be moved, edited or deleted by mistake until they are unlocked, for example to prepare a workshop board. The lock is saved with the document and carried by its patches; the online roles that restrict it are defined by `sync-server`.

## ADDED Requirements

### Requirement: The selection is locked and unlocked with one command

The system SHALL offer one lock command on the selection, reachable from the Lock or Unlock button of the shape toolbar (see `shape-toolbar`), from the Lock or Unlock item of the context menu (see `stacking-order`) and from the shortcut Cmd+Shift+L on macOS and Ctrl+Shift+L on another system. When the selection holds at least one unlocked element, the command SHALL lock every element of the selection, and its button and its item SHALL read Lock; when every element of the selection is locked, the command SHALL unlock them all, and its button and its item SHALL read Unlock. A group in the selection SHALL lock or unlock each element it holds. The command SHALL keep the selection as it is, SHALL change no other field of the elements and SHALL do nothing with no selection, while a text is open for editing, while a gesture runs, while a dialog is open or during a presentation. Unlocking SHALL need nothing more than locking: the lock is a protection against mistakes, not a permission (the online roles that restrict it belong to `sync-server`). The lock SHALL be distinct from the marker that shows another participant editing an element (the selection lock of the later `presence` change), which is never saved.

#### Scenario: The shortcut locks the selected Post-it
- **WHEN** a Post-it is selected and the user presses Cmd/Ctrl+Shift+L
- **THEN** the Post-it is locked, it is still the only selected element, and a padlock is drawn on it

#### Scenario: The shortcut unlocks a locked selection
- **WHEN** a locked Post-it is selected and the user presses Cmd/Ctrl+Shift+L
- **THEN** the Post-it is unlocked and no padlock is drawn on it

#### Scenario: A mixed selection is locked whole
- **WHEN** a locked Post-it and an unlocked free text are selected together and the user presses Cmd/Ctrl+Shift+L
- **THEN** both are locked

#### Scenario: A connector and a frame are locked from the context menu
- **WHEN** the user selects a connector and a frame together, right clicks the frame and chooses Lock
- **THEN** both are locked and the menu is closed

#### Scenario: The shortcut does nothing with no selection
- **WHEN** nothing is selected and the user presses Cmd/Ctrl+Shift+L
- **THEN** no element is locked and the history holds no new step

### Requirement: A locked element shows a padlock

The system SHALL draw a small padlock at the top right corner of the box of each locked element on the board, at a constant size of 16 screen pixels whatever the zoom, with the accessible name and the tooltip "Locked", and SHALL draw none on an unlocked element. The padlock SHALL be part of the editing overlay of the board: it SHALL NOT be drawn in an export (see `export`) or in a presentation (see `presentation`), and it SHALL NOT take a press: a press on it acts as a press on the element under it.

#### Scenario: The padlock follows the element and the zoom
- **WHEN** a Base is locked and the user zooms in to 200 %
- **THEN** a padlock 16 screen pixels wide is drawn at the top right corner of the Base

#### Scenario: The padlock is not exported
- **WHEN** a Post-it is locked and the user exports the page as SVG
- **THEN** the exported image holds the Post-it and no padlock

### Requirement: A locked element shows no style toolbar

The system SHALL show no style toolbar and no handle of a text box for a selection of one locked element: no Base toolbar, Post-it toolbar, free text, avatar, marker, frame, shape style or connector style bar. A locked Crew, Forum or Turf SHALL show its shape toolbar reduced to the Unlock button (see `shape-toolbar`). Unlocking the element SHALL show its toolbar again at once.

#### Scenario: A locked Post-it shows no toolbar
- **WHEN** the user selects a locked Post-it
- **THEN** no Post-it toolbar is shown, and after Cmd/Ctrl+Shift+L the Post-it toolbar is shown

### Requirement: Copies of a locked element are unlocked

The system SHALL let the user copy a locked element (copy, duplicate, and Alt with a drag, see `clipboard` and `board-interaction`), and SHALL give unlocked copies, while the locked original stays where it is, locked. A cut of a selection SHALL copy every selected element and SHALL delete only the unlocked ones.

#### Scenario: A duplicate of a locked Post-it is unlocked
- **WHEN** a locked Post-it is selected and the user presses Cmd/Ctrl+D
- **THEN** the copy is selected, unlocked, and the original is locked at its place

#### Scenario: A cut leaves the locked element in place
- **WHEN** a locked Post-it and an unlocked Post-it are selected and the user presses Cmd/Ctrl+X, then Cmd/Ctrl+V
- **THEN** the locked Post-it is still at its place and the board holds the pasted copies of both, unlocked

### Requirement: The lock works in the desktop app

The system SHALL lock and unlock elements in the desktop app as in the page, with the same shortcut and the same context menu, and SHALL keep the lock through a save and an open of the `.ttufx` file in the desktop app.

#### Scenario: A shape locked in the desktop app stays locked after a save and an open
- **WHEN** in the desktop app the user selects a Post-it, presses Cmd/Ctrl+Shift+L, saves the document and opens the file
- **THEN** the Post-it of the opened document is locked, shows a padlock, and does not move when the user drags it
