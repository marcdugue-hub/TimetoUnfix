# Spec Delta

## ADDED Requirements

### Requirement: Starting a new document in a new window

The system SHALL offer a New command, from a button of the top toolbar placed just before Open and from the keyboard with Cmd+N on macOS and Ctrl+N elsewhere, that opens a new window on a new, blank document, without asking for confirmation and without touching the window where the user asked. The new window SHALL start on the starting board of `starter-board`: exactly one Fully Integrated Base at the default size of its kind, no other shape, no label, an empty history, nothing selected, no armed tool and the camera framed once. The new window SHALL have no file: Save in it suggests `untitled.ttufx`, and its title is the name of the application. A new window SHALL open every time New is used, even when the window where the user asked holds no shape, so that two New commands give two more windows. The window where the user asked SHALL keep its document, history, selection, armed tool and camera exactly as they were, and New SHALL leave no undo step in either window. The page SHALL handle the shortcut like the Open shortcut, canceling the key event where the engine delivers it to the page, so that the browser opens no window of its own, and the button SHALL do what the shortcut does. Where the browser of the web build reserves the key for itself and never delivers it to the page, the button remains the command that always works, and the desktop window, which has no browser of its own, receives the key. In the web build the new window is a new browser tab; the desktop shell gives a real application window (`desktop-shell`). When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the window with one click; the alert goes away when the link is used. The desktop host never blocks a window.

#### Scenario: New opens a window on the starting board
- **WHEN** the user presses the New button
- **THEN** a second window opens on exactly one Fully Integrated Base at the default size of its kind, nothing is selected, no tool is armed, and the undo shortcut in that window changes nothing

#### Scenario: New leaves the current window as it is
- **WHEN** a shape is selected, the camera has moved and the history holds a step in the window where the user asked, and the user presses New
- **THEN** the document, the selection, the camera and the history of that window are exactly as they were, and undo still reverts the step

#### Scenario: Two New commands give two windows
- **WHEN** the user presses New twice
- **THEN** two more windows are open, each on the starting board, and the window where the user asked is unchanged

#### Scenario: New opens a window from a blank one
- **WHEN** the window where the user asked holds no shape and the user presses New
- **THEN** a second window opens on the starting board and the first window still holds no shape

#### Scenario: New from the keyboard
- **WHEN** the user presses the New shortcut
- **THEN** a second window opens on the starting board, and the key event is canceled by the page

#### Scenario: A new window has no file
- **WHEN** the user presses New and chooses Save in the new window
- **THEN** the host receives a file named `untitled.ttufx`

#### Scenario: A blocked New window offers a link
- **WHEN** the browser refuses to open the new window of the New command
- **THEN** an alert in the window where the user asked says that the window was blocked and holds a link, and using the link opens a window on the starting board and removes the alert
