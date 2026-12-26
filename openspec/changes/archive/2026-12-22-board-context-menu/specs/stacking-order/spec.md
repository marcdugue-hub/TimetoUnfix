## MODIFIED Requirements

### Requirement: The selection has a context menu with the four commands

The system SHALL open a context menu of the page, drawn by the page and not by the shell, whose items each show their label and their shortcut, in three sections set apart by a separator. The first section SHALL hold the commands of the clipboard (see `clipboard`, "The context menu runs the clipboard commands"): **Cut**, **Copy**, **Paste** and **Duplicate**, showing their shortcuts written as the Help table writes them, `Cmd+X`, `Cmd+C`, `Cmd+V` and `Cmd+D` on macOS and `Ctrl+X`, `Ctrl+C`, `Ctrl+V` and `Ctrl+D` on another system. The second section SHALL hold the four commands of this capability in this order: **Bring to front** `]`, **Bring forward** `Alt+]`, **Send backward** `Alt+[`, **Send to back** `[`, the shortcuts written the same on every system; after these four items it SHALL hold the lock command of `shape-lock`, which reads **Lock** when the selection holds an unlocked element and **Unlock** when every selected element is locked, shows the shortcut written `Shift+Cmd+L` on macOS and `Shift+Ctrl+L` on another system (the order of the Help table, as for Export and Redo), and is always enabled. The third section SHALL hold **Delete**, showing its keys as the Help table writes them, `Delete, Backspace`, which deletes the selection as the Delete key does (see `board-interaction`). A separator is drawn, never focused and never chosen. The menu SHALL open:

- on a right click (the secondary button, or a two-finger tap) on a shape that the selection holds, directly or through a selected group, with the selection unchanged;
- on a right click on a shape that the selection does not hold, which first selects what a click there would select, as one click does, and then opens the menu;
- with the keyboard, when the selection is not empty, on Shift+F10 and on the Menu key.

A right click on an empty place of the board SHALL open the board menu instead (see "A right click on an empty place opens the board menu"). A press with Control held SHALL keep drawing a lasso and SHALL open no menu, also on macOS where it is a secondary click (see `board-interaction`). No menu SHALL open while a text is open for editing, while a gesture runs, while a dialog is open or during a presentation. Opened by the mouse, the menu SHALL put its top left corner at the pointer; opened by the keyboard, at the center of the box of the selection on the screen; in both cases moved as little as needed to lie entirely inside the window. The menu SHALL open with the keyboard focus on its first item. Up and Down SHALL move the focus to the next and the previous item, skipping the separators and wrapping around, Home and End to the first and the last item, and Enter or Space SHALL choose the focused item. Choosing an enabled item SHALL run its command, close the menu and give the keyboard back to the board; pressing a disabled item SHALL do nothing and keep the menu open. Escape and a press anywhere outside the menu SHALL close it with nothing else done: the selection and the document stay as they are. The menu is a generic component of the page: its items and its separators are data, so that later changes add entries without a new menu.

#### Scenario: A right click on the selection opens the menu
- **WHEN** a Post-it is selected and the user right clicks it
- **THEN** a menu opens at the pointer with the items Cut, Copy, Paste and Duplicate, a separator, the four items Bring to front, Bring forward, Send backward and Send to back, in that order, showing `]`, `Alt+]`, `Alt+[` and `[`, the item Lock, a separator and the item Delete, and the Post-it is still the only selected shape

#### Scenario: The clipboard items show their shortcuts
- **WHEN** a Post-it is selected and the user right clicks it, on macOS and then on another system
- **THEN** Cut, Copy, Paste, Duplicate and Delete show `Cmd+X`, `Cmd+C`, `Cmd+V`, `Cmd+D` and `Delete, Backspace` on macOS, and `Ctrl+X`, `Ctrl+C`, `Ctrl+V`, `Ctrl+D` and `Delete, Backspace` on the other system

#### Scenario: A right click on an unselected shape selects it and opens the menu
- **WHEN** a Post-it A is selected and the user right clicks a free text B that does not overlap A
- **THEN** B is the only selected shape and the menu is open

#### Scenario: A right click inside a multi-selection keeps it
- **WHEN** two Post-its are selected and the user right clicks one of them
- **THEN** both Post-its are still selected and the menu is open

#### Scenario: A right click on an empty place opens no menu
- **WHEN** a Post-it is selected, the Hand tool is on and the user right clicks an empty place of the board
- **THEN** no menu is open and the Post-it is still selected: the Hand tool takes the right click (with the Hand tool off, the same right click opens the board menu, see "A right click on an empty place opens the board menu")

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
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it, presses Shift+F10, presses Down five times and presses Enter
- **THEN** the item Bring forward had the keyboard focus when Enter was pressed, the Post-it is after the image in the paint order and the menu is closed

#### Scenario: The arrows skip the separators
- **WHEN** a Post-it is selected, the user presses Shift+F10 and presses Up once
- **THEN** the item Delete has the keyboard focus, and pressing Up once more gives it to the item Lock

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
- **THEN** the ninth item of the menu, the one after Send to back, reads Unlock, and choosing it unlocks the Post-it and closes the menu

#### Scenario: Delete from the menu deletes the selection
- **WHEN** two Post-its are selected, the user right clicks one of them and chooses Delete
- **THEN** both Post-its are gone, nothing is selected and the menu is closed

### Requirement: An item of the context menu is disabled when it would do nothing

The system SHALL disable each of the four stacking items of the context menu whose command would change nothing for the current selection and page, by the rules of this capability: the four of them when the selection holds no free element; Bring to front when the selected free elements are already the topmost free elements; Send to back when they are already the bottommost free elements; Bring forward when no selected free element would move up; Send backward when no selected free element would move down. The other items follow their own rules: Copy and Duplicate are always enabled, Cut and Delete follow `shape-lock` ("Cut and Delete of the context menu are disabled on a locked selection"), Paste follows `clipboard` ("The context menu runs the clipboard commands") and Lock is always enabled. A disabled item SHALL be shown as disabled, SHALL stay focusable with the keyboard, and SHALL do nothing when chosen.

#### Scenario: Every item is disabled for a selection with no free element
- **WHEN** only a Crew bar is selected and the user right clicks it
- **THEN** the menu is open, its four stacking items are disabled, and Cut, Copy, Duplicate, Lock and Delete are enabled

#### Scenario: The items that would do nothing are disabled on the topmost free element
- **WHEN** a Post-it A lies under a Post-it B that overlaps it and the user right clicks B
- **THEN** Bring to front and Bring forward are disabled, and Send backward and Send to back are enabled

#### Scenario: The step items are disabled when nothing overlaps
- **WHEN** the free stack holds three Post-its that do not overlap and the user right clicks the one in the middle of the paint order
- **THEN** Bring forward and Send backward are disabled, and Bring to front and Send to back are enabled

#### Scenario: A disabled item does nothing
- **WHEN** only a Crew bar is selected, the user right clicks it and presses Bring to front
- **THEN** the menu is still open, the paint order has not changed and the history holds no new step

## ADDED Requirements

### Requirement: A right click on an empty place opens the board menu

A right click on an empty place of the board, where a click selects nothing, SHALL first clear the selection, as a click there does, then open the board menu at the pointer: **Paste** (see `clipboard`), **Select all**, **Fit to content** and **Zoom to 100 %**, with their shortcuts written as the Help table writes them. Select all, Fit to content and Zoom to 100 % SHALL do what their shortcuts do. The board menu follows the other rules of the context menu; the keyboard never opens it.

#### Scenario: A right click on an empty place opens the board menu
- **WHEN** a Post-it is selected and the user right clicks an empty place of the board, on macOS and then on another system
- **THEN** nothing is selected, and a menu is open at the pointer with the items Paste, Select all, Fit to content and Zoom to 100 %, in that order, showing `Cmd+V`, `Cmd+A`, `Shift+1` and `Cmd+0` on macOS and `Ctrl+V`, `Ctrl+A`, `Shift+1` and `Ctrl+0` on the other system

#### Scenario: Select all from the board menu selects the page
- **WHEN** the page holds a Base, a Post-it and a free text, the user right clicks an empty place and chooses Select all
- **THEN** the menu is closed and the Base, the Post-it and the free text are selected, as the select-all shortcut selects them

#### Scenario: Fit to content from the board menu fits the page
- **WHEN** the page holds two Post-its far apart, one of them outside the visible board, the user right clicks an empty place and chooses Fit to content
- **THEN** the menu is closed and the camera is the one Shift and 1 gives: both Post-its lie inside the visible board

#### Scenario: Zoom to 100 % from the board menu resets the zoom
- **WHEN** the zoom is 250 %, the user right clicks an empty place and chooses Zoom to 100 %
- **THEN** the menu is closed and the zoom reads 100 %

#### Scenario: The board menu works with the keyboard
- **WHEN** the user right clicks an empty place, presses Down once and presses Enter
- **THEN** every element of the page is selected, since Select all was chosen, and the menu is closed

#### Scenario: Escape closes the board menu
- **WHEN** the board menu is open and the user presses Escape
- **THEN** the menu is closed, nothing is selected and the history holds no new step

#### Scenario: A Control press on the background opens no board menu
- **WHEN** the user holds Control and presses an empty place of the board without moving
- **THEN** no menu is open

### Requirement: A read-only board shows only the menu items that change nothing

While the board is read-only — a reader, a phone, or a page the participant may not change — the context menu and the board menu SHALL show only the items whose command does not change the document: Copy in the menu of the selection; Select all, Fit to content and Zoom to 100 % in the board menu. A section left with no item SHALL be dropped with its separator.

#### Scenario: A reader's menu of the selection holds Copy only
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks the Post-it
- **THEN** the reader's menu is open and holds the item Copy alone, with no separator

#### Scenario: A reader's board menu holds the view items
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks an empty place of the board
- **THEN** the reader's menu holds Select all, Fit to content and Zoom to 100 %, in that order, and no Paste

#### Scenario: A reader copies from the menu
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks the Post-it and chooses Copy
- **THEN** the system clipboard holds a copy of one Post-it that this application recognizes, and the owner's page receives nothing
