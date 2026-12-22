# shape-lock Specification

## Purpose

Lets the user lock elements of the board (shapes, connectors, frames, texts, Post-its, images) so that they cannot be moved, edited or deleted by mistake until they are unlocked, for example to prepare a workshop board. The lock is saved with the document and carried by its patches; the online roles that restrict it are defined by `sync-server`.

## Requirements

### Requirement: The selection is locked and unlocked with one command

The system SHALL offer one lock command on the selection, reachable from the Lock or Unlock button of the formatting bars and of the lock bar (see "Every formatting bar ends with the lock button", "One element with no formatting bar shows the lock bar" and "A locked selection shows the lock bar alone"), from the Lock or Unlock item of the context menu (see `stacking-order`) and from the shortcut Cmd+Shift+L on macOS and Ctrl+Shift+L on another system. When the selection holds at least one unlocked element, the command SHALL lock every element of the selection, and its button and its item SHALL read Lock; when every element of the selection is locked, the command SHALL unlock them all, and its button and its item SHALL read Unlock. A group in the selection SHALL lock or unlock each element it holds. The command SHALL keep the selection as it is, SHALL change no other field of the elements and SHALL do nothing with no selection, while a text is open for editing, while a gesture runs, while a dialog is open or during a presentation. Unlocking SHALL need nothing more than locking: the lock is a protection against mistakes, not a permission (the online roles that restrict it belong to `sync-server`). The lock SHALL be distinct from the marker that shows another participant editing an element (the selection lock of the later `presence` change), which is never saved.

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

### Requirement: Copies of a locked element are unlocked

The system SHALL let the user copy a locked element (copy, duplicate, and Alt with a drag, see `clipboard` and `board-interaction`), and SHALL give unlocked copies, while the locked original stays where it is, locked. A cut of a selection SHALL copy every selected element and SHALL delete only the unlocked ones.

#### Scenario: A duplicate of a locked Post-it is unlocked
- **WHEN** a locked Post-it is selected and the user presses Cmd/Ctrl+D
- **THEN** the copy is selected, unlocked, and the original is locked at its place

#### Scenario: A cut leaves the locked element in place
- **WHEN** a locked Post-it and an unlocked Post-it are selected and the user presses Cmd/Ctrl+X, then Cmd/Ctrl+V
- **THEN** the locked Post-it is still at its place and the board holds the pasted copies of both, unlocked

### Requirement: The lock works in the desktop app

The system SHALL lock and unlock elements in the desktop app as in the page, with the same shortcut, the same context menu and the same Lock and Unlock buttons of the bars, and SHALL keep the lock through a save and an open of the `.ttufx` file in the desktop app.

#### Scenario: A shape locked in the desktop app stays locked after a save and an open
- **WHEN** in the desktop app the user selects a Post-it, presses Cmd/Ctrl+Shift+L, saves the document and opens the file
- **THEN** the Post-it of the opened document is locked, shows a padlock, and does not move when the user drags it

#### Scenario: The Base toolbar locks the Base in the desktop app
- **WHEN** in the desktop app the user selects a Base and presses the Lock button of its toolbar, then the Unlock button of the lock bar
- **THEN** the Base was locked after the first press, the Base toolbar was replaced by the lock bar, and after the second press the Base is unlocked and its toolbar is shown again

### Requirement: Every formatting bar ends with the lock button

The system SHALL end each floating formatting bar of a selection with a divider and one lock button, after every button the bar's own spec lists: the Base toolbar (`base-toolbar`), the Post-it toolbar of a Post-it and of a free text (`post-it`, `free-text`), the shape toolbar of a Crew, a Forum or a Turf (`shape-toolbar`), the shape style bar of free shapes (`shapes`), the connector style bar (`connectors`), the frame toolbar (`frames`), the avatar toolbar (`avatars`), the star toolbar (`investment-stars`), the badge toolbar (`lifecycle-badges`) and the Teaming Option toolbar (`teaming-options`). The button SHALL be the same in every bar: the Lucide `lock` glyph, the accessible name and the tooltip Lock in English and Verrouiller in French (see `i18n`), no visible text, `data-testid="lock-button"`, reachable and operable with the keyboard like the other buttons of its bar. Pressing it SHALL run the lock command of "The selection is locked and unlocked with one command" on the whole selection the bar serves (every selected free shape for the shape style bar, every selected connector for the connector style bar), SHALL keep the selection, and SHALL NOT start a drag, a click or a selection on the board. The text toolbar of an open text (`text-style`) and the composition palette (`selection-composition`) SHALL hold no lock button: the command does nothing while a text is open, and a selection of several units keeps the context menu and the shortcut.

#### Scenario: Every formatting bar holds the lock button last
- **WHEN** the user selects, one at a time, a Base, a Post-it, a free text, a Platform Crew, a rectangle, a connector, a frame, an avatar, an Investment Horizon star, a lifecycle badge and a Teaming Option stamp
- **THEN** the bar shown for each ends with a divider and the button `lock-button` named Lock, and no other bar holds a second one

#### Scenario: The lock button of the Post-it toolbar locks the Post-it
- **WHEN** the user selects a Post-it and presses the Lock button of its toolbar
- **THEN** the Post-it is locked, still the only selected element, a padlock is drawn on it, and the Post-it toolbar is replaced by the lock bar holding the Unlock button

#### Scenario: The lock button of the connector style bar locks every selected connector
- **WHEN** the user selects two connectors and presses the Lock button of the connector style bar
- **THEN** both connectors are locked and both are still selected

#### Scenario: The open text shows no lock button
- **WHEN** the user double clicks a Post-it to open its text
- **THEN** the text toolbar is shown and the page holds no `lock-button`

#### Scenario: The lock button is operated with the keyboard
- **WHEN** a Base is selected, the user moves the focus with Tab to the Lock button of the Base toolbar and presses Enter
- **THEN** the Base is locked

### Requirement: One element with no formatting bar shows the lock bar

The system SHALL show the lock bar when the selection is exactly one unlocked element that no formatting bar serves (an imported image, an unFIX card, the legend), no gesture is running and no text is open. The lock bar SHALL be a floating bar placed like the formatting bars: above the box of the selection, or below it when there is no room above, at least 12 screen pixels away, kept inside the board, drawn in screen pixels and following the camera, the element after a move and after a resize; it SHALL hide during a gesture. It SHALL have the accessible name "Lock" in English and "Verrouillage" in French (see `i18n`), `data-testid="lock-toolbar"`, and SHALL hold the lock button of "Every formatting bar ends with the lock button" alone. It SHALL NOT be shown with no selection, for an element that has a formatting bar, or for a selection of several unlocked units.

#### Scenario: An image shows the lock bar
- **WHEN** the user selects an imported image
- **THEN** the lock bar is shown above the image, holding the Lock button alone

#### Scenario: The lock bar locks the image
- **WHEN** the user selects an imported image and presses the Lock button of the lock bar
- **THEN** the image is locked, still selected, a padlock is drawn on it, and the lock bar holds the Unlock button

#### Scenario: A card and the legend show the lock bar
- **WHEN** the user selects an unFIX card, then the legend
- **THEN** the lock bar holding the Lock button is shown for each

#### Scenario: Two unlocked images show no lock bar
- **WHEN** the user selects two unlocked images
- **THEN** the composition palette is shown and no lock bar is shown

### Requirement: A locked selection shows the lock bar alone

The system SHALL show, for a selection whose elements are all locked (one or several, of any kind), no formatting bar and no handle of a text box, and SHALL show instead the lock bar of "One element with no formatting bar shows the lock bar", placed above the box of the whole selection, holding the lock button alone, shown with the Lucide `lock-open` glyph and named Unlock in English and Déverrouiller in French. When the composition palette is shown for the same selection, the lock bar SHALL be placed clear of it, as the shape style bar is. Pressing the Unlock button SHALL unlock every element of the selection, keep the selection, and show at once the bar the unlocked selection has. A selection that holds at least one unlocked element SHALL show the bars of an unlocked selection.

#### Scenario: A locked Post-it shows the Unlock button alone
- **WHEN** the user selects a locked Post-it
- **THEN** no Post-it toolbar is shown and the lock bar is shown, holding the Unlock button alone

#### Scenario: The Unlock button gives the Post-it toolbar back
- **WHEN** a locked Post-it is selected and the user presses the Unlock button of the lock bar
- **THEN** the Post-it is unlocked, still selected, no padlock is drawn on it, and the Post-it toolbar is shown with the Lock button last

#### Scenario: Two locked connectors show the lock bar
- **WHEN** the user selects two locked connectors
- **THEN** no connector style bar is shown and the lock bar holding the Unlock button is shown, clear of the composition palette

### Requirement: Cut and Delete of the context menu are disabled on a locked selection

The items Cut and Delete of the context menu (see `stacking-order`) SHALL be disabled when every element of the selection is locked, a group counting by the elements it holds, and enabled as soon as one selected element is unlocked, where they act as their shortcuts do on a partly locked selection. Copy, Duplicate and Lock SHALL stay enabled on a locked selection.

#### Scenario: Cut and Delete are disabled on a locked Post-it
- **WHEN** a locked Post-it is selected and the user right clicks it
- **THEN** Cut and Delete are disabled, Copy, Duplicate and Unlock are enabled, and pressing Delete in the menu leaves the Post-it in place and the menu open

#### Scenario: Cut and Delete are enabled on a partly locked selection
- **WHEN** a locked Post-it and an unlocked Post-it are selected, the user right clicks the unlocked one and chooses Delete
- **THEN** both items were enabled, the unlocked Post-it is gone and the locked one is still in place

#### Scenario: Unlocking from the menu enables Cut and Delete
- **WHEN** a locked Post-it is selected, the user right clicks it, chooses Unlock and right clicks it again
- **THEN** Cut and Delete are enabled
