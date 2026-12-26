# document-file Specification

## Purpose
Defines the document file, `.ttufx`: one self-contained file that holds a whole board, how the user saves and opens it, what the file records about itself, and when the application refuses to open a file. Images and SVG files will be stored in the same file by a later change; the container already carries them.

## Requirements

### Requirement: Saving a document

The system SHALL offer a Save command, from a button of the toolbar and from the keyboard with Cmd+S on macOS and Ctrl+S elsewhere, that gives the user the whole document as one file with the extension `.ttufx`. The keyboard shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for saving the page. When a shape is open for editing, Save SHALL first end the edit session as a click outside the shape would, so that the file holds what was typed. The suggested name SHALL be `untitled.ttufx` for a document that was not opened from a file, and the name of the file otherwise. The file SHALL be produced by the core from the document and handed to the host as bytes; the page SHALL NOT interpret or alter them. Saving SHALL NOT change the document, its history, its selection or its camera, except for the end of an edit session described above. The web host cannot write in place: every Save downloads a file. The desktop host remembers the file of a window, the one it was opened from or last saved to: Save in a window that has a file SHALL write the document into that file, with no dialog, and in a window that has none SHALL show the native save dialog with the suggested name, after which the chosen file is the file of the window.

#### Scenario: Save gives a .ttufx file
- **WHEN** the user creates a shape and chooses Save
- **THEN** the host receives a file named `untitled.ttufx`

#### Scenario: Save keeps the name of the opened file
- **WHEN** the user opens a file named `plan.ttufx` and chooses Save in the window where the file was opened
- **THEN** the host receives a file named `plan.ttufx`

#### Scenario: Save changes nothing in the session
- **WHEN** the user draws a shape, selects it, chooses Save, and presses undo
- **THEN** the selection was kept by the save and the undo removes the shape, as if no save had happened

#### Scenario: Save from the keyboard
- **WHEN** the user creates a shape and presses the save shortcut
- **THEN** the host receives the same file as from the Save button, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Save while a text is open keeps the text
- **WHEN** the user types "Plan" in a post-it without leaving it and presses the save shortcut
- **THEN** the file that the host receives holds the text "Plan" in that post-it

#### Scenario: Desktop: the first Save asks where
- **WHEN** in the desktop app the user creates a shape in a window that has no file and chooses Save, and the dialog answers a path
- **THEN** the save dialog was shown once with the suggested name `untitled.ttufx`, and the file at that path holds the document

#### Scenario: Desktop: Save writes in place
- **WHEN** in the desktop app the user opens a file, changes the document in the new window, and chooses Save
- **THEN** no dialog is shown and the opened file now holds the changed document

#### Scenario: Desktop: Save twice asks once
- **WHEN** in the desktop app the user saves a new document, changes it, and saves again
- **THEN** the save dialog was shown once, and the file holds the document as of the second save

#### Scenario: Desktop: Saving in place keeps the session
- **WHEN** in the desktop app the user draws a shape, selects it, saves in place, and presses undo
- **THEN** the selection was kept by the save and the undo removes the shape

#### Scenario: Desktop: Canceling the save dialog writes nothing
- **WHEN** in the desktop app the user chooses Save in a window that has no file and cancels the dialog
- **THEN** no file is written, the document is unchanged, and the next Save shows the dialog again

### Requirement: Content of the file

The file SHALL be a single ZIP archive containing, at its root: `manifest.json`, `document.json` and `README.md`, and an `assets/` folder when the document carries assets. The manifest SHALL record the format version (an integer, 2 for this change: see "The pages of the document travel in the file"), the version of the application that wrote the file, the creation time and the last modification time (ISO 8601, UTC), and the author and the title when they are known. The creation time SHALL be set the first time the document is saved and kept by every later save, including after the file is opened again. The author and the title SHALL be kept as read when a file is opened and written back as they were; the application never invents them. `README.md` SHALL describe the format for a person who opens the archive, and SHALL name the application that wrote it, TimeToUnfix, in its first line; the application SHALL never read it back. `document.json` SHALL hold the pages of the document, each with its shapes and its groups, and the settings, the counter of ids, the assets and the other fields of the document once, at its top level. The format version SHALL change when the structure of `document.json` changes, as it did for the pages, and SHALL NOT change when an optional field is added that an older reader would ignore and that reads back with a default. The document SHALL hold no text meant for the interface.

#### Scenario: The file is a ZIP with the expected entries
- **WHEN** the user saves a document with one shape and the downloaded file is read as a ZIP archive
- **THEN** it holds `manifest.json`, `document.json` and `README.md`, and no `assets/` folder

#### Scenario: The manifest records the format and the writer
- **WHEN** a document is saved
- **THEN** the manifest has a format version of 2, a non-empty application version, and a creation time equal to its modification time

#### Scenario: The creation time is kept by later saves
- **WHEN** a document is saved at one time, opened again, and saved at a later time
- **THEN** the second file has the creation time of the first and the later time as its modification time

#### Scenario: Author and title are carried through
- **WHEN** a file whose manifest names an author and a title is opened and saved again
- **THEN** the new manifest names the same author and the same title

#### Scenario: Author and title are not invented
- **WHEN** a new document is saved
- **THEN** the manifest has neither an author nor a title

#### Scenario: The README is for people only
- **WHEN** the text of `README.md` is changed inside a saved file and that file is opened
- **THEN** the document opens and equals the one that was saved

#### Scenario: The README names the application
- **WHEN** a document is saved and the `README.md` of the file is read
- **THEN** its first line is `# TimeToUnfix document`, and no line of it says `unFIX board`

### Requirement: The document settings are written in the file

The system SHALL write every setting of the document in `document.json`, with the shapes, so that opening the file gives them back exactly: the Base non-overlap rule, the member resize rule, the member scaling rule (`shape-resize`), the shadows of the shapes (`shape-shadows`), the grid and the magnet (`grid-snap`), and the alignment guides (`alignment-guides`). A setting that is on by default and missing from a file SHALL read as on, and a setting that is off by default and missing from a file SHALL read as off, so that a file written before a setting existed opens with the default of that setting. Saving and opening SHALL NOT change a setting, and a setting SHALL never be written anywhere else in the file.

#### Scenario: The member scaling setting survives a save and an open
- **WHEN** the user turns the member scaling switch off, resizes a Base so that its members stay still, saves, and a fresh page opens the file
- **THEN** the member scaling switch is off in the fresh page, and resizing the Base there leaves its members still

#### Scenario: A file without the setting opens with it on
- **WHEN** a `.ttufx` file whose `document.json` holds no member scaling setting is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: The shadows setting survives a save and an open
- **WHEN** the user turns the shadows switch off, saves, and a fresh page opens the file
- **THEN** the shadows switch is off in the fresh page and no shape of the board draws a shadow

#### Scenario: A file without the shadows setting opens with shadows on
- **WHEN** a `.ttufx` file whose `document.json` holds no shadows setting is opened
- **THEN** the shadows switch is on, the setting is in the document of the new window, and the filled shapes draw their shadows

#### Scenario: The three settings travel together
- **WHEN** the user turns the Base non-overlap switch off, turns the member resize switch off, leaves the member scaling switch on, saves, and opens the file
- **THEN** the three switches are off, off and on in the new window

#### Scenario: The grid and snap settings survive a save and an open
- **WHEN** the user turns the grid switch and the snap switch on, saves, and a fresh page opens the file
- **THEN** both switches are on in the fresh page, the dots are drawn, and dragging a shape there lands it on a grid point

#### Scenario: A file without the grid and snap settings opens with them off
- **WHEN** a `.ttufx` file whose `document.json` holds no grid setting and no snap setting is opened
- **THEN** the grid switch and the snap switch are off, no dot is drawn, and a dragged shape stops where the pointer puts it

#### Scenario: The guides setting survives a save and an open
- **WHEN** the user turns the guides switch off, saves, and a fresh page opens the file
- **THEN** the guides switch is off in the fresh page and a shape dragged to an alignment there neither snaps nor draws a guide

#### Scenario: A file without the guides setting opens with the guides on
- **WHEN** a `.ttufx` file whose `document.json` holds no guides setting is opened
- **THEN** the guides switch is on in the new window, and dragging a shape to an alignment there snaps it and draws a guide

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

### Requirement: Files that are refused

The system SHALL refuse to open a file written with a format version newer than the one it knows, and SHALL refuse a file that is not a valid `.ttufx`: not a ZIP archive, missing `manifest.json` or `document.json`, a manifest or document that cannot be read, a shape of a kind that has no definition, or an asset that is declared but missing or whose content does not match its declared identity, or a shape that names an asset the document does not declare, a version 2 document that holds no page, a version 2 document that also holds a top-level `shapes` or `groups` field (in version 2 the shapes and the groups live only inside `pages`, whatever the value of that field, an empty list included; a version 1 file, with top-level `shapes` and no `pages`, still opens as one page), two pages with one id, or two shapes or two groups with one id (on one page or on two). The file SHALL be checked before a window is opened. A refused file SHALL open no window and SHALL leave the current document, history, selection and camera exactly as they were. The user SHALL be told in an alert, in the interface language, in the window where they asked to open it, whether the file comes from a newer version or is not a valid document.

#### Scenario: A file from a newer format is refused
- **WHEN** the user opens a file whose manifest has a format version greater than 2
- **THEN** an alert says that the file was written by a newer version of the application, no window is opened, and the document is unchanged

#### Scenario: A file that is not an archive is refused
- **WHEN** the user opens a file that is not a ZIP archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file without a document is refused
- **WHEN** the user opens an archive that has a manifest but no `document.json`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with an unknown kind is refused
- **WHEN** the user opens a file whose document holds a shape of a kind that is not defined
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with a missing asset is refused
- **WHEN** the user opens a file whose document declares an asset that is not in the archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file whose image names an undeclared asset is refused
- **WHEN** the user opens a file in which a shape of the kind `image` names an asset that the document does not declare
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A refused file leaves the session untouched
- **WHEN** a shape is selected, the history holds a step, and the user opens a refused file
- **THEN** the shape is still selected and undo still reverts the step

#### Scenario: The alert goes away
- **WHEN** the alert of a refused file is shown and the user opens a valid file
- **THEN** the alert is no longer shown in the window where the user asked

#### Scenario: A version 2 document without a page is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds an empty list of pages
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with two pages of one id is refused
- **WHEN** the user opens a file whose `document.json` holds two pages with the same id
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with one shape id on two pages is refused
- **WHEN** the user opens a file whose `document.json` holds a shape `base-1` on the first page and another shape `base-1` on the second page
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A version 2 document with shapes outside its pages is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds a valid list of pages and also a top-level list `shapes` with a Base
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A version 2 document with groups outside its pages is refused
- **WHEN** the user opens a file whose manifest has a format version of 2 and whose `document.json` holds a valid list of pages and also a top-level list `groups`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

### Requirement: Assets travel inside the file

The system SHALL store each asset of a document once, in the `assets/` folder of the file, under a name derived from the content of the asset, so that identical content is stored once. The document SHALL declare its assets with their identity, their media type and their size. The system SHALL write, and declare, only the assets that a shape uses: an asset that no shape of the document names SHALL NOT be written, so that an image that the user deleted and did not bring back leaves no asset in the file, and an image that was imported and then undone leaves none either. Opening a file and saving it again SHALL keep every asset that a shape uses, with identical bytes. Which assets a session holds while it runs is not part of the file: a deleted image keeps its bytes in the session, so that an undo or a paste brings it back.

#### Scenario: An asset survives a save and an open
- **WHEN** a document carries an asset that an image uses, is saved, and a fresh page opens the file
- **THEN** the fresh page holds an asset with the same identity, media type and bytes

#### Scenario: Identical content is stored once
- **WHEN** the same bytes are added twice as assets of a document, two images use them, and the document is saved
- **THEN** the file holds one entry for them in `assets/` and the document declares one asset

#### Scenario: A saved file with assets lists them in the archive
- **WHEN** a document with an image is saved and the file is read as a ZIP archive
- **THEN** the archive holds the asset under `assets/` with the bytes that were added

#### Scenario: An asset that no shape uses is not written
- **WHEN** a document carries an asset that no shape names, and it is saved and the file is read as a ZIP archive
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: A deleted image leaves no asset in the file
- **WHEN** the user imports an image, deletes it and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: An undone import leaves no asset in the file
- **WHEN** the user imports an image, presses undo once and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: A deleted image restored by undo keeps its asset
- **WHEN** the user imports an image, deletes it, presses undo once and saves
- **THEN** the archive holds the asset of the image under `assets/` with its bytes

#### Scenario: Two images of the same bytes are one entry
- **WHEN** the user imports the same file twice and saves
- **THEN** the archive holds one entry under `assets/` and `document.json` declares one asset and two images that name it

### Requirement: The text of a shape travels in the file

The system SHALL write the text of a shape in `document.json`, in the format of `rich-text`, together with the position and the size of the shape, and SHALL read it back so that the shape is the same, bit for bit for the numbers and character for character for the text, including line feeds, accented letters, emoji and the characters of the format. A shape with no text SHALL be written with no text field, and a document written before text existed SHALL open and give shapes with no text. A font size SHALL NOT be written. The README of the file SHALL stay for people only and SHALL NOT hold the text of the shapes.

#### Scenario: A text survives a save and an open
- **WHEN** the user types a text with bold, a heading, a bullet, a link, an alignment and an emoji in a post-it, saves, and opens the file
- **THEN** the post-it holds the same text string and shows the same formatting

#### Scenario: The size of a grown post-it survives
- **WHEN** a post-it has grown to hold a long text and the document is saved and opened
- **THEN** the post-it has the same height and shows all its text

#### Scenario: A document without text still opens
- **WHEN** a `.ttufx` file written by the previous version, with a Base and a Crew bar, is opened
- **THEN** the shapes are the same as before and none holds a text

#### Scenario: A shape with no text has no text field
- **WHEN** the user saves a document with an empty post-it and reads `document.json`
- **THEN** the post-it has its position and size and no `text` field

#### Scenario: The font size is not in the file
- **WHEN** the user saves a document with a post-it holding text and reads `document.json`
- **THEN** no field of the file holds a font size

#### Scenario: Saving a text is repeatable
- **WHEN** the same document with texts is saved twice at the same time
- **THEN** the two files are byte for byte identical

### Requirement: The face and the role of an avatar travel in the file

The system SHALL write the face and the role of an avatar in `document.json`, with the other fields of the shape, and SHALL read them back so that the avatar is the same: the face as the name of the face (for example "grinning-face"), and the role Lead as a field present only for a Lead (a Member writes none). The name of an avatar is the `text` of the shape and travels as any text does (see "The text of a shape travels in the file"). A shape that is not an avatar SHALL be written with no avatar field, an avatar with no name SHALL be written with no `text` field, and a document with no avatar SHALL be written and read exactly as before. No image SHALL be written for a face: the file holds the name of the face and the application owns the image. A face that the application does not know SHALL be kept as it is through a save. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes).

#### Scenario: A face and a role survive a save and an open
- **WHEN** the user creates an avatar, gives it the face "alien", makes it Lead, writes the name "Alice", saves and opens the file
- **THEN** the avatar has the face "alien", is drawn as a Lead and shows "Alice" under its disc

#### Scenario: A Member writes no role
- **WHEN** the user saves a document with a Member avatar and reads `document.json`
- **THEN** the avatar holds its face and no field for the role

#### Scenario: An avatar with no name has no text
- **WHEN** the user saves a document with an avatar that was never named and reads `document.json`
- **THEN** the avatar has its position, its size and its face, and no `text` field

#### Scenario: No image is written for a face
- **WHEN** the user saves a document with an avatar and lists the content of the `.ttufx` archive
- **THEN** the archive holds no image file for the face, and `document.json` holds no SVG data

#### Scenario: A document without avatars is unchanged
- **WHEN** a document with a Base and a Crew bar and no avatar is saved
- **THEN** no shape of `document.json` has an avatar field

#### Scenario: Saving an avatar is repeatable
- **WHEN** the same document with avatars is saved twice at the same time
- **THEN** the two files are byte for byte identical

### Requirement: Opening a document in a new window

The system SHALL offer an Open command, from a button of the toolbar and from the keyboard with Cmd+O on macOS and Ctrl+O elsewhere, that asks the host for a file and opens the document in it in a new window, without asking for confirmation. The shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for opening a file. The window where the user asked SHALL stay as it is, with its document, history, selection, tool and camera. In the web build the new window is a new browser tab; the desktop shell gives a real window (`desktop-shell`). The opened document SHALL equal the saved one exactly — the shapes, their paint order, the settings, the counter of ids and the assets, with every number identical bit for bit — except the parents, which are recomputed once in memory as "The parents of an opened document are recomputed" states, and the file SHALL stay as it was until the next save. The containment tree of the document — which shape holds which, at every depth — SHALL travel with it, so that a subtree built by a duplicate or a paste opens again with its shapes, its parents, its sizes and its places. The new window SHALL start a fresh session: the history is empty, nothing is selected, no tool is armed and the camera is at its default position. Ids issued after opening SHALL continue from the saved counter. When the user cancels the file chooser, no window SHALL be opened. The file SHALL be checked before any window is opened (see "Files that are refused"). The new window SHALL remember the name of the file, for Save; on the desktop host it SHALL remember the file itself, so that Save writes into it. When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the document in a new window with one click; the alert goes away when the link is used. The desktop host never blocks a window.

#### Scenario: Open restores the saved document
- **WHEN** the user creates a Base, a Crew bar inside it and a Turf, saves, and opens the saved file
- **THEN** the document of the new window equals the document that was saved

#### Scenario: A copied nested tree survives a save and an open
- **WHEN** the user duplicates a Turf that holds a Crew bar that holds an avatar, saves, and opens the saved file
- **THEN** the new window holds both trees, each Crew bar under its Turf and each avatar under its bar, with the same ids, sizes and positions

#### Scenario: Fractional positions are exact
- **WHEN** the user drags a Base by a distance that is not a whole number, saves, and opens the file
- **THEN** every position and size in the document of the new window is identical to the saved one

#### Scenario: The setting travels with the file
- **WHEN** the user turns the non-overlap switch off, saves, and opens the file
- **THEN** the switch is off in the new window

#### Scenario: Open starts a fresh session in the new window
- **WHEN** a file is opened from a window where shapes are selected, a tool is armed, the history holds steps and the camera has moved
- **THEN** in the new window nothing is selected, no tool is armed, undo and redo do nothing, and the camera is at its default position

#### Scenario: Open leaves the current window as it is
- **WHEN** a file is opened from a window where a shape is selected, the history holds a step and the camera has moved
- **THEN** in the window where the user asked, the document, the selection, the camera and the history are exactly as they were, and undo still reverts the step

#### Scenario: Ids continue after opening
- **WHEN** the user creates a shape, deletes it, saves, opens the file and creates another shape in the new window
- **THEN** the new shape has an id different from the deleted one

#### Scenario: Open does not replace the current document
- **WHEN** the user draws a shape and then opens a file holding another document
- **THEN** the current window still shows only its own shapes, and the new window shows only the shapes of the file

#### Scenario: Open asks for no confirmation
- **WHEN** the current document has changes that were never saved and the user opens a file
- **THEN** no confirmation is asked and the file opens in a new window

#### Scenario: Open from the keyboard
- **WHEN** the user presses the open shortcut and chooses a valid file
- **THEN** a new window opens on that document, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Canceling the chooser opens nothing
- **WHEN** the user presses the open shortcut and cancels the file chooser
- **THEN** no new window is opened and the current window is unchanged

#### Scenario: The new window remembers the name of the file
- **WHEN** the user opens a file named `plan.ttufx` and chooses Save in the new window
- **THEN** the host receives a file named `plan.ttufx`

#### Scenario: A blocked window offers a link
- **WHEN** the browser refuses to open the new window for a valid file
- **THEN** an alert in the window where the user asked says that the window was blocked and holds a link, and using the link opens the document in a new window and removes the alert

#### Scenario: Desktop: Open shows the native dialog and a real window
- **WHEN** in the desktop app the user chooses Open and the dialog answers a valid file
- **THEN** the open dialog was shown once, a second application window shows the document, and no file chooser of the page was used

#### Scenario: Desktop: A refused file opens no window
- **WHEN** in the desktop app the user chooses Open and the dialog answers a file that is not a valid document
- **THEN** an alert in the window where the user asked says that the file is not a valid document, and no second window exists

### Requirement: The parents of an opened document are recomputed

When a document is opened, the system SHALL recompute once, in memory, the parent of every shape that can be contained, page by page and from the bottom of the paint order to the top on each page (a parent is always a shape of the page of its child), by the rule of "Membership of a created shape" in `shape-lifecycle`, so that a file written before this change, or edited by hand, opens with the tree that its drawing shows. The recomputation SHALL NOT change the position, the size, the kind, the text, the fill, the style or the groups of a shape, SHALL NOT change the paint order, SHALL NOT be an undo step and SHALL NOT put anything in the history. The file SHALL be written again only at the next save, with the recomputed parents and in the current format version (see "The pages of the document travel in the file"): the `parent` field keeps its meaning in every version. A `parent` that names a shape the file does not hold, or that does not follow the rule of "Membership of a created shape", SHALL be replaced by the parent the place gives, without an error and without refusing the file.

#### Scenario: Opening an older file recomputes the parents
- **WHEN** a `.ttufx` file holds a Base and a Crew bar whose center lies inside the Base, and the Crew bar has no parent
- **THEN** the opened document gives the Crew bar that Base as its parent, and dragging the Base moves the Crew bar

#### Scenario: A parent that names an unknown shape is replaced
- **WHEN** a `.ttufx` file gives a Crew bar a parent `no-such-shape`
- **THEN** the document opens without an error and the Crew bar has the parent its place gives

#### Scenario: A parent that the place does not give is replaced
- **WHEN** a `.ttufx` file gives a Crew bar outside every container a Base as its parent
- **THEN** the document opens without an error and the Crew bar has no parent

#### Scenario: Saving after an open writes the recomputed parents
- **WHEN** a `.ttufx` file whose Crew bar has no parent is opened and saved again
- **THEN** the `document.json` of the new file gives the Crew bar the Base that its place gives

#### Scenario: The recomputation is not an undo step
- **WHEN** a file whose parents are recomputed at the open is opened and the user presses undo
- **THEN** nothing changes: the history of the new window is empty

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

### Requirement: Saving under another name

The system SHALL offer a Save As command from a button of the File group of the toolbar (see
`icon-toolbar`), from the keyboard with Cmd+Shift+S on macOS and Ctrl+Shift+S elsewhere, and from the
File menu of the desktop app. The button, the shortcut and the menu entry SHALL run the same command,
so that pressing the button does what the shortcut does on each host, and the system SHALL add no
host function for it. Save As SHALL do what Save does (end an open edit session, produce the same bytes, change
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
- **THEN** the host receives the same file as from Save, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Save As from the button gives the same file in the browser
- **WHEN** in the web build the user creates a shape and presses the Save As button
- **THEN** the host receives the same file as from Save, with the same name and the same bytes

#### Scenario: Pressing Save and Save As from the keyboard each do their command
- **WHEN** in the web build the user presses the save shortcut, and then the save-as shortcut
- **THEN** the host receives a file each time, and each key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Save As from the button ends an open edit session
- **WHEN** the user types in an open text and presses the Save As button without clicking outside the text
- **THEN** the file holds the text that was typed

#### Scenario: Desktop: Save As asks even when the window has a file
- **WHEN** in the desktop app the user opens `plan.ttufx` in a window and chooses Save As
- **THEN** the save dialog is shown once, suggesting the name `plan.ttufx`

#### Scenario: Desktop: The Save As button asks even when the window has a file
- **WHEN** in the desktop app the user opens `plan.ttufx` in a window and presses the Save As button
- **THEN** the save dialog is shown once, suggesting the name `plan.ttufx`, and the page shows no file chooser or download of its own

#### Scenario: Desktop: Save As moves the window to the new file
- **WHEN** in the desktop app the user opens `plan.ttufx`, saves it as `other.ttufx`, changes the document, and chooses Save
- **THEN** `other.ttufx` holds the changed document, `plan.ttufx` holds the document it had before, and no dialog was shown for the last Save

#### Scenario: Desktop: Canceling Save As keeps the file of the window
- **WHEN** in the desktop app the user opens `plan.ttufx`, chooses Save As and cancels, changes the document, and chooses Save
- **THEN** `plan.ttufx` holds the changed document and the save dialog was shown once

#### Scenario: Desktop: The Save As button moves the window and leaves the previous file
- **WHEN** in the desktop app the user opens `plan.ttufx`, changes the document, and presses the Save As button with the dialog answering the path of `other.ttufx`
- **THEN** `other.ttufx` holds the changed document, `plan.ttufx` holds the document it had before, and the title of the window goes by `other.ttufx`

#### Scenario: Desktop: Canceling the Save As button keeps the file of the window
- **WHEN** in the desktop app the user opens `plan.ttufx`, presses the Save As button and cancels the dialog, changes the document, and chooses Save
- **THEN** `plan.ttufx` holds the changed document and the save dialog was shown once

#### Scenario: Desktop: The Save As button refuses the file of another window
- **WHEN** in the desktop app the window of `plan.ttufx` presses the Save As button and the dialog answers the path of the file `other.ttufx`, which another window holds
- **THEN** the file is refused with a message, `other.ttufx` is unchanged, `plan.ttufx` still holds the document it had before, and the window still goes by `plan.ttufx`

#### Scenario: Desktop: The modified marker follows the Save As button
- **WHEN** in the desktop app the window of `plan.ttufx` holds a modified document and the user presses the Save As button and cancels the dialog, and then presses it again with the dialog answering a free path
- **THEN** the window still shows the modified state after the cancel and no longer shows it after the second press

#### Scenario: Desktop: Save As refuses the file of another window
- **WHEN** in the desktop app the window of `plan.ttufx` chooses Save As and the dialog answers the path of the file `other.ttufx`, which another window holds
- **THEN** the file is refused with a message, `other.ttufx` is unchanged, `plan.ttufx` still holds the document it had before, and the window still goes by `plan.ttufx`

### Requirement: A file that cannot be written or read is reported

The system SHALL tell the user, in an alert in the window where they asked, in the interface language, when the host cannot write the file of a Save or Save As, or cannot read the file of an Open, and SHALL change nothing else: the document, its history, its selection and its camera, the file of the window, the previous content of the file that failed to be written, and the windows that exist. The alert SHALL go away when the user saves or opens again with success, like the alert of a refused file.

#### Scenario: Desktop: A file that cannot be written is reported
- **WHEN** in the desktop app the user chooses Save As and the dialog answers a path in a folder that does not exist
- **THEN** an alert says that the file could not be saved, the document and the history are unchanged, and the window has no file

#### Scenario: Desktop: A failed Save keeps the file of the window
- **WHEN** in the desktop app a window has a file, the file is replaced by a folder of the same name, and the user chooses Save
- **THEN** an alert says that the file could not be saved, and the window keeps its file

#### Scenario: Desktop: A file that cannot be read is reported
- **WHEN** in the desktop app the user chooses Open and the dialog answers a path that does not exist
- **THEN** an alert says that the file could not be read and no window is opened

#### Scenario: Desktop: The alert goes away
- **WHEN** an alert for a file that could not be written is shown and the user saves to a valid path
- **THEN** the alert is no longer shown

### Requirement: The fill of a Base travels in the file

The system SHALL write the fill of a shape in `document.json`, in a `fill` field that holds the color exactly as the document holds it, and SHALL write that field only when the shape has a fill. A shape with no fill, and a shape whose fill the user removed with the "No fill" button (see `base-toolbar`), SHALL be written with no `fill` field, so that a document with no fill is written exactly as before this change. A `fill` field SHALL be read back character for character, so that a color the application does not offer, written by another version or by hand, is kept as written and drawn as it is. A shape of a kind whose drawing has no fill today SHALL keep a `fill` field it was given, without drawing it, so that no data is lost; the field SHALL NOT change the kind, the size, the position, the parent or the place in the paint order of a shape. The format version SHALL NOT change, since the field is additive and optional, and saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a fill.

#### Scenario: A fill survives a save and an open
- **WHEN** the user gives a Base the fill `#d4d4d4`, saves, and a fresh page opens the file
- **THEN** the Base is drawn with that fill and still holds it

#### Scenario: A white fill survives a save and an open
- **WHEN** the user gives a Base the white fill, saves, and a fresh page opens the file
- **THEN** the Base is drawn white, still holds the fill `#ffffff`, and the "White" button of its toolbar is pressed

#### Scenario: A Base with no fill writes no fill field
- **WHEN** the user creates a Base, saves, and reads `document.json` of the file
- **THEN** the shape of the Base has no `fill` field

#### Scenario: No fill removes the fill field
- **WHEN** the user gives a Base a fill, presses "No fill", saves, and reads `document.json`
- **THEN** the shape of the Base has no `fill` field

#### Scenario: A document with no fill is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them filled, is saved twice
- **THEN** no shape of `document.json` has a `fill` field, and the two files are byte for byte identical

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Base holds the fill `#123456` is opened and saved again
- **THEN** the Base is drawn with `#123456` and the saved file still holds that value

### Requirement: The fill of a Post-it travels in the file

The system SHALL write the color of a Post-it (see "A Post-it takes one of six colors" in
`post-it`) in `document.json`, in the `fill` field that already holds the fill of a Base (see "The
fill of a Base travels in the file"), and SHALL write that field only when the Post-it holds a
color: a Post-it left in the default yellow of its kind SHALL be written with no `fill` field, so
that a document without a colored Post-it is written exactly as before this change and the format
version does not change. The field SHALL be read back character for character, so that a color the palette
does not offer, written by another version or by hand, is kept as written and drawn with its
darker border. A file written before this change SHALL open with every Post-it in the default
yellow of its kind, drawn as it is today. The field SHALL NOT change the kind, the position, the
size, the angle, the text, the font, the text color, the parent or the place in the paint order of
the Post-it. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL
give the same bytes, with or without a color.

#### Scenario: A Post-it color survives a save and an open
- **WHEN** the user gives a Post-it holding a text the Blue color, saves, and a fresh page opens the file
- **THEN** the Post-it of the new window is drawn `#bfdcf5` with a border darker than it, still holds the color, and the Blue swatch is pressed when its color palette is shown

#### Scenario: A Post-it with no color writes no fill field
- **WHEN** the user creates a Post-it, writes a text, saves, and reads `document.json` of the file
- **THEN** the shape of the Post-it has no `fill` field, and the clock being fixed, two saves of that document at the same time are byte for byte identical

#### Scenario: A file without a Post-it color opens in the default yellow
- **WHEN** a `.ttufx` file whose Post-it holds no `fill` field is opened and saved again
- **THEN** the Post-it is drawn `#fff3a0` with the border `#d9c24a` of its kind, and the saved file holds no `fill` field for it

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Post-it holds the fill `#123456` is opened and saved again
- **THEN** the Post-it is drawn `#123456` with a border darker than it, and the saved `document.json` still holds that value

#### Scenario: Saving a colored Post-it is repeatable
- **WHEN** the clock is fixed and the same document with a blue Post-it is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The kind and the layout mode of a free text travel in the file

The system SHALL write the kind of a free text in `document.json` like the kind of every shape, and SHALL write its layout mode in an optional `textFit` field that is present and true only when the shape is in the fit mode (see `free-text`). A free text in the auto mode SHALL be written with no `textFit` field, so that a document with no fitted free text is written exactly as before this change. The field SHALL be read back so that a fitted free text opens in the fit mode, with the same box and the same drawn font size, and a file with no `textFit` field SHALL open with its free text in the auto mode. The text and the height of a free text SHALL travel as for any shape (see "The text of a shape travels in the file"), the font size SHALL NOT be written anywhere, the format version SHALL NOT change since the field is additive and optional, and saving SHALL stay repeatable.

#### Scenario: A fitted free text opens in the fit mode
- **WHEN** the user fits a free text by dragging its bottom handle, types a text, saves, and a fresh page opens the file
- **THEN** the free text opens with the same text, the same width and height, the same drawn font size, and it is still in the fit mode

#### Scenario: An auto free text writes no fit field
- **WHEN** the user types a wrapped text in a free text in the auto mode, leaves the edit mode, saves, and reads `document.json`
- **THEN** the free text has its kind, its text and the height of the wrapped text, and no `textFit` field

#### Scenario: A file with no fit field opens in the auto mode
- **WHEN** a `.ttufx` file whose free text has no `textFit` field is opened and the user types a text that wraps in it
- **THEN** the height of the free text follows the text, and the file saved again holds no `textFit` field for it

#### Scenario: The mode of two free texts travels apart
- **WHEN** the user fits one free text by dragging its bottom handle and leaves another in the auto mode, saves, and opens the file
- **THEN** the first is in the fit mode with its dragged height and the second is in the auto mode with the height of its text

#### Scenario: The height of a wrapped free text survives a save and an open
- **WHEN** the user types a text that wraps in a free text in the auto mode, saves, and opens the file
- **THEN** the free text shows all its text at the same height as before the save

#### Scenario: Saving a fitted free text is repeatable
- **WHEN** the clock is fixed and the same document with a fitted free text is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The groups of the document travel in the file

The system SHALL write the group of a shape in an optional `group` field of the shape in `document.json`, and the groups of a page in an optional `groups` list of that page (a version 1 file holds that list at the top level of `document.json`, see "A version 1 file opens as one page"), each group holding its id and an optional parent group. A group belongs to the page of its shapes and the group ids are unique across the pages. Both SHALL be written only when they exist, so that a document with no group is written exactly as before this change and the format version does not change. Group ids SHALL be read back character for character, and the nesting of the groups SHALL be written and read as it is, so that opening a saved file gives back the same groups, their ids, their parents and the group of every shape. A file written before groups SHALL open with no group on any shape and no group in the document. A file whose group data is inconsistent — a shape that points to an unknown group, a group whose parent is unknown, a cycle of parents, or a group with fewer than two children — SHALL open with the faulty groups dissolved as "A group keeps at least two children" in `groups` states, without an error, and SHALL leave every shape, its membership of a Base and the paint order unchanged. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without groups.

#### Scenario: A group survives a save and an open
- **WHEN** the user groups two Crew bars, saves, and a fresh page opens the file
- **THEN** the two bars belong to one group with the same id, and a click on one of them selects both

#### Scenario: A nested group survives a save and an open
- **WHEN** the user groups an inner group of two bars with a Turf, saves, and a fresh page opens the file
- **THEN** the imported group holds the inner group with its two bars and the Turf, and a click on a bar selects the three shapes

#### Scenario: A document with no group is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them in a group, is saved twice
- **THEN** no shape of `document.json` has a `group` field, no page has a `groups` field, and the two files are byte for byte identical

#### Scenario: An older file opens without groups
- **WHEN** a `.ttufx` file whose `document.json` holds no `group` and no `groups` field is opened
- **THEN** the document opens with no group and a click on a shape selects that shape alone

#### Scenario: Saving a document with groups is repeatable
- **WHEN** the clock is fixed and the same document with a group is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A shape pointing to an unknown group opens without it
- **WHEN** a `.ttufx` file whose `document.json` gives a shape the group `no-such-group` is opened
- **THEN** the document opens without an error and the shape belongs to no group

#### Scenario: A cycle of groups opens dissolved
- **WHEN** a `.ttufx` file whose `document.json` makes two groups the parent of each other is opened
- **THEN** the document opens without an error, no group is its own ancestor, and every shape keeps its position and its membership of a Base

#### Scenario: A group with one child opens dissolved
- **WHEN** a `.ttufx` file whose `document.json` holds a group with one shape as its only child is opened
- **THEN** the document opens without an error, the group is gone, and the shape belongs to no group

### Requirement: The disc color of a shape travels in the file

The system SHALL write the disc color of a shape in `document.json`, in an optional `iconFill` field that holds the color exactly as the document holds it (chosen with a toolbar, see `shape-toolbar` and `base-toolbar`), and SHALL write that field only when the color is not the default white: a shape with no disc color, and a shape whose color the user removed by choosing White, SHALL be written with no `iconFill` field, so that a document with no disc color is written exactly as before this change. The format version SHALL NOT change, since the field is additive and optional. The field SHALL be read back character for character, so that a color the palette does not offer, written by another version or by hand, is kept as written and drawn with it; a value equal to white (`#ffffff`) SHALL read as the default white, so that the shape draws a white disc, marks the White swatch, and is written with no `iconFill` field again. A shape of a kind without a pictogram SHALL keep an `iconFill` field it was given, without drawing it, so that no data is lost. The field SHALL NOT change the kind, the fill, the size, the position, the parent, the members or the place in the paint order of a shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a disc color.

#### Scenario: A disc color survives a save and an open
- **WHEN** the user gives a Turf the disc color Violet, saves, and a fresh page opens the file
- **THEN** the Turf is drawn with a violet disc, still holds the color `#6c3faf`, and the Violet swatch is pressed when its toolbar is shown

#### Scenario: A shape with no disc color writes no iconFill field
- **WHEN** the user creates a Base, a Crew bar and a Turf, saves, and reads `document.json` of the file
- **THEN** none of the three shapes has an `iconFill` field

#### Scenario: Choosing White removes the iconFill field
- **WHEN** the user gives a Crew bar the disc color Violet, presses the White swatch, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `iconFill` field

#### Scenario: A document with no disc color is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a disc color, is saved twice
- **THEN** no shape of `document.json` has an `iconFill` field, and the two files are byte for byte identical

#### Scenario: A color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Turf holds the disc color `#123456` is opened and saved again
- **THEN** the Turf is drawn with a `#123456` disc and the saved file still holds that value

#### Scenario: A white read from a file is the default
- **WHEN** a `.ttufx` file whose Crew bar holds the disc color `#ffffff` is opened, and the file is saved again
- **THEN** the Crew bar shows a white disc, on selection the White swatch is the one pressed, and the saved `document.json` has no `iconFill` field for it

#### Scenario: Saving a disc color is repeatable
- **WHEN** the clock is fixed and the same document with a violet disc is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The font and the text color of a shape travel in the file

The system SHALL write the font of a shape in `document.json`, in an optional `font` field that holds the key exactly as it was chosen (see `text-style`: `inter`, `lora`, `caveat` or `jetbrains-mono`), and the text color in an optional `textColor` field that holds the color exactly as the document holds it. Each field SHALL be written only when it is set: a shape with the system font SHALL be written with no `font` field, and a shape with the Automatic text color SHALL be written with no `textColor` field, so that a document with no style is written exactly as before this change and the format version does not change. Both fields SHALL be read back character for character, so that a font key or a color written by another version or by hand is kept as written; a font key the page does not know SHALL be drawn in the system font without an error (see `text-style`). The fields SHALL NOT change the kind, the position, the size, the text, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no fitted font size SHALL be written anywhere: the only size written is the one the user imposes (see "The text size of an element travels in the file"). Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a font and a text color.

#### Scenario: A font survives a save and an open
- **WHEN** the user gives a Post-it the font Caveat, saves, and a fresh page opens the file
- **THEN** the Post-it is drawn in Caveat, still holds the font `caveat`, and the Caveat entry is pressed when its font menu is shown

#### Scenario: A text color survives a save and an open
- **WHEN** the user gives a Turf the text color Violet, saves, and a fresh page opens the file
- **THEN** the Turf's label is drawn `#6c3faf`, still holds the color, and the Violet swatch is pressed when its text color menu is shown

#### Scenario: A shape with no style writes no field
- **WHEN** the user creates a Base, a Crew bar, a Post-it and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `font` field and none has a `textColor` field

#### Scenario: Choosing System removes the font field
- **WHEN** the user gives a Crew bar the font Lora, then chooses System, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `font` field

#### Scenario: Choosing Automatic removes the text color field
- **WHEN** the user gives a Crew bar the text color Violet, presses the Automatic swatch, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `textColor` field

#### Scenario: A font the page does not know is kept
- **WHEN** a `.ttufx` file whose Post-it holds the font `no-such-font` is opened and saved again
- **THEN** the saved `document.json` still holds `no-such-font` for the Post-it

#### Scenario: A text color read from a file is kept and drawn
- **WHEN** a `.ttufx` file whose Turf holds the text color `#123456` is opened and saved again
- **THEN** the Turf's label is drawn `#123456` and the saved file still holds that value

#### Scenario: A document with no style is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a font or a text color, is saved twice
- **THEN** no shape of `document.json` has a `font` or a `textColor` field, and the two files are byte for byte identical

#### Scenario: Saving a style is repeatable
- **WHEN** the clock is fixed and the same document with a Post-it in Caveat and Violet is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The text box of a shape travels in the file

The system SHALL write the text box of a shape (see `text-box`) in `document.json`, in an optional `textBox` field holding the four numbers of the shape: `x`, `y`, `w` and `h`, as the document holds them and with no normalization. The field SHALL be written only when the shape carries a text box, so that a document whose shapes have none is written exactly as before this change and the format version does not change. A shape in the auto mode of `text-box` carries no text box: it SHALL be written with no `textBox` field, and opening the file SHALL give it the box that hugs its text again (see "A shape without a text box hugs its text" in `text-box`). The field SHALL be read back number for number, so that the drawn text, the outline and the handles of the box are at the same place after an open as before the save, including a box written by another version or by hand outside the bounds of its shape, which is kept as written and brought back inside by the next gesture on it. The four numbers SHALL be interpreted as the placement of the text of the kind says: fractions of the shape for a Base, a Turf, a Crew and a Forum, document units from the disc for an avatar. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color, the disc color, the fill, the parent, the members or the place in the paint order of a shape, and the saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a text box.

#### Scenario: A text box survives a save and an open
- **WHEN** the user moves and resizes the label box of a Base, saves, and a fresh page opens the file
- **THEN** the label box is drawn at the same place and with the same size on the Base of the new window

#### Scenario: An avatar name box survives a save and an open
- **WHEN** the user moves the name box of an avatar named "Alice", saves, and a fresh page opens the file
- **THEN** the name is drawn in the same box under the disc and the avatar is still 20 by 20

#### Scenario: A shape with no text box writes no field
- **WHEN** the user creates a Base, a Crew bar, a Turf and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `textBox` field

#### Scenario: Resetting removes the text box field
- **WHEN** a Crew has a text box, the user presses the reset button, saves, and reads `document.json`
- **THEN** the shape of the Crew has no `textBox` field

#### Scenario: A document with no text box is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a text box, is saved twice
- **THEN** no shape of `document.json` has a `textBox` field, and the two files are byte for byte identical

#### Scenario: Saving a text box is repeatable
- **WHEN** the clock is fixed and the same document with a moved and resized label box is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: An auto label opens hugging its text
- **WHEN** the user types "Ops" in a Governance Crew without touching its label box, saves, and a fresh page opens the file
- **THEN** the `document.json` of the file holds no `textBox` field for the Crew, and the Crew of the new window draws its label in a box that hugs the text

### Requirement: The old Turf kind still opens

The system SHALL keep the kind `turf` of the documents written before this change among the definitions, so that a `.ttufx` file that holds a shape of that kind still opens, with the shape drawn as the grey band with the fence of its definition. The kind SHALL be a defined kind and SHALL NOT be an unknown kind in the sense of "Files that are refused": the file SHALL open, with no alert and without changing the shape. Opening the old kind SHALL NOT convert it, SHALL NOT be an undo step and SHALL NOT put anything in the history. Saving a document that still holds the old kind SHALL write the kind `turf` again, character for character, so that a file opened and saved without a gesture is written as it was, and two saves of the same document at the same time SHALL still give the same bytes. When the user chooses one of the four Turf types with the Turf toolbar (see `shape-toolbar`), the change of kind SHALL be one undo step and SHALL be written like the kind of any shape, so that the next save holds the new type and the file opens with it. The format version SHALL NOT change, and no field SHALL be added to the document or to the file for this change.

#### Scenario: A file with the old Turf kind opens
- **WHEN** the user opens a `.ttufx` file whose document holds a shape of the kind `turf`
- **THEN** the file opens in a new window, the shape is drawn as a grey band with the fence, and no alert is shown

#### Scenario: The old Turf kind is not an unknown kind
- **WHEN** the user opens a file whose document holds a shape of the kind `turf`
- **THEN** the file is not refused, and no window is left unopened

#### Scenario: Opening the old Turf converts nothing
- **WHEN** a file whose document holds a shape of the kind `turf` is opened and the user presses undo
- **THEN** nothing changes: the shape is still of the kind `turf`, and the history of the new window is empty

#### Scenario: The old Turf kind is kept on save
- **WHEN** a file whose document holds a shape of the kind `turf` is opened and saved again without touching the shape
- **THEN** the `document.json` of the new file holds the kind `turf` for that shape, and an undo does nothing

#### Scenario: A converted Turf is written with its type
- **WHEN** a file whose document holds a shape of the kind `turf` is opened, the shape is selected, the user presses the "House Turf" button, and the document is saved
- **THEN** the `document.json` of the file holds the kind of the House Turf for that shape, and opening the file again gives a House Turf

#### Scenario: Saving the old Turf is repeatable
- **WHEN** the clock is fixed and a document that holds a shape of the kind `turf` is saved twice
- **THEN** the two files are byte for byte identical, and both hold the kind `turf`

### Requirement: The angle of a shape travels in the file

The system SHALL write the angle of a shape (see `rotation`) in `document.json`, in an optional `angle` field that holds the number of degrees, clockwise on the screen, kept in `[0, 360)`, and SHALL write that field only when the shape carries one: a shape that is upright SHALL be written with no `angle` field, so that a document with no turned shape writes no such field anywhere and the format version does not change, since the field is additive and optional. The field SHALL be read back number for number, so that the shape opens turned by the same angle and is drawn, hit, resized and guided as it was before the save; a value read outside `[0, 360)` SHALL be brought into that range once, in memory, and written back in it at the next save; a value read for a shape of a kind that does not rotate SHALL be kept as written without being drawn (see "Only a Post-it and a free text rotate" in `rotation`). The `rotation` field that every file written before this change holds in every shape SHALL be read as upright and SHALL NOT be written again: no version of the editor ever set it to anything but 0 and no gesture turned a shape before this change, so a file of the previous version opens with every shape upright, and its first save drops the field — two saves after that SHALL be byte for byte identical. The field SHALL NOT change the kind, the position, the size, the text, the fill, the style, the disc color, the text box, the parent, the members or the place in the paint order of a shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without an angle.

#### Scenario: An angle survives a save and an open
- **WHEN** the user turns a Post-it to 30 degrees, saves, and a fresh page opens the file
- **THEN** the Post-it of the new window carries the angle 30, is drawn turned by 30 degrees, and its centre is where it was

#### Scenario: A shape with no angle writes no field
- **WHEN** the user creates a Post-it and a free text, turns neither of them, saves, and reads `document.json` of the file
- **THEN** neither shape has an `angle` field, and two saves of that document at the same time are byte for byte identical

#### Scenario: A file of the previous version opens upright
- **WHEN** a `.ttufx` file whose shapes hold `rotation` 0 and no `angle` is opened, and the new window saves it
- **THEN** every shape opens upright with no alert, and the saved `document.json` holds no `rotation` and no `angle` field, two saves of it being byte for byte identical

### Requirement: The properties of the document travel in the file

The manifest SHALL record the author and the title that the Properties dialog gives the document
(see `document-properties`) in the fields that already exist, and the document SHALL record the
description in an optional `description` field of `document.json`, written only when the document
holds one, so that a document without a description is written exactly as before this change and the
format version does not change. The description SHALL be written character for character, as a string of the
format of `rich-text`, with no font size and no rendered formatting. The description SHALL also be
copied into `README.md` of the archive, under a heading that names it, as the plain text of that
string; `README.md` SHALL stay for people only and the application SHALL never read it back. Opening
a file SHALL give the three properties back as they were written, and saving it again without a
gesture on the dialog SHALL write them again unchanged. A file whose manifest names no author or no
title and whose document holds no description SHALL open with the three properties absent, and saving
it again SHALL add none of them: the application never invents them. Saving SHALL stay repeatable:
two saves of the same document at the same time SHALL give the same bytes, with or without the
properties.

#### Scenario: The title and the author reach the manifest
- **WHEN** the user sets the Title to "Plan 2027" and the Author to "Alice" in the Properties dialog, presses Apply, saves, and reads `manifest.json` of the file
- **THEN** the manifest holds the title "Plan 2027" and the author "Alice"

#### Scenario: The description travels in document.json
- **WHEN** the user writes "La revue de **mars**" in the Description, presses Apply, saves, and reads `document.json` of the file
- **THEN** the document holds the description `La revue de **mars**`, and no shape of the document holds that text

#### Scenario: A document without a description writes no field
- **WHEN** the user creates a shape, opens the Properties dialog, presses Apply without typing, saves, and reads `document.json` and `manifest.json` of the file
- **THEN** the document has no `description` field, and the manifest names neither an author nor a title

#### Scenario: The description is copied into the README
- **WHEN** the user writes "La revue de mars" in the Description, presses Apply, saves, and reads `README.md` of the file
- **THEN** the README holds the text "La revue de mars" under a heading that names the description

#### Scenario: The properties survive a save and an open
- **WHEN** the user sets a title, an author and a description, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows the same three values, in the language and the formatting they had

#### Scenario: A file without properties opens without them
- **WHEN** a `.ttufx` file whose manifest names no author and no title and whose document holds no description is opened and saved again
- **THEN** the new manifest names neither an author nor a title, and the new `document.json` has no `description` field

#### Scenario: Saving the properties is repeatable
- **WHEN** the clock is fixed and a document with a title, an author and a description is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The language of the document travels in the file

The document SHALL record the language of its interface in an optional `language` field of
`document.json`, holding one of the two codes `fr` and `en` and nothing else, written only when the
user chose a language, with the Language submenu of the View menu or the Language selector of the
Properties dialog (see `i18n`), so that a document
whose language was never chosen is written exactly as before this change and the format version does not change. The field SHALL be read back as it was written, so that opening a file gives its document,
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

### Requirement: The host remembers the recent files

The desktop host SHALL keep the list of the recent files of the user in a file of its own, in the
user data folder of the application, and SHALL NOT write it into the document, into the `.ttufx` file
or into anything the page can read: the list is the shell's memory, the page still holds no path
(decision 0018), the format version does not change and the file of a document is unchanged by it. The list
SHALL hold at most ten files, most recent first, each file once: a file that the shell opens for the
user — through the Open dialog, through an entry of the recent files, or because the system handed it
to the application — and a file that Save or Save As writes SHALL go to the top of the list, and a
file already there SHALL move to it. A dialog that the user cancels, a write that fails and a file
that the application refuses SHALL change no entry, because nothing was opened or written. A path
that the shell cannot read when the user chooses it SHALL leave the list (see `desktop-shell`, "The
File menu opens the recent files"). The list SHALL survive a restart of the application, so that the
files of a previous session are still there. The web build SHALL NOT be concerned: it has no user
data folder and no recent files, and no window of it holds a path.

#### Scenario: An opened file enters the recent files

- **WHEN** in the desktop app the user opens `plan.ttufx` through the Open dialog
- **THEN** the list of the shell in the user data folder holds the path of `plan.ttufx`, and the opened `.ttufx` file holds no path and no list

#### Scenario: A saved file enters the recent files

- **WHEN** in the desktop app the user saves a new document as `plan.ttufx`, then saves it as `other.ttufx`
- **THEN** the list holds `other.ttufx` first and `plan.ttufx` second

#### Scenario: The list keeps the ten latest files

- **WHEN** in the desktop app the user opens eleven different files in a row
- **THEN** the list holds ten files, the ten latest, most recent first, and the first of them is gone

#### Scenario: A canceled save changes no recent file

- **WHEN** the list holds `plan.ttufx` and the user chooses Save As in a window and cancels the dialog
- **THEN** the list still holds exactly `plan.ttufx`

#### Scenario: A failed save changes no recent file

- **WHEN** the list holds `plan.ttufx` and the user chooses Save As and the dialog answers a path in a folder that does not exist
- **THEN** the alert says that the file could not be saved and the list still holds exactly `plan.ttufx`

#### Scenario: A refused file enters no recent file

- **WHEN** the user chooses Open and the dialog answers a file that is not a valid document
- **THEN** the alert says that the file is not a valid document and the list is unchanged

#### Scenario: The recent files survive a restart

- **WHEN** the user opens two files, quits the application, and starts it again
- **THEN** the Open Recent submenu of the new instance holds the two files, the one opened last first

### Requirement: A marker of an opened document is 64 by 64

When a document is opened, the system SHALL set, once and in memory, every Base whose box is under the threshold of `base-marker` (a width or a height under 96) to 64 by 64 document units around its center, so that a file written before this change, or edited by hand, opens with markers that are circles of the size of the definition. The normalization SHALL be done next to the recomputation of "The parents of an opened document are recomputed", SHALL change nothing but the position and the size of these Bases, SHALL NOT be an undo step, SHALL put nothing in the history and SHALL NOT mark the window modified. The file SHALL be written again only at the next save, with the new size, and the format version SHALL NOT change: no field is added and a file written before this change already holds position and size. A Base that reaches 96 on both sides and a file that holds no marker SHALL open exactly as before.

#### Scenario: An older file with a small Base opens as a 64 by 64 marker
- **WHEN** a `.ttufx` file holds an empty Base that is 40 by 40 at (100, 100) and the user opens it
- **THEN** the Base is 64 by 64, its center is (120, 120), and it is drawn as a marker

#### Scenario: An older file with an oval Base opens as a circle
- **WHEN** a `.ttufx` file holds an empty Base that is 80 by 60 and the user opens it
- **THEN** the Base is 64 by 64 around the center it had, and the ring is a circle

#### Scenario: The normalization is not an undo step and not a modification
- **WHEN** a file whose Base is 40 by 40 is opened, and the user presses undo
- **THEN** nothing changes, the history of the new window is empty, and the window is not marked modified

#### Scenario: Saving after an open writes the normalized size
- **WHEN** a `.ttufx` file whose Base is 40 by 40 is opened and saved again
- **THEN** the `document.json` of the new file gives the Base the width 64 and the height 64, and the format version is 2

#### Scenario: A Base of 96 by 96 opens unchanged
- **WHEN** a `.ttufx` file holds an empty Base that is 96 by 96 and the user opens it
- **THEN** the Base is 96 by 96 and it is drawn as a Base

### Requirement: The Investment Horizon stars travel in the file

The system SHALL write a star in `document.json` like any other shape, with the key of its kind (`starMaintenance`, `starImprovement`, `starExtension` or `starDisruption`), its position, its size, its parent and its place in the paint order, and SHALL read it back so that the star is the same. The four keys are defined kinds: a file that holds a star SHALL open, with no alert, and a document written before this change, which holds none, SHALL be written and read exactly as before. No field SHALL be added to the document or to the file for the stars, no text, colour, letter or image SHALL be written for them (the fill and the letter are properties of the kind, which the application owns), and the format version SHALL NOT change. A star SHALL be written with no `text` field and no avatar field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a star is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed"), so that a star whose centre lies on a Crew follows that Crew after the file is opened.

#### Scenario: Stars survive a save and an open
- **WHEN** the user creates a Crew bar, a Maintenance star and an Extension star on it, enlarges the Extension star to 40 by 40, saves and opens the file
- **THEN** the new window shows a Crew bar, a Maintenance star of 28 by 28 and an Extension star of 40 by 40, at the same places, with the same kinds

#### Scenario: A star keeps its parent through a save
- **WHEN** a star lies on a Crew bar, the document is saved and opened, and the user drags the Crew bar
- **THEN** the star has the Crew bar as its parent and moves with it

#### Scenario: A star writes only its kind
- **WHEN** the user saves a document with a Disruption star and reads `document.json`
- **THEN** the star holds the kind key `starDisruption`, its position and its size, and no `text`, colour, letter or avatar field, and the manifest has the format version 2

#### Scenario: A document without stars is unchanged
- **WHEN** a document with a Base and a Crew bar and no star is saved
- **THEN** no shape of `document.json` has a star kind, and the file holds no field it did not hold before this change

#### Scenario: Saving a star is repeatable
- **WHEN** the clock is fixed and a document with stars is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A file written by hand with a star opens
- **WHEN** the user opens a file whose document holds a shape of the kind `starImprovement`
- **THEN** the file opens in a new window and the shape is drawn as an Improvement star, with no alert

### Requirement: The number of a lifecycle badge travels in the file

The system SHALL write a lifecycle badge in `document.json` like any other shape, with the key of its kind (`lifecycleBadge`), its position, its size, its parent, its place in the paint order and one new optional field, **`number`**: an integer of 1 or more, written for a badge and for no other kind, and SHALL read it back so that the badge is the same, with the same number and so the same colour, icon and name. The field SHALL be optional, so that a document written before this change, which holds no badge, SHALL be written and read exactly as before, with no field it did not hold, and the format version SHALL NOT change. A badge whose `number` is absent in a file written by hand SHALL be read as the number 1. A `number` that is not an integer of 1 or more, or that is written on a shape that is not a badge, SHALL be ignored on reading and SHALL NOT make the file refused. Nothing else SHALL be written for a badge: no text, no colour, no icon and no counter (the next number is computed from the shapes of the document and is not stored), and a badge SHALL be written with no `text` field and no avatar field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a badge is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed").

#### Scenario: Badges survive a save and an open
- **WHEN** the user creates a Turf, a badge and a second badge on it, sets the second to 12, enlarges the first to 40 by 40, saves and opens the file
- **THEN** the new window shows a Turf, a badge 1 of 40 by 40 and a badge 12 of 28 by 28, at the same places, with the same colours, and the badge 12 has no icon

#### Scenario: A badge keeps its parent through a save
- **WHEN** a badge lies on a Turf, the document is saved and opened, and the user drags the Turf
- **THEN** the badge has the Turf as its parent and moves with it

#### Scenario: A badge writes its number and nothing else
- **WHEN** the user saves a document with a badge set to 7 and reads `document.json`
- **THEN** the badge holds the kind key `lifecycleBadge`, its position, its size and `number` 7, and no `text`, colour, icon, avatar or counter field, and the manifest has the format version 2

#### Scenario: A document without badges is unchanged
- **WHEN** a document with a Base and a Crew bar and no badge is saved
- **THEN** no shape of `document.json` has the kind `lifecycleBadge` or a `number` field, and the file holds no field it did not hold before this change

#### Scenario: Saving a badge is repeatable
- **WHEN** the clock is fixed and a document with badges is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: The next number is computed after an open
- **WHEN** the user saves a document with the badges 1, 2 and 3, deletes the badge 2, saves, opens the file, and creates a badge
- **THEN** the new badge is 4

#### Scenario: A file written by hand with a badge opens
- **WHEN** the user opens a file whose document holds a shape of the kind `lifecycleBadge` with `number` 5
- **THEN** the file opens in a new window and the shape is drawn as the badge 5, with no alert

#### Scenario: A badge without a number opens as the first stage
- **WHEN** the user opens a file whose document holds a shape of the kind `lifecycleBadge` with no `number` field
- **THEN** the file opens with no alert and the shape is drawn as the badge 1

#### Scenario: A number that is not valid is ignored
- **WHEN** the user opens a file whose document holds a `lifecycleBadge` with `number` 0, and a Crew bar with a `number` field
- **THEN** the file opens with no alert, the badge is drawn as the badge 1, and the Crew bar is drawn as before

### Requirement: The teaming options travel in the file

The system SHALL write a team stamp in `document.json` like any other shape, with the key of its kind (`teamSteady`, `teamDynamic`, `teamMission` or `teamLiquid`), its position, its size, its parent and its place in the paint order, and SHALL read it back so that the stamp is the same, with the same boundary and the same arrows. The four keys are defined kinds: a file that holds a stamp SHALL open, with no alert, and a document written before this change, which holds none, SHALL be written and read exactly as before. No field SHALL be added to the document or to the file for the stamps, no text, colour, dash, arrow or image SHALL be written for them (the boundary and the arrows are properties of the kind, which the application owns), and the format version SHALL NOT change. A stamp SHALL be written with no `text` field, no avatar field and no `number` field. Saving SHALL stay repeatable (two saves of the same document at the same time give the same bytes). The parent of a stamp is recomputed when the file is opened like that of any contained shape (see "The parents of an opened document are recomputed"), so that a stamp whose centre lies on a Crew follows that Crew after the file is opened.

#### Scenario: Team stamps survive a save and an open
- **WHEN** the user creates a Crew bar, a Steady Team and a Liquid Team on it, enlarges the Liquid Team to 84 by 42, saves and opens the file
- **THEN** the new window shows a Crew bar, a Steady Team of 56 by 28 and a Liquid Team of 84 by 42, at the same places, with the same kinds and the same drawings

#### Scenario: A team stamp keeps its parent through a save
- **WHEN** a stamp lies on a Crew bar, the document is saved and opened, and the user drags the Crew bar
- **THEN** the stamp has the Crew bar as its parent and moves with it

#### Scenario: A team stamp writes only its kind
- **WHEN** the user saves a document with a Mission Team and reads `document.json`
- **THEN** the stamp holds the kind key `teamMission`, its position and its size, and no `text`, colour, dash, arrow, avatar or `number` field, and the manifest has the format version 2

#### Scenario: A document without team stamps is unchanged
- **WHEN** a document with a Base and a Crew bar and no stamp is saved
- **THEN** no shape of `document.json` has a team kind, and the file holds no field it did not hold before this change

#### Scenario: Saving a team stamp is repeatable
- **WHEN** the clock is fixed and a document with team stamps is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A file written by hand with a team stamp opens
- **WHEN** the user opens a file whose document holds a shape of the kind `teamDynamic`
- **THEN** the file opens in a new window and the shape is drawn as a Dynamic Team, with no alert

### Requirement: The legend travels in the file

The system SHALL write the legend in `document.json` like any other shape, with the key of its kind (`legend`), its position, its size and its place in the paint order, and SHALL read it back so that the legend is the same. The key is a defined kind: a file that holds a legend SHALL open with no alert. The rows of the legend are derived from the other shapes and from the language of the document, so the document and the file SHALL hold no row, no name, no text, no count and no miniature for the legend (see "The document holds no interface text" in `i18n`): the legend SHALL be written with no `text` field, no avatar field, no `number` field, no fill and no parent, and no field SHALL be added to the document or to the file for it. The format version SHALL NOT change. A document written before this change, which holds no legend, SHALL be written and read exactly as before. When a file is opened, the legend SHALL show the rows of the document that the file holds, in the language that the file records or, when it records none, in the language of the host, and its size SHALL be the size that those rows give (see "The legend is a free shape of automatic size" in `legend`), whatever size the file wrote, so that a file edited by hand or written when the legend had other rows never shows a legend that does not fit its rows. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes. A file that holds more than one legend SHALL open with no alert and keep every one of them, each showing the same rows; the Legend button then selects the first of them in the paint order.

#### Scenario: A legend survives a save and an open
- **WHEN** the user creates a Governance Crew and a Market Forum, inserts a legend, moves it 120 pixels to the right, saves and opens the file
- **THEN** the new window shows one legend at the same place, with the same size, and the rows "Governance Crew" and "Market Forum"

#### Scenario: A legend writes only its kind
- **WHEN** the user saves a document with a Governance Crew and a legend and reads `document.json`
- **THEN** the legend holds the kind key `legend`, its position and its size, and no `text`, `number`, avatar, fill, parent or row field, no name of a row appears anywhere in the file, and the manifest has the format version 2

#### Scenario: A document without a legend is unchanged
- **WHEN** a document with a Base and a Crew bar and no legend is saved
- **THEN** no shape of `document.json` has the kind `legend`, and the file holds no field it did not hold before this change

#### Scenario: The size comes from the rows when the file is opened
- **WHEN** the user opens a file written by hand with a Governance Crew and a legend 500 wide and 900 high
- **THEN** the legend is 300 wide and 84 high, its top left corner is where the file put it, and it holds one row

#### Scenario: The rows are drawn in the language of the file
- **WHEN** the user saves a document whose language is French, with a Governance Crew and a legend, and a fresh window whose host locale is English opens the file
- **THEN** the header of the legend reads "Légende" and its row reads "Crew gouvernance"

#### Scenario: Saving a legend is repeatable
- **WHEN** the clock is fixed and a document with a legend is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: The same file gives the same document in both languages
- **WHEN** the same document with a legend is saved from a window in English and from a window in French
- **THEN** the two `document.json` are identical, apart from the language the document records

#### Scenario: A file with two legends opens
- **WHEN** the user opens a file written by hand whose document holds two legends
- **THEN** the file opens with no alert and both legends are drawn with the same rows

### Requirement: The image of a shape travels in the file

The system SHALL write, for a shape of the kind `image`, the identity of its asset (the lowercase hexadecimal SHA-256 of the stored bytes) in a field of that shape in `document.json`, with the key of the kind, its position and its size, and SHALL read it back so that the image is the same and shows the same picture. A shape that is not an image SHALL write no such field, so that a document without an image is written exactly as before and the format version does not change. A shape of the kind `image` carries no `text`. An image whose asset is in the archive and declared SHALL open with no alert.

#### Scenario: An image survives a save and an open
- **WHEN** the user imports a PNG, moves it, saves, and a fresh window opens the file
- **THEN** the new window shows one image at the same place with the same size, its picture is displayed, and its asset has the identity and the bytes that were saved

#### Scenario: A JPEG and an SVG survive a save and an open
- **WHEN** the user imports a JPEG and an SVG, saves, and a fresh window opens the file
- **THEN** the new window shows two images with their pictures displayed, and the archive holds both assets with the media types `image/jpeg` and `image/svg+xml`

#### Scenario: An image writes its kind and the identity of its asset
- **WHEN** the user saves a document with one imported PNG and reads `document.json`
- **THEN** the image holds the kind key `image`, its position, its size and the identity of its asset, and no `text`, fill, avatar or number field, and the manifest has the format version 2

#### Scenario: A document without an image is unchanged
- **WHEN** a document with a Base and a Crew bar and no image is saved
- **THEN** no shape of `document.json` has the kind `image` or an asset field, and the file holds no field it did not hold before this change

#### Scenario: Saving a document with an image is repeatable
- **WHEN** the clock is fixed and a document with an image is saved twice
- **THEN** the two files are identical, byte for byte

### Requirement: The export choices travel in the file

The document SHALL record the choices of the Export dialog (see `export`) in an optional `export` field of `document.json`, an object with four members: `format`, one of the two strings `svg` and `png`; `scale`, one of the three numbers 1, 2 and 4; `background`, a boolean; and `grid`, a boolean. The field SHALL be written only when the document records a choice, which happens only when the user has confirmed the dialog with a value that differs from the one it started with, so that a document that never recorded a choice is written exactly as before this change and the format version does not change. The field SHALL be written with its four members, whatever the format (the scale of an SVG is kept), and read back as it was written, so that opening a file gives the dialog of its window the same initial values. A file without the field SHALL open with no recorded choice, so that the dialog starts from its defaults. A field that is not an object, a member that is missing, a `format` that is neither `svg` nor `png`, a `scale` that is not 1, 2 or 4, or a member that is not a boolean when a boolean is expected SHALL read as no recorded choice: the file SHALL NOT be refused, no alert SHALL be shown, and the next save SHALL write no `export` field. The field SHALL NOT change the shapes, the settings, the assets, the groups or the history of the document, SHALL NOT be written anywhere else in the file, and saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without the field.

#### Scenario: The export choices survive a save and an open
- **WHEN** the user chooses PNG, the scale x4, the Background off and the Grid on, confirms the Export dialog, saves, and a fresh page opens the file and the user presses its Export button
- **THEN** the dialog of the new window starts with the format PNG, the scale x4, the Background off and the Grid on

#### Scenario: The choices are written with their four members
- **WHEN** the user chooses SVG with the Background off, confirms, saves, and reads `document.json` of the file
- **THEN** the document holds `"export"` with `"format": "svg"`, a `"scale"` of 2, `"background": false` and a `"grid"` member, and no shape holds a word of it

#### Scenario: A document without a choice writes no field
- **WHEN** the user creates a shape, opens the Export dialog, confirms it without touching a control, saves, and reads `document.json` of the file
- **THEN** the document has no `export` field, and the manifest has the format version 2

#### Scenario: An older file opens with the defaults
- **WHEN** a `.ttufx` file whose `document.json` holds no `export` field is opened, the user presses its Export button, and the file is saved again
- **THEN** the dialog starts with the defaults of `export`, and the new `document.json` has no `export` field

#### Scenario: A value the application does not know reads as no choice
- **WHEN** a `.ttufx` file whose `document.json` holds `"export": { "format": "pdf", "scale": 3, "background": true, "grid": false }` is opened and saved again
- **THEN** no alert is shown, the dialog starts with the defaults, and the new `document.json` has no `export` field

#### Scenario: A field that is not an object reads as no choice
- **WHEN** a `.ttufx` file whose `document.json` holds `"export": 5` is opened and saved again
- **THEN** no alert is shown and the new `document.json` has no `export` field

#### Scenario: Saving the export choices is repeatable
- **WHEN** the clock is fixed and a document that records export choices is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: A card travels in the file

The system SHALL write a card in `document.json` like an image (see "The image of a shape travels in the file"): with the key of its kind (`card`), its position, its size, its parent, its place in the paint order and the identity of its asset (the lowercase hexadecimal SHA-256 of the stored bytes), and no `text`, fill, avatar or number field, and no field for the language, the banner or the card title: the picture is an asset of the archive and the banner is drawn by the application. The card kind is a defined kind: a file with a card SHALL NOT change the format version and SHALL open in the editor with the card drawn. A document without a card SHALL be written exactly as before this change. A card that names an asset the document does not declare SHALL be refused by the rule of "Files that are refused", as an image is; the picture of a card that is no longer on the board (deleted or undone) SHALL NOT be written (see "Assets travel inside the file"). Two cards of one picture SHALL be two shapes that name one asset, stored once. Saving a document with cards SHALL be repeatable: with the clock fixed, two saves give the same bytes.

#### Scenario: A card writes its kind and the identity of its asset
- **WHEN** the user adds a card and saves
- **THEN** `document.json` holds a shape with the kind key `card`, its position, its size and the identity of its asset, and no `text`, fill, avatar, number or language field, and the manifest has the format version 2

#### Scenario: The picture of a card is an asset of the archive
- **WHEN** the user adds a card, saves, and reads the archive
- **THEN** the archive holds the picture under `assets/` with the media type `image/png`, and the stored picture is the card picture (its `IDAT` data are those of the card file)

#### Scenario: A document without a card is unchanged
- **WHEN** a document with a Base and a Crew bar and no card is saved
- **THEN** no shape of `document.json` has the kind `card`, and the file holds no field it did not hold before this change

#### Scenario: Two cards of one picture are one asset
- **WHEN** the user adds the same card twice and saves
- **THEN** the archive holds one entry under `assets/`, and `document.json` declares one asset and two cards that name it

#### Scenario: A file whose card names an undeclared asset is refused
- **WHEN** the user opens a file in which a shape of the kind `card` names an asset that the document does not declare
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A deleted card leaves no asset in the file
- **WHEN** the user adds a card, deletes it and saves
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: Saving a document with a card is repeatable
- **WHEN** the clock is fixed and a document with a card is saved twice
- **THEN** the two files are identical byte for byte

### Requirement: The vertical alignment of a label travels in the file

The system SHALL write the vertical alignment of a shape (see `text-style`) in `document.json`, in an optional `verticalAlign` field that holds `top`, `middle` or `bottom` exactly as it was chosen. The field SHALL be written only when the shape holds a choice that differs from the default of its kind, so that a shape with the default alignment SHALL be written with no `verticalAlign` field, a document with no choice SHALL be written exactly as before this change, and the format version SHALL NOT change. A file that holds no `verticalAlign` SHALL open with every label at the default of its kind, drawn exactly as before. The field SHALL be read back word for word, so that the label is drawn at the same place after an open as before the save. A value that is not one of the three words SHALL be ignored when read, without an error and without refusing the file, the default of the kind applying, and SHALL NOT be written back. A field on a shape of a kind that offers no choice (a Post-it, a free text, an avatar) SHALL have no effect. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color, the text box, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no offset SHALL be written anywhere. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a vertical alignment.

#### Scenario: A vertical alignment survives a save and an open
- **WHEN** the user gives a Turf holding "Field" the bottom alignment, saves, and a fresh page opens the file
- **THEN** the label is drawn at the bottom of its area, the document holds `bottom` for the Turf, and the bottom button is pressed when its label is opened

#### Scenario: Every value is read back
- **WHEN** the user gives a Crew the middle alignment and a Forum the bottom alignment, saves, and a fresh page opens the file
- **THEN** the Crew and the Forum draw their labels in the middle and at the bottom of their areas, and the saved `document.json` holds `middle` and `bottom` for them

#### Scenario: A shape with the default writes no field
- **WHEN** the user creates a Base, a Crew bar, a Turf and a Post-it, gives the Turf the bottom alignment then the top alignment, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `verticalAlign` field

#### Scenario: An older file opens unchanged
- **WHEN** a `.ttufx` file written before this change, with labels in a Base, a Crew and a Forum, is opened
- **THEN** each label is drawn at the top of its frame as before, the file is read with no error, and the toolbar of each shows the top button pressed

#### Scenario: A document with no alignment is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them with a vertical alignment, is saved twice
- **THEN** no shape of `document.json` has a `verticalAlign` field and the two files are byte for byte identical

#### Scenario: A value the page does not know is ignored
- **WHEN** a `.ttufx` file whose Turf holds the vertical alignment `sideways` is opened and saved again
- **THEN** the file opens with no error, the Turf draws its label at the top, and the saved `document.json` has no `verticalAlign` for the Turf

#### Scenario: Saving an alignment is repeatable
- **WHEN** the clock is fixed and the same document with a bottom-aligned Turf is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: An alignment survives together with a text box
- **WHEN** the user gives a Turf a moved text box and the middle alignment, saves, and a fresh page opens the file
- **THEN** the Turf holds the same box and the middle alignment, and its label is drawn centered in that box

#### Scenario: A vertical alignment on a Post-it has no effect
- **WHEN** a `.ttufx` file whose Post-it holds the vertical alignment `bottom` is opened and saved again
- **THEN** the Post-it draws its text as before

### Requirement: The pages of the document travel in the file

The system SHALL write the pages of the document in `document.json` as a list `pages`, in the order of the document, each page holding its `id`, its `name`, its `shapes` in paint order and, only when the page has one, its `groups`. The top level of `document.json` SHALL hold no `shapes` and no `groups`: the settings, the counter of ids, the assets, the description, the language and the export choices SHALL be written once, at the top level, and never in a page. The manifest and `document.json` SHALL carry the format version 2. Opening the file SHALL give back the same pages, with the same ids, names, order, shapes and groups, every number identical bit for bit, and SHALL show the first page as the current page, with nothing selected and the camera at its default position: the current page, the camera and the selection of each page SHALL NOT be written anywhere in the file. A page name read from a file SHALL be cleaned by the rules of the names of `pages` (trimmed, 80 characters at most, the default name for an empty one) without an error and without refusing the file. A new document that is saved SHALL be written with one page named "Page 1". Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, whatever the order of the gestures that led to it, and whatever the page that was current. The `README.md` of the archive SHALL describe the pages.

#### Scenario: Saving writes format version 2 with pages
- **WHEN** the user draws a Base, creates a second page, draws a Crew bar on it, saves, and the file is read as a ZIP archive
- **THEN** the manifest has a format version of 2, `document.json` holds two pages with one shape each and no top-level `shapes`

#### Scenario: A new document is saved with one page
- **WHEN** the user saves a new document
- **THEN** `document.json` holds one page named "Page 1" with the starting Base in it

#### Scenario: Reopening gives the same pages
- **WHEN** the user builds three pages (renamed, with shapes and a group on the second), reorders them, saves, and a fresh window opens the file
- **THEN** the new window holds the same three pages in the same order, with the same ids, names and shapes, and the group of the second page

#### Scenario: A file opens on its first page
- **WHEN** the user saves a document of three pages while the third is current, with a zoomed camera and a selection, and a fresh window opens the file
- **THEN** the first page is current, nothing is selected, and the camera is at its default position

#### Scenario: The current page is not written
- **WHEN** the same document is saved once with the first page current and once with the second page current, at the same time
- **THEN** the two files are byte for byte identical

#### Scenario: The settings are written once
- **WHEN** the user turns the grid switch on in a document of two pages and saves
- **THEN** `document.json` holds one `grid` setting at its top level and no setting in any page

#### Scenario: A page name from a file is cleaned
- **WHEN** a file whose first page is named "  Plan  " and whose second page has an empty name is opened
- **THEN** the pages are named "Plan" and "Page 2", and the file is not refused

#### Scenario: Saving pages is repeatable
- **WHEN** the clock is fixed and the user saves a document of three pages twice
- **THEN** the two files are byte for byte identical

#### Scenario: The README describes the pages
- **WHEN** a document is saved and the `README.md` of the file is read
- **THEN** its first line is `# TimeToUnfix document` and it names the `pages` of `document.json`

### Requirement: A version 1 file opens as one page

The system SHALL open a file whose manifest has the format version 1, and SHALL migrate it in memory to a document of one page named "Page 1" that holds every shape of the file in its paint order and every group of the file, the default name being the same in French and in English. The page SHALL take a fixed id and SHALL NOT use the counter of ids: the counter, the settings, the assets, the description, the language and the export choices SHALL be those of the file. The migration SHALL be a pure function of the content of the file: the same file gives the same document every time, with no clock and no random source. It SHALL be done once, in memory, SHALL NOT be an undo step, SHALL leave the history empty and the document unmodified, and SHALL NOT write the file: the file stays as it was until the next save, and the next save SHALL write version 2. A recorded session whose starting document is a version 1 document SHALL replay unchanged through the migration (see "Pages replay identically" in `board-core`).

#### Scenario: A version 1 file opens as one page
- **WHEN** an archive written by the previous version, with three shapes and a group, is opened
- **THEN** the new window holds one page named "Page 1" with the three shapes in their paint order and the group, and the page is the current page

#### Scenario: A version 1 file is not touched by the open
- **WHEN** a version 1 archive is opened
- **THEN** the file on disk is unchanged, the document is not modified, and the history of the new window is empty

#### Scenario: Saving a migrated file writes version 2
- **WHEN** a version 1 archive is opened and saved again
- **THEN** the new file has a format version of 2 and one page named "Page 1" holding the same shapes, and opening it gives the same document

#### Scenario: The migration changes nothing else
- **WHEN** a version 1 archive with a language, a description, a title, a counter of ids and assets is opened and saved again
- **THEN** the new file holds the same language, description, title, counter and assets, and the same settings

#### Scenario: The migration is repeatable
- **WHEN** the same version 1 archive is opened twice
- **THEN** the two documents are identical

#### Scenario: A real archive of the previous version opens
- **WHEN** the archive checked into the tests of the codec, written by the version of the application that had format version 1, is opened
- **THEN** it opens as one page named "Page 1" with every shape of the archive

### Requirement: A reader of the format version 1 refuses version 2

The system SHALL keep the rule that a reader refuses a file written with a format version newer than the one it knows (see "Files that are refused"), so that an application that knows only version 1 refuses a version 2 file as written by a newer version and shows no window. No build of the application knows only version 1 any more: the rule SHALL be provable at the level of the codec, by reading a version 2 archive with a reader that knows the version 1.

#### Scenario: A version 1 reader refuses a version 2 file
- **WHEN** a version 2 archive is read by the codec as a reader that knows only the format version 1
- **THEN** the codec answers that the file was written by a newer version, and returns no document

### Requirement: The style of a free shape travels in the file

The system SHALL write the style of a free shape of `shapes` in `document.json` in six optional fields of the shape, each written only when the shape holds a value: the fill color in the `fill` field that already holds the fill of a Base and of a Post-it, the stroke color in a `stroke` field, the stroke width in a `strokeWidth` field, a number in document units (1.5, 3 and 5 are the three thicknesses of the shape style bar, 3 the default), the dash style in a `dash` field that holds `solid`, `dashed` or `dotted`, the corner radius in document units in a `radius` field, and the absence of a fill in a `noFill` field that holds `true`. A choice of the shape style bar that gives a field the default of its kind SHALL remove the field (see "The style bar applies to every free shape of the selection" in `shapes`), and `noFill` SHALL be written only when it is true, so that a shape drawn with the defaults holds none of the six fields. A free shape that holds none of them SHALL be written with none of them and SHALL be read with the defaults of its kind (see "A free shape is drawn black on white by default" in `shapes`): black stroke, white fill or black inner fill for Start, stroke width 3, solid dash, radius 4 for a rectangle or Subprocess, and fill on. A file whose free shapes hold no style is therefore read unchanged in its fields, and the format version SHALL NOT change, the fields being additive and optional. Each field SHALL be read back as it was written: a color character for character, a number number for number. A `dash` word that is not one of the three, a `strokeWidth` or a `radius` that is not a number of 0 or more, and a `noFill` that is not `true` or `false` SHALL be ignored on reading, the shape keeping the default of its kind, as for the other optional fields. A field read for a shape of a kind that does not take it (a `stroke` on a Crew, a `radius` on an oval) SHALL be kept as written and SHALL NOT be drawn. A shape with no fill SHALL keep the `fill` it holds, so that turning the fill back on gives that color back. The fields SHALL NOT change the kind, the position, the size, the angle, the text, the parent or the place in the paint order of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a style.

#### Scenario: A free shape with no style writes no style field
- **WHEN** the user draws an oval, a rectangle, a diamond and a triangle, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `fill`, `stroke`, `strokeWidth`, `dash`, `radius` or `noFill` field, and two saves of that document at the same time are byte for byte identical

#### Scenario: A style read from a file survives a save
- **WHEN** a `.ttufx` file whose rectangle holds the fill `#d6edfe`, the stroke `#bf3a39`, the stroke width 5, the dash `dotted` and the radius 12 is opened and saved again
- **THEN** the rectangle is drawn with that style, and the saved `document.json` holds the same five values for it

#### Scenario: An unknown dash word is ignored
- **WHEN** a `.ttufx` file whose triangle holds the dash `wavy` and the stroke width -3 is opened
- **THEN** the file opens with no error, the triangle is drawn solid with the stroke width 3, and the saved `document.json` holds no `dash` and no `strokeWidth` for it

#### Scenario: No fill travels in the file with the fill it hides
- **WHEN** an oval filled Light blue `#d6edfe` is given no fill in the shape style bar, the document is saved, and the file is opened in a new window
- **THEN** the saved `document.json` holds `"noFill": true` and the fill `#d6edfe` for the oval, the new window draws the oval with no fill, and turning the fill back on there draws it `#d6edfe`

#### Scenario: A rectangle with no radius field takes the default radius
- **WHEN** a `.ttufx` file whose rectangle holds no `radius` field is opened
- **THEN** the rectangle is drawn with corners of radius 4, and the saved `document.json` still holds no `radius` for it

#### Scenario: Flowchart kinds and styles survive a save and reopen
- **WHEN** the user places both flowchart symbols, moves and resizes them, labels them, gives one Start a custom disc color and No fill and another Start its default style, changes the outline and corner radius of Subprocess, saves as `.ttufx` and opens it in a new window
- **THEN** the file has the same format version and stores the stable kinds with their boxes and text, stores the explicit style fields only, and the reopened shapes draw with the original geometry, labels and styles, including the default black disc and the custom disc color when No fill is turned off

### Requirement: A connector travels in the file

The system SHALL write a connector (see `connectors`) in `document.json` as a shape of the kind `connector`, with its id, its place in the paint order of its page, its group and its style fields as any shape, its box being the box of its route, and with an optional `connector` field that only a connector holds: `from` and `to`, its two ends, each holding the point `x` and `y` where the end lies and, for an attached end, the id of its shape in `shape` and its anchor in `anchor` (`top`, `right`, `bottom` or `left`); `route`, `elbow`, `straight` or `curve`, always written; `points`, the route as it was last drawn (the points of an elbow or a straight route, and for a curve its start, its two control points and its end); `startHead`, the arrowhead of its start, written only when it is not `none`, its default; and `endHead`, the arrowhead of its end, written only when it is not `arrow`, its default, each holding one of the words `none`, `arrow`, `triangle`, `circle` and `diamond` (see "Each end of a connector takes an arrowhead" in `connectors`). Its line color and its dash style are the `stroke` and `dash` fields of the shape, written only when they differ from Black and solid. A shape that is not a connector SHALL hold no `connector` field, so that a file with no connector is written exactly as before, and the format version SHALL NOT change. On opening, the system SHALL read each end back as it was written and SHALL then, once and in memory, turn into a free end at the point it holds every attached end whose `shape` names no shape of the same page, names a shape of a kind that is not connectable, or whose `anchor` is missing or not one of the four words; a `route` that is missing or is not one of the three words SHALL be read as `elbow`; a `startHead` or an `endHead` that is missing or is not one of the five words SHALL be read as the default of its end (no head at the start, the open arrow at the end), so that a file written before the heads opens unchanged in its fields and draws an open arrow at the end of each connector; and the route of every connector SHALL be computed again from its ends, whatever `points` the file holds. None of this SHALL refuse the file, show an error, add an undo step or mark the document as modified; the next save writes what was read and normalised. A `connector` field that cannot be read at all on a shape of the kind `connector` SHALL make that shape a connector with two free ends at the corners of its box, top left to bottom right. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: A connector survives a save and an open
- **WHEN** a page holds two rectangles joined by an elbow connector from the right anchor of the first to the left anchor of the second and a straight connector with two free ends, the user saves and opens the file in a new window
- **THEN** the new window holds the two connectors with the same ids, the same ends, anchors and routes, the elbow one attached to the two rectangles, and dragging one rectangle there moves the end of the connector with it

#### Scenario: A connector is written with its ends and its route
- **WHEN** the user saves a document holding an elbow connector from the right anchor of a rectangle `shape-1` to a free end at (500, 400), and reads `document.json`
- **THEN** the connector holds the kind `connector`, a `connector` field whose `from` holds `"shape": "shape-1"`, `"anchor": "right"` and the point of that anchor, whose `to` holds `"x": 500`, `"y": 400` and no `shape`, the `route` `elbow` and the `points` of its route, and no other shape of the file holds a `connector` field

#### Scenario: An attachment to a missing element opens as a free end
- **WHEN** a `.ttufx` file is opened whose connector has its end attached to the shape `crew-9`, which the file does not hold, at the point (480, 300)
- **THEN** the file opens with no error, the connector has a free end at (480, 300), the history holds no step, and the document is not marked as modified

#### Scenario: An attachment to a shape of another page opens as a free end
- **WHEN** a `.ttufx` file of two pages is opened whose connector on the first page is attached to a shape of the second page
- **THEN** the file opens with no error and that end of the connector is free at the point the file holds for it

#### Scenario: An attachment to a kind that cannot be attached opens as a free end
- **WHEN** a `.ttufx` file is opened whose connector has an end attached to an avatar
- **THEN** that end is free at the point the file holds for it, and the avatar is unchanged

#### Scenario: An unknown route opens as elbow
- **WHEN** a `.ttufx` file is opened whose connector holds the route `curved` and two ends attached to two rectangles
- **THEN** the connector is drawn with the elbow route, and a save writes `elbow`

#### Scenario: The route of an opened connector is computed again
- **WHEN** a `.ttufx` file is opened whose elbow connector joins the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300), both 160 by 100, and holds the points (0, 0), (10, 10)
- **THEN** the route of the connector is (260, 150), (330, 150), (330, 350), (400, 350)

#### Scenario: A file without connectors is written as before
- **WHEN** the user saves the same document holding no connector twice at the same time
- **THEN** no shape of `document.json` has a `connector` field and the two files are byte for byte identical

#### Scenario: The heads and the curve are written in the file
- **WHEN** the user gives a connector a filled circle at its start, no head at its end and the curve path, saves, and reads `document.json`
- **THEN** the `connector` field of the connector holds `"startHead": "circle"`, `"endHead": "none"`, `"route": "curve"` and four `points`, its start, its two control points and its end

#### Scenario: A connector with the default heads writes no head field
- **WHEN** the user draws a connector, saves twice at the same time, and reads `document.json`
- **THEN** its `connector` field holds neither `startHead` nor `endHead`, and the two files are byte for byte identical

#### Scenario: An unknown head opens as the default
- **WHEN** a `.ttufx` file is opened whose connector holds the `startHead` `star` and the `endHead` `7`
- **THEN** the file opens with no error, the connector is drawn with no head at its start and an open arrow at its end, and a save writes neither `startHead` nor `endHead` for it

### Requirement: The label of a connector travels in the file

The system SHALL write the label of a connector (see "The label of a connector sits on its line" in `connectors`) in `document.json` with the fields every text of a shape uses: its text in the `text` field of the shape, in the format of `rich-text` (see "The text of a shape travels in the file"), and its text color in `textColor`, written only when it is set (see "The font and the text color of a shape travel in the file"); and its fraction along the route in an optional `labelAt` of the `connector` field (see "A connector travels in the file"), a number between 0 and 1 written only when the connector carries a label and the fraction is not 0.5, its default. A connector that carries no label SHALL write no `text` and no `labelAt`, so that a file with no label is written exactly as before, and the format version SHALL NOT change. On opening, a `labelAt` that is missing or is not a number SHALL be read as 0.5, and a number below 0 or above 1 SHALL be read as 0 or 1; none of this SHALL refuse the file, show an error, add an undo step or mark the document as modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: A label survives a save and an open
- **WHEN** a page holds two rectangles joined by a connector that carries the label "Yes" in Red, slid to the fraction 0.25, and the user saves and opens the file in a new window
- **THEN** the new window draws the label "Yes" in `#bf3a39` at the fraction 0.25 of the route of the connector, with the line cut behind it

#### Scenario: A label is written with its text and its fraction
- **WHEN** the user saves the same document and reads `document.json`
- **THEN** the connector holds the `text` of its label, whose letters are "Yes", the `textColor` `#bf3a39`, and a `connector` field holding `"labelAt": 0.25`

#### Scenario: A label in the middle writes no fraction
- **WHEN** a connector carries the label "Yes" that was never slid, the user saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `labelAt`, and the two files are byte for byte identical

#### Scenario: A connector with no label writes no text
- **WHEN** a connector carries no label and the user saves and reads `document.json`
- **THEN** the connector holds no `text`, no `textColor` and no `labelAt`

#### Scenario: A fraction that cannot be read opens in the middle
- **WHEN** a `.ttufx` file is opened whose connector carries the text "Yes" and the `labelAt` `"half"`, and a second connector carries the text "No" and the `labelAt` 7
- **THEN** the file opens with no error and unmodified, the first label is drawn at the fraction 0.5 of its route and the second at the end of its route, the fraction 1

### Requirement: The frames and the frame ratio travel in the file

The system SHALL write a frame (see `frames`) in `document.json` like any other shape of its page, with the key of its kind (`frame`), its position, its width, its height and its place in the paint order, and its name in an optional `name` field written when the name is not empty; it SHALL write no `text`, no parent, no fill, no angle, no style and no other field for it. The system SHALL write the frame ratio of the document as an optional `frameRatio` member of the settings of `document.json`, the string `"4:3"`, only when the document records 4:3; a document whose ratio is 16:9 SHALL write no `frameRatio`, so that a document without a frame or a ratio is written exactly as before this change. Reading SHALL give the frames and the ratio back as they were written. A file without `frameRatio`, or whose `frameRatio` is not `"4:3"` (the string `"16:9"` included), SHALL open with the ratio 16:9, with no alert, and the next save SHALL write no `frameRatio`. A frame read with no `name`, or with a `name` that is not a string, SHALL open with an empty name. The height of a frame SHALL be read as derived data: a frame SHALL open with the height that its width and the ratio of the document give, whatever height the file wrote, with no undo step and without marking the document modified. The format version SHALL NOT change. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes.

#### Scenario: A frame survives a save and an open
- **WHEN** the user creates a frame, renames it "Intro", moves it, saves and opens the file
- **THEN** the new window shows one frame named "Intro" at the same place with the same size, behind every other shape

#### Scenario: A frame writes its kind, its box and its name only
- **WHEN** the user saves a document that holds a frame named "Intro" and reads `document.json`
- **THEN** the frame holds the kind `frame`, its position, its size and `"name": "Intro"`, and no `text`, parent, fill, angle or style field, and the manifest has the format version 2

#### Scenario: The 4:3 ratio survives a save and an open
- **WHEN** the user applies the frame ratio 4:3, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows "4:3", and a frame created there is 960 by 720

#### Scenario: A 16:9 document writes no ratio
- **WHEN** the user saves a new document that holds a frame and reads `document.json`
- **THEN** the settings of the document hold no `frameRatio` member

#### Scenario: A file without the ratio opens in 16:9
- **WHEN** a `.ttufx` file whose `document.json` holds no `frameRatio` is opened
- **THEN** the Properties dialog shows "16:9" and a frame created there is 1280 by 720

#### Scenario: An unknown ratio reads as 16:9
- **WHEN** a file whose settings hold `"frameRatio": "21:9"` is opened and saved again
- **THEN** the file opens with no alert, the Properties dialog shows "16:9", and the new `document.json` holds no `frameRatio`

#### Scenario: The height of a frame is fitted when the file is opened
- **WHEN** a file written by hand holds a frame 1280 wide and 500 high and no `frameRatio`, and it is opened
- **THEN** the frame is 1280 by 720 with its top left corner where the file put it, the history holds no step, and the document is not modified

#### Scenario: A frame with no name opens unnamed
- **WHEN** a file written by hand holds a frame with no `name` field and it is opened
- **THEN** the frame is drawn with no name and is selected by a click on its line

#### Scenario: Saving frames is repeatable
- **WHEN** the clock is fixed and a document with two frames and the ratio 4:3 is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The order of the slides and the transition travel in the file

The system SHALL write the sequence of the slides (see `presentation`) in `document.json` as an optional top-level member `presentation`, the list of the ids of the frames in the order of the sequence, written when the document holds at least one frame and not written when it holds none, so that a document without a frame is written exactly as before this change. The system SHALL write the transition as an optional `transition` member of the settings of `document.json`, the string `"cut"`, only when the transition is cut; a document whose transition is animated SHALL write no `transition`. Opening the file SHALL give back the same sequence and the same transition. A file without `presentation` SHALL open with the default order of the slides (the pages in their order, then the frames of each page in their paint order). A `presentation` that is not a list of strings SHALL read as absent; from a list, the ids that are not the id of a frame of the document and the repeated ids (after their first place) SHALL be dropped, and the frames that the list does not name SHALL be added at its end in the default order; all with no alert and without refusing the file. A file without `transition`, or whose `transition` is not `"cut"`, SHALL open animated, with no alert, and the next save SHALL write no `transition`. Building or cleaning the order at the open SHALL NOT be an undo step and SHALL NOT mark the document modified. The format version SHALL NOT change. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes, whatever page is current. The `README.md` of the archive SHALL name the `presentation` member.

#### Scenario: Save and open keep the order of the slides
- **WHEN** the user creates the frames "A" and "B" on the first page and "C" on a second page, reorders the slides to "C", "A", "B" in the panel, saves, and a fresh window opens the file
- **THEN** the panel of the new window lists "C", "A", "B"

#### Scenario: The order is written as a list of frame ids
- **WHEN** the user saves a document whose sequence is "C", "A", "B" and reads `document.json`
- **THEN** its top level holds `presentation`, the list of the ids of the frames "C", "A" and "B" in that order, and no page holds a `presentation` member

#### Scenario: A document without a frame writes no presentation
- **WHEN** the user saves a new document that holds no frame and reads `document.json`
- **THEN** it holds no `presentation` member and its settings hold no `transition` member

#### Scenario: A file without the order opens in the default order
- **WHEN** a `.ttufx` file whose `document.json` holds the frames "A" and "B" on its first page and "C" on its second page, and no `presentation`, is opened
- **THEN** the panel lists "A", "B", "C", the history holds no step and the document is not modified

#### Scenario: An order that names unknown ids is cleaned
- **WHEN** a file whose `presentation` lists the id of the frame "B", an id that names no shape, the id of a Crew bar and the id of "B" again, and whose document holds the frames "A" and "B", is opened
- **THEN** the file opens with no alert, the panel lists "B", "A", and the document is not modified

#### Scenario: The cut transition survives a save and an open
- **WHEN** the user chooses "Cut" in the panel, saves, and a fresh window opens the file
- **THEN** the settings of `document.json` hold `"transition": "cut"`, and the panel of the new window has "Cut" checked

#### Scenario: An unknown transition reads as animated
- **WHEN** a file whose settings hold `"transition": "fade"` is opened and saved again
- **THEN** the file opens with no alert, the panel has "Animated" checked, and the new `document.json` holds no `transition`

#### Scenario: Saving the presentation is repeatable
- **WHEN** the clock is fixed and a document with three slides on two pages and the transition cut is saved once with the first page current and once with the second page current
- **THEN** the two files are byte for byte identical

### Requirement: The document colors and their references travel in the file

The system SHALL write the document colors (see `document-properties`) in `document.json` as an optional top-level member `documentColors`: a list of the **filled** slots only, in slot order, each an object with `slot`, its number from 1 to 6, `hex`, its color as `#rrggbb` in lower case, and `name`, written only when the slot has a name. A document whose six slots are empty SHALL write no `documentColors`, so that it is written exactly as before this change. The system SHALL write the references of a shape in an optional `colorRefs` member of the shape, an object whose members are named after the fields they belong to — `textColor`, `iconFill`, `stroke` and `fill` — each holding the number of its slot, written only for the fields that hold a reference; a shape with no reference SHALL write no `colorRefs`. The color fields of the shape (`textColor`, `iconFill`, `stroke`, `fill`) SHALL be written as they are today, holding the hex of the slot: they remain the colors a reader draws, so that a reader that ignores the two new members — an older version of the application — reads and draws the same colors. The format version SHALL NOT change, the members being additive and optional. Reading SHALL give the slots and the references back as they were written. Reading SHALL be lenient, with no alert and without refusing the file: a `documentColors` that is not a list SHALL read as six empty slots; an entry whose `slot` is not a whole number from 1 to 6, or whose `hex` is not `#` and six hexadecimal digits, SHALL be dropped; a hex in upper case SHALL read in lower case; an entry that repeats the slot of an earlier entry SHALL be dropped; a `name` that is not a string SHALL read as no name. A `colorRefs` member that is not an object, a member of it with another name, and a member whose value is not a whole number from 1 to 6 SHALL be ignored. Then, once and in memory, every reference whose slot is empty, whose field holds no color, or whose field holds a hex other than the hex of its slot (without regard to case) SHALL be dropped, the field keeping its color; this SHALL add no undo step and SHALL NOT mark the document modified, and the next save writes what was read and cleaned. A disc color `#ffffff` that references a slot SHALL be kept as written, not read as the default white. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: Save and open keep the slots and the references
- **WHEN** the user fills slot 1 with `#0a7f5c` named "Brand" and slot 4 with `#c0392b`, gives a Post-it the text color `doc-color-1` and a rectangle the stroke `doc-color-4`, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows the two slots with their hex and name, the Post-it and the rectangle are drawn in those colors, and setting slot 1 to `#aa3300` there and pressing Apply draws the Post-it `#aa3300`

#### Scenario: The slots and the references are written in document.json
- **WHEN** the user fills slot 4 with `#c0392b` and slot 1 with `#0a7f5c` named "Brand", gives a Post-it the text color `doc-color-1`, saves, and reads `document.json`
- **THEN** its top level holds `documentColors` with the two entries `{"slot": 1, "hex": "#0a7f5c", "name": "Brand"}` and `{"slot": 4, "hex": "#c0392b"}` in that order, and the Post-it holds `"textColor": "#0a7f5c"` and `"colorRefs": {"textColor": 1}`

#### Scenario: A document with no document color writes no field
- **WHEN** the user draws a rectangle, gives it the Red stroke, saves, and reads `document.json`
- **THEN** the document holds no `documentColors` member and the rectangle holds no `colorRefs` member

#### Scenario: An older file opens with empty slots
- **WHEN** a `.ttufx` file whose `document.json` holds no `documentColors` and no `colorRefs` is opened and the user presses the Properties button of the new window
- **THEN** the six slots are empty, no picker shows a Document colors row, and saving again writes no `documentColors`

#### Scenario: A reader that ignores the new fields draws the same colors
- **WHEN** the codec reads a file written by this version whose Post-it references slot 1 for its text color `#0a7f5c` and whose connector references slot 4 for its stroke `#c0392b`, with the `documentColors` and `colorRefs` members removed from `document.json` as a reader that does not know them ignores them
- **THEN** the document opens with no error, the Post-it holds the text color `#0a7f5c` and the connector the stroke `#c0392b`, and no shape holds a reference

#### Scenario: Unreadable document colors are dropped
- **WHEN** a file whose `documentColors` holds an entry of slot 7, an entry of slot 2 with the hex `blue`, an entry of slot 3 with the hex `#ABCDEF` and a second entry of slot 3, and a Post-it with `"colorRefs": {"textColor": 9}`, is opened, and the user presses the Properties button
- **THEN** the file opens with no alert, slot 3 holds `#abcdef` from the first entry of slot 3, the five other slots are empty, the Post-it holds no reference, and the document is not modified

#### Scenario: A reference that does not match its slot is dropped on open
- **WHEN** a file whose slot 2 holds `#336699` holds a Post-it with the text color `#aa3300` and `"colorRefs": {"textColor": 2}`, and a rectangle with `"colorRefs": {"stroke": 5}` and slot 5 empty, is opened and saved again
- **THEN** the Post-it is drawn `#aa3300`, the history holds no step, the document is not modified after the open, and the saved `document.json` holds no `colorRefs` for either shape

#### Scenario: Saving document colors is repeatable
- **WHEN** the clock is fixed and a document with two filled slots and three referencing shapes is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The background color of a page travels in the file

The system SHALL write the background color of a page (see "Each page has a background color" in `pages`) in `document.json` as an optional member `background` of that page, its color as `#rrggbb` in lower case, written only when the page does not have the default background; and the reference of a background to a document color (see "A background chosen among the document colors follows its slot" in `pages`) as an optional member `backgroundRef` of the page, the number of its slot from 1 to 6, written only when the background holds one. A page with the default background SHALL write neither member, so that a document whose pages all have the default background is written exactly as before this change. The members SHALL be written in the page and never at the top level of `document.json`. The `background` member SHALL hold the color a reader draws, so that a reader that ignores `backgroundRef` draws the same color. The format version SHALL NOT change, the members being additive and optional (see "Content of the file"). Opening the file SHALL give every page back its background color and its reference. Reading SHALL be lenient, with no alert and without refusing the file: a `background` that is not a string of `#` and six hexadecimal digits SHALL read as the default; a hex in upper case SHALL read in lower case; a `background` equal to `#f2f2f2` with no valid reference SHALL read as the default; a `backgroundRef` that is not a whole number from 1 to 6 SHALL be ignored. Then, once and in memory, a reference whose slot is empty, whose page has the default background, or whose page holds a color other than the hex of its slot (without regard to case) SHALL be dropped, the page keeping its color; this SHALL add no undo step and SHALL NOT mark the document modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: Save and open keep the backgrounds of the pages
- **WHEN** the user gives the first page the background "Light red", creates a second page, gives it the background of slot 2, which holds `#336699`, creates a third page and gives it Default, saves, and a fresh window opens the file
- **THEN** the new window shows the first page on `#ffe2df`; switching to the second page shows it on `#336699`, the swatch of slot 2 being pressed in its background dialog; and the third page is drawn on `#f2f2f2`

#### Scenario: The background is written in the page
- **WHEN** the user gives the first page the background `#d6edfe` with the hex field and gives a second page the background of slot 2, which holds `#336699`, saves, and reads `document.json`
- **THEN** the first page holds `"background": "#d6edfe"` and no `backgroundRef`, the second page holds `"background": "#336699"` and `"backgroundRef": 2`, and the top level holds no `background`

#### Scenario: The default background writes nothing
- **WHEN** the user gives a page the background `#d6edfe`, then gives it Default, saves, and reads `document.json`
- **THEN** no page holds a `background` or a `backgroundRef` member

#### Scenario: An older file opens with the default background
- **WHEN** a `.ttufx` file whose pages hold no `background` and no `backgroundRef` is opened
- **THEN** every page of the new window is drawn on `#f2f2f2`, the document is not modified, and saving again writes no `background`

#### Scenario: Unreadable backgrounds read as the default
- **WHEN** a file whose first page holds `"background": "blue"`, whose second page holds `"background": 5`, whose third page holds `"background": "#D6EDFE"` and `"backgroundRef": 9`, and whose fourth page holds `"background": "#f2f2f2"`, is opened
- **THEN** the file opens with no alert, the first, second and fourth pages are drawn on `#f2f2f2`, the third on `#d6edfe` with no reference, and the document is not modified

#### Scenario: A background reference that does not match its slot is dropped on open
- **WHEN** a file whose slot 2 holds `#336699` holds a page with `"background": "#aa3300"` and `"backgroundRef": 2`, and a page with `"background": "#d6edfe"` and `"backgroundRef": 5` while slot 5 is empty, is opened and saved again
- **THEN** the pages are drawn on `#aa3300` and `#d6edfe`, the history holds no step, the document is not modified after the open, and the saved `document.json` holds no `backgroundRef`

#### Scenario: A background that references a grey slot is kept
- **WHEN** slot 1 holds `#f2f2f2`, the user gives the current page the background of slot 1, saves, and a fresh window opens the file
- **THEN** the saved page holds `"background": "#f2f2f2"` and `"backgroundRef": 1`, and the opened page keeps its reference: its background dialog shows the swatch of slot 1 pressed

#### Scenario: Saving backgrounds is repeatable
- **WHEN** the clock is fixed and a document of three pages with three different backgrounds, one referencing a slot, is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The text size of an element travels in the file

The system SHALL write the imposed text size of an element (see `text-style`) in `document.json`, in an optional `fontSize` field of its shape that holds the size as a whole number of document units, and SHALL write it only when the element holds one: an element with no size SHALL be written with no `fontSize` field, so that a document with no size is written exactly as before this change and the format version stays 1. On reading, a number SHALL be rounded to a whole number and brought back within 6 and 200, and a value that is not a number SHALL be read as no size, without refusing the file; a file written before this change SHALL open with no size on any element, drawn as before. The field SHALL NOT change the kind, the position, the size, the text, the font, the text color or any other field of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a size.

#### Scenario: A text size survives a save and an open
- **WHEN** a Post-it has the size 24, a Governance Crew the size 30 and an avatar the size 12, and the user saves the document and opens the file
- **THEN** the opened Post-it, Crew and avatar hold the sizes 24, 30 and 12 and are drawn at them

#### Scenario: An element with no size writes no field
- **WHEN** the user saves a document whose Post-it holds no size
- **THEN** the shape of the Post-it in `document.json` has no `fontSize` field

#### Scenario: Auto removes the size field
- **WHEN** a Post-it has the size 24, the user presses Auto, saves and reads `document.json`
- **THEN** the shape of the Post-it has no `fontSize` field

#### Scenario: A size out of the bounds is brought back on open
- **WHEN** a `.ttufx` file whose Post-it holds `"fontSize": 500`, whose Turf holds `"fontSize": 2` and whose Crew holds `"fontSize": 12.4` is opened
- **THEN** the Post-it holds the size 200, the Turf the size 6 and the Crew the size 12

#### Scenario: A size that is not a number is read as none
- **WHEN** a `.ttufx` file whose Post-it holds `"fontSize": "big"` is opened
- **THEN** the document opens, and the Post-it holds no size and is fitted as before

#### Scenario: An older file opens with no size
- **WHEN** a `.ttufx` file written before this change, holding a Post-it, a Crew and a free text, is opened
- **THEN** no element holds a size and every text is drawn at the size it had before

#### Scenario: Saving a text size is repeatable
- **WHEN** a document whose Post-it has the size 24 is saved twice at the same time
- **THEN** the two files are byte for byte the same

### Requirement: The text sizes of the document travel in the file

The system SHALL write the text sizes of the document (see "The document gives a text size to each family of elements" in `text-style`) in `document.json`, with the other settings of the document, in an optional `textSizes` member of `settings`: an object holding one member per family to which the document gives a size, named `avatarName`, `markerName`, `baseTitle`, `crewTitle`, `forumTitle`, `postIt`, `freeText`, `shapeLabel`, `connectorLabel`, `frameName` or `legend`, whose value is the size as a whole number, the members always in that order. A document that gives no family a size SHALL be written with no `textSizes` member, so that it is written exactly as before this change and the format version stays 1. On reading, a number SHALL be rounded to a whole number and brought back within 6 and 200, a value that is not a number SHALL be read as no size, a member that names no family SHALL be ignored, and a `textSizes` that is not an object SHALL be read as no size, all without refusing the file; a file written before this change SHALL open with no text size, drawn as before. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: The text sizes survive a save and an open
- **WHEN** the user sets the avatar names size to 12, the Post-its size to 30 and the frame names size to 16, saves, and opens the file
- **THEN** the Properties dialog of the opened window shows 12, 30 and 16 in those rows and empty fields in the eight others, and an avatar name of the opened document is drawn at 12

#### Scenario: A document without text sizes writes no member
- **WHEN** the user saves a new document
- **THEN** the settings of `document.json` hold no `textSizes` member

#### Scenario: Only the families with a size are written
- **WHEN** the user sets the legend size to 10 and the avatar names size to 12, saves and reads `document.json`
- **THEN** `settings.textSizes` is `{"avatarName":12,"legend":10}`

#### Scenario: An older file opens with empty text sizes
- **WHEN** a `.ttufx` file written before this change, holding a Post-it, a Crew and an avatar, is opened, and the user presses the Properties button of the new window
- **THEN** every field of the Text sizes section is empty and every text is drawn at the size it had before

#### Scenario: Text sizes out of the bounds are brought back on open
- **WHEN** a `.ttufx` file whose `settings.textSizes` holds `"postIt": 500`, `"crewTitle": 2`, `"forumTitle": 12.6`, `"legend": "big"` and `"unknown": 20` is opened
- **THEN** the document gives the Post-its 200, the Crew titles 6 and the Forum titles 13, the legend no size, and the file opens with no error

#### Scenario: Saving text sizes is repeatable
- **WHEN** a document gives the avatar names 12 and the Post-its 30, and it is saved twice at the same fixed time
- **THEN** the two files are the same bytes

### Requirement: Ids of an older file are kept

The system SHALL open a file whose ids have the plain form (`<kind>-<n>`, `group-<n>`, `page-<n>`) or any other form with every id unchanged, and SHALL issue the ids of the shapes, groups and pages created after opening in the form of the author seed of the session (see "New ids carry the author seed of the session" in `board-core`), from the saved counter. Saving and opening again SHALL keep every id, of either form, and the counter. The author seed SHALL NOT be written in the file, and the format version and the fields of `document.json` SHALL NOT change.

#### Scenario: An older file opens with its ids
- **WHEN** a file holding a Base `base-1`, a group `group-2` and a page `page-3`, written before this change, is opened
- **THEN** the opened document holds `base-1`, `group-2` and `page-3` with their contents

#### Scenario: A new shape in an older file takes the seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** a file holding `base-1` with a counter at 5 is opened and the user creates a Base in the new window
- **THEN** the new Base has the id `base-ab-5` and `base-1` is unchanged

#### Scenario: Both forms survive a save and an open
- **WHEN** a document holding `base-1` and `base-ab-5` is saved and the file is opened again
- **THEN** the opened document holds `base-1` and `base-ab-5`, the same counter, and no author seed in the file

### Requirement: The lock of an element travels in the file

The system SHALL write the lock of an element (see `shape-lock`) in `document.json`, in an optional `locked` field of its shape holding `true`, and SHALL write it only when the element is locked: an unlocked element SHALL be written with no `locked` field, so that a document with no locked element is written exactly as before this change and the format version does not change. On reading, `true` SHALL read as locked, and an absent field, `false` or a value that is not a boolean SHALL read as unlocked, without refusing the file; a file written before this change SHALL open with every element unlocked. The field SHALL NOT change any other field of the shape. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a lock.

#### Scenario: A lock survives a save and an open
- **WHEN** a Post-it, a connector and a frame are locked, a free text is not, and the user saves the document and opens the file
- **THEN** the opened Post-it, connector and frame are locked and show a padlock, and the free text is unlocked

#### Scenario: An unlocked element writes no lock field
- **WHEN** the user saves a document whose Post-it is unlocked
- **THEN** the shape of the Post-it in `document.json` has no `locked` field

#### Scenario: An older file opens unlocked
- **WHEN** a `.ttufx` file written before this change, holding a Base, a Post-it and a connector, is opened
- **THEN** no element is locked and the user can drag the Post-it

#### Scenario: A lock that is not a boolean reads as unlocked
- **WHEN** a `.ttufx` file whose Post-it holds `"locked": "yes"` is opened
- **THEN** the document opens and the Post-it is unlocked

### Requirement: Saving an online board is reserved to its owners

On a page joined to an online board as an owner, Save (button and shortcut) SHALL download the current document as a `.ttufx` file with every image it shows, named after its title, and SHALL wait for the images still being fetched, at most 10 seconds; an image still missing then SHALL refuse the save with the alert "Images are still loading. Try again in a moment." and give no file. On a page joined with a guest link or a reader link, the Save and Save As buttons SHALL be disabled and the Save shortcut SHALL give no file, while still keeping the browser from showing its own dialog. Saving SHALL NOT be an undo step, as everywhere.

#### Scenario: An owner saves an online board with its images
- **GIVEN** a signed-in owner on its online board titled "Plan" holding a locked Post-it and an image
- **WHEN** the owner presses Save
- **THEN** the browser receives `Plan.ttufx`, whose `document.json` holds the locked Post-it and whose archive holds the image, and Cmd/Ctrl+Z then undoes the gesture before the save

#### Scenario: Save waits for an image still loading
- **GIVEN** a signed-in owner opening its online board holding an image whose download is held back for 2 seconds
- **WHEN** the owner presses Save at once
- **THEN** the browser receives the file after the image arrived, and its archive holds the image

#### Scenario: A guest of a link cannot save the board
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Save shortcut
- **THEN** the Save and Save As buttons of the guest page are disabled, no file is downloaded and the browser shows no dialog

#### Scenario: A reader of a link cannot save the board
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who opened its reader link
- **WHEN** the reader page shows the Post-it and its user presses the Save shortcut
- **THEN** the Save and Save As buttons of the reader page are disabled and no file is downloaded

### Requirement: The edited path of a connector travels in the file

The system SHALL write the manual path of a curve connector (see "An edited curve is the line of the connector everywhere" in `connectors`) as an optional `path` in its `connector` field, and `points` as its whole route. A connector with no manual path SHALL write no `path`, and the format version SHALL NOT change. A `path` that cannot be read, or on a connector that is not a curve, SHALL be dropped on opening, silently and with no step.

#### Scenario: An edited curve is written with its path
- **WHEN** the user inserts a knot at (320, 230) in the curve from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (380, 260), both 160 by 100, saves and reads `document.json`
- **THEN** the `connector` field holds `"route": "curve"`, a `path` whose `start` is `[50, 0]`, whose `end` is `[-50, 0]` and whose `knots` hold one knot `{"x": 320, "y": 230, "in": [-5, -40], "out": [5, 40]}`, and the seven `points` of its route

#### Scenario: An edited curve survives a save and an open
- **WHEN** the user saves that document and opens it in a new window
- **THEN** the new window draws the connector through the route (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310), still attached to the two rectangles, and selecting it shows the knot at (320, 230)

#### Scenario: A curve with no path writes no path
- **WHEN** the user draws a curve connector, saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `path`, and the two files are byte for byte identical

#### Scenario: A path that cannot be read opens as the automatic curve
- **WHEN** a `.ttufx` file is opened whose curve connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (380, 260) holds the `path` `{"start": [50, 0], "end": "left", "knots": 7}`
- **THEN** the file opens with no error, the route is (260, 150), (360, 150), (280, 310), (380, 310), the history holds no step, and the document is not marked as modified

#### Scenario: A path on a straight connector is dropped
- **WHEN** a `.ttufx` file is opened whose straight connector holds a `path`, and the user saves it
- **THEN** the connector is drawn as one segment and the saved `connector` field holds no `path`

### Requirement: The edited right-angle route of a connector travels in the file

The system SHALL write the manual route of a right-angle connector (see "An edited right-angle route is the line of the connector everywhere" in `connectors`) as an optional `waypoints` in its `connector` field, the list of its interior points as `[x, y]` pairs in document coordinates, and `points` as its whole route. A connector with no manual route SHALL write no `waypoints`, and the format version SHALL NOT change. The reading of a connector SHALL drop `waypoints` that cannot be read, that are empty, or two consecutive of which lie on neither one horizontal nor one vertical line (within one millionth of a document unit), and the server of an online board SHALL read the patches with that same reading; on opening, `waypoints` held by a connector whose route is not `elbow` SHALL be dropped too. Each drop SHALL be silent and add no step; the point next to each end SHALL slide to stay in line with it, as when its shape moves.

#### Scenario: An edited right-angle route is written with its waypoints
- **WHEN** the user Alt-clicks (330, 250) on the selected right-angle connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300), both 160 by 100, saves and reads `document.json`
- **THEN** the `connector` field holds `"route": "elbow"`, the `waypoints` `[[330, 150], [330, 250], [330, 350]]`, and the five `points` of its route

#### Scenario: An edited right-angle route survives a save and an open
- **WHEN** the user saves that document and opens it in a new window
- **THEN** the new window draws the connector through the route (260, 150), (330, 150), (330, 250), (330, 350), (400, 350), still attached to the two rectangles, and selecting it shows a point handle at (330, 250)

#### Scenario: A right-angle connector with no manual route writes no waypoints
- **WHEN** the user draws a right-angle connector, saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `waypoints`, and the two files are byte for byte identical

#### Scenario: Waypoints that cannot be read open as the automatic route
- **WHEN** a `.ttufx` file is opened whose right-angle connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300) holds the `waypoints` `"left"`
- **THEN** the file opens with no error, the route is (260, 150), (330, 150), (330, 350), (400, 350), the history holds no step, and the document is not marked as modified

#### Scenario: Waypoints that are not orthogonal are dropped on opening
- **WHEN** a `.ttufx` file is opened whose same right-angle connector holds the `waypoints` `[[330, 150], [360, 350]]`
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350), the history holds no step, and the document is not marked as modified

#### Scenario: Waypoints on a curve connector are dropped
- **WHEN** a `.ttufx` file is opened whose curve connector holds `waypoints`, and the user saves it
- **THEN** the connector is drawn as its curve and the saved `connector` field holds no `waypoints`

### Requirement: The tool set of a page travels in the file

The system SHALL write the tool set of a page (see "Each page has a tool set of four families in two columns" in `pages`) in `document.json` as an optional member `hiddenTools` of that page, an object with an optional member `owner` and an optional member `participants`, each a list of the names of the families hidden in that column — `unfix`, `common`, `diagram`, `presentation` — in that order, each name at most once. A column that hides no family SHALL NOT be written, and a page that hides no family in either column SHALL write no `hiddenTools` member, so that a document whose pages offer every family is written exactly as before this change. The member SHALL be written in the page and never at the top level of `document.json`. The format version SHALL NOT change, the member being additive and optional (see "Content of the file"). Opening the file SHALL give every page back both columns of its tool set. Reading SHALL be lenient, with no alert and without refusing the file: a `hiddenTools` that is not an object, and a column that is not a list, SHALL read as hiding nothing; a name that is not one of the four, or not a string, SHALL be ignored; a name given twice SHALL count once. A page that holds no `hiddenTools` SHALL offer every family in both columns. Opening SHALL add no undo step and SHALL NOT mark the document modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes. A build from before this change, which does not know the member, opens such a file with every family shown on every page and drops the tool sets at its next save: a documented loss of a visibility preference, never of an element, accepted with no format version change as for the other optional members.

#### Scenario: Save and open keep the tool sets of the pages
- **WHEN** the user hides the Diagram family in the Owner column of the first page and the unFIX and Common families in the Participants column of a second page, saves, and a fresh window opens the file
- **THEN** the new window shows the first page with no Shapes group in the palette, its Tools dialog showing the Diagram switch of the Owner column off and the seven others on, and the Tools dialog of the second page shows the unFIX and Common switches of the Participants column off and the six others on

#### Scenario: The tool set is written in the page
- **WHEN** the user hides the Presentation and Diagram families in the Owner column of the first page and the Common family in its Participants column, saves, and reads `document.json`
- **THEN** the first page holds `"hiddenTools": {"owner": ["diagram", "presentation"], "participants": ["common"]}`, and the top level holds no `hiddenTools`

#### Scenario: A page that offers every family writes nothing
- **WHEN** the user hides the Diagram family in the Owner column of a page, shows it again, saves, and reads `document.json`
- **THEN** no page holds a `hiddenTools` member

#### Scenario: An older file opens with every family
- **WHEN** a `.ttufx` file whose pages hold no `hiddenTools` is opened
- **THEN** the palette of the new window shows its seven groups and three buttons on every page, the document is not modified, and saving again writes no `hiddenTools`

#### Scenario: An unreadable tool set reads leniently
- **WHEN** a file whose first page holds `"hiddenTools": "all"`, whose second page holds `"hiddenTools": {"owner": ["diagram", "laser", 3, "diagram"], "participants": "unfix"}`, is opened
- **THEN** the file opens with no alert, the first page offers every family in both columns, the second page hides the Diagram family only in its Owner column and nothing in its Participants column, and the document is not modified

#### Scenario: Saving tool sets is repeatable
- **WHEN** the clock is fixed and a document of two pages with two different tool sets is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: A page template is a one-page document file

A page template SHALL be a `.ttufx` file of this format, read with the rules of "Files that are refused" within given limits on its entries and its unpacked bytes, whose document holds exactly one page. Reading a template SHALL refuse a file of more than one page with a reason of its own, distinct from an invalid or too new file. A template adds no field: the format version does not change, and a template opens as any document.

#### Scenario: A one-page file reads as a template
- **GIVEN** a `.ttufx` file saved from a document of one page holding a Base and an image
- **WHEN** it is read as a template
- **THEN** it is accepted, with its one page, its two shapes and its image asset, equal to what reading it as a document gives

#### Scenario: A file of two pages is not a template
- **GIVEN** a valid `.ttufx` file of two pages
- **WHEN** it is read as a template
- **THEN** it is refused as not one page, and the same file still opens as a document of two pages

#### Scenario: A version 1 file reads as a one-page template
- **GIVEN** a valid `.ttufx` file of format version 1 holding a Post-it
- **WHEN** it is read as a template
- **THEN** it is accepted as one page named `Page 1` holding the Post-it

#### Scenario: A template is refused like a document
- **GIVEN** a file that is not a ZIP archive, then a file whose manifest has a format version above the one known, then a one-page file whose declared image is missing from the archive
- **WHEN** each is read as a template
- **THEN** they are refused as invalid, too new and invalid, exactly as when they are opened as documents

#### Scenario: A template over the limits is refused
- **GIVEN** a valid one-page file whose entries unpack to more bytes than the limit given to the reading, then one with more entries than the limit
- **WHEN** each is read as a template with those limits
- **THEN** each is refused as too large, before its document is read

### Requirement: A page exported as a template is a self-contained one-page file

A page exported as a template SHALL be a page template file (requirement "A page template is a one-page document file") holding one page: the name, background, tool set, shapes, groups and connectors of the source page at their places, and only the images they show. Frames, the slide sequence, document colours and text-size settings SHALL be left out; colours and text sizes that followed the document SHALL be written out as drawn, so the file looks the same in any document.

#### Scenario: The exported file holds the page and the images it shows
- **GIVEN** a signed-in owner's online board whose page "Crews" holds a Base, a group of two Post-its, a connector between them and an image, and whose other page "Other" holds a second image
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** its `document.json` holds one page named "Crews" with the Base, the two Post-its in their group, the connector attached to both and the image, each at the place it had, and its archive holds the first image and not the second

#### Scenario: Frames are left out and the rest keeps its place
- **GIVEN** a page "Crews" holding a frame "Intro" around a Post-it, and a Base outside the frame, with the sequence of slides "Intro"
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** the page holds the Post-it and the Base at the places they had, no frame, and the document holds no slide sequence

#### Scenario: Document colours and text sizes are written out
- **GIVEN** a document whose colour slot 2 is `#123456` and whose Post-it text size is 24, and a page "Crews" holding a Post-it whose fill follows slot 2 and whose text follows the document size, and a page background following slot 2
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** the Post-it has the fill `#123456` and the text size 24 with no reference to a slot, the page has the background `#123456` with no reference, and the document holds no document colours and no text sizes

#### Scenario: The tool set travels with the page
- **GIVEN** a page "Crews" that hides the Diagram family in its Owner column
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** its page hides the Diagram family in its Owner column and nothing else

#### Scenario: An exported template keeps its look in another document
- **GIVEN** a template exported from a page holding a Post-it whose fill followed slot 2 `#123456` and whose text followed the document size 24
- **WHEN** the template's file is opened as a document of the application whose colour slot 2 is then set to `#ff0000` and Post-it text size to 12 in Properties
- **THEN** the Post-it keeps the fill `#123456` and the text size 24

### Requirement: A board file made from a template holds the template's page alone

A board file made from a page template (for New board from template, spec `documents-page`) SHALL be a page template file (requirement "A page exported as a template is a self-contained one-page file") of the template's one page, with no frame and no slide sequence, the look written out as drawn, only the images its shapes show, and an empty title. Reading a file that is not a page template SHALL be refused as when it is read as a template.

#### Scenario: A template with a frame gives a board file without it
- **GIVEN** a page template file titled "Team start" whose page "Teams" holds a frame "Intro" around a Post-it, a Base outside it and an image, with the sequence of slides "Intro"
- **WHEN** a board file is made from it
- **THEN** the file reads as a document of one page "Teams" holding the Post-it, the Base and the image at their places, no frame, no slide sequence, the image asset in its archive, and an empty title

#### Scenario: A file of two pages makes no board file
- **GIVEN** a valid `.ttufx` file of two pages
- **WHEN** a board file is made from it
- **THEN** it is refused as not one page
