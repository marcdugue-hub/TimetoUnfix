# Spec Delta

## MODIFIED Requirements

### Requirement: Created shapes take their place in the paint order

The system SHALL insert a created shape in the paint order according to the layer rank of its kind (L in `unfix/02-lire-le-schema.md`): in front of every shape whose rank is the same or lower, and behind every shape whose rank is higher. Shapes of equal rank keep the order of creation, so the newest is in front.

#### Scenario: A Turf goes behind existing bars
- **WHEN** a document holds a Crew bar and the user creates a Turf
- **THEN** the Turf is before the Crew bar in the paint order and is drawn behind it

#### Scenario: A Crew bar goes in front of an existing Turf
- **WHEN** a document holds a Turf and the user creates a Crew bar
- **THEN** the Crew bar is after the Turf in the paint order

#### Scenario: Shapes of the same kind stack in creation order
- **WHEN** the user creates two Crew bars one after the other
- **THEN** the second is after the first in the paint order

#### Scenario: A star goes in front of existing Crews
- **WHEN** a document holds a Value Stream Crew and a Capability Crew and the user creates a star
- **THEN** the star is after both Crews in the paint order

#### Scenario: A Crew created later stays behind a star
- **WHEN** a document holds a star and the user creates a Capability Crew
- **THEN** the Capability Crew is before the star in the paint order

### Requirement: Membership of a created shape

The system SHALL give a created shape the parent its place calls for when its kind can be contained (see `shape-definitions`): the **topmost container drawn below it** — a Base, a Turf, a Crew or a Forum that comes earlier in the paint order, so with a lower layer rank or an earlier place at the same rank — whose outline contains the **center** of the shape, never the shape itself nor one of its own descendants. When several containers below it contain the center, the one drawn last wins. A shape that can be contained SHALL then move with its parent as `board-interaction` states, and a container SHALL itself be contained by a lower container, so that a Crew, a Turf or a Forum may belong to a Turf or a Base. A kind that cannot be contained — the Post-it — SHALL never have a parent. A star is a contained kind that contains nothing: it takes the parent its centre calls for, like an avatar, and the shapes created over it belong to the container below it (see `investment-stars`). A shape whose parent is recomputed later follows this same rule (see "The parent of a shape is recomputed when a move ends").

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

#### Scenario: A star created on a Crew takes it for parent
- **WHEN** the user creates a Base, a Crew bar inside it, and a star whose centre lies on the Crew bar
- **THEN** the star has the Crew bar as its parent, and dragging the Crew bar moves the star

#### Scenario: A shape created over a star belongs to the container below
- **WHEN** a star lies on a Crew bar and the user creates an avatar whose centre lies on the star
- **THEN** the avatar has the Crew bar as its parent, and not the star

### Requirement: The parent of a shape is recomputed when a move ends

The system SHALL recompute the parent of every moved shape whose own parent did not move with it, by the rule of "Membership of a created shape", when a gesture that moves shapes ends. A moved shape whose parent moved with it SHALL keep that parent, so that a container moving with its descendants reparents none of them. A Crew or a Forum that a moved Crew or a moved Forum leaves in place (see "A Crew or a Forum leaves the Crews and Forums it holds in place" in `board-interaction`) SHALL have its parent recomputed by the same rule at the same moment, without moving: its parent was the shape that moved away, so it becomes the topmost container drawn below it that holds its center, which can be the moved shape again when it still lies there, or none; what it contains SHALL keep it as parent. Any other shape that is not moved SHALL keep its parent, and a resize SHALL NOT recompute a parent (see `shape-resize`). The new parent SHALL belong to the undo step of the move, so that undo gives the former parent back, for the moved shapes and for the shapes left in place, and redo gives the new one (see `undo-redo`).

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

#### Scenario: A Crew left in place takes the container below it
- **WHEN** a Base holds a Crew bar that holds a smaller Crew bar, and the user drags the outer Crew bar so that the inner Crew bar stays inside the Base, away from the outer one
- **THEN** the inner Crew bar has not moved and has the Base as its parent

#### Scenario: A Crew left in place with nothing below it has no parent
- **WHEN** a Crew bar outside every Base holds a smaller Crew bar, and the user drags the outer Crew bar away from it
- **THEN** the inner Crew bar has not moved and has no parent

#### Scenario: A Crew left in place keeps the moved Crew when it still covers it
- **WHEN** a Crew bar holds a smaller Crew bar and the user drags the outer Crew bar by 10 pixels, so that the outer one still covers the center of the inner one
- **THEN** the inner Crew bar has not moved and still has the outer Crew bar as its parent

#### Scenario: An avatar of a Crew left in place keeps its parent
- **WHEN** a Crew bar holds an inner Crew bar that holds an avatar, and the user drags the outer Crew bar away
- **THEN** the avatar has not moved and still has the inner Crew bar as its parent

#### Scenario: A Forum left in place takes the container below it
- **WHEN** a Base holds a Forum that holds an inner Forum, and the user drags the outer Forum so that the inner Forum stays in the Base, away from the outer one
- **THEN** the inner Forum has the Base as its parent

#### Scenario: The detached parent is undone with the move
- **WHEN** the user drags a Crew bar away from the inner Crew bar it holds, then presses undo once and redo once
- **THEN** the undo gives the inner Crew bar its former parent, the Crew bar, and the redo gives the new parent back

#### Scenario: A star dropped on a Crew bar changes its parent
- **WHEN** a Base holds a Crew bar and a star on the Base away from the Crew bar, and the user drags the star onto the Crew bar
- **THEN** the star has the Crew bar as its parent, and dragging the Crew bar moves the star

#### Scenario: A star dragged off a Crew bar leaves it
- **WHEN** a Crew bar holds a star and the user drags the star outside every container
- **THEN** the star has no parent, and dragging the Crew bar no longer moves it
