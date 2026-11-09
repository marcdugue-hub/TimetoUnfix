## MODIFIED Requirements

### Requirement: A free text is a contained shape with no fill and no outline

The system SHALL treat the free text as a contained shape with no fill and no outline (see `shape-definitions`): hit on its whole box, never a container, contained by the topmost container drawn below it whose outline contains its center, or by none (see "Membership of a created shape" in `shape-lifecycle`), drawn in the free stack of `stacking-order`, in front of every unFIX element, at the place among the free elements that the document holds and that the user changes with the commands of `stacking-order` (see `unfix-shapes`), and the Base non-overlap rule SHALL NOT apply to it, since it owns no footprint (B1 and B2 in `unfix/17-regles-implicites.md`). It SHALL follow its container when it moves, and change parent at the drop of a move like any contained shape (see "The parent of a shape is recomputed when a move ends" in `shape-lifecycle`). It SHALL be drawn with **no fill and no outline**: only its text, and the usual selection outline while it is selected, are visible. It SHALL move, be selected and be deleted like the other contained shapes.

#### Scenario: A free text moves alone over a Base
- **WHEN** a free text lies over a Base that has members and the user drags the free text
- **THEN** only the free text moves, it follows the pointer without stopping, and the Base and its members have not moved

#### Scenario: A free text is hit on its whole box
- **WHEN** the user clicks inside the box of a free text that holds the word "Plan", on the empty part of the box to the right of the word
- **THEN** the free text is the only selected shape

#### Scenario: A free text created inside a Base is contained by it
- **WHEN** the user creates a free text inside the ellipse of a Base and then drags the Base by its outline
- **THEN** the free text has that Base as its parent and has moved with it

#### Scenario: A free text dropped on a Crew follows the Crew
- **WHEN** the user drags a free text that lies on a Base so that its center comes to lie on a Crew bar of that Base
- **THEN** the free text has the Crew bar as its parent, and dragging the Crew bar moves the free text

#### Scenario: A free text stays in front of a Post-it
- **WHEN** a document holds a Post-it and the user creates a free text over it
- **THEN** the free text is after the Post-it in the paint order, and a click on the overlapping part selects the free text

#### Scenario: A free text can be sent behind a Post-it
- **WHEN** a free text lies over a Post-it that it overlaps and the user selects the free text and presses Alt+[
- **THEN** the free text is before the Post-it in the paint order, and a click on the overlapping part selects the Post-it

#### Scenario: A free text has neither fill nor outline
- **WHEN** the user types "Plan" in a free text and leaves the edit mode
- **THEN** the drawing of the free text holds its text and no filled surface and no outline around its box

#### Scenario: Delete removes a selected free text
- **WHEN** a free text is selected and the user presses Delete
- **THEN** the free text is removed from the document and from the drawing
