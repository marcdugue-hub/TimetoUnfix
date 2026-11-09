## ADDED Requirements

### Requirement: The context menu and the stacking keys work in the desktop app

The system SHALL open, in the desktop app, the context menu of the page (see `stacking-order`) on a right click on the selection, and SHALL show no native context menu of the shell over the board, so that the board has one context menu on every system. The four keys of `stacking-order` (`]`, Alt+], Alt+[, `[`) and the keys that open the menu (Shift+F10, the Menu key) SHALL reach the page of the focused window as in the browser: the application menu SHALL register no accelerator for them. The commands SHALL NOT be added to the application menu by this change, and they need no `HostAdapter` call and no message of the shell.

#### Scenario: A right click opens the page's context menu in the desktop app
- **WHEN** in the desktop app a Post-it is selected and the user right clicks it
- **THEN** the page's context menu shows the four stacking commands, and no native menu of the shell is open

#### Scenario: The bracket key reorders in the desktop app
- **WHEN** in the desktop app a Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is after the image in the paint order, and one undo puts it back before the image
