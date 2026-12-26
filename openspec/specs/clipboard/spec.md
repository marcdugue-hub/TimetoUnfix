# clipboard Specification

## Purpose
Defines how the user repeats and moves shapes: duplicating the selection, and copying, cutting and pasting shapes through the system clipboard, within a document and from one window or document to another. It states what a copy holds, where the copies land and what is ignored, so that a paste never breaks the rules of ids, membership and Base footprint.

## Requirements

### Requirement: Duplicating the selection

The system SHALL duplicate the selected shapes when the user presses Cmd+D on macOS or Ctrl+D elsewhere, with no confirmation. The copies SHALL replace the selection. A copy has the same kind, size, rotation, text, fill and, for an avatar, the same face and role as its original, and the id of a new shape (see "Shape ids are issued by the document" in `shape-lifecycle`). The copies SHALL also carry the groups whose children are all inside the copies (see `groups`), with a new id for each group and the same nesting among them; a shape whose group is not carried SHALL belong to no group in the copy. Duplicating SHALL copy every selected shape with everything it contains, at every depth, whether or not those shapes are selected, so that a copied Crew brings its avatars and a copied Turf brings its Crews and their avatars; a shape that lies inside a selected shape SHALL be copied once, and the copies that lie inside a copy SHALL take their parent among the copies. A shape that can be contained and is duplicated without its parent among the copies SHALL take the parent its place gives, as for a created shape — the topmost container whose outline holds the center of the copy (see "Membership of a created shape" in `shape-lifecycle`) — and none when no container does. By the shortcut, the copies SHALL be placed 24 document units to the right and 24 down from their originals, as one group; a second way to duplicate is the drag with Alt held of `board-interaction`, which inserts the same copies at a zero offset — where the originals are, unless the non-overlap rule places a copied Base beside the Bases it would overlap — before the pointer moves them. The set a drag duplicates SHALL be read at the press: the selection when the pressed shape is selected, the pressed shape alone otherwise. Neither way of duplicating SHALL touch the clipboard. When the non-overlap rule is on and the group holds a Base, the group SHALL be placed beside the footprints of the Bases it would overlap, exactly as a created Base is (see "A created Base is placed beside the Bases it would overlap" in `base-non-overlap`), the whole group moving together as one rigid body, and the footprint of a copied Base is its outline and every shape copied with it, at every depth; with the rule off, or with no Base in the group, the copies stay where the offset puts them. Copies take their place in the paint order by the layer rank of their kind, and keep the order their originals had among themselves (see "Created shapes take their place in the paint order" in `shape-lifecycle`). The selection after a duplicate is the copies of the units that were selected: every shape of each copied outermost group, and each copied shape that has no group and no parent among the copies; a copied container, not the shapes that came with it. A duplicate SHALL be one undo step. Duplicating with nothing selected, during a drag or while a shape is open for editing SHALL do nothing and SHALL NOT add an undo step. The page SHALL keep the browser from reacting to the shortcut (bookmarking the page).

#### Scenario: Duplicate makes an offset copy
- **WHEN** the user selects a Crew bar outside every Base and presses the duplicate shortcut
- **THEN** the document holds one more Crew bar with the size of the first, 24 document units to the right and 24 down

#### Scenario: The copy replaces the selection
- **WHEN** the user selects a Crew bar and presses the duplicate shortcut
- **THEN** only the new Crew bar is selected

#### Scenario: Duplicating several shapes keeps their layout
- **WHEN** the user selects two Crew bars and a Turf and presses the duplicate shortcut
- **THEN** three new shapes exist, each 24 units right and 24 down from its original, and exactly the three new shapes are selected

#### Scenario: Duplicating a Base duplicates its members
- **WHEN** the user selects a Base with two members and presses the duplicate shortcut
- **THEN** the document holds a second Base with two new members, which belong to the second Base, and only the second Base is selected

#### Scenario: A copy of a Crew brings its avatars
- **WHEN** the user selects a Crew bar that holds two avatars and presses the duplicate shortcut
- **THEN** a second Crew bar and two new avatars exist 24 units to the right and 24 down, the new avatars belong to the new bar, and the original bar and its two avatars have not moved and have not changed

#### Scenario: A copy of a Turf brings its Crews and their avatars
- **WHEN** the user selects a Turf that holds a Crew bar that holds an avatar and presses the duplicate shortcut
- **THEN** the copies hold a Turf, a Crew bar and an avatar, the bar belongs to the new Turf, the avatar belongs to the new bar, and only the new Turf is selected

#### Scenario: A shape selected with its container is copied once
- **WHEN** the user selects a Turf and one of its Crew bars and presses the duplicate shortcut
- **THEN** exactly one copy of the Turf and one copy of the bar exist, and the copy of the bar belongs to the copy of the Turf

#### Scenario: A copied Base keeps its whole tree beside the Bases it would overlap
- **WHEN** the non-overlap rule is on and the user duplicates a Base that holds a Turf that holds a Crew bar
- **THEN** the new Base, its Turf and its Crew bar overlap no Base, and the new Base keeps the same offset from its Turf and its Turf from its Crew bar as the original

#### Scenario: A copy of a Base is placed beside the Bases it would overlap
- **WHEN** the non-overlap rule is on and the user duplicates a Base
- **THEN** the new Base and its members overlap no Base, the padding of a created Base is left around the footprint of the original, and the new Base keeps the same offset from its members as the original

#### Scenario: The rule off leaves the copy at the offset
- **WHEN** the non-overlap rule is off and the user duplicates a Base
- **THEN** the new Base is exactly 24 units right and 24 down from the original and overlaps it

#### Scenario: A copied member stays in its Base
- **WHEN** a Base has a Crew bar as member and the user selects only that bar and presses the duplicate shortcut at a place where the copy has its center inside the Base
- **THEN** the new bar is a member of the same Base

#### Scenario: A copied member that leaves its Base has no parent
- **WHEN** the user selects a member of a Base and presses the duplicate shortcut so many times that a copy has its center outside every Base
- **THEN** that copy has no parent

#### Scenario: A copy keeps the text and the face
- **WHEN** the user duplicates a post-it holding a text and an avatar named "Alice" with the face "alien" and the role Lead
- **THEN** the new post-it shows the same text, and the new avatar shows "Alice", the face "alien" and the Lead look

#### Scenario: A copy keeps the fill
- **WHEN** the user selects a Base with the fill `#a6a6a6` and presses the duplicate shortcut
- **THEN** the new Base has the fill `#a6a6a6` and is drawn with it

#### Scenario: A copy has a new id
- **WHEN** the user duplicates a shape
- **THEN** the id of the copy differs from the id of every other shape, including one deleted earlier

#### Scenario: A copy goes in front of its original
- **WHEN** the user duplicates a Crew bar
- **THEN** the copy is after its original in the paint order and is drawn in front of it

#### Scenario: Duplicate is one undo step
- **WHEN** the user duplicates a Base with two members and presses undo once
- **THEN** the Base copy and its members are gone and the history holds no other step

#### Scenario: Redo brings back the same copy
- **WHEN** the user duplicates a Base, undoes, and redoes
- **THEN** the copy is back with the same ids and the same positions, without a new search for a place

#### Scenario: Duplicate with nothing selected does nothing
- **WHEN** nothing is selected and the user presses the duplicate shortcut
- **THEN** the document is unchanged and the history holds no new step

#### Scenario: Duplicate during a drag does nothing
- **WHEN** the user drags a Base and presses the duplicate shortcut before releasing
- **THEN** no shape is added and the drag continues

#### Scenario: Duplicate while a text is open does nothing
- **WHEN** a post-it is open for editing and the user presses the duplicate shortcut
- **THEN** no shape is added

#### Scenario: Duplicate does not bookmark the page
- **WHEN** the user presses the duplicate shortcut
- **THEN** the key event is canceled by the page so that the browser does not react to it

#### Scenario: A duplicated group gets a new group id
- **WHEN** the user selects a group of two Crew bars and presses the duplicate shortcut
- **THEN** a second group holds the two copies, its id differs from the id of the original group, and both copies belong to it

#### Scenario: A duplicated group is selected as a whole
- **WHEN** the user duplicates a group of two Crew bars and a Turf
- **THEN** the three copies are selected and the originals are not

#### Scenario: A duplicate by drag holds the whole subtree
- **WHEN** the user holds Alt, presses on a Crew bar that holds two avatars and drags the pointer 200 pixels
- **THEN** the document holds a second Crew bar with two new avatars that belong to it, the original bar and its avatars have not moved, and the clipboard holds what it held before the drag

### Requirement: Copying and cutting shapes

The system SHALL put the selected shapes on the system clipboard, as one text, when the user presses Cmd+C on macOS or Ctrl+C elsewhere. A copy SHALL hold every selected shape with everything it contains, at every depth, whether or not those shapes are selected: a copied Crew with its avatars, a copied Turf with its Crews and their avatars. The text holds, for each copied shape: its kind, position, size, rotation, text, fill and, for an avatar, its face and role; which copied shape is the parent of which; the groups whose children are all inside the copy, with the group of each copied shape and the parent of each copied group, under ids local to the copy; and the paint order of the copies. It also holds a mark that identifies this application and the version of the format of the clipboard, so that the application recognizes its own copies; a copy of a subtree SHALL keep that mark and that version, so that a build that reads this format reads it. The text SHALL NOT hold the ids of the document, its settings or its history. Copying SHALL NOT change the document, its history, its selection or its camera. Copying with nothing selected SHALL leave the clipboard as it is. Cutting, with Cmd+X on macOS or Ctrl+X elsewhere, SHALL put on the clipboard exactly the shapes that it then deletes, so that a copy and a cut of the same selection carry the same shapes: every selected shape with everything it contains, at every depth. The cut SHALL then delete those shapes as one undo step, which normalizes the groups as `groups` states. While a shape is open for editing, and during a drag, the copy, cut and paste commands belong to the text being edited or SHALL do nothing.

#### Scenario: Copy puts the shapes on the clipboard
- **WHEN** the user selects a Crew bar and presses the copy shortcut
- **THEN** the system clipboard holds a text that this application recognizes as a copy of one Crew bar

#### Scenario: Copy changes nothing in the session
- **WHEN** the user draws a shape, selects it, presses the copy shortcut, and then presses undo
- **THEN** the selection was kept by the copy and the undo removes the shape, as if no copy had happened

#### Scenario: Copying a Base copies its members
- **WHEN** the user selects a Base with two members and presses the copy shortcut
- **THEN** the copy holds three shapes, and the two members have the Base as parent

#### Scenario: Copying a Crew copies its avatars
- **WHEN** the user selects a Crew bar that holds two avatars and presses the copy shortcut
- **THEN** the copy holds three shapes, and both avatars have the bar as parent

#### Scenario: Copying a Turf copies its whole tree
- **WHEN** the user selects a Turf that holds a Crew bar that holds an avatar and presses the copy shortcut
- **THEN** the copy holds three shapes, the bar has the Turf as parent and the avatar has the bar as parent

#### Scenario: A copy and a cut of the same selection carry the same shapes
- **WHEN** the user copies a Turf that holds a Crew bar that holds an avatar, then cuts the same selection, reading the clipboard after each command
- **THEN** the two texts hold the same three kinds and the same parents between them

#### Scenario: The copy holds the fill
- **WHEN** the user selects a Base with the fill `#bfbfbf` and presses the copy shortcut
- **THEN** the text on the clipboard holds that fill for the Base

#### Scenario: The copy holds no ids and no settings
- **WHEN** the user copies a shape and reads the text of the clipboard
- **THEN** it holds no setting of the document and no id that the document issued

#### Scenario: Copy with nothing selected leaves the clipboard
- **WHEN** the clipboard holds the copy of a Crew bar, nothing is selected and the user presses the copy shortcut
- **THEN** the clipboard still holds the copy of the Crew bar

#### Scenario: Cut removes the selection and fills the clipboard
- **WHEN** the user selects a Crew bar and presses the cut shortcut
- **THEN** the Crew bar is gone from the document and the clipboard holds a copy of it

#### Scenario: Cut is one undo step
- **WHEN** the user cuts a Base with two members and presses undo once
- **THEN** the Base and both members are back, and the history holds no other step

#### Scenario: Cut with nothing selected does nothing
- **WHEN** nothing is selected and the user presses the cut shortcut
- **THEN** the document is unchanged and the history holds no new step

#### Scenario: Copy while a text is open belongs to the text
- **WHEN** a post-it is open for editing with some of its text selected and the user presses the copy shortcut
- **THEN** the selected text is on the clipboard as text, and no shape is copied

#### Scenario: The copy of a group holds its group
- **WHEN** the user selects a group of two Crew bars and presses the copy shortcut
- **THEN** the clipboard text holds one group, and both copied bars point to it

#### Scenario: A copy holds only the groups whose children are all inside it
- **WHEN** a Base holds a member that belongs to a group whose other shape is outside the Base, the user selects the Base and presses the copy shortcut
- **THEN** the clipboard text holds no group and the copied member belongs to no group

#### Scenario: A cut shape of a group normalizes the group
- **WHEN** a group holds two Crew bars, one bar is selected alone with a second click, and the user presses the cut shortcut
- **THEN** the cut bar is gone, the other bar belongs to no group, and the undo of the cut brings both the bar and the group back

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

### Requirement: A copy keeps the layout mode of a free text

The system SHALL keep the layout mode of a free text in every copy, duplicate and paste: a fitted free text SHALL stay fitted, with its box, its text and its drawn font size, and an auto free text SHALL stay auto. The mode SHALL be part of the shape a copy carries, like its text and its fill, and a copy SHALL NOT change the mode of its original.

#### Scenario: A duplicate of a fitted free text is fitted
- **WHEN** the user selects a fitted free text and presses the duplicate shortcut
- **THEN** the copy has the same size, the same text, the same drawn font size and is in the fit mode

#### Scenario: A pasted free text keeps its mode
- **WHEN** the user copies a fitted free text and pastes it on the board
- **THEN** the pasted free text has the same height, the same font size and is in the fit mode

#### Scenario: An auto free text copied stays auto
- **WHEN** the user copies an auto free text holding a short sentence, pastes it, types more text in the copy and leaves
- **THEN** the copy is still in the auto mode and its height follows the wrapped text

### Requirement: A copy keeps the disc color

The system SHALL keep the disc color of a shape (see `shape-toolbar` and `base-toolbar`) in every duplicate, copy and paste, like its text and its fill. A shape with a disc color SHALL give copies with the same color, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the disc color of each copied shape. Pasting SHALL give each pasted shape the disc color it was copied with, SHALL NOT change the disc color of the shapes already in the document, and SHALL NOT give a disc color to a shape whose kind has no pictogram. A copy SHALL NOT change the disc color of its original.

#### Scenario: A duplicate keeps the disc color
- **WHEN** the user selects a Base whose disc color is Violet and presses the duplicate shortcut
- **THEN** the new Base is drawn with a violet disc and holds the color `#6c3faf`

#### Scenario: The copy holds the disc color
- **WHEN** the user selects a Turf whose disc color is Violet and presses the copy shortcut
- **THEN** the text on the clipboard holds the color `#6c3faf` for the Turf

#### Scenario: A pasted shape keeps the disc color
- **WHEN** the clipboard holds a copy of a Governance Crew with a violet disc and the user presses the paste shortcut on the board
- **THEN** the pasted Crew is drawn with a violet disc and holds the color

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no disc color and gives the copy the disc color Black
- **THEN** the original still has no disc color and a white disc

#### Scenario: A shape with no disc color copies as none
- **WHEN** the user copies a Base with no disc color, pastes it, and opens the grid of disc colors on the pasted Base
- **THEN** the pasted Base has a white disc and the White swatch is the only one pressed, as on the original

### Requirement: A copy keeps the font and the text color

The system SHALL keep the font and the text color of a shape (see `text-style`) in every duplicate, copy and paste, like its text and its fill: a shape with a font and a color SHALL give copies with the same font and the same color, a shape with neither SHALL give copies with neither, and the text of the clipboard SHALL hold the font and the text color of each copied shape. Pasting SHALL give each pasted shape the font and the color it was copied with, SHALL NOT change the font or the color of the shapes already in the document, and SHALL NOT take the style out of the text of the copy. A copy SHALL NOT change the font or the color of its original.

#### Scenario: A duplicate keeps the font and the color
- **WHEN** the user selects a Post-it in Caveat with the text color Violet and presses the duplicate shortcut
- **THEN** the copy is drawn in Caveat and `#6c3faf` and holds the font `caveat` and the color `#6c3faf`

#### Scenario: The copy holds the font and the color
- **WHEN** the user selects a Governance Crew with the font Lora and the text color Violet and presses the copy shortcut
- **THEN** the text on the clipboard holds the font `lora` and the color `#6c3faf` for the Crew

#### Scenario: A pasted shape keeps the font and the color
- **WHEN** the clipboard holds a copy of a Base with the font Caveat and the text color Violet and the user presses the paste shortcut on the board
- **THEN** the pasted Base's label is drawn in Caveat and `#6c3faf`

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no font and no text color and gives the copy the font Caveat and the color Black
- **THEN** the original still has no font and no text color and is drawn in the system font and its kind color

#### Scenario: A shape with no style copies as none
- **WHEN** the user copies a Post-it with no font and no text color and pastes it
- **THEN** the pasted Post-it is drawn in the system font and `#1f1f1f`, and the document holds no font and no text color for it

### Requirement: A copy keeps the text box

The system SHALL keep the text box of a shape (see `text-box`) in every duplicate, copy and paste, like its text, its fill, its font and its text color: a shape with a text box SHALL give copies with the same box, a shape with none SHALL give copies with none — a copy of a shape with no box hugs its own text where it is pasted (see "A shape without a text box hugs its text" in `text-box`) — and the text of the clipboard SHALL hold the box of each copied shape. A copy of a Base SHALL carry the text boxes of its members, whether or not the members themselves are copied, and a copy placed at another place SHALL keep the box as a fraction of its shape or as an offset from its disc, so that the text keeps its place in the shape. Pasting SHALL give each pasted shape the box it was copied with, SHALL NOT change the box of the shapes already in the document and SHALL NOT give a text box to a Post-it or a free text. A copy SHALL NOT change the box of its original.

#### Scenario: A duplicate keeps the text box
- **WHEN** the user selects a Base whose label box was moved and resized and presses the duplicate shortcut
- **THEN** the new Base draws its label in the same box, and the document holds the same four numbers for it

#### Scenario: The copy holds the text box
- **WHEN** the user selects a Governance Crew whose label box was moved and presses the copy shortcut
- **THEN** the text on the clipboard holds the four numbers of its text box

#### Scenario: A pasted shape keeps the text box
- **WHEN** the clipboard holds a copy of a Turf whose label box was moved and the user presses the paste shortcut on the board
- **THEN** the pasted Turf draws its label in the same box as the original

#### Scenario: A copy of a Base member keeps its text box
- **WHEN** the user duplicates a Base that holds a Crew whose label box was moved
- **THEN** the copied Crew draws its label in the same box as the original

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Crew bar with no text box and gives the copy a moved text box
- **THEN** the original has no text box and keeps the box of its text

#### Scenario: A shape with no text box copies as none
- **WHEN** the user copies a Base with no text box and pastes it
- **THEN** the pasted Base has no text box, and its label is drawn in a box that hugs its text

### Requirement: Pasting the same copy again cascades

The system SHALL keep a memory of the last paste, so that a user who pastes the same clipboard content again with the pointer at the same place sees the copies instead of stacking them. When the clipboard holds the content of the previous paste and the paste center equals the center of that paste, the pasted group SHALL be placed 24 document units further right and 24 further down than the previous paste of that content, cumulatively: the second paste 24 units away, the third 48, and so on. Each paste SHALL otherwise follow the rules of "Pasting shapes": the center of the pasted group, with its cumulative offset, is the point the paste would put at the pointer, and the non-overlap rule then places a group that holds a Base beside the Bases it would overlap. The memory SHALL hold one content and one place, and SHALL be dropped when the clipboard content changes, when the paste center changes, when another content is pasted, and when another command changes the document (a move, a resize, a creation, a deletion, a duplicate, a cut, a group command, a composition command, an undo or a redo). The cascade SHALL belong to the paste alone: the duplicate command (Cmd/Ctrl+D) SHALL keep its own 24-unit offset and SHALL neither read nor write the memory. Each paste SHALL remain one undo step, and reading the clipboard SHALL change nothing.

#### Scenario: Three pastes at the same place cascade by 24

- **WHEN** the clipboard holds a copy of a Crew bar and the user presses the paste shortcut three times with the pointer resting on the same point of the board
- **THEN** the three new bars are 24 and 48 document units right and down from the first one, only the last pasted bar is selected, and the history holds three steps

#### Scenario: A paste after the pointer moved starts again

- **WHEN** the clipboard holds a copy of a Crew bar, the user pastes it at a point, pastes it again at another point, and then pastes it again at the first point
- **THEN** the second paste is at its own point with no offset, and the third is at the first point with no offset

#### Scenario: Another copy resets the cascade

- **WHEN** the user pastes a copy of a Crew bar twice at the same point, copies a Turf, and pastes the Turf at that same point
- **THEN** the Turf is at the point with no offset, and a later paste of the Crew bar at the point starts again with no offset

#### Scenario: Another command resets the cascade

- **WHEN** the user pastes a copy of a Crew bar, drags the pasted bar, and pastes the same copy again at the same point
- **THEN** the second paste is at the point with no offset

#### Scenario: The cascade moves no shape already on the board

- **WHEN** the user pastes a copy of a Crew bar three times at the same point
- **THEN** the first and the second pasted bar have not moved when the third is added, and no other shape of the document has moved

### Requirement: A copy keeps the angle

The system SHALL keep the angle of a shape (see `rotation`) in every duplicate, copy and paste, like its text, its size and its fill: a shape that carries an angle SHALL give copies with the same angle and the same turned drawing, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the angle of each copied shape. A copy SHALL keep the angle of a Post-it or of a free text without changing its kind, and a shape of a kind that does not rotate SHALL copy as it is, upright. Pasting SHALL give each pasted shape the angle it was copied with, SHALL NOT change the angle of the shapes already in the document and SHALL keep the placement rule of the paste, which is computed from the centre of the pasted group and never from its bounding box. A copy SHALL NOT change the angle or the position of its original.

#### Scenario: A duplicate keeps the angle
- **WHEN** the user selects a Post-it that carries the angle 30 and presses the duplicate shortcut
- **THEN** the copy carries the angle 30, is drawn turned by 30 degrees like its original, and is 24 document units to the right and 24 down from it

#### Scenario: A pasted shape keeps the angle
- **WHEN** the user copies a Post-it that carries the angle 30 and pastes it with the pointer over the board
- **THEN** the pasted Post-it carries the angle 30, its centre is the document point under the pointer, and the angle of the original is unchanged

### Requirement: A copy keeps the color of a Post-it

The system SHALL keep the color of a Post-it (see `post-it`) in every duplicate, copy and paste,
like its text, its font, its text color and its angle. A Post-it with a color SHALL give
copies with the same color, a Post-it in the default yellow SHALL give copies in the default
yellow, and the text of the clipboard SHALL hold the color of each copied Post-it. Pasting SHALL
give each pasted Post-it the color it was copied with, in the window it is pasted into, SHALL NOT
change the color of the shapes already in the document, and SHALL NOT give a color to a shape that
is not a Post-it. A copy SHALL NOT change the color of its original.

#### Scenario: A duplicate keeps the color
- **WHEN** the user selects a Post-it drawn Green and presses the duplicate shortcut
- **THEN** the copy is drawn green too and the document holds the color for it

#### Scenario: The copy holds the color
- **WHEN** the user selects a Post-it drawn Blue and presses the copy shortcut
- **THEN** the text on the clipboard holds the color of the Post-it

#### Scenario: A pasted Post-it keeps the color
- **WHEN** the clipboard holds a copy of a Post-it drawn Pink and the user presses the paste shortcut on the board
- **THEN** the pasted Post-it is drawn `#ffd1dc` and the document holds the color for it

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Post-it with no color and gives the copy the Grey color
- **THEN** the original still holds no color and is drawn in the default yellow of its kind

### Requirement: A document holds one legend, so a legend is not pasted or duplicated beside it

The system SHALL copy and cut the legend like any other shape: it is part of the shapes a copy holds, with its kind, its position and its size, and nothing of its rows (the rows are derived, see `legend`), and cutting it deletes it as one undo step. The system SHALL refuse to add a second legend to a page by a paste or by a duplicate: while the current page holds a legend, a legend that a paste would add, that the shortcut of duplication would add, or that a drag with Alt held would add SHALL NOT be added, while every other shape of the same copy or of the same selection is added as the clipboard and the duplication say. A copy or a selection that holds nothing but the legend, pasted or duplicated while the current page holds a legend, SHALL change nothing: no shape added, the selection kept, no undo step, no alert, as for a clipboard text this application ignores. The refusal SHALL NOT clear the clipboard. A paste SHALL add the legend when the current page holds none, as after a cut of the legend, on another page or in another document: the legend is then placed like any pasted shape, its size is the size of its rows at once, and it is one undo step with the other shapes of the paste. The refusal SHALL be silent: the user is free to do anything, and the one-legend rule is the editor's, not a warning. The legend that a copy of several shapes brings to a document that holds none SHALL list the shapes of the page it is pasted on, not those of the copy.

#### Scenario: Copy holds the legend and no rows
- **WHEN** the user selects the legend of a document that holds a Governance Crew and presses the copy shortcut
- **THEN** the system clipboard holds a copy of this application that holds one shape of the kind `legend`, and no name of a row

#### Scenario: A legend is not pasted beside the existing one
- **WHEN** the user selects the legend, copies it and presses the paste shortcut
- **THEN** the document still holds exactly one legend, no shape is added, the selection is kept and the history holds no new step

#### Scenario: A legend is not duplicated beside the existing one
- **WHEN** the user selects the legend and presses the duplicate shortcut
- **THEN** the document still holds exactly one legend, the selection is kept and the history holds no new step

#### Scenario: Duplicating the legend with Alt held adds nothing
- **WHEN** the user holds Alt and drags the legend
- **THEN** the legend moves as a drag moves it, no copy of it is added, and the document still holds exactly one legend

#### Scenario: The other shapes of a copy are pasted
- **WHEN** the user selects a Crew bar and the legend, copies them and presses the paste shortcut
- **THEN** one Crew bar is added, the document still holds exactly one legend, and the pasted Crew bar is the only selected shape

#### Scenario: The other shapes of a selection are duplicated
- **WHEN** the user selects a Crew bar and the legend and presses the duplicate shortcut
- **THEN** one Crew bar is added 24 units to the right and 24 down, and the document still holds exactly one legend

#### Scenario: Cut and paste moves the legend
- **WHEN** the user selects the legend, cuts it and presses the paste shortcut with the pointer over the board
- **THEN** the document holds one legend again, its center is the document point under the pointer, within one hundredth of a document unit, it is the only selected shape, and it lists the symbols of the document

#### Scenario: A legend pasted into another document lists that document
- **WHEN** the user copies the legend of a document that holds a Governance Crew and pastes it into a document that holds a Market Forum and no legend
- **THEN** the pasted legend holds the row "Market Forum" and none for the Governance Crew

### Requirement: Pasting what this application did not copy

The system SHALL paste, when the user presses Cmd+V on macOS or Ctrl+V elsewhere (or chooses Paste in the Edit menu of the desktop app) and the clipboard does not hold a copy made by this application, the picture or the text that it holds, in this order of priority: first the application's own marked copy, which keeps priority over both (see "Pasting shapes"), then a picture (see "A picture on the system clipboard is pasted as an image" in `image-import`), then a text. The text SHALL be taken from the `text/html` content of the clipboard when the clipboard carries HTML that is not a copy of code and that gives a text that is not blank, converted as "A pasted HTML keeps the formatting the text format can hold" states; otherwise it SHALL be taken from the `text/plain` content, read as "A pasted Markdown text is read as formatting" states. HTML is a **copy of code** when every character of its text lies inside a `pre` or a `code` element or inside an element whose style keeps the white space (`white-space: pre` or `pre-wrap`), as a code editor writes it: its plain text is then the text. A plain text that is not read as Markdown SHALL be pasted as paragraphs, every character as typed: line breaks (CRLF, CR and LF alike) separate paragraphs and are kept, empty paragraphs between two others are kept, line breaks at the end of the text are dropped. The system SHALL create from a text **one free Text** (see `free-text`, "A free text can be created by pasting a text"). A text of **at most 10 000 characters** SHALL be pasted whole, the characters counted being the Unicode characters that the free Text draws (the markers of the format not counted, each paragraph break counted as one, the line breaks of a plain text normalized to one each); a longer text SHALL be cut after its 10 000th character, keeping the formatting of what is kept, and the system SHALL say so in an alert in the window where the user pasted, in the interface language ("The text was cut to 10 000 characters."), which goes away when the user pastes a text or a picture with success, opens a file or imports an image with success. A text that gives nothing but spaces and line breaks, an empty text, and a clipboard whose HTML gives no text and whose plain text is blank or missing, SHALL be ignored: no shape, no alert, no undo step, the selection kept. The free Text SHALL be centered on the point under the pointer, on the last point where the pointer was over the board, or on the center of the visible board if it has not been over it, as a paste of shapes is; it SHALL replace the selection and be the only selected shape; it SHALL NOT be open for editing. A paste of a text, formatted or not, SHALL be one undo step (see `undo-redo`) and, as a creation, SHALL drop the memory of the cascade of "Pasting the same copy again cascades"; pasting the same text again at the same place SHALL cascade like any other paste of the same content. While a shape is open for editing a paste belongs to the text being edited, whatever the clipboard holds (see "A formatted text pasted into an open text is converted like a paste on the board" in `rich-text`); while a drag, a resize or a brush runs nothing is pasted; and in the laser mode nothing is pasted (see `laser-pointer`, "The board is inert while the mode is on"). The Paste item of the Edit menu of the desktop app SHALL give the page the HTML of the system clipboard as the paste shortcut does, so that the same conversion applies.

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
- **WHEN** the clipboard holds, as plain text only, the lines `a # b`, `2 * 3 = 6`, `-tiret`, `++plus++` and `::center:: x`, none of which is a construct of Markdown, and the user pastes
- **THEN** the free Text draws the five lines as typed, with no heading, no bullet, no mark and no alignment, and the text in the document reads back as the same five lines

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

#### Scenario: The markers of the format are not counted
- **WHEN** the clipboard holds, as plain text only, `**` followed by 10 000 letters "a" and `**`, and the user pastes
- **THEN** the free Text holds the 10 000 letters in bold and no alert is shown

#### Scenario: A long formatted HTML is cut with a message
- **WHEN** the clipboard holds the HTML `<b>` followed by 12 000 letters "a" and `</b>`, with the same letters as plain text, and the user pastes
- **THEN** the free Text holds the first 10 000 letters in bold, and an alert says that the text was cut to 10 000 characters

#### Scenario: HTML is read for its formatting
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b> <a href="https://example.com">le lien</a>` and the plain text "Bonjour le lien", and the user pastes
- **THEN** the free Text draws "Bonjour" in bold and "le lien" as a link, and its text in the document is `**Bonjour** [le lien](https://example.com)`

#### Scenario: HTML is read as its plain text
- **WHEN** the clipboard holds HTML written by a code editor for the line `const a = 2 * 3;` (a `div` whose style holds `white-space: pre`, with colored spans) and the plain text `const a = 2 * 3;`, and the user pastes
- **THEN** the free Text draws `const a = 2 * 3;` as typed, with no mark, and has no text color and no font of its own

#### Scenario: HTML without plain text pastes its text
- **WHEN** the clipboard holds the HTML `<b>Bonjour</b>` and no plain text, and the user pastes
- **THEN** one free Text is added whose text in the document is `**Bonjour**`

#### Scenario: HTML that gives no text falls back on the plain text
- **WHEN** the clipboard holds the HTML `<img src="https://unfix.com/a.png">` and the plain text "Plan", and the user pastes
- **THEN** one free Text whose text is "Plan" is added and no image is added

#### Scenario: HTML without plain text pastes nothing
- **WHEN** the clipboard holds the HTML `<img src="https://unfix.com/a.png">` and no plain text, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected and the history holds no new step

#### Scenario: A blank text pastes nothing
- **WHEN** the clipboard holds three spaces and two line breaks, a Crew bar is selected and the user pastes
- **THEN** the document is unchanged, the Crew bar is still selected, no alert is shown and the history holds no new step

#### Scenario: The application's own copy keeps priority over a picture and a text
- **WHEN** the clipboard holds a copy of a Crew bar made by this application as its plain text, and also a PNG file and the HTML `<b>Plan</b>`, and the user pastes
- **THEN** a Crew bar is added, no image and no free Text is added

#### Scenario: A picture keeps priority over a formatted text
- **WHEN** the clipboard holds a PNG file, the HTML `<b>Plan</b>` and the plain text "Plan", and the user pastes
- **THEN** one image is added and no free Text is added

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

#### Scenario: A formatted paste is one undo step
- **WHEN** the clipboard holds the HTML `<h2>Plan</h2><ul><li><i>Un</i></li></ul>`, the user pastes, presses undo, then presses redo
- **THEN** after the undo the document holds no free Text, and after the redo it holds one free Text whose text is the two lines `**Plan**` and `- *Un*`, and nothing is selected (undo and redo select nothing, see `undo-redo`)

#### Scenario: A paste of a text while a text is open belongs to the open text
- **WHEN** a post-it is open for editing, the clipboard holds the text "Plan" and the user pastes
- **THEN** no free Text is added to the document and the word "Plan" is in the text being edited

#### Scenario: Nothing is pasted in the laser mode
- **WHEN** the laser mode is on, the clipboard holds a text, and the user presses the paste shortcut, then the clipboard holds a PNG file and the user presses it again
- **THEN** no free Text and no image is added, the history holds no new step and no alert is shown

#### Scenario: A formatted text is pasted from the Edit menu of the desktop app
- **WHEN** in the desktop app the system clipboard holds, written by the shell, the HTML `<b>Plan</b>` and the plain text "Plan", and the user chooses Paste in the Edit menu
- **THEN** one free Text is added to the document of the focused window, and its text in the document is `**Plan**`

### Requirement: A copy keeps the vertical alignment

The system SHALL keep the vertical alignment of a shape (see `text-style`) in every duplicate, copy and paste, like its text, its font, its text color and its text box: a shape with a vertical alignment SHALL give copies with the same alignment, a shape with none SHALL give copies with none, and the text of the clipboard SHALL hold the alignment of each copied shape. A copy of a Base SHALL carry the alignment of its members, whether or not the members themselves are copied. Pasting SHALL give each pasted shape the alignment it was copied with, SHALL NOT change the alignment of the shapes already in the document and SHALL NOT give an alignment to a shape of a kind that offers none. A copy SHALL NOT change the alignment of its original, and a copy carries a pasted label to the same place in its frame as the original.

#### Scenario: A duplicate keeps the vertical alignment
- **WHEN** the user selects a Turf holding "Field" with the bottom alignment and presses the duplicate shortcut
- **THEN** the new Turf draws its label at the bottom of its area and the document holds the bottom alignment for it

#### Scenario: The copy holds the vertical alignment
- **WHEN** the user selects a Governance Crew with the middle alignment and presses the copy shortcut
- **THEN** the text on the clipboard holds the middle alignment of the Crew

#### Scenario: A pasted shape keeps the vertical alignment
- **WHEN** the clipboard holds a copy of a Regional Forum with the bottom alignment and the user presses the paste shortcut on the board
- **THEN** the pasted Forum draws its label at the same place in its frame as the original

#### Scenario: A copy of a Base member keeps its alignment
- **WHEN** the user duplicates a Base that holds a Crew with the middle alignment
- **THEN** the copied Crew has the middle alignment

#### Scenario: A copy does not change the original
- **WHEN** the user duplicates a Turf with no vertical alignment and gives the copy the bottom alignment
- **THEN** the original has no vertical alignment and keeps its label at the top

#### Scenario: A shape with the default copies as the default
- **WHEN** the user copies a Base with no vertical alignment and pastes it
- **THEN** the pasted Base has no vertical alignment and draws its label at the top

### Requirement: Copying, cutting, pasting and duplicating act on the current page

The system SHALL copy, cut and duplicate the selected shapes of the current page and paste into the current page, and no other page is read or changed by them. A copy made on one page SHALL paste into another page of the same document, or into another document: the paste issues new ids for every shape and every group as it does anywhere (see "Pasting shapes"), so that no id of the document is held by two shapes, and the pasted shapes take their place, their parent and their group among the shapes of the page they are pasted into. A cut SHALL remove the shapes from the current page only, as one undo step on that page. The copy SHALL keep the shapes of the copy as they were whatever page is current when it is pasted, and the memory that cascades a copy pasted again (see "Pasting the same copy again cascades") SHALL be forgotten when the current page changes, so that the first paste on another page lands where the paste puts it and not shifted.

#### Scenario: A copy pastes into another page with new ids
- **WHEN** the user selects a Base on the first page, copies it, switches to the second page and presses the paste shortcut with the pointer over the board
- **THEN** the second page holds one Base centered on the pointer, its id differs from the id of the Base of the first page, the pasted Base is the only selected shape, and the first page is unchanged

#### Scenario: A cut moves a shape to another page
- **WHEN** the user selects a Crew bar on the first page, cuts it, switches to the second page and presses the paste shortcut
- **THEN** the first page no longer holds the Crew bar, the second page holds a Crew bar, and one undo removes it from the second page

#### Scenario: A duplicate stays on its page
- **WHEN** the user selects a Crew bar and presses the duplicate shortcut
- **THEN** the new Crew bar is on the current page and no other page changed

#### Scenario: A paste takes its parent among the shapes of its page
- **WHEN** the user copies a Crew bar on the first page, switches to the second page, which holds a Base, and pastes with the pointer over that Base
- **THEN** the pasted Crew bar is a member of the Base of the second page

#### Scenario: The cascade does not follow a switch
- **WHEN** the user pastes a copy twice on the first page, switches to the second page and pastes the same copy there
- **THEN** the shape lands centered on the pointer, with no cascade offset

### Requirement: A paste on another page is an undo step of that page

The system SHALL paste a copy made on one page into another page as pasting always does (see "Pasting shapes"): the shapes land centered on the pointer when it is over the board, a group of the copy is pasted as a new group with new ids, and the pasted shapes are the only selected ones. The page the copy was made on SHALL be unchanged. The paste SHALL be one undo step that belongs to the page it was pasted on: an undo while that page is current SHALL remove every pasted shape and group from it and change no other page, a redo SHALL give them back on that page, and an undo or a redo made while another page is current SHALL first make that page current (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`).

#### Scenario: A group copied on one page is pasted as a group on another
- **WHEN** the first page holds a group of a Crew bar and a Post-it, the user selects the group, copies it, switches to the second page and presses the paste shortcut with the pointer over the board
- **THEN** the second page holds a Crew bar and a Post-it in one new group, centered on the pointer, with ids that the shapes and the group of the first page do not have, both pasted shapes are selected, and the first page still holds its group unchanged

#### Scenario: Undoing a paste on another page
- **WHEN** the user copies a Crew bar on the first page, switches to the second page, pastes it, and presses undo once
- **THEN** the second page is still current and holds no Crew bar, the first page still holds its Crew bar, and a redo gives the pasted Crew bar back on the second page, with nothing selected (undo and redo select nothing, see "Duplicating, pasting and cutting are undo steps" in `undo-redo`)

#### Scenario: Undoing a paste from the page of the copy
- **WHEN** the user copies a Crew bar on the first page, switches to the second page, pastes it, switches back to the first page, and presses undo once
- **THEN** the second page is current, it holds no Crew bar, and the first page still holds its Crew bar

### Requirement: A copied connector keeps the attachments it can

The system SHALL copy a connector (see `connectors`) when it is part of what is copied, cut, duplicated with the shortcut or with a drag with Alt (see "Alt and a drag duplicate a shape" in `board-interaction`), as any shape: the copy of the connector SHALL keep its route kind, its style fields and its place among the copies in the paint order. An end attached to a shape **that is also copied** SHALL be attached to the copy of that shape, at the same anchor; an end attached to a shape **left out of the copy** SHALL become a free end at the point where it lay, and a free end SHALL stay free; the ends of the copy are then moved with the copies (by the offset of a duplicate, by the placement of a paste, by the pointer of a drag with Alt), and the route of the copy is computed again. In the text of the clipboard, an attached end SHALL name its shape by the id local to the copy; an end that names a shape that is not in the copy, a shape that is not connectable or no shape at all SHALL be pasted as a free end at the point it holds, and the paste SHALL NOT be refused for it. A copy SHALL hold only the connectors that are selected or inside a selected group: copying shapes SHALL NOT add the connectors that join them. A cut SHALL put on the clipboard what a copy of the same selection holds and SHALL then delete, with the cut shapes, the connectors attached to them (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`), in the same undo step, the connectors that were not selected leaving no copy on the clipboard. These rules SHALL hold when the copy is pasted on another page or in another document, where the attached ends point to the pasted shapes. Each paste, duplicate and drag with Alt SHALL stay one undo step.

#### Scenario: A duplicate of two joined elements and their connector stays joined
- **WHEN** two rectangles and the connector that joins them are selected and the user presses the duplicate shortcut
- **THEN** a second connector joins the two new rectangles at the same anchors, 24 document units to the right and 24 down from the first, and the first connector is unchanged

#### Scenario: A connector duplicated alone has free ends
- **WHEN** a connector attached at both ends is the only selected shape and the user presses the duplicate shortcut
- **THEN** a new connector exists with two free ends, each 24 units to the right and 24 down from the matching end of the first, and no rectangle was added

#### Scenario: A copy of a connector with one of its elements keeps that end
- **WHEN** a rectangle A and the connector from A to a rectangle B are selected, the user copies them and pastes with the pointer over the board
- **THEN** the pasted connector starts on the anchor of the pasted A and its other end is free, at the place of the end on B moved by the offset of the paste

#### Scenario: Copying joined shapes copies no connector
- **WHEN** two rectangles joined by a connector are selected without it, and the user copies them and pastes
- **THEN** two rectangles are pasted and no connector is added

#### Scenario: A copy pasted on another page keeps its attachments
- **WHEN** two rectangles and the connector that joins them are copied on the first page and pasted on the second page
- **THEN** the second page holds two rectangles and a connector attached to them, with ids that the first page does not have, and the first page is unchanged

#### Scenario: A cut deletes the connectors of the cut shapes
- **WHEN** rectangles A and B are joined by a connector, the user selects A alone, cuts it, and pastes it
- **THEN** the cut removes A and the connector in one step, and the paste adds a rectangle and no connector

#### Scenario: An Alt drag of joined elements keeps them joined
- **WHEN** two rectangles and the connector that joins them are selected and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right
- **THEN** a new connector joins the two new rectangles, the originals and their connector have not changed, and one undo removes the three copies

#### Scenario: An end that names no copied shape is pasted free
- **WHEN** the clipboard holds a copy of this application with a connector whose end names a shape that is not in the copy, and the user pastes it
- **THEN** the connector is pasted with that end free at the point the copy holds for it, moved by the offset of the paste, and no error is shown

### Requirement: A copy keeps the marks of a text

The system SHALL keep the strikethrough and the links of the text of a shape (see "Strikethrough" and "Links" in `rich-text`) in every duplicate, copy and paste of shapes, like the rest of its text: the text of a copy SHALL be the text of its original, character for character, the text of the clipboard SHALL hold it so, and a pasted shape SHALL draw the line through and the links as its original does. A copy SHALL NOT change the text of its original. While a text is open for editing, a part of it copied with the copy shortcut and pasted with the paste shortcut into a text open for editing, the same or another, in the same window, SHALL keep its strikethrough and its links with their addresses, and the pasted text SHALL be written in the format of `rich-text` when the edit session ends; a link of a scheme that `rich-text` does not accept SHALL keep its text and lose its address.

#### Scenario: A duplicate keeps the marks
- **WHEN** a Post-it holds `~~Plan~~ [unFIX](https://unfix.com)` and the user selects it and presses the duplicate shortcut
- **THEN** the copy holds the text `~~Plan~~ [unFIX](https://unfix.com)`, and draws "Plan" struck through and "unFIX" underlined and `#0470a5`

#### Scenario: The copy holds the marks
- **WHEN** a Post-it holds `~~Plan~~ [unFIX](https://unfix.com)` and the user selects it and presses the copy shortcut
- **THEN** the text on the clipboard holds the text `~~Plan~~ [unFIX](https://unfix.com)` for the Post-it

#### Scenario: A pasted shape keeps the marks
- **WHEN** the user copies a Post-it holding `~~Plan~~ [unFIX](https://unfix.com)` and presses the paste shortcut on the board
- **THEN** the pasted Post-it holds the text `~~Plan~~ [unFIX](https://unfix.com)`, draws "Plan" struck through and "unFIX" underlined and `#0470a5`, and the original is unchanged

#### Scenario: Formatted text copied inside a text keeps its marks
- **WHEN** a Post-it holding `~~Plan~~ [unFIX](https://unfix.com)` is open for editing, the user selects all its text, presses the copy shortcut, leaves the edit mode, opens an empty Post-it, presses the paste shortcut and leaves the edit mode
- **THEN** the second Post-it holds the text `~~Plan~~ [unFIX](https://unfix.com)`, and the first one is unchanged

### Requirement: A pasted HTML keeps the formatting the text format can hold

The system SHALL convert the HTML of a pasted text into the text format of `rich-text`, keeping what that format can express and nothing else, whatever application wrote the HTML (a web page, Word, Google Docs, Notion, Slack, a Markdown application):

- **Marks.** Bold from `b` and `strong` and from a `font-weight` style of 600 or more, or `bold`; italic from `i` and `em` and from a `font-style: italic` (or `oblique`) style; underline from `u` and from a `text-decoration` style that holds `underline`; strikethrough from `s`, `del` and `strike` and from a `text-decoration` style that holds `line-through`. A style on an element SHALL decide over the tag it is on and over what the element inherits: a `font-weight` under 600 (or `normal`, `lighter`) takes the bold away, a `font-style: normal` takes the italic away, as Google Docs writes a whole copy inside `<b style="font-weight:normal">`. The underline of a text that is also a link SHALL NOT be kept, a link being drawn underlined.
- **Links.** An `a` element whose `href` has the scheme `http`, `https` or `mailto` (in any case) SHALL make its text a link to that address; any other address (another scheme, `javascript:` among them, a relative address, none) SHALL keep the text and drop the link.
- **Paragraphs.** Every block (a paragraph, a `div`, a heading, a list item, a table row, a quote, a `pre`) SHALL start a paragraph, and a `br` SHALL end one. Spaces, tabs and line breaks of the HTML SHALL collapse to one space and be dropped at the start and at the end of a paragraph, as a browser draws them, except inside a `pre` or an element whose style keeps the white space, where every line break makes a paragraph. A non-breaking space SHALL be a space. A block that holds no text SHALL give no paragraph, except an explicitly empty paragraph (a `p` or `div` that holds nothing but a `br`), which SHALL give an empty paragraph between two others; no empty paragraph is kept at the start or at the end.
- **Bulleted lists.** Each `li` of a `ul` SHALL be a bullet item; an item of a list nested in an item SHALL be a bullet item too, at the same level, after the item that holds it. A paragraph that Word writes as an item of a list (its style holds `mso-list`) and whose text starts with a bullet glyph (`·`, `•`, `o`, `§`, `▪`, `-`, `–`) followed by spaces SHALL be a bullet item without the glyph.
- **Numbered lists.** Each `li` of an `ol` SHALL be a plain paragraph that starts with its number, a period and a space (`1. `, `2. `), the numbers counting from the `start` attribute of the list when it is a whole number, else from 1. A Word item whose text starts with a number SHALL keep its text as it is.
- **Headings.** An `h1` to `h6` SHALL be a plain paragraph whose whole text is bold; no heading of `rich-text` is created from a paste.
- **Tables.** A `table` SHALL be flattened: one paragraph per row, the text of its cells joined by an em dash between two spaces (` — `), an empty cell left out and a row with no text giving no paragraph; the rows of the `thead`, and a first row made only of `th` cells, SHALL be header rows, whose whole paragraph is bold. The blocks inside a cell are joined by a space. No table and no shape other than the free Text is created.
- **Dropped.** Colors, fonts, sizes, backgrounds, alignment, classes, ids and every other attribute SHALL be dropped. The content of `script`, `style`, `template`, `noscript`, `head`, `title`, `iframe`, `object`, `embed`, `svg`, `math`, `canvas`, `audio`, `video`, `img`, `picture`, `input`, `select` and `textarea` SHALL be dropped whole; any other element SHALL give its text with the marks above.
- **Characters.** The text of the HTML SHALL be kept as its characters: a character that the format of `rich-text` reads as format (`*`, `#`, `[`, `~`) SHALL be written after a backslash so that it is drawn as typed; the HTML is never read as Markdown.
- **Safety.** The HTML SHALL be read into a document that is never shown, never attached to the page and runs nothing: no script runs, no event handler is called, no image or other resource is requested, and no markup of the source is kept in the document. The conversion SHALL never fail: any HTML gives a text, possibly empty.

#### Scenario: Bold from tags is kept
- **WHEN** the clipboard holds the HTML `<b>Plan</b> de la <strong>semaine</strong>` and the user pastes
- **THEN** the free Text draws "Plan" and "semaine" in bold, and its text in the document is `**Plan** de la **semaine**`

#### Scenario: Italic and underline from tags are kept
- **WHEN** the clipboard holds the HTML `<i>un</i> <em>deux</em> <u>trois</u>` and the user pastes
- **THEN** the text of the free Text in the document is `*un* *deux* ++trois++`

#### Scenario: Strikethrough from tags is kept
- **WHEN** the clipboard holds the HTML `<s>un</s> <del>deux</del> <strike>trois</strike>` and the user pastes
- **THEN** the free Text draws the three words struck through, and its text in the document is `~~un~~ ~~deux~~ ~~trois~~`

#### Scenario: The styles of Google Docs are read
- **WHEN** the clipboard holds the HTML `<b style="font-weight:normal;" id="docs-internal-guid-1"><span style="font-weight:700">Gras</span> <span style="font-style:italic">penché</span> <span style="text-decoration:underline">souligné</span> <span style="text-decoration:line-through">barré</span> normal</b>` and the user pastes
- **THEN** the text of the free Text in the document is `**Gras** *penché* ++souligné++ ~~barré~~ normal`

#### Scenario: A weight under 600 is not bold
- **WHEN** the clipboard holds the HTML `<span style="font-weight:600">a</span> <span style="font-weight:500">b</span> <b><span style="font-weight:400">c</span></b>` and the user pastes
- **THEN** the text of the free Text in the document is `**a** b c`

#### Scenario: Links of the accepted schemes are kept
- **WHEN** the clipboard holds the HTML `<a href="https://unfix.com">unFIX</a> <a href="MAILTO:team@unfix.com">écrire</a> <a href="ftp://unfix.com">ftp</a> <a href="/relatif">rel</a>` and the user pastes
- **THEN** "unFIX" and "écrire" are drawn as links and "ftp" and "rel" as plain text, and the text of the free Text in the document is `[unFIX](https://unfix.com) [écrire](MAILTO:team@unfix.com) ftp rel`

#### Scenario: A link is not underlined twice
- **WHEN** the clipboard holds the HTML `<a href="https://unfix.com"><span style="text-decoration:underline">unFIX</span></a>` and the user pastes
- **THEN** the text of the free Text in the document is `[unFIX](https://unfix.com)`

#### Scenario: A bulleted list gives flat bullets
- **WHEN** the clipboard holds the HTML `<ul><li>Un</li><li>Deux<ul><li>Sous</li></ul></li><li>Trois</li></ul>` and the user pastes
- **THEN** the text of the free Text in the document is the four lines `- Un`, `- Deux`, `- Sous` and `- Trois`, drawn as four bullets at the same indentation

#### Scenario: A numbered list gives numbered lines
- **WHEN** the clipboard holds the HTML `<ol><li>Un</li><li>Deux</li></ol><ol start="7"><li>Sept</li></ol>` and the user pastes
- **THEN** the free Text draws the plain lines "1. Un", "2. Deux" and "7. Sept", with no bullet

#### Scenario: A Word list gives bullets
- **WHEN** the clipboard holds HTML written by Word for a bulleted list of the two items "Un" and "Deux" (paragraphs whose style holds `mso-list` and whose text starts with the glyph `·` and non-breaking spaces) and the user pastes
- **THEN** the text of the free Text in the document is the two lines `- Un` and `- Deux`

#### Scenario: Headings become bold lines
- **WHEN** the clipboard holds the HTML `<h1>Titre</h1><h4>Sous-titre</h4><p>Texte</p>` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Titre**`, `**Sous-titre**` and `Texte`, and no line is a heading

#### Scenario: A table is flattened with its header in bold
- **WHEN** the clipboard holds the HTML `<table><thead><tr><th>Équipe</th><th>Rôle</th></tr></thead><tbody><tr><td>Ops</td><td>Run</td></tr><tr><td>Dev</td><td></td></tr></tbody></table>` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Équipe — Rôle**`, `Ops — Run` and `Dev`, and no shape other than the free Text is added

#### Scenario: Paragraphs and line breaks of the HTML are kept
- **WHEN** the clipboard holds the HTML `<p>Un</p>`, a line break and two spaces, then `<p>Deux   trois</p><div>quatre<br>cinq</div><p><br></p><p>six</p>`, and the user pastes
- **THEN** the free Text holds the paragraphs "Un", "Deux trois", "quatre", "cinq", "" and "six"

#### Scenario: Colors, fonts, sizes and images are dropped
- **WHEN** the clipboard holds the HTML `<p class="x" style="color:red;font-family:Comic Sans MS;font-size:30px;background:yellow;text-align:center">Plan <img src="https://unfix.com/a.png"> <span style="color:blue">bleu</span> <mark>m</mark></p>` and the user pastes
- **THEN** the text of the free Text in the document is `Plan bleu m`, the free Text has no text color and no font of its own, its paragraph is aligned left, and the document holds no image

#### Scenario: Format characters of the HTML stay characters
- **WHEN** the clipboard holds the HTML `<p>2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)</p>` and the user pastes
- **THEN** the free Text draws `2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)` as typed, with no mark and no link, and the text in the document reads back as those characters

#### Scenario: A hostile HTML yields a safe text
- **WHEN** the clipboard holds the HTML `<script>window.pwned = 1</script><img src="https://unfix.com/x.png" onerror="window.pwned = 2"><b onclick="window.pwned = 3" onmouseover="window.pwned = 4">gras</b> <a href="javascript:window.pwned = 5">clic</a><style>body { display: none }</style>` and the user pastes, then moves the pointer over the free Text and clicks "clic" with the accelerator key held
- **THEN** the text of the free Text in the document is `**gras** clic` with no link, `window.pwned` is never set, no request for `x.png` is made, the page is still shown, no address is opened, and no element of the board carries an `onclick`, `onerror` or `onmouseover` attribute

#### Scenario: A copy of code is read from its plain text
- **WHEN** the clipboard holds HTML written by VS Code for a Markdown file (a `div` whose style holds `white-space: pre`, with colored spans around `**gras**`) and the plain text `**gras**`, and the user pastes
- **THEN** the free Text draws "gras" in bold, and its text in the document is `**gras**`

### Requirement: A pasted Markdown text is read as formatting

The system SHALL read a pasted plain text (one that is not taken from HTML, see "Pasting what this application did not copy") as Markdown when it holds at least one of these constructs, and SHALL paste it as typed otherwise:

- **Marks.** `**x**` and `__x__` give bold, `*x*` and `_x_` give italic, `~~x~~` gives strikethrough; marks may nest (`***x***` is bold and italic). A delimiter SHALL open only when it is followed by a character that is not a space, SHALL close only when it is preceded by a character that is not a space, and SHALL be at a word boundary: the opening delimiter is not preceded by a letter or a digit and the closing delimiter is not followed by a letter or a digit. A `*` or a `_` that has no match under these rules, such as in `2*3*4`, `a * b` or `snake_case_name`, SHALL stay a character.
- **Links.** `[text](address)` gives a link when the address has the scheme `http`, `https` or `mailto`; with any other address it gives the text alone. An image `![text](address)` SHALL be dropped whole.
- **Bullets.** A line that starts, after any indentation, with `- `, `* ` or `+ ` SHALL be a bullet item; an indented (nested) item SHALL be a flat bullet item, like the others.
- **Numbered lines.** A line that starts, after any indentation, with a whole number, a period and a space SHALL be a plain paragraph that keeps its number as typed, without its indentation.
- **Headings.** A line that starts with one to six `#` and a space SHALL be a plain paragraph whose whole text is bold.
- **Tables.** A line with at least one `|`, followed by a separator line made of `|`, `-`, `:` and spaces with at least one `|` and one `-` in each cell, and the lines with a `|` that follow, SHALL be a table, flattened as the tables of HTML are (see "A pasted HTML keeps the formatting the text format can hold"): the first line is the header row, in bold, the separator line gives no paragraph, the outer `|` of a line are dropped, and a `\|` is a `|` inside a cell.
- **Escapes.** A backslash before a punctuation character of Markdown SHALL give that character as typed.
- **Paragraphs.** Every line SHALL be a paragraph, as for a plain text; the line breaks, the empty lines and the cut follow "Pasting what this application did not copy".

A text that holds a **fenced code block** (a line that starts, after at most three spaces, with three backticks or three tildes), and a text that is **mostly code** (at least half of its lines that are not blank end with `;`, `{` or `}`, or start with a tab or four spaces and are not a bullet or a numbered line), SHALL be pasted as typed, whatever constructs it holds. Underline, alignment and the other markers of the format of `rich-text` are not constructs of Markdown: `++x++` and `::center::` SHALL stay characters.

#### Scenario: Markdown marks are converted
- **WHEN** the clipboard holds the plain text `**gras** __fort__ *penché* _incliné_ ~~barré~~ ***les deux***` and the user pastes
- **THEN** the free Text draws each word with its mark, and its text in the document is `**gras** **fort** *penché* *incliné* ~~barré~~ ***les deux***`

#### Scenario: A Markdown link is converted
- **WHEN** the clipboard holds the plain text `Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)` and the user pastes
- **THEN** "unFIX" and "écrire" are drawn as links, and the text in the document is `Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)`

#### Scenario: A Markdown link of another scheme keeps its text only
- **WHEN** the clipboard holds the plain text `**Note** [clic](javascript:alert(1))` and the user pastes
- **THEN** the text of the free Text in the document is `**Note** clic`, and "clic" is not a link

#### Scenario: A Markdown image is dropped
- **WHEN** the clipboard holds the plain text `**Plan** ![logo](https://unfix.com/logo.png) fin` and the user pastes
- **THEN** the text of the free Text in the document is `**Plan**  fin` and the document holds no image

#### Scenario: Markdown bullets become flat bullets
- **WHEN** the clipboard holds the lines `- Un`, `* Deux`, `+ Trois` and `    - Sous` and the user pastes
- **THEN** the text of the free Text in the document is the four lines `- Un`, `- Deux`, `- Trois` and `- Sous`, drawn as four bullets at the same indentation

#### Scenario: Markdown numbered lines stay numbered lines
- **WHEN** the clipboard holds the lines `1. Un`, `2. **Deux**` and `   3. Trois` and the user pastes
- **THEN** the free Text draws the plain lines "1. Un", "2. Deux" with "Deux" in bold, and "3. Trois", with no bullet

#### Scenario: Markdown headings become bold lines
- **WHEN** the clipboard holds the lines `# Titre`, `###### Petit` and `#pas-un-titre` and the user pastes
- **THEN** the text of the free Text in the document is the lines `**Titre**`, `**Petit**` and the characters `#pas-un-titre` as typed, and no line is a heading

#### Scenario: A Markdown table is flattened with its header in bold
- **WHEN** the clipboard holds the lines `| Équipe | Rôle |`, `|---|:--:|`, `| Ops | **Run** |` and `| Dev | a \| b |` and the user pastes
- **THEN** the text of the free Text in the document is the three lines `**Équipe — Rôle**`, `Ops — **Run**` and `Dev — a | b`

#### Scenario: An isolated star or underscore is never converted
- **WHEN** the clipboard holds the plain text `**Prix** : 2*3*4 = 24, a * b, snake_case_name et _x` and the user pastes
- **THEN** "Prix" is drawn in bold, and the rest is drawn as typed: `: 2*3*4 = 24, a * b, snake_case_name et _x`

#### Scenario: A backslash escapes a Markdown character
- **WHEN** the clipboard holds the plain text `**gras** et \*étoiles\*` and the user pastes
- **THEN** "gras" is drawn in bold, and "*étoiles*" is drawn with its two stars and in no italic

#### Scenario: A fenced code block is pasted raw
- **WHEN** the clipboard holds the lines "```", `**gras**`, `- point` and "```" and the user pastes
- **THEN** the free Text draws the four lines as typed, with no bold and no bullet

#### Scenario: A text that is mostly code is pasted raw
- **WHEN** the clipboard holds the lines `const a = 2 * 3;`, `if (a) {`, `  **b** = a;` and `}` and the user pastes
- **THEN** the free Text draws the four lines as typed, with no bold

#### Scenario: A text with no Markdown construct is pasted as typed
- **WHEN** the clipboard holds the plain text `Prix: 2*3 et snake_case` and the user pastes
- **THEN** the free Text draws `Prix: 2*3 et snake_case` as typed

### Requirement: A copy keeps the document color references it can

The system SHALL keep, in every copy, cut, duplicate and drag with Alt, the colors of a shape (its text color, disc color, stroke and fill) as it keeps them today, and SHALL carry with each of them its reference to a slot of the document colors (see "A document color picked for an element follows its slot" in `shape-toolbar`): the text of the clipboard SHALL hold, for each copied shape, the references it holds, by slot number. The text of the clipboard SHALL still hold no setting of the document: the document colors themselves are not copied. When the copy is pasted, a duplicated or Alt-dragged shape included, each reference SHALL be **kept only when the slot of that number in the document pasted into is filled with the same hex** as the field of the pasted shape (compared without regard to case); otherwise the pasted shape SHALL keep the hex and SHALL lose that reference. A paste SHALL therefore never recolor a shape: every pasted shape is drawn with the colors it was copied with. A duplicate and a drag with Alt, which stay in the same document, SHALL keep every reference whose slot still holds the hex. A reference that names a number other than 1 to 6, or that is not a number, SHALL be dropped on paste and SHALL NOT refuse the paste. A copy SHALL NOT change the references of its original, and each paste, duplicate and drag with Alt SHALL stay one undo step.

#### Scenario: The copy holds the references
- **WHEN** slot 2 holds `#336699`, a Post-it whose text color references slot 2 is selected and the user presses the copy shortcut
- **THEN** the text on the clipboard holds the text color `#336699` and a reference to slot 2 for the Post-it, and holds no document color

#### Scenario: Paste within the document keeps the reference
- **WHEN** slot 2 holds `#336699`, the user copies a rectangle whose stroke references slot 2, pastes it, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** both the original and the pasted rectangle are drawn with the stroke `#aa3300`

#### Scenario: Duplicate keeps the reference
- **WHEN** slot 2 holds `#336699`, the user duplicates a Turf whose disc references slot 2 with the duplicate shortcut
- **THEN** the copy holds the disc color `#336699` and a reference to slot 2

#### Scenario: Paste into a document whose slot differs drops the reference
- **WHEN** slot 2 holds `#336699` in a first window, the user copies a Post-it whose text color references slot 2, opens a file whose slot 2 holds `#aa3300` in a second window and pastes there
- **THEN** the pasted Post-it is drawn `#336699` and holds no reference, and the Post-its of the second window that reference slot 2 are unchanged

#### Scenario: Paste into a document with the same slot keeps the reference
- **WHEN** a first window and a second window both hold `#336699` in slot 2, and the user copies a connector whose line references slot 2 in the first and pastes it in the second
- **THEN** the pasted connector holds the stroke `#336699` and a reference to slot 2

### Requirement: Copies take ids of the author seed

The system SHALL issue the ids of the shapes and groups made by a duplicate (by the shortcut or by the drag with Alt held) and by a paste in the form of the author seed of the session where the gesture is made (see "New ids carry the author seed of the session" in `board-core`), whatever the form of the ids of the originals and whatever session made the copy.

#### Scenario: A duplicate carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding a Post-it `postIt-0`
- **WHEN** the user selects the Post-it and presses Cmd/Ctrl+D
- **THEN** the copy has an id that starts with `postIt-ab-`

#### Scenario: A paste from another session takes this session's seed
- **GIVEN** a Post-it copied from a page whose session has the author seed `cd`
- **WHEN** the user pastes it with Cmd/Ctrl+V in a page whose session has the author seed `ab`
- **THEN** the pasted Post-it has an id that starts with `postIt-ab-`

### Requirement: The context menu runs the clipboard commands

Cut, Copy, Paste and Duplicate of the context menu (see `stacking-order`) SHALL do exactly what their shortcuts do: the same text on the system clipboard, the same shapes deleted, pasted or duplicated, the same selection after, and the same undo step. Copy, Cut and Paste SHALL go through the clipboard of the system. Cut SHALL act as the cut shortcut: it writes the copy of the selection on the clipboard, then deletes what the Delete key deletes, as one undo step; with nothing to copy it does nothing. The shortcut's write cannot be refused; when the browser refuses the menu's write, Cut SHALL delete nothing and show nothing, so that no shape is lost. Paste SHALL be disabled only where the page reads the clipboard without asking (the desktop app) and it holds nothing the board can paste; elsewhere it stays enabled.

#### Scenario: Copy from the menu puts the shapes on the clipboard
- **WHEN** the user selects a Crew bar, right clicks it and chooses Copy
- **THEN** the system clipboard holds a text that this application recognizes as a copy of one Crew bar, the menu is closed, the bar is still selected and the history holds no new step

#### Scenario: Cut from the menu moves the shapes to the clipboard
- **WHEN** the user selects a Post-it, right clicks it and chooses Cut
- **THEN** the Post-it is gone, nothing is selected, and the system clipboard holds a copy of one Post-it that this application recognizes

#### Scenario: Duplicate from the menu makes an offset copy
- **WHEN** the user selects a Crew bar outside every Base, right clicks it and chooses Duplicate
- **THEN** the document holds one more Crew bar of the same size, 24 document units to the right and 24 down, and only the new bar is selected

#### Scenario: Paste from the menu pastes a copy of this application
- **WHEN** the user selects a Post-it, presses the copy shortcut, right clicks the Post-it and chooses Paste
- **THEN** the document holds one more Post-it of the same size and color, and only the new Post-it is selected

#### Scenario: Paste from the menu pastes a text
- **WHEN** the system clipboard holds the text "Plan de la semaine", the user right clicks an empty place of the board and chooses Paste
- **THEN** one free Text whose text is "Plan de la semaine" is added and it is the only selected shape

#### Scenario: Paste from the menu pastes a picture
- **WHEN** the system clipboard holds a PNG picture, the user right clicks an empty place of the board and chooses Paste
- **THEN** one image of the size of the picture is added and it is the only selected shape

#### Scenario: Paste from the menu does nothing with nothing to paste
- **WHEN** in a browser the system clipboard holds only spaces, a Post-it is selected, the user right clicks it and chooses Paste
- **THEN** the item was enabled, the menu is closed, no shape is added, the Post-it is still selected and the history holds no new step

### Requirement: Paste from a menu lands at the point of the menu

A paste chosen in a menu SHALL center what it pastes on the document point where the menu was opened, instead of the last point of the pointer: the point of the right click, or, for a menu opened by the keyboard, the center of the box of the selection. The non-overlap rule and the cascade of "Pasting the same copy again cascades" SHALL apply as for a paste by the shortcut.

#### Scenario: Paste from the board menu lands at the right click
- **WHEN** the user copies a Crew bar, right clicks an empty place of the board at a given point, moves the pointer over the menu and chooses Paste
- **THEN** the center of the new Crew bar is the document point of the right click, within one hundredth of a document unit, at any zoom level

#### Scenario: Paste from a menu opened by the keyboard lands on the selection
- **WHEN** the user copies a Crew bar, selects a Post-it far from it, presses Shift+F10 and chooses Paste
- **THEN** the center of the new Crew bar is the center of the box of the Post-it, within one hundredth of a document unit

### Requirement: A refused read of the clipboard shows a notice

When the browser refuses the page the reading of the clipboard for a Paste chosen in a menu, the system SHALL show in the alert of the page "The browser does not let the page read the clipboard: paste with Cmd+V." on macOS, with Ctrl+V on another system, and change nothing else. The notice SHALL go away as the alert of a cut text does.

#### Scenario: A refused read shows the notice
- **WHEN** in a browser that refuses the page the reading of the clipboard, on a system other than macOS, a Post-it is selected, the user right clicks an empty place of the board and chooses Paste
- **THEN** the alert reads "The browser does not let the page read the clipboard: paste with Ctrl+V.", no shape is added and the history holds no new step

#### Scenario: The notice goes away after a paste
- **WHEN** the notice of a refused read is shown, the clipboard holds the text "Plan" and the user presses the paste shortcut over the board
- **THEN** a free Text "Plan" is added and the alert is gone

### Requirement: A copied connector keeps its edited path

The system SHALL give the copy of a connector that holds a manual path the same path, moved with the copy, whether the copy is made by the duplicate shortcut, by copy and paste, or by an Alt drag that starts on another shape (see "Alt and a drag duplicate a shape" in `board-interaction`). The text of the clipboard SHALL hold the path, and the original SHALL NOT change.

#### Scenario: A duplicate keeps the edited curve
- **WHEN** a curve connector with free ends at (300, 300) and (500, 300) holds the knot (400, 200), is the only selected shape, and the user presses the duplicate shortcut
- **THEN** a new connector exists whose route is the route of the original moved 24 document units to the right and 24 down, knot included, and the original is unchanged

#### Scenario: Copy and paste keep the edited curve
- **WHEN** two rectangles and the edited curve that joins them are selected, the user copies them and pastes
- **THEN** the pasted connector joins the two pasted rectangles and holds a knot at the place of the original knot moved by the offset of the paste

#### Scenario: An Alt drag on another shape keeps the edited curve
- **WHEN** two rectangles and the edited curve that joins them, holding one knot, are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right at 100 % zoom with the magnet off
- **THEN** the new connector joins the two new rectangles and its route is the route of the original moved 200 document units to the right, knot included, and the original is unchanged

### Requirement: A copied connector keeps its edited right-angle route

The system SHALL give the copy of a right-angle connector that holds a manual route the same route, moved with the copy, whether the copy is made by the duplicate shortcut, by copy and paste, or by an Alt drag that starts on another shape (see "Alt and a drag duplicate a shape" in `board-interaction`). The text of the clipboard SHALL hold the `waypoints`, and the original SHALL NOT change.

#### Scenario: A duplicate keeps the edited right-angle route
- **WHEN** a right-angle connector with free ends at (300, 300) and (500, 300) holds the manual route (300, 300), (300, 200), (500, 200), (500, 300), is the only selected shape, and the user presses the duplicate shortcut
- **THEN** a new connector exists whose route is the route of the original moved 24 document units to the right and 24 down, and the original is unchanged

#### Scenario: Copy and paste keep the edited right-angle route
- **WHEN** two rectangles and the edited right-angle connector that joins them, holding one inserted point, are selected, the user copies them and pastes
- **THEN** the pasted connector joins the two pasted rectangles and holds a point at the place of the original inserted point moved by the offset of the paste

#### Scenario: An Alt drag on another shape keeps the edited right-angle route
- **WHEN** two rectangles and the edited right-angle connector that joins them, holding one inserted point, are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right at 100 % zoom with the magnet off
- **THEN** the new connector joins the two new rectangles and its route is the route of the original moved 200 document units to the right, and the original is unchanged
