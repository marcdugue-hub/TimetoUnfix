# Spec Delta

## ADDED Requirements

### Requirement: The File menu starts a new document

The system SHALL put a New command at the top of the File menu of the desktop app, before Open, with the accelerator `CmdOrCtrl+N` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the window, so New has one path and never opens two windows. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "New" in English and "Nouveau" in French, like the other entries of the menu. The window it opens SHALL be a real application window, to which the shell hands no document and no file: it starts on the starting board of `starter-board`, the shell shows no native dialog for it, it is never blocked, and the window where the user asked stays as it is. Under the test hook, a window the shell opens without a document starts blank, and the New window follows that rule.

#### Scenario: New from the File menu opens a window

- **WHEN** in the desktop app the user chooses New in the File menu
- **THEN** a second application window opens on exactly one Fully Integrated Base, no native dialog is shown, and the first window still shows its own document

#### Scenario: The File menu shows the accelerator of New

- **WHEN** the application menu is read
- **THEN** the first item of the File menu is New, it shows `CmdOrCtrl+N`, and it does not register its accelerator

#### Scenario: The French File menu names New

- **WHEN** the application starts on a host whose locale is French
- **THEN** the first entry of the File menu is written "Nouveau"
