# Spec Delta

## ADDED Requirements

### Requirement: The Help menu opens the Help dialog

The system SHALL give the application menu a **Help menu**, last in the menu bar on every platform,
which holds one entry today. The entry SHALL be written "Help" in English and "Aide" in French, with
the same rule of language as the rest of the menu: the locale of the host at start, and the menu of
each window follows the language of its own window afterwards. Choosing the entry SHALL open the
Help dialog of `help-dialog` in the focused window, exactly as the Help button and the `?` key do,
once: in the pattern of the other commands (`electron/menu-template.ts`, with its test) the entry
SHALL send the `?` key to the page of the focused window, whose own handler opens the dialog, so the
command has one path and can never open two dialogs. The entry SHALL show no accelerator and SHALL
register none, since the `?` key is a character and not a combination. Choosing it SHALL open no
application window, SHALL leave the document, the selection and the history as they were, and SHALL
add no undo step.

#### Scenario: Help from the menu opens the dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu
- **THEN** the Help dialog opens on the Shortcuts tab in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The Help menu is the last menu of the bar

- **WHEN** the application menu is read
- **THEN** a Help menu is the last menu of the bar, it holds one entry named "Help", and that entry shows no accelerator

#### Scenario: The French menu names Help

- **WHEN** the application starts on a host whose locale is French
- **THEN** the last menu of the bar is named "Aide" and its entry is written "Aide"

#### Scenario: The dialog of the menu is one dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu twice
- **THEN** exactly one Help dialog is open in the window, and it stays on the tab it was showing
