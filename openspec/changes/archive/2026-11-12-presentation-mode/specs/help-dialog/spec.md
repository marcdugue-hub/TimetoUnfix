## MODIFIED Requirements

### Requirement: The Shortcuts tab lists the commands in groups

The system SHALL show the commands of the editor on the Shortcuts tab as ten groups, in this
order, each with a heading and a list of rows made of a label and its keys: **Selection**: select
(click), add to the selection (Shift and a click), rectangle selection (a drag on the board), lasso
selection (Control and a drag), duplicate by drag (Alt and a drag), select all, group, ungroup,
delete and cancel the drag (Escape); **Camera**: pan and zoom; **Pages**: previous page (Page Up)
and next page (Page Down) (see `pages`, "Page Up and Page Down change the page"); **Presentation**:
start the presentation (the accelerator and Enter), next slide (Right, Down, Page Down, Space and a
click), previous slide (Left, Up, Page Up and Backspace), first slide (Home), last slide (End),
highlighter (H), erase the highlights (E) and end the presentation (Escape) (see `presentation`);
**History**: undo and redo; **Clipboard**: cut, copy, paste and duplicate; **Move**: move by one
step and move by ten steps; **Arrange**: bring to front (`]`), bring forward (Alt and `]`), send
backward (Alt and `[`), send to back (`[`) and open the context menu (a right click, Shift and F10,
the Menu key) (see `stacking-order`); **Text**: edit the text, bold, italic, underline, heading 1,
heading 2, heading 3, bullet list, align left, center, align right and finish editing; **Files**:
new, open, save, save as and export. The tab SHALL show these ten groups and no other of its own,
and every one of those commands SHALL have one row in its group, with no row without a label and no
row without keys. The rows, their labels and their keys SHALL come from one table of data of the
page, which the dialog SHALL map over, so that a command is documented once. The keys listed for a
command SHALL be the keys that the interface really applies to it: the keys of the Presentation
group SHALL come from the same table as the keys that the presentation applies.

#### Scenario: The seven groups follow one another in order

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the seven groups Selection, Camera, History, Clipboard, Move, Text and Files follow one another in that order, with the Pages and the Presentation groups between Camera and History and the Arrange group between Move and Text, so that the tab shows Selection, Camera, Pages, Presentation, History, Clipboard, Move, Arrange, Text and Files, each with a heading and a list of rows

#### Scenario: Every command of the main groups has an entry

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** every command named in the groups of this requirement has one row, in the group of its task, and no group holds a row for a command that is not named there

#### Scenario: Every row shows a label and its keys

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** no row is empty, every row of the tab shows a label and a key or a gesture, and no two rows of the tab share the same label

#### Scenario: The Files group has a row for export
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Files group holds the rows new, open, save, save as and export, in that order, and the export row shows Cmd+Shift+X on macOS and Ctrl+Shift+X on another system

#### Scenario: The Pages group lists the page shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Pages group comes right after the Camera group and holds two rows, previous page and next page, in that order, showing "Page Up" and "Page Down" on every system

#### Scenario: The Arrange group lists the stacking shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Arrange group comes right after the Move group and holds five rows, bring to front, bring forward, send backward, send to back and open the context menu, in that order, showing "]", "Alt+]", "Alt+[", "[" and "Right click, Shift+F10, Menu" on every system

#### Scenario: The Presentation group lists the presentation keys
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Presentation group comes right after the Pages group and holds eight rows, in that order: start the presentation showing "Cmd+Enter" on macOS and "Ctrl+Enter" on another system, next slide showing "Right, Down, Page Down, Space, Click", previous slide showing "Left, Up, Page Up, Backspace", first slide showing "Home", last slide showing "End", highlighter showing "H", erase the highlights showing "E", and end the presentation showing "Escape"

### Requirement: The shortcut keys are the ones of the platform

The system SHALL name the accelerator key of the platform in the rows of the Shortcuts tab: "Cmd"
on macOS and "Ctrl" on every other system, in the combination of the row. The physical Control key
that starts a lasso SHALL be written "Control" on every platform, since it is not the accelerator
key and Cmd does not draw a lasso on macOS. The other keys SHALL keep the name written on them:
Shift, Alt, Escape, Delete, Backspace, Enter, Space, Home, End, Page Up, Page Down, F10, Menu, the
four arrows, the two brackets `]` and `[`, the letters, and the names of the mouse gestures (click,
right click and drag). Save As SHALL show the accelerator key with Shift, redo SHALL show the
combinations that its platform really applies, and the start of the presentation SHALL show the
accelerator key with Enter. The keys shown SHALL be those of the table of the requirement above,
rendered for the platform of the session, and the table SHALL be checked against the bindings of the
key handler of the page, of the presentation and of the core.

#### Scenario: The accelerator reads Cmd on macOS and Ctrl elsewhere

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the row of select all shows "Cmd+A" on macOS and "Ctrl+A" on another system, and no row of the tab shows the other spelling of the accelerator

#### Scenario: The Control key of the lasso stays Control

- **WHEN** the Help dialog is open on the Shortcuts tab of a macOS session
- **THEN** the row of the lasso shows "Control" and its keys hold no "Cmd"

#### Scenario: Redo shows the combinations of its platform

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the redo row shows Shift and the accelerator key with Z on macOS, and the same combination with Z and the accelerator key with Y on another system

#### Scenario: The page keys keep their names

- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of the previous page shows "Page Up" and the row of the next page shows "Page Down" both times, with no accelerator key

#### Scenario: The stacking keys keep their names
- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of bring forward shows "Alt+]" and the row of the context menu shows "Right click, Shift+F10, Menu" both times, with no accelerator key

#### Scenario: The presentation keys keep their names
- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of the next slide shows "Space" and the rows of the first and the last slide show "Home" and "End" both times, with no accelerator key, and the row of the start of the presentation shows the accelerator of the platform with "Enter"
