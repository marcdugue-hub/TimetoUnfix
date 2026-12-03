## MODIFIED Requirements

### Requirement: The selection has a context menu with the four commands

The system SHALL open a context menu of the page, drawn by the page and not by the shell, with four items in this order, each showing its label and its shortcut: **Bring to front** `]`, **Bring forward** `Alt+]`, **Send backward** `Alt+[`, **Send to back** `[`, the shortcuts written the same on every system. After these four items the menu SHALL hold a fifth item, the lock command of `shape-lock`, which reads **Lock** when the selection holds an unlocked element and **Unlock** when every selected element is locked, shows the shortcut written `Shift+Cmd+L` on macOS and `Shift+Ctrl+L` on another system (the order of the Help table, as for Export and Redo), and is always enabled. The menu SHALL open:

- on a right click (the secondary button, or a two-finger tap) on a shape that the selection holds, directly or through a selected group, with the selection unchanged;
- on a right click on a shape that the selection does not hold, which first selects what a click there would select, as one click does, and then opens the menu;
- with the keyboard, when the selection is not empty, on Shift+F10 and on the Menu key.

A right click on an empty place of the board SHALL open no menu and SHALL leave the selection as it is. A press with Control held SHALL keep drawing a lasso and SHALL open no menu, also on macOS where it is a secondary click (see `board-interaction`). No menu SHALL open while a text is open for editing, while a gesture runs or while a dialog is open. Opened by the mouse, the menu SHALL put its top left corner at the pointer; opened by the keyboard, at the center of the box of the selection on the screen; in both cases moved as little as needed to lie entirely inside the window. The menu SHALL open with the keyboard focus on its first item. Up and Down SHALL move the focus to the next and the previous item, wrapping around, Home and End to the first and the last item, and Enter or Space SHALL choose the focused item. Choosing an enabled item SHALL run its command, close the menu and give the keyboard back to the board; pressing a disabled item SHALL do nothing and keep the menu open. Escape and a press anywhere outside the menu SHALL close it with nothing else done: the selection and the document stay as they are. The menu is a generic component of the page: its items are data, so that later changes add entries without a new menu.

#### Scenario: A right click on the selection opens the menu
- **WHEN** a Post-it is selected and the user right clicks it
- **THEN** a menu opens at the pointer with the four items Bring to front, Bring forward, Send backward and Send to back, in that order, showing `]`, `Alt+]`, `Alt+[` and `[`, followed by the item Lock, and the Post-it is still the only selected shape

#### Scenario: A right click on an unselected shape selects it and opens the menu
- **WHEN** a Post-it A is selected and the user right clicks a free text B that does not overlap A
- **THEN** B is the only selected shape and the menu is open

#### Scenario: A right click inside a multi-selection keeps it
- **WHEN** two Post-its are selected and the user right clicks one of them
- **THEN** both Post-its are still selected and the menu is open

#### Scenario: A right click on an empty place opens no menu
- **WHEN** a Post-it is selected and the user right clicks an empty place of the board
- **THEN** no menu is open and the Post-it is still selected

#### Scenario: Shift and F10 open the menu over the selection
- **WHEN** a Post-it is selected and the user presses Shift+F10
- **THEN** the menu is open, its top left corner lies inside the box of the Post-it on the screen, and its first item has the keyboard focus

#### Scenario: The Menu key opens the menu
- **WHEN** a Post-it is selected and the user presses the Menu key
- **THEN** the menu is open with its first item focused

#### Scenario: The keyboard opens no menu without a selection
- **WHEN** nothing is selected and the user presses Shift+F10
- **THEN** no menu is open

#### Scenario: Choosing an item runs its command and closes the menu
- **WHEN** a Post-it lies under an image that overlaps it, the user right clicks the Post-it and chooses Bring to front
- **THEN** the Post-it is after the image in the paint order, the menu is closed, and the Post-it is still selected

#### Scenario: The context menu works with the keyboard
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it, presses Shift+F10, presses Down once and presses Enter
- **THEN** the Post-it is after the image in the paint order, since Bring forward was chosen, and the menu is closed

#### Scenario: Escape closes the context menu
- **WHEN** the menu is open over a selected Post-it and the user presses Escape
- **THEN** the menu is closed, the Post-it is still selected, the paint order has not changed and the history holds no new step

#### Scenario: A press outside closes the context menu
- **WHEN** the menu is open over a selected Post-it and the user presses an empty place of the board
- **THEN** the menu is closed, the paint order has not changed and the history holds no new step

#### Scenario: The context menu stays inside the window
- **WHEN** a Post-it lies at the bottom right corner of the visible board and the user right clicks its bottom right part
- **THEN** the whole menu lies inside the window

#### Scenario: A Control press draws a lasso and opens no menu
- **WHEN** the user holds Control and drags around a Post-it
- **THEN** the Post-it is selected by the lasso and no menu is open

#### Scenario: The lock item reads Unlock on a locked selection
- **WHEN** a locked Post-it is selected and the user right clicks it
- **THEN** the fifth item of the menu reads Unlock, and choosing it unlocks the Post-it and closes the menu
