# Spec Delta

## MODIFIED Requirements

### Requirement: Pasting shapes

The system SHALL paste the shapes of the system clipboard when the user presses Cmd+V on macOS or Ctrl+V elsewhere, if the clipboard holds a copy made by this application. The text may come from this window, from another window or from another document. Each pasted shape SHALL get a new id, so ids of the copy are never used (see "Shape ids are issued by the document" in `shape-lifecycle`); a parent is kept only between shapes of the pasted group, and a pasted shape that can be contained and has no parent among the pasted shapes takes the parent its place gives, as for a created shape. A parent that the pasted shapes cannot have — a shape that is not among them, a shape pasted after it in the paint order, a shape of a kind that cannot contain, or a chain that loops — SHALL be dropped, and the shape SHALL take the parent its place gives. A pasted shape SHALL carry everything it was copied with, at every depth, so that a pasted Turf brings its Crews and their avatars. Each pasted group SHALL get a new id, like the shapes, and the nesting of the copied groups SHALL be kept between pasted groups; a pasted group whose parent is not part of the copy SHALL be a root group. The pasted groups and the pasted shapes SHALL be normalized as `groups` states, inside the step of the paste. Each pasted shape SHALL keep the fill it was copied with. The pasted group SHALL be placed so that the center of its bounding box is the document point under the pointer, the last point where the pointer was over the board, or the center of the visible board if the pointer has not been over it. When the non-overlap rule is on and the group holds a Base, it SHALL then be placed as a created Base is: to the right of the Bases it would overlap, with the top edge of the whole group on the top edge of the footprint of the first Base it would overlap — the Base drawn first among those it overlaps — and a gap of 16 document units, and further right along the same top line to the first place where no Base is closer than the gap (see "A created Base is placed beside the Bases it would overlap" in `base-non-overlap`). The pasted shapes take their place in the paint order by their layer rank. They replace the selection, and the shapes selected are the copies of the units of the copy: every shape of each pasted outermost group, and each pasted shape that has no group and no parent among the pasted shapes. A paste SHALL be one undo step. A clipboard text that is marked as a copy of this application (it carries the marker `"ttufx": "clipboard"`) and that cannot be read, that holds a shape of a kind that has no definition, or that holds more than 10 000 shapes SHALL be ignored as a whole: no shape is added, the selection is kept and no undo step is added, and the text SHALL NOT be pasted as a text. A clipboard text that is not marked as a copy of this application is not a copy: it is pasted as "Pasting what this application did not copy" says. While a shape is open for editing, a paste belongs to the text being edited.

#### Scenario: Paste creates the copied shape at the pointer
- **WHEN** the user copies a Crew bar, moves the pointer over the board to a given point and presses the paste shortcut
- **THEN** the document holds one more Crew bar of the same size, whose center is the document point under the pointer, within one hundredth of a document unit, at any zoom level

#### Scenario: Pasting a Turf brings its Crews and their avatars
- **WHEN** the clipboard holds a copy of a Turf that holds a Crew bar that holds an avatar and the user presses the paste shortcut with the pointer over a point of the board
- **THEN** a Turf, a Crew bar and an avatar are added, the bar belongs to the new Turf, the avatar belongs to the new bar, the center of the box that holds the three is under the pointer, and only the new Turf is selected

#### Scenario: A copy with an unknown parent joins the container under its center
- **WHEN** the clipboard holds a copy of this application in which a shape names a parent that is not among the copied shapes, and the user pastes it with the pointer over a Base
- **THEN** the shape is added and belongs to the topmost container under its center

#### Scenario: A copy whose parent comes after it is pasted without it
- **WHEN** the clipboard holds a copy of this application in which a shape names another copied shape that is pasted after it as its parent, and the user pastes it
- **THEN** the shape is added with the parent its place gives, and every parent is drawn before its children

#### Scenario: Paste without a pointer on the board uses the center
- **WHEN** the user copies a Crew bar and presses the paste shortcut in a window where the pointer has not been over the board
- **THEN** the center of the new Crew bar is the center of the visible board

#### Scenario: The pasted shapes replace the selection
- **WHEN** a Base is selected, the clipboard holds a copy of a Crew bar, and the user presses the paste shortcut
- **THEN** only the new Crew bar is selected

#### Scenario: Pasting a Base brings its members and selects the Base
- **WHEN** the clipboard holds a copy of a Base with two members and the user presses the paste shortcut
- **THEN** a Base and two members are added, the members belong to the new Base, and only the new Base is selected

#### Scenario: The pasted layout is kept
- **WHEN** the user copies two Crew bars that are 100 units apart and pastes them
- **THEN** the two new bars are 100 units apart, and the center of the box that holds both is under the pointer

#### Scenario: A pasted Base keeps its fill
- **WHEN** the user copies a Base with the fill `#d4d4d4` and presses the paste shortcut elsewhere
- **THEN** the pasted Base has the fill `#d4d4d4` and is drawn with it

#### Scenario: A pasted Base is placed beside the Bases it would overlap
- **WHEN** the non-overlap rule is on and the user pastes a group that holds a Base with the pointer over another Base
- **THEN** the pasted group stands to the right of that Base, overlaps no Base, keeps the gap of 16 around the footprint it would have overlapped, and the top edge of the group is on the top edge of that Base's footprint

#### Scenario: A pasted Base that meets another goes further right on the top line
- **WHEN** two Bases stand side by side and the user pastes a group that holds a Base with the pointer over the left one
- **THEN** the pasted group stands to the right of the second Base, with the gap, and its top edge is on the top edge of the footprint of the left Base

#### Scenario: A pasted Crew bar over a Base joins it
- **WHEN** the clipboard holds a copy of a Crew bar and the user presses the paste shortcut with the pointer inside the ellipse of a Base, away from its outline
- **THEN** the new Crew bar is a member of that Base

#### Scenario: Paste works from another window
- **WHEN** the user copies a shape in one window and presses the paste shortcut in another window of the application
- **THEN** the shape is added to the document of the second window

#### Scenario: Paste works in another document
- **WHEN** the user copies a Base with members, opens another document in a new window, and pastes there
- **THEN** the new document holds the Base and its members, with the face, role and text of its shapes

#### Scenario: A copy written by an older build is pasted with its parents
- **WHEN** the clipboard holds a copy of this application of the format version 1 that carries a Turf, a Crew bar whose parent is the Turf and an avatar whose parent is the bar, and the user pastes it
- **THEN** the three shapes are added and keep the same parents among them

#### Scenario: Ids of the copy are not reused
- **WHEN** the user copies a shape and pastes it twice in the same document
- **THEN** the two new shapes have different ids, and both differ from the id of the original

#### Scenario: A text that is not a copy is ignored
- **WHEN** the clipboard holds a text that carries the marker of a copy of this application but is cut in the middle of its content, a Crew bar is selected and the user presses the paste shortcut
- **THEN** the document is unchanged, the Crew bar is still selected and the history holds no new step

#### Scenario: A copy with an unknown kind is ignored
- **WHEN** the clipboard holds a copy of this application in which one shape has a kind that has no definition, and the user pastes
- **THEN** nothing is added, as a whole, and the history holds no new step

#### Scenario: A copy that is too large is ignored
- **WHEN** the clipboard holds a copy of this application with more than 10 000 shapes and the user pastes
- **THEN** nothing is added and the history holds no new step

#### Scenario: Paste is one undo step
- **WHEN** the user pastes a Base with two members and presses undo once
- **THEN** the Base and its members are gone and the history holds no other step

#### Scenario: Redo brings back the same pasted shapes
- **WHEN** the user pastes a Base with members, undoes, and redoes
- **THEN** the shapes are back with the same ids and the same positions, without a new search for a place

#### Scenario: Paste while a text is open belongs to the text
- **WHEN** a post-it is open for editing and the user presses the paste shortcut with a copy of a shape on the clipboard
- **THEN** no shape is added to the document

#### Scenario: Cut and paste moves a shape
- **WHEN** the user cuts a Crew bar and pastes it with the pointer elsewhere
- **THEN** the document holds one Crew bar, now at the pointer, and two undo steps were added

#### Scenario: A pasted group gets a new group id
- **WHEN** the user copies a group of two Crew bars and pastes it
- **THEN** the new document holds two groups with different ids, the two new bars belong to the new group, and the pasted group is selected as a whole

#### Scenario: A pasted nested group keeps the nesting
- **WHEN** the user copies a group that holds an inner group of two bars and a Turf, and pastes it
- **THEN** the pasted group holds a pasted inner group with the two new bars, the new Turf is its direct child, and the nesting matches the original

## ADDED Requirements

### Requirement: Pasting what this application did not copy

The system SHALL paste, when the user presses Cmd+V on macOS or Ctrl+V elsewhere (or chooses Paste in the Edit menu of the desktop app) and the clipboard does not hold a copy made by this application, the picture or the text that it holds, in this order of priority: first the application's own marked copy, which keeps priority over both (see "Pasting shapes"), then a picture (see "A picture on the system clipboard is pasted as an image" in `image-import`), then a text. A text is the `text/plain` content of the clipboard: a clipboard that carries HTML next to its plain text SHALL be read as its plain text only, with no formatting, no link and no image of the HTML imported, and a clipboard that carries HTML and no plain text SHALL paste nothing. The system SHALL create from a text **one free Text** (see `free-text`, "A free text can be created by pasting a text") whose text is the clipboard text as paragraphs: line breaks (CRLF, CR and LF alike) separate paragraphs and are kept, empty paragraphs between two others are kept, line breaks at the end of the text are dropped, and every other character is kept as typed. A text of **at most 10 000 characters** (Unicode characters, counted after the line breaks are normalized to one each) SHALL be pasted whole; a longer text SHALL be cut after its 10 000th character and the system SHALL say so in an alert in the window where the user pasted, in the interface language ("The text was cut to 10 000 characters."), which goes away when the user pastes a text or a picture with success, opens a file or imports an image with success. A text made only of spaces and line breaks, and an empty text, SHALL be ignored: no shape, no alert, no undo step, the selection kept. The free Text SHALL be centered on the point under the pointer, on the last point where the pointer was over the board, or on the center of the visible board if it has not been over it, as a paste of shapes is; it SHALL replace the selection and be the only selected shape; it SHALL NOT be open for editing. A paste of a text SHALL be one undo step (see `undo-redo`) and, as a creation, SHALL drop the memory of the cascade of "Pasting the same copy again cascades"; pasting the same text again at the same place SHALL cascade like any other paste of the same content. While a shape is open for editing a paste belongs to the text being edited, whatever the clipboard holds; while a drag, a resize or a brush runs nothing is pasted; and in the laser mode nothing is pasted (see `laser-pointer`, "The board is inert while the mode is on").

#### Scenario: A plain text becomes a free Text under the pointer
- **WHEN** the clipboard holds the text "Plan de la semaine" and the user moves the pointer over an empty place of the board and presses the paste shortcut
- **THEN** one free Text whose text is "Plan de la semaine" is added, its center is the document point under the pointer within one hundredth of a document unit, at any zoom level, and it is the only selected shape

#### Scenario: A pasted text without a pointer on the board uses the center
- **WHEN** the clipboard holds the text "Plan" and the user presses the paste shortcut in a window where the pointer has not been over the board
- **THEN** the center of the new free Text is the center of the visible board

#### Scenario: Line breaks make paragraphs
- **WHEN** the clipboard holds "Un", "Deux" and "Trois" on three lines, with a Windows line break (CRLF) between the first two and a Unix one between the last two, and the user pastes
- **THEN** the free Text holds three paragraphs "Un", "Deux" and "Trois"

#### Scenario: A blank line between paragraphs is kept
- **WHEN** the clipboard holds "Un", an empty line and "Deux", followed by a line break, and the user pastes
- **THEN** the free Text holds three paragraphs "Un", "" and "Deux", and no empty paragraph at the end

#### Scenario: Format characters are pasted as typed
- **WHEN** the clipboard holds the lines `# Titre`, `- point` and `**gras**` and the user pastes
- **THEN** the free Text draws the three lines as typed, with no heading, no bullet and no bold, and the text in the document reads back as the same three lines

#### Scenario: A text of 10 000 characters is pasted whole
- **WHEN** the clipboard holds a text of exactly 10 000 characters and the user pastes
- **THEN** the free Text holds all 10 000 characters and no alert is shown

#### Scenario: A longer text is cut with a message
- **WHEN** the clipboard holds a text of 12 000 characters and the user pastes
- **THEN** the free Text holds the first 10 000 characters and an alert says that the text was cut to 10 000 characters

#### Scenario: The cut message is written in the interface language
- **WHEN** the interface is in French and the user pastes a text of 12 000 characters
- **THEN** the alert is written in French

#### Scenario: The cut message goes away
- **WHEN** the alert of a cut text is shown and the user pastes a short text
- **THEN** the alert is no longer shown

#### Scenario: HTML is read as its plain text
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b> <a href="https://example.com">le lien</a>` and the plain text "Bonjour le lien", and the user pastes
- **THEN** the free Text holds "Bonjour le lien" with no bold and no link

#### Scenario: HTML without plain text pastes nothing
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b>` and no plain text, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected and the history holds no new step

#### Scenario: A blank text pastes nothing
- **WHEN** the clipboard holds three spaces and two line breaks, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected, no alert is shown and the history holds no new step

#### Scenario: The application's own copy keeps priority over a picture and a text
- **WHEN** the clipboard holds a copy of a Crew bar made by this application as its plain text, and also a PNG file, and the user pastes
- **THEN** a Crew bar is added, no image and no free Text is added

#### Scenario: A pasted text replaces the selection
- **WHEN** a Base is selected, the clipboard holds the text "Plan" and the user pastes
- **THEN** only the new free Text is selected

#### Scenario: Pasting the same text twice cascades
- **WHEN** the clipboard holds the text "Plan" and the user presses the paste shortcut twice with the pointer resting on the same point of the board
- **THEN** the second free Text is 24 document units right and 24 down from the first one

#### Scenario: A paste of a text resets the cascade of shapes
- **WHEN** the user pastes a copy of a Crew bar twice at the same point, pastes a text at that point, and pastes the Crew bar at that point again
- **THEN** the last Crew bar is at the point with no offset

#### Scenario: A pasted text belongs to the container under its center
- **WHEN** the clipboard holds the text "Plan" and the user pastes with the pointer inside the ellipse of a Base, away from its outline
- **THEN** the new free Text has that Base as its parent

#### Scenario: A paste of a text while a text is open belongs to the open text
- **WHEN** a post-it is open for editing, the clipboard holds the text "Plan" and the user pastes
- **THEN** no free Text is added to the document and the word "Plan" is in the text being edited

#### Scenario: Nothing is pasted in the laser mode
- **WHEN** the laser mode is on, the clipboard holds a text, and the user presses the paste shortcut, then the clipboard holds a PNG file and the user presses it again
- **THEN** no free Text and no image is added, the history holds no new step and no alert is shown
