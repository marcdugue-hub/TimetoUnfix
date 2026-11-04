# Spec Delta

## MODIFIED Requirements

### Requirement: The Import image button opens a chooser for images

The system SHALL offer an Import image command as the last button of the Facilitation tools group of the palette, right after the Cards button (see `icon-toolbar`), and not in the File group of the top bar, with the pictogram, the accessible name and the tooltip that it had there, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`). Pressing it SHALL ask the host for one or several image files and SHALL import those the host returns (see "An imported image is placed at the center of the view"). The chooser SHALL offer JPEG, PNG and SVG files (`.jpg`, `.jpeg`, `.png`, `.svg`) and SHALL allow the selection of several files at once. In the web build the host is a file input; in the desktop app it is the native open dialog of the shell (see `desktop-shell`), attached to the window that asked. A chooser that is canceled SHALL change nothing: no shape, no step, no alert, the selection and the camera as they were. The button is a command and not a tool: pressing it SHALL arm no tool and it SHALL never be shown as pressed, as for the Legend and the Cards buttons. Its test id SHALL be `palette-import-image`. The button SHALL end an open text edit session before it acts, as any press on the palette does, and SHALL be reachable and operable with the keyboard.

#### Scenario: The button opens a chooser that offers images
- **WHEN** the user presses the Import image button in the web build
- **THEN** a file chooser opens that accepts several files and offers JPEG, PNG and SVG images

#### Scenario: A canceled chooser changes nothing
- **WHEN** the user selects a Crew bar, presses the Import image button and cancels the chooser
- **THEN** the document holds the same shapes, the Crew bar is still selected, the history holds no new step and no alert is shown

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Import image button of the palette and the user presses Enter
- **THEN** the chooser opens

#### Scenario: The button is in the palette, after the Cards button
- **WHEN** the board is opened
- **THEN** the Import image button is the item right after the Cards button in the Facilitation tools group of the palette, the File group of the top bar holds no Import image button, and the button shows no visible text

#### Scenario: The button is a command and not a pressed tile
- **WHEN** the user arms the Crew tile and presses the Import image button
- **THEN** the chooser opens, the Import image button has no pressed state, and the Crew tile is still the only pressed tile

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Import image button
- **THEN** the edit is closed, the Post-it keeps "Plan" and the chooser opens

#### Scenario: Desktop: The button opens the native dialog
- **WHEN** in the desktop app the user presses the Import image button of the palette with the dialogs stubbed
- **THEN** the open dialog of the shell is shown once, attached to the window, and the files it answers become images

#### Scenario: Importing from the palette button is one undo step
- **WHEN** the user presses the Import image button, chooses a PNG, presses undo once and then redo once
- **THEN** the image is removed by the undo and brought back by the redo with the same id, and the history holds one step for the import
