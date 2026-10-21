# desktop-shell Specification

## Purpose

Defines what the desktop window must keep true so that the editor behaves in it as it does in the browser: the built editor starts with its core, the keyboard and the application menu reach the board, the page cannot reach the system, and the test hook never exists in a release. The seed of this change proves these properties; the shell change builds the rest on them.

## Requirements

### Requirement: The editor runs in a desktop window

The system SHALL open the built editor in a desktop window, with the core loaded and running, from a privileged application protocol and not from the file system. The window SHALL behave as the web page does for pointer gestures. The window SHALL load nothing from the network.

#### Scenario: The built editor starts with its core
- **WHEN** the desktop app starts
- **THEN** one window opens, the board is drawn, the core answers, and the page reports no loading error

#### Scenario: A drag works in the window
- **WHEN** the user presses on a shape of the window and drags it with real mouse events
- **THEN** the shape follows the pointer and ends where it was released, as in the browser

#### Scenario: Nothing is loaded from the network
- **WHEN** the desktop app starts and the board is used
- **THEN** every request of the page is for the application protocol, and none is for a network address

### Requirement: The Edit commands reach the board

The system SHALL provide an application menu with an Edit menu whose Copy, Cut and Paste commands make the page receive the `copy`, `cut` and `paste` events on its document, with the clipboard data of the system, so that the board's clipboard behavior is the same as in the browser (see "clipboard"). The Edit menu SHALL NOT use a native Undo or Redo command, because those would act on the page's text and not on the history of the board.

#### Scenario: Copy and paste from the Edit menu
- **WHEN** a shape is selected, the user chooses Copy then Paste in the Edit menu
- **THEN** the page receives a `copy` event and a `paste` event, and the document holds a copy of the shape

#### Scenario: Cut from the Edit menu
- **WHEN** a shape is selected and the user chooses Cut in the Edit menu
- **THEN** the page receives a `cut` event and the shape is removed, in one undoable step

#### Scenario: Paste does not need a selection
- **WHEN** nothing is selected and the user chooses Copy in the Edit menu
- **THEN** the page still receives the `copy` event, and the clipboard is left as it was

### Requirement: Undo and redo work from the menu and the keyboard

The system SHALL keep undo and redo working through the keyboard (Cmd+Z and Cmd+Shift+Z on macOS, Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y elsewhere) and through the application menu, whatever the platform does with menu accelerators. A menu command SHALL do exactly what the keyboard shortcut does: one gesture is one undoable step, with the same effect on selection and on the editing of a text. The same SHALL hold for Duplicate, Save and Open.

#### Scenario: Undo from the keyboard
- **WHEN** the user moves a shape with a drag, then presses the undo shortcut of the platform
- **THEN** the shape is back where it was, and one step is left to redo

#### Scenario: Redo from the keyboard
- **WHEN** the user has undone a drag and presses the redo shortcut of the platform
- **THEN** the shape is where the drag left it

#### Scenario: Undo and redo from the menu
- **WHEN** the user moves a shape with a drag, then chooses Undo and then Redo in the Edit menu
- **THEN** the shape goes back, then returns to where the drag left it, one step each

#### Scenario: The shortcut is not run twice
- **WHEN** the user presses the undo shortcut once after two drags
- **THEN** exactly one drag is undone

#### Scenario: Duplicate, Save and Open from the keyboard
- **WHEN** the user presses the Duplicate, Save and Open shortcuts of the platform
- **THEN** each does what its toolbar button or command does in the browser, once, and the system shows no dialog of its own for it

### Requirement: The page is isolated from the system

The system SHALL run the page without access to Node.js, with context isolation and the renderer sandbox on, and SHALL expose to the page only a small named set of functions through the preload. The page SHALL NOT be able to navigate away from the application protocol, open other windows, or obtain a permission such as the camera, the microphone or the location.

#### Scenario: The page has no Node.js
- **WHEN** the page reads `require`, `process` and `module`
- **THEN** none is defined

#### Scenario: The preload exposes only its named API
- **WHEN** the page lists what the preload exposed
- **THEN** it finds exactly the documented functions and nothing else

#### Scenario: The window cannot leave the application
- **WHEN** the page tries to navigate to a web address, or to open a new window
- **THEN** nothing happens: the window still shows the editor and no other window exists

### Requirement: The test hook never exists in a release

The system SHALL offer the page's test hook (`window.__e2e`) only when the app is not packaged and the launch asks for it. A normal start, and any packaged build, SHALL have no hook.

#### Scenario: A normal start has no hook
- **WHEN** the desktop app starts without the test launch setting
- **THEN** `window.__e2e` is not defined

#### Scenario: The test launch setting gives the hook
- **WHEN** the unpackaged app starts with the test launch setting
- **THEN** `window.__e2e` is defined and ready
