## ADDED Requirements

### Requirement: The context menu runs the clipboard commands

Cut, Copy, Paste and Duplicate of the context menu (see `stacking-order`) SHALL do exactly what their shortcuts do: the same text on the system clipboard, the same shapes deleted, pasted or duplicated, the same selection after, and the same undo step. Copy, Cut and Paste SHALL go through the clipboard of the system. Cut SHALL act as the cut shortcut: it writes the copy of the selection on the clipboard, then deletes what the Delete key deletes, as one undo step; with nothing to copy it does nothing. The shortcut's write cannot be refused; when the browser refuses the menu's write, Cut SHALL delete nothing and show nothing, so that no shape is lost. Paste SHALL be disabled only where the page reads the clipboard without asking (the desktop app) and it holds nothing the board can paste; elsewhere it stays enabled.

#### Scenario: Copy from the menu puts the shapes on the clipboard
- **WHEN** the user selects a Crew bar, right clicks it and chooses Copy
- **THEN** the system clipboard holds a text that this application recognizes as a copy of one Crew bar, the menu is closed, the bar is still selected and the history holds no new step

#### Scenario: Cut from the menu moves the shapes to the clipboard
- **WHEN** the user selects a Post-it, right clicks it and chooses Cut
- **THEN** the Post-it is gone, nothing is selected, and the system clipboard holds a copy of one Post-it that this application recognizes

#### Scenario: Duplicate from the menu makes an offset copy
- **WHEN** the user selects a Crew bar outside every Base, right clicks it and chooses Duplicate
- **THEN** the document holds one more Crew bar of the same size, 24 document units to the right and 24 down, and only the new bar is selected

#### Scenario: Paste from the menu pastes a copy of this application
- **WHEN** the user selects a Post-it, presses the copy shortcut, right clicks the Post-it and chooses Paste
- **THEN** the document holds one more Post-it of the same size and color, and only the new Post-it is selected

#### Scenario: Paste from the menu pastes a text
- **WHEN** the system clipboard holds the text "Plan de la semaine", the user right clicks an empty place of the board and chooses Paste
- **THEN** one free Text whose text is "Plan de la semaine" is added and it is the only selected shape

#### Scenario: Paste from the menu pastes a picture
- **WHEN** the system clipboard holds a PNG picture, the user right clicks an empty place of the board and chooses Paste
- **THEN** one image of the size of the picture is added and it is the only selected shape

#### Scenario: Paste from the menu does nothing with nothing to paste
- **WHEN** in a browser the system clipboard holds only spaces, a Post-it is selected, the user right clicks it and chooses Paste
- **THEN** the item was enabled, the menu is closed, no shape is added, the Post-it is still selected and the history holds no new step

### Requirement: Paste from a menu lands at the point of the menu

A paste chosen in a menu SHALL center what it pastes on the document point where the menu was opened, instead of the last point of the pointer: the point of the right click, or, for a menu opened by the keyboard, the center of the box of the selection. The non-overlap rule and the cascade of "Pasting the same copy again cascades" SHALL apply as for a paste by the shortcut.

#### Scenario: Paste from the board menu lands at the right click
- **WHEN** the user copies a Crew bar, right clicks an empty place of the board at a given point, moves the pointer over the menu and chooses Paste
- **THEN** the center of the new Crew bar is the document point of the right click, within one hundredth of a document unit, at any zoom level

#### Scenario: Paste from a menu opened by the keyboard lands on the selection
- **WHEN** the user copies a Crew bar, selects a Post-it far from it, presses Shift+F10 and chooses Paste
- **THEN** the center of the new Crew bar is the center of the box of the Post-it, within one hundredth of a document unit

### Requirement: A refused read of the clipboard shows a notice

When the browser refuses the page the reading of the clipboard for a Paste chosen in a menu, the system SHALL show in the alert of the page "The browser does not let the page read the clipboard: paste with Cmd+V." on macOS, with Ctrl+V on another system, and change nothing else. The notice SHALL go away as the alert of a cut text does.

#### Scenario: A refused read shows the notice
- **WHEN** in a browser that refuses the page the reading of the clipboard, on a system other than macOS, a Post-it is selected, the user right clicks an empty place of the board and chooses Paste
- **THEN** the alert reads "The browser does not let the page read the clipboard: paste with Ctrl+V.", no shape is added and the history holds no new step

#### Scenario: The notice goes away after a paste
- **WHEN** the notice of a refused read is shown, the clipboard holds the text "Plan" and the user presses the paste shortcut over the board
- **THEN** a free Text "Plan" is added and the alert is gone
