## MODIFIED Requirements

### Requirement: Saving is repeatable

The system SHALL produce the same bytes when the same document is saved twice at the same time,
whatever the locale of the host of the window that saves it — the file records the language of the
document, and a document that records none writes none, however the host speaks (see "The language of
the document travels in the file") — and whatever the order of the previous gestures that led to the document. The time of a
save SHALL come from the host, and the entries of the archive SHALL carry a fixed date.

#### Scenario: Two saves at the same time are identical
- **WHEN** the clock is fixed and the user saves the same document twice
- **THEN** the two files are byte for byte identical

#### Scenario: The language does not change the file
- **WHEN** the clock is fixed and the same document, which records no language, is saved from a window on a host whose locale is French and from a window on a host whose locale is English
- **THEN** the two files are byte for byte identical

### Requirement: Starting a new document in a new window

The system SHALL offer a New command, from a button of the top toolbar placed just before Open and from the keyboard with Cmd+N on macOS and Ctrl+N elsewhere, that opens a new window on a new, blank document, without asking for confirmation and without touching the window where the user asked. The new window SHALL start on the starting board of `starter-board`: exactly one Strongly Aligned Base at the default size of its row, no other shape, no label, an empty history, nothing selected, no armed tool and the camera framed once. Its document SHALL record no language and its window SHALL speak English, whatever the locale of the host (see `i18n`). The new window SHALL have no file: Save in it suggests `untitled.ttufx`, and its title is the name of the application. A new window SHALL open every time New is used, even when the window where the user asked holds no shape, so that two New commands give two more windows. The window where the user asked SHALL keep its document, history, selection, armed tool and camera exactly as they were, and New SHALL leave no undo step in either window. The page SHALL handle the shortcut like the Open shortcut, canceling the key event where the engine delivers it to the page, so that the browser opens no window of its own, and the button SHALL do what the shortcut does. Where the browser of the web build reserves the key for itself and never delivers it to the page, the button remains the command that always works, and the desktop window, which has no browser of its own, receives the key. In the web build the new window is a new browser tab; the desktop shell gives a real application window (`desktop-shell`). When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the window with one click; the alert goes away when the link is used. The desktop host never blocks a window.

#### Scenario: New opens a window on the starting board
- **WHEN** the user presses the New button
- **THEN** a second window opens on exactly one Strongly Aligned Base at the default size of its row, in view, nothing is selected, no tool is armed, and the undo shortcut in that window changes nothing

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
- **THEN** a second window opens on exactly one Strongly Aligned Base, in view, and the key event is canceled by the page

#### Scenario: A new window speaks English on a French host
- **WHEN** the host locale is French and the user presses the New button
- **THEN** the accessible names of the new window are in English, and saving it writes a document with no `language` field

#### Scenario: A new window has no file
- **WHEN** the user presses New and chooses Save in the new window
- **THEN** the host receives a file named `untitled.ttufx`

#### Scenario: A blocked New window offers a link
- **WHEN** the browser refuses to open the new window of the New command
- **THEN** an alert in the window where the user asked says that the window was blocked and holds a link, and using the link opens a window on the starting board and removes the alert

### Requirement: The language of the document travels in the file

The document SHALL record the language of its interface in an optional `language` field of
`document.json`, holding one of the two codes `fr` and `en` and nothing else, written only when the
user chose a language, with the Language submenu of the View menu or the Language selector of the
Properties dialog (see `i18n`), so that a document
whose language was never chosen is written exactly as before this change and the format version
stays 1. The field SHALL be read back as it was written, so that opening a file gives its document,
and therefore its window, the language it records. A file without the field SHALL open with no
language and be read as English, whatever the locale of the host, and a value that is neither `fr`
nor `en` SHALL read as no language: the file SHALL NOT be refused, the window SHALL be in English,
and the next save SHALL write no `language` field. The field SHALL NOT change the shapes, the settings, the
assets, the groups or the history of the document, and saving SHALL stay repeatable: two saves of
the same document at the same time SHALL give the same bytes, with or without a language.

#### Scenario: The chosen language is written in the file
- **WHEN** the interface is in English, the user chooses French in the Properties dialog, saves, and reads `document.json` of the file
- **THEN** the document holds `"language": "fr"`, and no shape of the document holds a word of the interface

#### Scenario: A document that never chose a language writes no field
- **WHEN** the board is opened with a French locale, the user draws a shape, never chooses a language, saves, and reads `document.json` of the file
- **THEN** the document has no `language` field, and the interface was in English all along

#### Scenario: An older file opens with no language
- **WHEN** a `.ttufx` file whose `document.json` holds no `language` field is opened and saved again
- **THEN** the document opens without an error and with no language, its window is in English whatever the locale of the host, and the new `document.json` has no `language` field

#### Scenario: A language the application does not know reads as absent
- **WHEN** a `.ttufx` file whose `document.json` holds `"language": "de"` is opened and saved again
- **THEN** no alert is shown, the document of the window records no language, its window is in English, and the new `document.json` has no `language` field

#### Scenario: The language survives a save and an open
- **WHEN** the user switches to French, saves, and a fresh page opens the file
- **THEN** the document of the new window records `"fr"`

#### Scenario: Saving the language is repeatable
- **WHEN** the clock is fixed and the same document, whose language is French, is saved twice
- **THEN** the two files are byte for byte identical
