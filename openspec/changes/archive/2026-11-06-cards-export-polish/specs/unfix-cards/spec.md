## MODIFIED Requirements

### Requirement: The Cards button opens the cards dialog

The system SHALL add one button named after the cards to the Facilitation tools group of the palette, right after the Legend button and right before the Import image button (see `icon-toolbar`, `legend` and `image-import`). It is a command and not a tile: pressing it SHALL arm no tool and the button SHALL never be shown as pressed. It SHALL be an icon button with no visible word, with an accessible name and a tooltip in the language of the interface (see `i18n`), its pictogram taken from the open-license set of `assets/pictos/`, and the test id `palette-cards`. Pressing it SHALL open the cards dialog (see "The cards dialog is docked and leaves the board usable") when it is closed and SHALL close it when it is open, so that the button is a toggle; either press SHALL end an open text edit session as any press on the palette does, and SHALL NOT change the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. The kind of a card is a row of the table of definitions (see `shape-definitions`), not a tile: the palette keeps its 28 shape tiles.

#### Scenario: The Cards button follows the Legend button
- **WHEN** the board is opened
- **THEN** the Cards button is the item right after the Legend button in the Facilitation tools group, the Import image button is the item right after it, it shows no visible text, and the palette still shows 28 shape tiles

#### Scenario: The button opens the dialog
- **WHEN** the user presses the Cards button
- **THEN** the cards dialog is shown, the button is not pressed and no creation tool is armed

#### Scenario: A second press closes the dialog
- **WHEN** the cards dialog is open and the user presses the Cards button, and then presses it again
- **THEN** the first press closes the dialog, the focus is on the Cards button, the button is not pressed and the document and the history are unchanged, and the second press opens the dialog again on its first tab

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Cards button and the user presses Enter
- **THEN** the cards dialog is shown

#### Scenario: Opening the dialog leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed and the user presses the Cards button
- **THEN** the Crew bar is still selected, the tool is still armed, the document, the camera and the history are unchanged, and the dialog is shown

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Cards button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the dialog is shown

### Requirement: The cards dialog holds one tab per deck

The system SHALL show the deck tabs of the catalog (see "The catalog lists the decks and the cards") in this order, one tab per deck, eight in all: Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments (`unfix/cartes/README.md`). The label of a tab SHALL be the name of the deck in the language of the document (see `i18n`), and the name in the other language SHALL be its tooltip. The first tab SHALL be selected each time the dialog opens. Each tab SHALL show the thumbnails of its deck and nothing of the other decks, one button per card in the order of the catalog, the introduction card first, with the title of the card in the language of the document as its accessible name and its tooltip, and an "Add the whole deck" button (see "Adding the whole deck puts it on the board in a grid"). A thumbnail is the only control that adds one card: the dialog SHALL hold no other per-card control, such as an "Add" button beside a thumbnail. The tabs SHALL be operable with the keyboard: Tab reaches the tab list, the left and right arrows move the selection from one tab to the next, the selected tab is exposed to assistive technology, and every thumbnail and the deck button are reachable with Tab and pressed with Enter or Space. The panel of the selected tab SHALL scroll when the window is too short to show it all, while the tab list, the deck button and the close button stay visible.

#### Scenario: The dialog shows eight tabs
- **WHEN** the user presses the Cards button in English
- **THEN** the dialog shows eight tabs named Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments, in that order, and the first is selected

#### Scenario: A tab shows its deck
- **WHEN** the user presses the Base Types tab
- **THEN** the dialog shows five thumbnails, the introduction card first and then the four Base cards, and no thumbnail of another deck

#### Scenario: A tab shows the number of cards of its deck
- **WHEN** the user presses each tab in turn
- **THEN** the thumbnails are 8, 11, 5, 21, 20, 7, 5 and 5 in the order of the tabs

#### Scenario: The dialog opens on the first tab
- **WHEN** the user presses the Forum Types tab, closes the dialog and opens it again
- **THEN** the Crew Types tab is selected

#### Scenario: The tabs work with the keyboard
- **WHEN** the dialog is open, the focus is on the Crew Types tab and the user presses the right arrow key
- **THEN** the Forum Types tab is selected and its thumbnails are shown

#### Scenario: A thumbnail is a button named after its card
- **WHEN** the dialog is open on the Crew Types tab in English
- **THEN** the second thumbnail is a button named after the Value Stream Crew card, with a tooltip of the same name

#### Scenario: A thumbnail is the only way to add one card
- **WHEN** the dialog is open on the Crew Types tab in English
- **THEN** the panel of the tab holds exactly eight buttons, each a thumbnail named after its card, no button of the dialog is named "Add" or "Add card", and the only other control that adds cards is the "Add the whole deck" button

#### Scenario: A thumbnail is pressed with the keyboard
- **WHEN** the focus is on the second thumbnail of the Crew Types tab and the user presses Enter
- **THEN** one card is added to the board and the dialog is still open

#### Scenario: The deck tab names are in the language of the document
- **WHEN** the document is in French and the user presses the Cards button
- **THEN** the first tab is named "Types d'équipes" and its tooltip reads "Crew Types"

#### Scenario: The dialog scrolls in a short window
- **WHEN** the window is 400 pixels high, the Dependency Breakers tab is selected and the user scrolls its panel to the end
- **THEN** the last thumbnail is visible, and the tab list, the "Add the whole deck" button and the close button are still visible

## ADDED Requirements

### Requirement: The cards dialog is docked and leaves the board usable

The system SHALL show the cards dialog as a non-modal dialog, named like the button in the language of the interface, with a close button named "Close" and "Fermer". It SHALL NOT make the board inert and SHALL NOT trap the focus. While it is open, the board SHALL keep its pointer, its keys, its clipboard events and its history exactly as when it is closed, so that the user can move, select, resize, rotate, delete, copy, cut and paste, duplicate, undo and redo, nudge with the arrow keys, pan and zoom, and so move each card as it is added. With the focus on a thumbnail, the deck button or the close button of the dialog, the keys of the board SHALL still act on the board, the arrow keys and Cmd/Ctrl+A included (these controls use neither); with the focus on a tab, the left and right arrows, Home and End SHALL stay the tab list's (see "The cards dialog holds one tab per deck"), and Enter and Space on any button of the dialog SHALL press it. The dialog SHALL stay open until it is closed by its close button, by a second press on the Cards button (see "The Cards button opens the cards dialog"), by Escape when the focus is inside the dialog, or by the opening of another dialog (Help, Properties or Export), and by nothing else: adding a card or a deck, a press on the board and an Escape pressed with the focus on the board SHALL NOT close it. Escape with the focus on the board SHALL keep its role on the board (it cancels a running gesture, see `board-interaction`) and SHALL NOT close the dialog; Escape with the focus inside the dialog SHALL close it and SHALL change nothing else. Closing it by its close button or by Escape SHALL put the focus back on the Cards button. The Tab key SHALL move through the controls of the dialog in their order and SHALL leave the dialog after the last one, and Shift and Tab before the first, like any other panel. Opening another dialog SHALL close this one first, so that one dialog is open at a time and the Help dialog and the cards dialog are never open together; the buttons and the keys that open Help, Properties and Export SHALL work while the cards dialog is open. The dialog SHALL NOT cover the center of the visible board and SHALL NOT dim it, so that the user sees each card arrive: it is docked to the right edge of the window and is at most 40 percent of the window wide. A modal dialog of the page (Help, Properties, Export) SHALL still silence the board while it is open, as before. Opening and closing the dialog SHALL add no undo step. Only one cards dialog SHALL exist at a time.

#### Scenario: Escape in the dialog closes it
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on one of its controls and the user presses Escape
- **THEN** the dialog is closed, the focus is on the Cards button, the Crew bar is still selected, and the document and the history are unchanged

#### Scenario: Escape on the board keeps its role and leaves the dialog open
- **WHEN** the cards dialog is open, the user drags a Crew bar and presses Escape before releasing the pointer, and then presses Escape again with nothing running
- **THEN** the first Escape canceled the drag (the Crew bar is back where it was), and the dialog is still open after both

#### Scenario: The close button closes the dialog
- **WHEN** the cards dialog is open and the user presses its close button
- **THEN** the dialog is closed and the focus is on the Cards button

#### Scenario: Adding a card does not close the dialog
- **WHEN** the cards dialog is open and the user adds a card
- **THEN** the dialog is still open and the board holds that card

#### Scenario: A card can be dragged while the dialog is open
- **WHEN** the user opens the dialog, adds a card and drags the card on the board 100 pixels to the right at zoom 100 percent
- **THEN** the card has moved 100 document units to the right, it is the only selected shape, the dialog is still open, and one undo step moved it

#### Scenario: A press on the board reaches it while the dialog is open
- **WHEN** the cards dialog is open, a Crew bar is selected and the user presses the empty board
- **THEN** nothing is selected, the dialog is still open and no shape was created

#### Scenario: A shape can be selected while the dialog is open
- **WHEN** the cards dialog is open and the user presses a Crew bar of the board
- **THEN** the Crew bar is the only selected shape and the dialog is still open

#### Scenario: The keyboard of the board works while the dialog is open
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on the board, and the user presses Delete and then the undo shortcut
- **THEN** the Crew bar was deleted and is back, the history holds the one step of the deletion to redo, and the dialog is still open

#### Scenario: A card just added can be undone with the focus in the dialog
- **WHEN** the user opens the dialog, presses a thumbnail so that the focus is on it, and presses the undo shortcut and then the redo shortcut
- **THEN** the card is removed and then brought back at the same place, and the dialog is still open

#### Scenario: A card just added can be deleted with the focus in the dialog
- **WHEN** the user opens the dialog, presses a thumbnail so that the focus is on it, and presses Delete
- **THEN** the card is removed from the document and nothing is selected, one undo step is added, and the dialog is still open

#### Scenario: The arrows nudge the selection with the focus on a thumbnail
- **WHEN** the user opens the dialog, presses a thumbnail so that the card is selected and the focus is on the thumbnail, and presses the right arrow key
- **THEN** the card has moved by the step of an arrow key (see `board-interaction`), the dialog is still open and the tab selected has not changed

#### Scenario: The arrows of a tab stay the tab's
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on the Crew Types tab and the user presses the right arrow key
- **THEN** the Forum Types tab is selected and the Crew bar has not moved

#### Scenario: Copy and paste work while the dialog is open
- **WHEN** the cards dialog is open and a card is selected, and the user copies and pastes
- **THEN** the document holds two cards and one asset, the pasted card is selected and the dialog is still open

#### Scenario: The board can be panned and zoomed while the dialog is open
- **WHEN** the cards dialog is open and the user pans the board with the wheel and zooms with the wheel and the accelerator key
- **THEN** the camera has changed accordingly and the dialog is still open

#### Scenario: A shape can be resized and rotated while the dialog is open
- **WHEN** the cards dialog is open, a Crew bar is selected and the user drags one of its resize handles, and then a Post-it is selected and the user drags its rotation handle (a Crew bar has none)
- **THEN** the Crew bar is resized and the Post-it is rotated, each as one undo step, and the dialog is still open

#### Scenario: Tab is not trapped
- **WHEN** the cards dialog is open and the user presses Tab until the last control of the dialog has the focus and then Tab again
- **THEN** the focus is on an element that is not inside the dialog, and the dialog is still open

#### Scenario: Another dialog replaces the cards dialog
- **WHEN** the board holds a Crew bar, the cards dialog is open and the user presses the Export button
- **THEN** the Export dialog is open and the cards dialog is closed, and the same holds for the Help button

#### Scenario: A modal dialog still silences the board
- **WHEN** a Crew bar is selected and the user opens the cards dialog, then the Export dialog, and presses Delete
- **THEN** the Crew bar is still there

#### Scenario: The dialog leaves the center of the board visible
- **WHEN** the window is 1280 by 800 pixels and the cards dialog is open
- **THEN** the dialog is at most 512 pixels wide, it does not contain the center of the visible board, and the board behind it is not dimmed

#### Scenario: Opening and closing add no undo step
- **WHEN** the user opens the cards dialog, presses two of its tabs and closes it, and then presses the undo shortcut
- **THEN** the document and the history are as they were before the dialog was opened

## REMOVED Requirements

### Requirement: The cards dialog is modal and stays open while cards are added
**Reason**: The dialog no longer blocks the board: a card must be movable, selectable, deletable and undoable while the dialog is open, so that cards can be arranged one by one as they are added (issue #132). The former scenarios "Escape closes the dialog", "The close button closes the dialog", "Adding a card does not close the dialog", "The focus stays inside the dialog", "The keyboard of the board does nothing while the dialog is open", "A press on the board does not reach it while the dialog is open", "The dialog leaves the center of the board visible" and "Opening and closing add no undo step" are replaced, the last two unchanged in meaning, by the scenarios of the new requirement.
**Migration**: See "The cards dialog is docked and leaves the board usable".
