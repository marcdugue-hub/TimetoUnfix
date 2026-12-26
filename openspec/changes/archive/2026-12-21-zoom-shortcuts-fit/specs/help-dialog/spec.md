## MODIFIED Requirements

### Requirement: The Shortcuts tab lists the commands in groups

The system SHALL show the commands of the editor on the Shortcuts tab as ten groups, in this
order, each with a heading and a list of rows made of a label and its keys: **Selection**: select
(click), add to the selection (Shift and a click), rectangle selection (a drag on the board), lasso
selection (Control and a drag), duplicate by drag (Alt and a drag), select all, group, ungroup,
lock or unlock (the accelerator, Shift and L, see `shape-lock`), delete and cancel the drag (Escape); **Camera**: pan in Trackpad mode (the wheel), zoom in Trackpad mode (Control and the wheel), zoom in Mouse mode (the wheel), choose the navigation (a click on the Trackpad or Mouse button of the zoom controls, see `zoom-controls`), pan with the Hand (Space and a drag), pan with the middle button (a middle-button drag), zoom in (the accelerator and `=`), zoom out (the accelerator and `-`), zoom to 100 % (the accelerator and `0`), fit to content (Shift and 1), fit to the selection (Shift and 2), the Hand tool (H) and back to the selection tool (V), in that order (see `zoom-controls`, "The zoom shortcuts step and reset the zoom", and `board-interaction`, "Camera", "Space and a drag pan the board with a temporary Hand", "A middle-button drag pans the board", "Shift and 1 fits the content of the page", "Shift and 2 fits the selection", "The Hand tool pans the board with a primary drag" and "The Hand tool is left for the selection tool or a creation tool"); **Pages**: previous page (Page Up)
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

#### Scenario: The Selection group lists the lock shortcut
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Selection group holds the row lock or unlock between ungroup and delete, showing "Shift+Cmd+L" on macOS and "Shift+Ctrl+L" on another system

#### Scenario: The Camera group lists the navigation gestures
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Camera group holds thirteen rows, in that order: pan in Trackpad mode showing "Wheel", zoom in Trackpad mode showing "Control+Wheel", zoom in Mouse mode showing "Wheel", the navigation choice showing "Click" with a label that names the Trackpad and Mouse buttons at the bottom right, pan with the Hand showing "Space+Drag", pan with the middle button showing "Middle drag", zoom in, zoom out, zoom to 100 %, fit to content, fit to the selection, the Hand tool showing "H", and back to the selection tool showing "V" on every system

#### Scenario: The Camera group lists the zoom and fit shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab in English, on macOS and then on another system
- **THEN** the rows between the middle-button row and the Hand row show "Cmd+=", "Cmd+-", "Cmd+0", "Shift+1" and "Shift+2" on macOS, and "Ctrl+=", "Ctrl+-", "Ctrl+0", "Shift+1" and "Shift+2" on another system, in that order
