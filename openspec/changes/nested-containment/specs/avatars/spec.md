# Spec Delta

## MODIFIED Requirements

### Requirement: An avatar is a member shape with a smiley

The system SHALL offer one kind of shape, the avatar, which stands for one person. It SHALL be created at 20 by 20 document units, with the face "grinning-face", the role Member and no name, when the user arms its tile and clicks the canvas (the same gesture as every other kind: see `shape-lifecycle`). It SHALL be a contained shape: it belongs to the topmost container drawn below it whose outline contains its center at creation — a Base, a Turf, a Crew or a Forum (see "Membership of a created shape" in `shape-lifecycle`) — or to none, and it moves with its parent and changes parent at the drop of a move. It SHALL be drawn in front of the Crews and behind the Post-it (see `unfix-shapes`). The avatar SHALL keep that size for good: the size it was created at, or the size written in the file it was read from. It cannot be resized, no resize handle is shown when it is selected, and no gesture, change of face, role or name, undo, redo, save or open changes its size. A size read from a file SHALL be kept as written: there is no migration and no change of the file format. The size, the face and the role are editor choices where `unfix/` is silent (no size is established, "Not established" in `unfix/02-lire-le-schema.md`).

#### Scenario: A click creates a default avatar
- **WHEN** the user presses the avatar tile and clicks the empty canvas
- **THEN** one avatar is created, 20 by 20, centered on the click, with the face "grinning-face", the role Member and no text, it is the only selected shape, and no tile is pressed

#### Scenario: An avatar created on a Base belongs to it
- **WHEN** the user creates an avatar with its center inside a Base
- **THEN** the avatar is a member of that Base and moves when the Base is dragged

#### Scenario: An avatar created on a Crew is contained by the Crew
- **WHEN** the user creates a Base, a Crew bar inside it, and an avatar whose center lies on the Crew bar
- **THEN** the avatar has the Crew bar as its parent

#### Scenario: An avatar follows its Crew
- **WHEN** a Crew bar holds two avatars and the user drags the Crew bar
- **THEN** both avatars move by the same offset as the Crew bar

#### Scenario: An avatar is drawn in front of a Crew
- **WHEN** a document holds a Capability Crew and the user creates an avatar over it
- **THEN** the avatar is after the Crew in the paint order, and a click on the avatar selects the avatar

#### Scenario: An avatar is drawn behind a post-it
- **WHEN** a document holds an avatar and the user creates a Post-it over it
- **THEN** the post-it is after the avatar in the paint order

#### Scenario: An avatar can be moved
- **WHEN** the user drags an avatar from one place of its Base to another
- **THEN** the avatar follows the pointer, and drops where the pointer is released

#### Scenario: An avatar shows no resize handle
- **WHEN** the user selects an avatar
- **THEN** no resize handle is shown around it, and the pointer over its edge shows no resize cursor

#### Scenario: An avatar cannot be resized by a drag on its edge
- **WHEN** the user presses on the edge of a selected avatar and drags away from its center
- **THEN** the avatar moves with the pointer and is still 20 by 20

#### Scenario: Nothing changes the size
- **WHEN** the user changes the face, the role and the name of an avatar, saves, opens the file, undoes and redoes
- **THEN** the avatar is 20 by 20 at every step

#### Scenario: An avatar read from a file keeps its size
- **WHEN** a document written before this change holds a 40 by 40 avatar and the user selects it, drags its edge, changes its face, its role and its name, undoes, redoes, saves and opens the file
- **THEN** the avatar is still 40 by 40 at every step, and the file still writes 40 by 40

### Requirement: An avatar can be deleted from its toolbar

The system SHALL delete the selected avatar when the user presses the Delete button of its toolbar, with no confirmation, with the same effect as the Delete key (see `shape-lifecycle`): the avatar leaves the document and the drawing, its parent and the other shapes of that parent stay, the selection is empty and the toolbar is gone, as one undo step.

#### Scenario: The Delete button removes the avatar
- **WHEN** the user selects an avatar and presses the Delete button of its toolbar
- **THEN** the avatar is gone from the document and from the drawing, nothing is selected and no toolbar is shown

#### Scenario: Deleting an avatar leaves its Base alone
- **WHEN** a Base holds a Crew bar and an avatar and the user deletes the avatar with the toolbar
- **THEN** the Base and the Crew bar are still there

#### Scenario: The Delete key does the same
- **WHEN** the user selects an avatar and presses the Delete key
- **THEN** the avatar is gone from the document and from the drawing, nothing is selected and no toolbar is shown
