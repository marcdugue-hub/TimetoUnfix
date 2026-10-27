# Spec Delta

## MODIFIED Requirements

### Requirement: Saving under another name

The system SHALL offer a Save As command from the keyboard with Cmd+Shift+S on macOS and Ctrl+Shift+S
elsewhere, and from the File menu of the desktop app, and SHALL NOT add a button for it to the
toolbar. Save As SHALL do what Save does (end an open edit session, produce the same bytes, change
nothing in the session) and SHALL cancel the key event so that the browser shows no dialog of its
own. The web host SHALL give the same download as Save. The desktop host SHALL always show the native
save dialog, suggesting the name of the current file, and when a file is chosen SHALL write the
document there and make it the file of the window; the previous file SHALL be left as it was. A
canceled dialog SHALL change nothing. A path that is the file of another open window SHALL be
refused, with a message and without writing: a window never takes over the file of another window
(see `desktop-shell`, "A file is open in at most one window"). Save As SHALL clear the modified state
of the document, as Save does (see `undo-redo`, "The document knows whether it has changed since it
was saved"), and a refused or canceled Save As SHALL leave that state as it was.

#### Scenario: Save As from the keyboard gives the same file in the browser

- **WHEN** in the web build the user creates a shape and presses the save-as shortcut
- **THEN** the host receives the same file as from Save, and the key event is canceled by the page so
  that the browser shows no dialog of its own

#### Scenario: Desktop: Save As asks even when the window has a file

- **WHEN** in the desktop app the user opens `plan.ttufx` in a window and chooses Save As
- **THEN** the save dialog is shown once, suggesting the name `plan.ttufx`

#### Scenario: Desktop: Save As moves the window to the new file

- **WHEN** in the desktop app the user opens `plan.ttufx`, saves it as `other.ttufx`, changes the
  document, and chooses Save
- **THEN** `other.ttufx` holds the changed document, `plan.ttufx` holds the document it had before,
  and no dialog was shown for the last Save

#### Scenario: Desktop: Canceling Save As keeps the file of the window

- **WHEN** in the desktop app the user opens `plan.ttufx`, chooses Save As and cancels, changes the
  document, and chooses Save
- **THEN** `plan.ttufx` holds the changed document and the save dialog was shown once

#### Scenario: Desktop: Save As refuses the file of another window

- **WHEN** in the desktop app the window of `plan.ttufx` chooses Save As and the dialog answers the
  path of the file `other.ttufx`, which another window holds
- **THEN** the file is refused with a message, `other.ttufx` is unchanged, `plan.ttufx` still holds
  the document it had before, and the window still goes by `plan.ttufx`
