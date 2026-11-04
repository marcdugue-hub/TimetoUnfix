# Spec Delta

## MODIFIED Requirements

### Requirement: The Shortcuts tab lists the commands in groups

The system SHALL show the commands of the editor on the Shortcuts tab as seven groups, in this
order, each with a heading and a list of rows made of a label and its keys: **Selection**: select
(click), add to the selection (Shift and a click), rectangle selection (a drag on the board), lasso
selection (Control and a drag), duplicate by drag (Alt and a drag), select all, group, ungroup,
delete and cancel the drag (Escape); **Camera**: pan and zoom; **History**: undo and redo;
**Clipboard**: cut, copy, paste and duplicate; **Move**: move by one step and move by ten steps;
**Text**: edit the text, bold, italic, underline, heading 1, heading 2, heading 3, bullet list,
align left, center, align right and finish editing; **Files**: new, open, save, save as and export. The tab
SHALL show these seven groups and no other of its own, and every one of those commands SHALL have
one row in its group, with no row without a label and no row without keys. The rows, their labels
and their keys SHALL come from one table of data of the page, which the dialog SHALL map over, so
that a command is documented once. The keys listed for a command SHALL be the keys that the
interface really applies to it.

#### Scenario: The seven groups follow one another in order

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the tab shows the groups Selection, Camera, History, Clipboard, Move, Text and Files, in that order, each with a heading and a list of rows

#### Scenario: Every command of the main groups has an entry

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** every command named in the groups of this requirement has one row, in the group of its task, and no group holds a row for a command that is not named there

#### Scenario: Every row shows a label and its keys

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** no row is empty, every row of the tab shows a label and a key or a gesture, and no two rows of the tab share the same label

#### Scenario: The Files group has a row for export
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Files group holds the rows new, open, save, save as and export, in that order, and the export row shows Cmd+Shift+X on macOS and Ctrl+Shift+X on another system
