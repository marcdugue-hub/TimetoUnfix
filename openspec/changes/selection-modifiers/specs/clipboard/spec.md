# Spec Delta

## MODIFIED Requirements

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
