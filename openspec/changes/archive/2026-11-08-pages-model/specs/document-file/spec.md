# Spec Delta

## Purpose

Defines the document file, `.ttufx`: one self-contained file that holds a whole board, how the user saves and opens it, what the file records about itself, and when the application refuses to open a file. With this change the file holds the pages of the document (format version 2) and still opens a version 1 file.

## MODIFIED Requirements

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

### Requirement: Files that are refused

The system SHALL refuse to open a file written with a format version newer than the one it knows, and SHALL refuse a file that is not a valid `.ttufx`: not a ZIP archive, missing `manifest.json` or `document.json`, a manifest or document that cannot be read, a shape of a kind that has no definition, or an asset that is declared but missing or whose content does not match its declared identity, or a shape that names an asset the document does not declare, a version 2 document that holds no page, two pages with one id, or two shapes or two groups with one id (on one page or on two). The file SHALL be checked before a window is opened. A refused file SHALL open no window and SHALL leave the current document, history, selection and camera exactly as they were. The user SHALL be told in an alert, in the interface language, in the window where they asked to open it, whether the file comes from a newer version or is not a valid document.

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
- **WHEN** the user gives a Turf the disc color Plum, saves, and a fresh page opens the file
- **THEN** the Turf is drawn with a plum disc, still holds the color `#7a487c`, and the Plum swatch is pressed when its toolbar is shown

#### Scenario: A shape with no disc color writes no iconFill field
- **WHEN** the user creates a Base, a Crew bar and a Turf, saves, and reads `document.json` of the file
- **THEN** none of the three shapes has an `iconFill` field

#### Scenario: Choosing White removes the iconFill field
- **WHEN** the user gives a Crew bar the disc color Plum, presses the White swatch, saves, and reads `document.json`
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
- **WHEN** the clock is fixed and the same document with a plum disc is saved twice
- **THEN** the two files are byte for byte identical

### Requirement: The font and the text color of a shape travel in the file

The system SHALL write the font of a shape in `document.json`, in an optional `font` field that holds the key exactly as it was chosen (see `text-style`: `inter`, `lora`, `caveat` or `jetbrains-mono`), and the text color in an optional `textColor` field that holds the color exactly as the document holds it. Each field SHALL be written only when it is set: a shape with the system font SHALL be written with no `font` field, and a shape with the Automatic text color SHALL be written with no `textColor` field, so that a document with no style is written exactly as before this change and the format version does not change. Both fields SHALL be read back character for character, so that a font key or a color written by another version or by hand is kept as written; a font key the page does not know SHALL be drawn in the system font without an error (see `text-style`). The fields SHALL NOT change the kind, the position, the size, the text, the fill, the disc color, the parent, the members or the place in the paint order of a shape, and no font size SHALL be written anywhere. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without a font and a text color.

#### Scenario: A font survives a save and an open
- **WHEN** the user gives a Post-it the font Caveat, saves, and a fresh page opens the file
- **THEN** the Post-it is drawn in Caveat, still holds the font `caveat`, and the Caveat entry is pressed when its font menu is shown

#### Scenario: A text color survives a save and an open
- **WHEN** the user gives a Turf the text color Plum, saves, and a fresh page opens the file
- **THEN** the Turf's label is drawn `#7a487c`, still holds the color, and the Plum swatch is pressed when its text color menu is shown

#### Scenario: A shape with no style writes no field
- **WHEN** the user creates a Base, a Crew bar, a Post-it and an avatar, saves, and reads `document.json` of the file
- **THEN** none of the four shapes has a `font` field and none has a `textColor` field

#### Scenario: Choosing System removes the font field
- **WHEN** the user gives a Crew bar the font Lora, then chooses System, saves, and reads `document.json`
- **THEN** the shape of the Crew bar has no `font` field

#### Scenario: Choosing Automatic removes the text color field
- **WHEN** the user gives a Crew bar the text color Plum, presses the Automatic swatch, saves, and reads `document.json`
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
- **WHEN** the clock is fixed and the same document with a Post-it in Caveat and Plum is saved twice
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

## ADDED Requirements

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
