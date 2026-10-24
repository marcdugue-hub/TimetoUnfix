# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting shapes

The system SHALL select a shape when the user clicks it, and SHALL clear the selection when the user clicks empty canvas. A Base SHALL be hit by its outline, within 3 screen pixels, and not by its empty interior, so that members and the canvas inside a Base stay reachable. A member SHALL be hit anywhere on its surface, including the part that extends beyond the outline of its Base (L3 in `unfix/02-lire-le-schema.md`). A click without Shift SHALL make the clicked shape the only selected shape, and the first shape of the selection. Holding Shift SHALL add the clicked shape to the selection, after the shapes selected before it, or remove it if already selected, leaving the order of the other shapes as it was. The selected shapes SHALL be drawn with a visible selection outline.

#### Scenario: Click on a Base outline selects it
- **WHEN** the user clicks on the outline of a Base
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Click inside an empty Base clears the selection
- **WHEN** a shape is selected and the user clicks inside a Base at a point covered by no member
- **THEN** no shape is selected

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
