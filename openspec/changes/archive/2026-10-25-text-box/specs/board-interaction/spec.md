# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting shapes with a click

The system SHALL select a shape when the user clicks it, and SHALL clear the selection when the user clicks empty canvas. A Base SHALL be hit anywhere inside the closed outline of its type, and within 3 screen pixels outside that outline; the box of a Base SHALL NOT be its hit area, so a point of the box that lies outside the ellipse is not inside the Base. The hit test SHALL follow the paint order from front to back: a shape drawn in front of a Base, including a member of it, SHALL be hit before it, and a shape drawn behind it SHALL be hit only outside its outline. A member SHALL be hit anywhere on its surface, including the part that extends beyond the outline of its Base (L3 in `unfix/02-lire-le-schema.md`). A click without Shift SHALL make the clicked shape the only selected shape, and the first shape of the selection, except that a shape in a group SHALL select the whole unit its group makes, and a further click on a shape of an already selected group SHALL go down one level, as "A group is the unit of the selection" in `groups` states. Holding Shift SHALL add the clicked shape to the selection, after the shapes selected before it, or remove it if already selected, leaving the order of the other shapes as it was, except that a shape in a group SHALL add or remove the whole outermost group, as `groups` states. The selected shapes SHALL be drawn with a visible selection outline. A click inside a Base SHALL behave as a click on its outline: it selects the Base, a double click inside it opens its label (see `shape-icons`), a drag from it moves the Base with its members (see "Moving a Base with its members"), and it starts no region selection (see "Modifiers force a region selection" and "Selecting with a rectangle"). A click without Shift on the text of a shape that is already the only selected Base, Turf, Crew, Forum or avatar SHALL select the text box of that shape instead of doing anything else, and the same click on a shape that is not selected SHALL select the shape and SHALL NOT select its text box (see `text-box`); the text box of a Post-it and of a free text is never selected, since those kinds carry none.

#### Scenario: Click on a Base outline selects it
- **WHEN** the user clicks on the outline of a Base
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Click inside an empty Base selects the Base
- **WHEN** a shape is selected and the user clicks inside a Base at a point covered by no member
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Shift-click inside a Base removes it from the selection
- **WHEN** two Bases are selected and the user Shift-clicks inside one of them, away from its outline and from its members
- **THEN** only the other Base remains selected

#### Scenario: A point of the box outside the ellipse is not inside the Base
- **WHEN** a Base is selected and the user clicks a corner of its box, outside its ellipse and more than 3 screen pixels from its outline
- **THEN** no shape is selected

#### Scenario: The inside of a Base in front of another shape selects the Base
- **WHEN** a Turf lies behind a Base in the paint order and the user clicks inside the Base at a point where the Turf is under it
- **THEN** the Base is the only selected shape

#### Scenario: A shape behind a Base is hit outside it
- **WHEN** a Turf lies behind a Base in the paint order and the user clicks a point of the Turf that lies outside the outline of the Base
- **THEN** the Turf is the only selected shape

#### Scenario: Click on a member selects the member
- **WHEN** the user clicks a Crew bar that is a member of a Base
- **THEN** that member becomes the only selected shape and its Base is not selected

#### Scenario: Overhanging part of a member is hit
- **WHEN** the user clicks the part of a member that lies outside the outline of its Base
- **THEN** that member becomes selected

#### Scenario: Click on empty canvas clears the selection
- **WHEN** a shape is selected and the user clicks the canvas outside every shape
- **THEN** no shape is selected

#### Scenario: Shift-click extends the selection
- **WHEN** a Base is selected and the user Shift-clicks the outline of a second Base
- **THEN** both Bases are selected

#### Scenario: Shift-click removes from the selection
- **WHEN** two Bases are selected and the user Shift-clicks the outline of one of them
- **THEN** only the other Base remains selected

#### Scenario: Shift-click appends the shape at the end of the selection
- **WHEN** bar A is selected and the user Shift-clicks bar B and then bar C
- **THEN** the selection holds A, then B, then C

#### Scenario: Removing a shape keeps the order of the others
- **WHEN** bars A, B and C are selected with Shift-clicks and the user Shift-clicks bar B again
- **THEN** the selection holds A, then C

#### Scenario: A click without Shift starts a new selection
- **WHEN** three bars are selected and the user clicks a fourth bar without Shift
- **THEN** that bar is the only selected shape
