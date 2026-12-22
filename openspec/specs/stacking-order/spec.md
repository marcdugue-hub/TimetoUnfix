# stacking-order Specification

## Purpose
Lets the user reorder everything that is not an unFIX element — Post-its, free texts, images, cards, the legend — in one free stack drawn above the unFIX elements, with four commands, their shortcuts and a context menu, while the unFIX elements keep the layering by type of the visual norm (L, `unfix/02-lire-le-schema.md`).

## Requirements

### Requirement: The free elements form one stack above every unFIX element

The system SHALL divide the shapes of a page in three zones. The **frames** (see `frames`), whose kind has the rank 10, SHALL be drawn behind every other shape, among themselves in the order of their creation, and SHALL NOT be reordered by the user: the four commands of this capability, their shortcuts and the context menu SHALL leave them in place, and a selection that holds only frames has no free element. The **unFIX elements** are the shapes whose kind has a layer rank from 20 to 80 (see `unfix-shapes`): the Bases, the Bases drawn as markers, the Forums, the Turfs, the Crews, the avatars, the Investment Horizon stars, the lifecycle badges and the teaming options. They SHALL keep the layering by type of the norm (L, `unfix/02-lire-le-schema.md`) and SHALL NOT be reordered by the user. The **free elements** are the shapes whose kind has the rank of the free stack, 100: the Post-its, the free texts, the images, the cards, the legend, the free shapes of `shapes` (the ovals, the rectangles, the diamonds and the triangles) and the connectors of `connectors`. Every free element SHALL be drawn in front of every unFIX element, whatever the order in which they were created, and the free elements SHALL be drawn among themselves in the order the document holds, which the user changes with the commands of this capability and with nothing else. A created free element SHALL go on top of the free stack, a created unFIX element SHALL go below every free element and above every frame, and a created frame SHALL go after the frames and before every other shape (see `shape-lifecycle`). The hit test SHALL follow the drawing: a click where two free elements overlap selects the one drawn in front. Whether a shape is a free element SHALL be read from the rank of its definition and from its mode, never from the name of its kind (see `shape-definitions`).

#### Scenario: The free kinds are drawn above every unFIX element
- **WHEN** the user creates a Post-it, a free text, a legend, imports an image and adds a card, then creates a Base, a Value Stream Crew, an avatar and a Maintenance star over them
- **THEN** in the drawing every one of the five free elements comes after every one of the four unFIX shapes, and a click on a part of the Post-it that overlaps the Crew and no other free element selects the Post-it

#### Scenario: A new free element goes on top of the free stack whatever its kind
- **WHEN** the user creates a free text, then a Post-it, then imports an image, all three overlapping
- **THEN** the paint order of the free elements is the free text, the Post-it, the image, and a click on the part where the three overlap selects the image

#### Scenario: A free element stays above unFIX elements created later
- **WHEN** a document holds a Post-it and the user creates a Platform Crew over it
- **THEN** the Crew is before the Post-it in the paint order, and a click where they overlap selects the Post-it

#### Scenario: A free shape shares the free stack
- **WHEN** the user draws a rectangle, then creates a Post-it over it, then selects the rectangle and presses `]`
- **THEN** the rectangle is after the Post-it in the paint order, and both are after every unFIX element of the page

#### Scenario: A connector shares the free stack
- **WHEN** a page holds two Crew bars joined by a connector and a Post-it that the connector crosses, created after it, and the user creates a third Crew bar over the line of the connector
- **THEN** the connector is after the three Crew bars and before the Post-it in the paint order, and a click on the line where it crosses the third Crew bar, away from the Post-it, selects the connector

#### Scenario: A frame stays behind every unFIX element
- **WHEN** a page holds a Base, a Crew bar and a Post-it, and the user creates a frame around them
- **THEN** the frame is the first shape of the paint order, and a Crew bar created next comes after the frame

#### Scenario: The stacking commands leave a frame in place
- **WHEN** a frame lies under a Post-it, the user selects the frame by its border and presses `]`, Alt+], Alt+[ and `[`
- **THEN** the paint order has not changed and the history holds no new step

### Requirement: Bring to front and send to back move the selection to an end of the free stack

The system SHALL offer two commands on the free elements of the selection. **Bring to front** SHALL make them the topmost free elements, in front of every other free element; **send to back** SHALL make them the bottommost free elements, behind every other free element and still in front of every unFIX element. Both SHALL keep the relative order of the selected free elements and the relative order of the free elements that are not selected, and SHALL move no unFIX element. A command whose selected free elements are already at that end, in any relative order, SHALL change nothing.

#### Scenario: Bring to front puts the selected free elements on top
- **WHEN** the free stack holds four overlapping Post-its A, B, C and D in that order and the user selects A and C and brings them to the front
- **THEN** the order of the free stack is B, D, A, C

#### Scenario: Send to back puts the selected free elements at the bottom of the free stack
- **WHEN** a page holds a Crew bar and four overlapping Post-its A, B, C and D in that order, and the user selects B and D and sends them to the back
- **THEN** the paint order is the Crew bar, B, D, A, C

#### Scenario: Bring to front on the topmost free element changes nothing
- **WHEN** the user selects the last free element of the paint order and brings it to the front
- **THEN** the paint order has not changed and the history holds no new step

### Requirement: Bring forward and send backward pass the next overlapping free element

The system SHALL offer two step commands on the free elements of the selection. Two shapes **overlap** when their outlines as drawn, with the rotation of a Post-it or a free text, share an area; shapes that only touch do not overlap. **Bring forward** SHALL take the selected free elements from the topmost to the bottommost and, for each, look up the stack, from the element up to the next selected free element above it (not included) or to the top of the stack, for the nearest free element that is not selected and overlaps it; when there is one, the element SHALL move to just above it, and when there is none, the element SHALL stay where it is. **Send backward** SHALL do the same downward: the selected free elements from the bottommost to the topmost, each looking down to the next selected free element below it (not included) or to the bottom of the free stack for the nearest free element that is not selected and overlaps it, and moving to just below it. An element SHALL never pass a selected element and SHALL never go below an unFIX element, so that the relative order of the selected free elements is kept and every free element stays in front of every unFIX element.

#### Scenario: Bring forward passes the next free element that overlaps
- **WHEN** the free stack holds A, B and C in that order, B does not overlap A and C overlaps A, and the user selects A and brings it forward
- **THEN** the order of the free stack is B, C, A

#### Scenario: Bring forward with nothing overlapping above changes nothing
- **WHEN** the free stack holds A and B in that order, they do not overlap, and the user selects A and brings it forward
- **THEN** the order has not changed and the history holds no new step

#### Scenario: Send backward passes the next free element that overlaps
- **WHEN** the free stack holds A, B and C in that order, B does not overlap C and A overlaps C, and the user selects C and sends it backward
- **THEN** the order of the free stack is C, A, B

#### Scenario: Send backward never goes below an unFIX element
- **WHEN** a page holds a Crew bar and a Post-it A over it, then a Post-it B that overlaps A, and the user selects A and sends it backward
- **THEN** A is still after the Crew bar in the paint order, the order has not changed, and the history holds no new step

#### Scenario: Bring forward keeps the order of a multi-selection
- **WHEN** the free stack holds A, B, C and D in that order, C overlaps both A and B, D overlaps neither, and the user selects A and B and brings them forward
- **THEN** the order of the free stack is C, A, B, D

#### Scenario: Send backward keeps the order of a multi-selection
- **WHEN** the free stack holds A, B, C and D in that order, B overlaps both C and D, A overlaps neither, and the user selects C and D and sends them backward
- **THEN** the order of the free stack is A, C, D, B

#### Scenario: A rotated Post-it overlaps by its drawn outline
- **WHEN** a Post-it A is turned by 45 degrees so that its drawn corner covers a free text B above it whose box does not reach the unturned box of A, and the user selects A and brings it forward
- **THEN** A is after B in the paint order

### Requirement: The commands act on the free elements of the selection only

The system SHALL apply each of the four commands to the free elements of the selection only: the free elements selected directly and the free elements of a selected group. The unFIX elements of the selection SHALL keep their place, and a selection with no free element, or no selection, SHALL make each command change nothing. The commands SHALL keep the selection as it is, act on the current page only, and do nothing while a gesture runs (a drag, a resize, a rotation, a rectangle or a lasso) or while a text is open for editing.

#### Scenario: A mixed selection reorders its free elements only
- **WHEN** a page holds a Value Stream Crew, a Platform Crew, a Post-it A and a Post-it B, the user selects the Value Stream Crew and B and sends them to the back
- **THEN** the paint order is the Value Stream Crew, the Platform Crew, B, A, and both shapes are still selected

#### Scenario: An unFIX element cannot be reordered
- **WHEN** the user selects only a Crew bar that lies under another Crew bar and presses `]`, Alt+], Alt+[ and `[`
- **THEN** the paint order has not changed and the history holds no new step

#### Scenario: A selected group reorders its free elements
- **WHEN** a group holds a Post-it and a Crew bar, a free text lies over the Post-it, and the user selects the group and brings it to the front
- **THEN** the Post-it is after the free text in the paint order and the Crew bar has kept its place

### Requirement: The four commands have keyboard shortcuts

The system SHALL run **bring to front** when the user presses the key that types `]` and **send to back** when the user presses the key that types `[`, whatever Shift, Alt or AltGr key the keyboard layout needs to type that character, so that a layout which types a bracket with a modifier (the French layouts) reaches the two commands. The system SHALL run **bring forward** when the user presses Alt with the physical key `BracketRight` and **send backward** when the user presses Alt with the physical key `BracketLeft`, whatever character that key types on the layout (on macOS, Alt and `]` types `‘`); this check SHALL come before the two commands above, so that Alt and the key that types `]` on a US layout brings forward. None of the four SHALL run while the accelerator key is held (Cmd on macOS, Ctrl without Alt on another system, since Ctrl and Alt together are AltGr there). While a text is open for editing, the keys SHALL type their character into the text and run no command, and while a dialog is open they SHALL do nothing on the board.

#### Scenario: The right bracket brings to front
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is after the image in the paint order

#### Scenario: The left bracket sends to back
- **WHEN** an image lies over a Post-it that it overlaps, the user selects the image and presses `[`
- **THEN** the image is before the Post-it in the paint order

#### Scenario: Alt and the right bracket bring forward
- **WHEN** the free stack holds three overlapping Post-its A, B and C in that order, the user selects A and presses Alt+]
- **THEN** the order of the free stack is B, A, C

#### Scenario: Alt and the left bracket send backward
- **WHEN** the free stack holds three overlapping Post-its A, B and C in that order, the user selects C and presses Alt+[
- **THEN** the order of the free stack is A, C, B

#### Scenario: A bracket typed with modifiers on another layout reaches its command
- **WHEN** a Post-it lies over an image that it overlaps, the Post-it is selected, and the board receives a key press that types `[` on the physical key `Digit5` with Alt and Shift held, as the French layout of macOS types it
- **THEN** the Post-it is before the image in the paint order

#### Scenario: Alt on the physical bracket key steps whatever it types
- **WHEN** the free stack holds three overlapping Post-its A, B and C in that order, A is selected, and the board receives a key press on the physical key `BracketRight` with Alt held that types `‘`, as macOS types it
- **THEN** the order of the free stack is B, A, C

#### Scenario: A bracket typed in a text stays in the text
- **WHEN** a Post-it is open for editing under an image that overlaps it and the user types `]`
- **THEN** the text of the Post-it ends with `]`, the Post-it is still before the image in the paint order, and the history holds no stacking step

#### Scenario: The accelerator with a bracket runs no stacking command
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it and presses the accelerator key with `]`
- **THEN** the Post-it is still before the image in the paint order

### Requirement: The selection has a context menu with the four commands

The system SHALL open a context menu of the page, drawn by the page and not by the shell, whose items each show their label and their shortcut, in three sections set apart by a separator. The first section SHALL hold the commands of the clipboard (see `clipboard`, "The context menu runs the clipboard commands"): **Cut**, **Copy**, **Paste** and **Duplicate**, showing their shortcuts written as the Help table writes them, `Cmd+X`, `Cmd+C`, `Cmd+V` and `Cmd+D` on macOS and `Ctrl+X`, `Ctrl+C`, `Ctrl+V` and `Ctrl+D` on another system. The second section SHALL hold the four commands of this capability in this order: **Bring to front** `]`, **Bring forward** `Alt+]`, **Send backward** `Alt+[`, **Send to back** `[`, the shortcuts written the same on every system; after these four items it SHALL hold the lock command of `shape-lock`, which reads **Lock** when the selection holds an unlocked element and **Unlock** when every selected element is locked, shows the shortcut written `Shift+Cmd+L` on macOS and `Shift+Ctrl+L` on another system (the order of the Help table, as for Export and Redo), and is always enabled. The third section SHALL hold **Delete**, showing its keys as the Help table writes them, `Delete, Backspace`, which deletes the selection as the Delete key does (see `board-interaction`). A separator is drawn, never focused and never chosen. The menu SHALL open:

- on a right click (the secondary button, or a two-finger tap) on a shape that the selection holds, directly or through a selected group, with the selection unchanged;
- on a right click on a shape that the selection does not hold, which first selects what a click there would select, as one click does, and then opens the menu;
- with the keyboard, when the selection is not empty, on Shift+F10 and on the Menu key.

A right click on an empty place of the board SHALL open the board menu instead (see "A right click on an empty place opens the board menu"). A press with Control held SHALL keep drawing a lasso and SHALL open no menu, also on macOS where it is a secondary click (see `board-interaction`). No menu SHALL open while a text is open for editing, while a gesture runs, while a dialog is open or during a presentation. Opened by the mouse, the menu SHALL put its top left corner at the pointer; opened by the keyboard, at the center of the box of the selection on the screen; in both cases moved as little as needed to lie entirely inside the window. The menu SHALL open with the keyboard focus on its first item. Up and Down SHALL move the focus to the next and the previous item, skipping the separators and wrapping around, Home and End to the first and the last item, and Enter or Space SHALL choose the focused item. Choosing an enabled item SHALL run its command, close the menu and give the keyboard back to the board; pressing a disabled item SHALL do nothing and keep the menu open. Escape and a press anywhere outside the menu SHALL close it with nothing else done: the selection and the document stay as they are. The menu is a generic component of the page: its items and its separators are data, so that later changes add entries without a new menu.

#### Scenario: A right click on the selection opens the menu
- **WHEN** a Post-it is selected and the user right clicks it
- **THEN** a menu opens at the pointer with the items Cut, Copy, Paste and Duplicate, a separator, the four items Bring to front, Bring forward, Send backward and Send to back, in that order, showing `]`, `Alt+]`, `Alt+[` and `[`, the item Lock, a separator and the item Delete, and the Post-it is still the only selected shape

#### Scenario: The clipboard items show their shortcuts
- **WHEN** a Post-it is selected and the user right clicks it, on macOS and then on another system
- **THEN** Cut, Copy, Paste, Duplicate and Delete show `Cmd+X`, `Cmd+C`, `Cmd+V`, `Cmd+D` and `Delete, Backspace` on macOS, and `Ctrl+X`, `Ctrl+C`, `Ctrl+V`, `Ctrl+D` and `Delete, Backspace` on the other system

#### Scenario: A right click on an unselected shape selects it and opens the menu
- **WHEN** a Post-it A is selected and the user right clicks a free text B that does not overlap A
- **THEN** B is the only selected shape and the menu is open

#### Scenario: A right click inside a multi-selection keeps it
- **WHEN** two Post-its are selected and the user right clicks one of them
- **THEN** both Post-its are still selected and the menu is open

#### Scenario: A right click on an empty place opens no menu
- **WHEN** a Post-it is selected, the Hand tool is on and the user right clicks an empty place of the board
- **THEN** no menu is open and the Post-it is still selected: the Hand tool takes the right click (with the Hand tool off, the same right click opens the board menu, see "A right click on an empty place opens the board menu")

#### Scenario: Shift and F10 open the menu over the selection
- **WHEN** a Post-it is selected and the user presses Shift+F10
- **THEN** the menu is open, its top left corner lies inside the box of the Post-it on the screen, and its first item has the keyboard focus

#### Scenario: The Menu key opens the menu
- **WHEN** a Post-it is selected and the user presses the Menu key
- **THEN** the menu is open with its first item focused

#### Scenario: The keyboard opens no menu without a selection
- **WHEN** nothing is selected and the user presses Shift+F10
- **THEN** no menu is open

#### Scenario: Choosing an item runs its command and closes the menu
- **WHEN** a Post-it lies under an image that overlaps it, the user right clicks the Post-it and chooses Bring to front
- **THEN** the Post-it is after the image in the paint order, the menu is closed, and the Post-it is still selected

#### Scenario: The context menu works with the keyboard
- **WHEN** a Post-it lies under an image that overlaps it, the user selects the Post-it, presses Shift+F10, presses Down five times and presses Enter
- **THEN** the item Bring forward had the keyboard focus when Enter was pressed, the Post-it is after the image in the paint order and the menu is closed

#### Scenario: The arrows skip the separators
- **WHEN** a Post-it is selected, the user presses Shift+F10 and presses Up once
- **THEN** the item Delete has the keyboard focus, and pressing Up once more gives it to the item Lock

#### Scenario: Escape closes the context menu
- **WHEN** the menu is open over a selected Post-it and the user presses Escape
- **THEN** the menu is closed, the Post-it is still selected, the paint order has not changed and the history holds no new step

#### Scenario: A press outside closes the context menu
- **WHEN** the menu is open over a selected Post-it and the user presses an empty place of the board
- **THEN** the menu is closed, the paint order has not changed and the history holds no new step

#### Scenario: The context menu stays inside the window
- **WHEN** a Post-it lies at the bottom right corner of the visible board and the user right clicks its bottom right part
- **THEN** the whole menu lies inside the window

#### Scenario: A Control press draws a lasso and opens no menu
- **WHEN** the user holds Control and drags around a Post-it
- **THEN** the Post-it is selected by the lasso and no menu is open

#### Scenario: The lock item reads Unlock on a locked selection
- **WHEN** a locked Post-it is selected and the user right clicks it
- **THEN** the ninth item of the menu, the one after Send to back, reads Unlock, and choosing it unlocks the Post-it and closes the menu

#### Scenario: Delete from the menu deletes the selection
- **WHEN** two Post-its are selected, the user right clicks one of them and chooses Delete
- **THEN** both Post-its are gone, nothing is selected and the menu is closed

### Requirement: An item of the context menu is disabled when it would do nothing

The system SHALL disable each of the four stacking items of the context menu whose command would change nothing for the current selection and page, by the rules of this capability: the four of them when the selection holds no free element; Bring to front when the selected free elements are already the topmost free elements; Send to back when they are already the bottommost free elements; Bring forward when no selected free element would move up; Send backward when no selected free element would move down. The other items follow their own rules: Copy and Duplicate are always enabled, Cut and Delete follow `shape-lock` ("Cut and Delete of the context menu are disabled on a locked selection"), Paste follows `clipboard` ("The context menu runs the clipboard commands") and Lock is always enabled. A disabled item SHALL be shown as disabled, SHALL stay focusable with the keyboard, and SHALL do nothing when chosen.

#### Scenario: Every item is disabled for a selection with no free element
- **WHEN** only a Crew bar is selected and the user right clicks it
- **THEN** the menu is open, its four stacking items are disabled, and Cut, Copy, Duplicate, Lock and Delete are enabled

#### Scenario: The items that would do nothing are disabled on the topmost free element
- **WHEN** a Post-it A lies under a Post-it B that overlaps it and the user right clicks B
- **THEN** Bring to front and Bring forward are disabled, and Send backward and Send to back are enabled

#### Scenario: The step items are disabled when nothing overlaps
- **WHEN** the free stack holds three Post-its that do not overlap and the user right clicks the one in the middle of the paint order
- **THEN** Bring forward and Send backward are disabled, and Bring to front and Send to back are enabled

#### Scenario: A disabled item does nothing
- **WHEN** only a Crew bar is selected, the user right clicks it and presses Bring to front
- **THEN** the menu is still open, the paint order has not changed and the history holds no new step

### Requirement: The context menu follows the language of the document

The system SHALL write the labels of the context menu in the language of the document (see `i18n`): Bring to front, Bring forward, Send backward and Send to back in English; Mettre au premier plan, Avancer, Reculer and Mettre à l'arrière-plan in French. The shortcuts SHALL be written the same in both languages.

#### Scenario: The context menu is labelled in French
- **WHEN** the language of the document is French and the user right clicks a selected Post-it
- **THEN** the four items read Mettre au premier plan, Avancer, Reculer and Mettre à l'arrière-plan, in that order, with the shortcuts `]`, `Alt+]`, `Alt+[` and `[`

#### Scenario: The context menu is labelled in English
- **WHEN** the language of the document is English and the user right clicks a selected Post-it
- **THEN** the four items read Bring to front, Bring forward, Send backward and Send to back

### Requirement: Copies of free elements go on top of the free stack in their order

The system SHALL put the copies of the free elements that a paste, a duplicate (Cmd+D on macOS, Ctrl+D elsewhere) or a drag with Alt creates on top of the free stack, in front of every free element of the page, in the relative order the copied free elements had, whatever their kinds. The copies of unFIX elements SHALL take their place by the rank of their kind as before (see `clipboard`).

#### Scenario: Pasted free elements go on top in their order
- **WHEN** the free stack holds an image A, a Post-it B and a free text C, the user sends A to the front so that the order is B, C, A, selects A and B, copies them and pastes
- **THEN** the copy of B and then the copy of A are the last two shapes of the paint order, in that order, after A

#### Scenario: Duplicated free elements go on top in their order
- **WHEN** the free stack holds a Post-it A, a free text B and a Post-it C, the user selects A and B and presses Cmd+D on macOS or Ctrl+D elsewhere
- **THEN** the copy of A and then the copy of B are the last two shapes of the paint order, after C

### Requirement: The order of the free stack travels in the file

The system SHALL write the shapes of each page in `document.json` in their paint order, so that the order the user gave the free stack is saved and opened again exactly. Every save SHALL write at the top level of `document.json` the field `"stack": 1`, which says that the order of the file is the order of a free stack and needs no normalisation. The field changes neither the format version of the manifest nor the reading of any other field. When a file is opened, its free elements SHALL be drawn after its unFIX elements on every page, each zone keeping the relative order of the file (and the unFIX elements the places that the rules of `base-marker` give a marker), whether the file holds the field or not.

#### Scenario: Save and open keep the order of the free stack
- **WHEN** the user sends a Post-it below an image that it overlapped, saves, and opens the saved file
- **THEN** the opened document has the Post-it before the image in the paint order, and the `document.json` of the file lists the Post-it before the image

#### Scenario: Every save writes the stack field
- **WHEN** the user saves a new document that holds one Crew bar
- **THEN** the `document.json` of the file holds `"stack": 1` at its top level and the manifest has the same format version as before this change

#### Scenario: A free element written before an unFIX element opens above it
- **WHEN** the user opens a file that holds `"stack": 1` and lists a Post-it before a Crew bar that it overlaps
- **THEN** the Crew bar is before the Post-it in the paint order, and a click where they overlap selects the Post-it

### Requirement: An older document opens drawn the same

The system SHALL normalise, once and in memory, every page of a file whose `document.json` has no `stack` field — a file written before this change — by a stable sort of its free elements on the rank their kind had before the free stack (see `shape-definitions`): the images and the cards first, then the Post-its and the legend, then the free texts, each kind keeping the relative order of the file, all of them after the unFIX elements. A file written by this application before this change, whose free elements were always in that order, SHALL therefore be drawn exactly as it was. A file that has the `stack` field, whatever its value, SHALL keep the order of its free elements as written and SHALL NOT be refused for that field, so that the normalisation never runs on a document twice and never undoes an order the user chose. The normalisation SHALL add no undo step and SHALL NOT mark the document as modified; the next save writes the normalised order with the `stack` field.

#### Scenario: An older file opens drawn as before
- **WHEN** the user opens a file without the `stack` field, written with the old ranks, that lists a Crew bar, an image, a Post-it and a free text in that order, all overlapping
- **THEN** the paint order is the Crew bar, the image, the Post-it and the free text, a click where the four overlap selects the free text, and a Post-it created next goes after the free text

#### Scenario: An older file whose order breaks the old ranks is drawn by the old ranks
- **WHEN** the user opens a file without the `stack` field that lists a Crew bar, a free text, a Post-it, a card and an image in that order
- **THEN** the paint order is the Crew bar, the card, the image, the Post-it and the free text

#### Scenario: A file of this version is not normalised again
- **WHEN** the user opens a file that holds `"stack": 1` and lists a free text, a Post-it and an image in that order
- **THEN** the paint order is the free text, the Post-it and the image

#### Scenario: A stack field of an unknown value keeps the order
- **WHEN** the user opens a file whose `stack` field holds the text "later" and that lists a free text before an image
- **THEN** the file opens with no error and the free text is before the image in the paint order

#### Scenario: Every page of an older file is normalised
- **WHEN** the user opens a file of two pages without the `stack` field whose second page lists a free text before a Post-it, and switches to the second page
- **THEN** the Post-it is before the free text in the paint order of the second page

#### Scenario: Opening an older file adds no step and leaves it unmodified
- **WHEN** the user opens a file without the `stack` field whose free elements are reordered by the normalisation
- **THEN** the history holds no step, the document is not marked as modified, and a save writes the normalised order with `"stack": 1`

### Requirement: A connector takes its place in the free stack by its line

The system SHALL treat a connector (see `connectors`) as a free element for the four commands of this capability, their shortcuts and the context menu: it SHALL be brought to the front, sent to the back, brought forward and sent backward like any free element, and SHALL stay in front of every unFIX element. For the step commands, a connector and another free element SHALL **overlap** when the line of the connector, as drawn, passes over the outline of the other element as drawn (it crosses it or lies inside it); a line that only passes near the element does not overlap it, and two connectors overlap when their lines cross. A connector SHALL keep its place in the free stack when its elements move and its route changes.

#### Scenario: A connector is brought to the front over a Post-it it crosses
- **WHEN** the free stack holds a connector and then a Post-it that its line crosses, and the user selects the connector and presses `]`
- **THEN** the connector is after the Post-it in the paint order, and a click on the line inside the Post-it selects the connector

#### Scenario: Bring forward passes the free element the line crosses
- **WHEN** the free stack holds a connector A, a Post-it B that its line does not reach and a Post-it C that its line crosses, in that order, and the user selects A and presses Alt+]
- **THEN** the order of the free stack is B, C, A

#### Scenario: A connector keeps its place when its route changes
- **WHEN** the free stack holds a connector and then a Post-it, and the user drags an element of the connector so that its route changes
- **THEN** the connector is still before the Post-it in the paint order

### Requirement: A right click on an empty place opens the board menu

A right click on an empty place of the board, where a click selects nothing, SHALL first clear the selection, as a click there does, then open the board menu at the pointer: **Paste** (see `clipboard`), **Select all**, **Fit to content** and **Zoom to 100 %**, with their shortcuts written as the Help table writes them. Select all, Fit to content and Zoom to 100 % SHALL do what their shortcuts do. The board menu follows the other rules of the context menu; the keyboard never opens it.

#### Scenario: A right click on an empty place opens the board menu
- **WHEN** a Post-it is selected and the user right clicks an empty place of the board, on macOS and then on another system
- **THEN** nothing is selected, and a menu is open at the pointer with the items Paste, Select all, Fit to content and Zoom to 100 %, in that order, showing `Cmd+V`, `Cmd+A`, `Shift+1` and `Cmd+0` on macOS and `Ctrl+V`, `Ctrl+A`, `Shift+1` and `Ctrl+0` on the other system

#### Scenario: Select all from the board menu selects the page
- **WHEN** the page holds a Base, a Post-it and a free text, the user right clicks an empty place and chooses Select all
- **THEN** the menu is closed and the Base, the Post-it and the free text are selected, as the select-all shortcut selects them

#### Scenario: Fit to content from the board menu fits the page
- **WHEN** the page holds two Post-its far apart, one of them outside the visible board, the user right clicks an empty place and chooses Fit to content
- **THEN** the menu is closed and the camera is the one Shift and 1 gives: both Post-its lie inside the visible board

#### Scenario: Zoom to 100 % from the board menu resets the zoom
- **WHEN** the zoom is 250 %, the user right clicks an empty place and chooses Zoom to 100 %
- **THEN** the menu is closed and the zoom reads 100 %

#### Scenario: The board menu works with the keyboard
- **WHEN** the user right clicks an empty place, presses Down once and presses Enter
- **THEN** every element of the page is selected, since Select all was chosen, and the menu is closed

#### Scenario: Escape closes the board menu
- **WHEN** the board menu is open and the user presses Escape
- **THEN** the menu is closed, nothing is selected and the history holds no new step

#### Scenario: A Control press on the background opens no board menu
- **WHEN** the user holds Control and presses an empty place of the board without moving
- **THEN** no menu is open

### Requirement: A read-only board shows only the menu items that change nothing

While the board is read-only — a reader, a phone, or a page the participant may not change — the context menu and the board menu SHALL show only the items whose command does not change the document: Copy in the menu of the selection; Select all, Fit to content and Zoom to 100 % in the board menu. A section left with no item SHALL be dropped with its separator.

#### Scenario: A reader's menu of the selection holds Copy only
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks the Post-it
- **THEN** the reader's menu is open and holds the item Copy alone, with no separator

#### Scenario: A reader's board menu holds the view items
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks an empty place of the board
- **THEN** the reader's menu holds Select all, Fit to content and Zoom to 100 %, in that order, and no Paste

#### Scenario: A reader copies from the menu
- **GIVEN** an owner page and a reader page on the same online board holding a Post-it
- **WHEN** the reader right clicks the Post-it and chooses Copy
- **THEN** the system clipboard holds a copy of one Post-it that this application recognizes, and the owner's page receives nothing
