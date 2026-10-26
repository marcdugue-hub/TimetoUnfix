# Spec Delta

## MODIFIED Requirements

### Requirement: Membership of a created shape

The system SHALL give a created shape the parent its place calls for when its kind can be contained (see `shape-definitions`): the **topmost container drawn below it** — a Base, a Turf, a Crew or a Forum that comes earlier in the paint order, so with a lower layer rank or an earlier place at the same rank — whose outline contains the **center** of the shape, never the shape itself nor one of its own descendants. When several containers below it contain the center, the one drawn last wins. A shape that can be contained SHALL then move with its parent as `board-interaction` states, and a container SHALL itself be contained by a lower container, so that a Crew, a Turf or a Forum may belong to a Turf or a Base. A kind that cannot be contained — the Post-it — SHALL never have a parent. A shape whose parent is recomputed later follows this same rule (see "The parent of a shape is recomputed when a move ends").

#### Scenario: A Crew bar created inside a Base becomes its member
- **WHEN** the user arms the Crew bar tool and clicks inside the ellipse of a Base, away from its outline
- **THEN** the new Crew bar has that Base as its parent

#### Scenario: A Crew bar created outside every Base has no parent
- **WHEN** the user arms the Crew bar tool and clicks the canvas outside every Base
- **THEN** the new Crew bar has no parent

#### Scenario: A Turf created inside a Base is not a member
- **WHEN** the user creates a Base that holds a Forum, arms the Turf tool and clicks inside the ellipse of the Base, on the Forum
- **THEN** the Turf is not a member of the Base: its parent is the Forum it was drawn on, which is drawn below it

#### Scenario: A Turf created inside a Base with nothing drawn below it is contained by it
- **WHEN** the user arms the Turf tool and clicks inside the ellipse of a Base that holds no Forum
- **THEN** the new Turf has that Base as its parent, and dragging the Base moves the Turf

#### Scenario: The new member follows its Base
- **WHEN** the user creates a Crew bar inside a Base and then drags that Base
- **THEN** the new Crew bar moves by the same offset as the Base

#### Scenario: An avatar created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and an avatar whose center lies on the Crew bar
- **THEN** the avatar has the Crew bar as its parent, and dragging the Crew bar moves the avatar

#### Scenario: The topmost container under the center is the parent
- **WHEN** two Crew bars overlap, one drawn over the other, and the user creates an avatar whose center lies on both
- **THEN** the avatar has the Crew bar drawn last as its parent, and dragging the other Crew bar does not move the avatar

#### Scenario: A Post-it created on a container has no parent
- **WHEN** the user creates a Crew bar inside a Base and then a Post-it with its center on the Crew bar
- **THEN** the Post-it has no parent, and dragging the Crew bar does not move the Post-it

#### Scenario: A Forum created on a Turf is not contained by the Turf
- **WHEN** the user creates a Turf outside every Base and then a Forum with its center on the Turf
- **THEN** the Forum has no parent

#### Scenario: A Base created on another Base is contained by it
- **WHEN** the user turns the Base non-overlap switch off, creates a Base, then creates a second Base whose center lies on the first
- **THEN** the second Base has the first as its parent, and dragging the first moves the second

### Requirement: Deleting shapes

The system SHALL delete the selected shapes when the user presses Delete or Backspace, with no confirmation. Deleting a container SHALL also delete every shape it contains, at every depth. Deleting a shape that has a parent SHALL leave that parent and the other shapes of that parent in place, and SHALL delete the shapes it contains with it. After a deletion the selection SHALL be empty. A deletion SHALL be one undo step, whatever the number of shapes removed. Pressing Delete or Backspace with an empty selection, or during a drag, SHALL do nothing and SHALL NOT add an undo step. The drawing SHALL stop showing a deleted shape.

#### Scenario: Delete removes the selected shape
- **WHEN** the user selects a Crew bar and presses Delete
- **THEN** the shape is gone from the document and from the drawing, and nothing is selected

#### Scenario: Backspace removes the selected shape
- **WHEN** the user selects a Crew bar and presses Backspace
- **THEN** the shape is gone from the document and from the drawing

#### Scenario: Deleting a Base deletes its members
- **WHEN** the user selects a Base that has two members and presses Delete
- **THEN** the Base and both members are gone, and the history holds exactly one more undo step

#### Scenario: Deleting a Crew deletes the avatars it contains
- **WHEN** a Base holds a Crew bar, the Crew bar holds two avatars, and the user selects the Crew bar and presses Delete
- **THEN** the Crew bar and both avatars are gone, the Base remains, and the history holds exactly one more undo step

#### Scenario: Deleting a Turf deletes its Crews and their avatars
- **WHEN** a Base holds a Turf, the Turf holds a Crew bar and the Crew bar holds an avatar, and the user selects the Turf and presses Delete
- **THEN** the Turf, the Crew bar and the avatar are gone, the Base remains, and the history holds exactly one more undo step

#### Scenario: Deleting a member leaves its Base
- **WHEN** the user selects one member of a Base that has two members and presses Delete
- **THEN** only that member is gone; the Base and the other member remain

#### Scenario: Deleting a selection is one step
- **WHEN** the user selects two Crew bars with Shift-click and presses Delete
- **THEN** both are gone and the history holds exactly one more undo step

#### Scenario: Delete with nothing selected does nothing
- **WHEN** nothing is selected and the user presses Delete
- **THEN** the document is unchanged and the history holds no new step

#### Scenario: Delete during a drag does nothing
- **WHEN** the user drags a Base and presses Delete before releasing
- **THEN** no shape is deleted and the drag continues

## ADDED Requirements

### Requirement: The parent of a shape is recomputed when a move ends

The system SHALL recompute the parent of every moved shape whose own parent did not move with it, by the rule of "Membership of a created shape", when a gesture that moves shapes ends. A moved shape whose parent moved with it SHALL keep that parent, so that a container moving with its descendants reparents none of them. A shape that is not moved SHALL keep its parent, and a resize SHALL NOT recompute a parent (see `shape-resize`). The new parent SHALL belong to the undo step of the move, so that undo gives the former parent back and redo gives the new one (see `undo-redo`).

#### Scenario: A shape dropped on another container changes its parent
- **WHEN** a Base holds a Turf and a Crew bar inside the Turf, and the user drags the Crew bar out of the Turf onto the Base, away from the Turf
- **THEN** the Crew bar has the Base as its parent

#### Scenario: A shape dropped outside every container has no parent
- **WHEN** a Base holds a Crew bar and the user drags the Crew bar outside the Base
- **THEN** the Crew bar has no parent

#### Scenario: A Post-it dropped on a container keeps no parent
- **WHEN** the user drags a Post-it onto a Crew bar
- **THEN** the Post-it has no parent and the Crew bar does not carry it

#### Scenario: Moving a container keeps the parent of its descendants
- **WHEN** a Crew bar holds an avatar and the user drags the Crew bar onto another container
- **THEN** the avatar keeps the Crew bar as its parent

#### Scenario: A shape moved with its parent keeps its parent
- **WHEN** a Turf holds a Crew bar, both are selected, and the user drags them
- **THEN** the Crew bar keeps the Turf as its parent

#### Scenario: The new parent is undone with the move
- **WHEN** the user drags a Crew bar from its Base onto another Base and presses undo once, then redo once
- **THEN** the undo gives the first Base back as the parent, and the redo gives the second Base back
