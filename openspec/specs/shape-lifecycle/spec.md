# shape-lifecycle Specification

## Purpose
Defines how the user brings shapes into a document and removes them: the palette and the armed creation tool, where a created shape sits in the document, how deletion works, and how ids are issued so that the same session always gives the same document.

## Requirements

### Requirement: Creating a shape with an armed tool

The system SHALL offer a palette with one button per defined kind (see `shape-definitions`). Choosing a kind SHALL arm the creation tool for that kind and mark its button as pressed; only one tool is armed at a time, and choosing another kind replaces the armed one. While a tool is armed, a click on the canvas SHALL create exactly one shape of that kind, centered on the pointer, with the default size of its kind, and SHALL NOT select or move whatever lies under the pointer, including a shape. A click is a press released before the pointer moved 4 screen pixels. After the creation the tool SHALL be disarmed and the new shape SHALL be the only selected shape. A press that moves 4 screen pixels or more SHALL create nothing and SHALL leave the tool armed. Escape SHALL disarm the tool without creating anything. The creation SHALL be exact at every zoom level and camera position: the center of the shape is the document point under the pointer. While the magnet is on (see `grid-snap`), the top-left corner of the created shape SHALL land on the nearest grid point instead, and the placement rule of `base-non-overlap` SHALL then apply and SHALL win over the magnet. Creating a shape SHALL be one undo step; arming and disarming SHALL NOT.

#### Scenario: Choosing a kind arms the tool
- **WHEN** the user chooses the Crew bar button in the palette
- **THEN** that button is pressed and no other palette button is pressed

#### Scenario: Choosing another kind replaces the tool
- **WHEN** the user chooses the Crew bar button and then the Turf button
- **THEN** only the Turf button is pressed

#### Scenario: A click creates a shape centered on the pointer
- **WHEN** the user arms the Crew bar tool and clicks the empty canvas at a given point
- **THEN** the document holds one more shape, of kind Crew bar, at the default size of that kind, whose center is the document point of the click

#### Scenario: Creation is exact when the camera is moved and zoomed
- **WHEN** the camera is at 200 % zoom after a scroll, and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the center of the new shape is the document point under the pointer, within one hundredth of a document unit

#### Scenario: The tool disarms and the new shape is selected
- **WHEN** the user arms a tool and clicks the canvas
- **THEN** no palette button is pressed and the new shape is the only selected shape, with a selection outline drawn

#### Scenario: A click on an existing shape creates instead of selecting
- **WHEN** the user arms the Crew bar tool and clicks the outline of a Base
- **THEN** a new shape is created and the Base is not selected

#### Scenario: A press that becomes a drag creates nothing
- **WHEN** the user arms a tool, presses on the canvas, moves the pointer 40 pixels and releases
- **THEN** the document is unchanged and the tool is still armed

#### Scenario: Escape disarms the tool
- **WHEN** the user arms a tool, presses Escape, and clicks the canvas
- **THEN** no palette button is pressed and no shape is created

#### Scenario: Creating one shape is one undo step
- **WHEN** the user creates a shape
- **THEN** the history holds exactly one more undo step, and arming the tool alone added none

#### Scenario: A created shape lands its top-left corner on the grid
- **WHEN** the magnet is on and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the new shape has the default size of its kind and its top-left corner is at a multiple of 20 on both axes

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

### Requirement: Membership of a created shape

The system SHALL make a created shape a member of a Base when its kind is a member kind and the center of the shape lies inside the ellipse of that Base; when several Bases contain the point, the one in front wins. Any other created shape SHALL have no parent: a Base, and every kind that is not a member kind, never becomes a member. A member SHALL then move with its Base as in `board-interaction`.

#### Scenario: A Crew bar created inside a Base becomes its member
- **WHEN** the user arms the Crew bar tool and clicks inside the ellipse of a Base, away from its outline
- **THEN** the new Crew bar has that Base as its parent

#### Scenario: A Crew bar created outside every Base has no parent
- **WHEN** the user arms the Crew bar tool and clicks the canvas outside every Base
- **THEN** the new Crew bar has no parent

#### Scenario: A Turf created inside a Base is not a member
- **WHEN** the user arms the Turf tool and clicks inside the ellipse of a Base
- **THEN** the new Turf has no parent

#### Scenario: The new member follows its Base
- **WHEN** the user creates a Crew bar inside a Base and then drags that Base
- **THEN** the new Crew bar moves by the same offset as the Base

### Requirement: Deleting shapes

The system SHALL delete the selected shapes when the user presses Delete or Backspace, with no confirmation. Deleting a Base SHALL also delete its members. Deleting a member alone SHALL leave its Base and its other members in place. After a deletion the selection SHALL be empty. A deletion SHALL be one undo step, whatever the number of shapes removed. Pressing Delete or Backspace with an empty selection, or during a drag, SHALL do nothing and SHALL NOT add an undo step. The drawing SHALL stop showing a deleted shape.

#### Scenario: Delete removes the selected shape
- **WHEN** the user selects a Crew bar and presses Delete
- **THEN** the shape is gone from the document and from the drawing, and nothing is selected

#### Scenario: Backspace removes the selected shape
- **WHEN** the user selects a Crew bar and presses Backspace
- **THEN** the shape is gone from the document and from the drawing

#### Scenario: Deleting a Base deletes its members
- **WHEN** the user selects a Base that has two members and presses Delete
- **THEN** the Base and both members are gone, and the history holds exactly one more undo step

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

### Requirement: Shape ids are issued by the document

The system SHALL give every created shape an id that no shape of the document has, issued from a counter stored in the document. An id SHALL NOT be reused for another shape later in the same document, not even after the shape that held it was deleted or its creation was undone. The same document and the same sequence of inputs SHALL always give the same ids. An id SHALL never collide with the id of a shape that came from a loaded document, whatever the format of that id.

#### Scenario: A created shape has a fresh id
- **WHEN** the user creates a shape in a document that already holds shapes
- **THEN** the id of the new shape differs from the id of every other shape

#### Scenario: A deleted id is not reused
- **WHEN** the user creates a shape, deletes it, and creates another shape of the same kind
- **THEN** the second shape has a different id from the first

#### Scenario: Redo gives back the same id
- **WHEN** the user creates a shape, undoes the creation, and redoes it
- **THEN** the shape is back with the id it had after the first creation

#### Scenario: A loaded id never collides
- **WHEN** a document that holds a Base with id `base-1` and a counter at zero is loaded and the user creates a Base
- **THEN** the new Base has an id other than `base-1`

#### Scenario: Ids are repeatable
- **WHEN** the same sequence of creations and deletions is played on a fresh page from the same starting document
- **THEN** the shapes of the two documents have the same ids in the same order
