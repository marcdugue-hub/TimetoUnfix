## MODIFIED Requirements

### Requirement: The free elements form one stack above every unFIX element

The system SHALL divide the shapes of a page in two zones. The **unFIX elements** are the shapes whose kind has a layer rank of 80 or lower (see `unfix-shapes`): the Bases, the Bases drawn as markers, the Forums, the Turfs, the Crews, the avatars, the Investment Horizon stars, the lifecycle badges and the teaming options. They SHALL keep the layering by type of the norm (L, `unfix/02-lire-le-schema.md`) and SHALL NOT be reordered by the user. The **free elements** are the shapes whose kind has the rank of the free stack, 100: the Post-its, the free texts, the images, the cards, the legend, the free shapes of `shapes` (the ovals, the rectangles, the diamonds and the triangles) and the connectors of `connectors`. Every free element SHALL be drawn in front of every unFIX element, whatever the order in which they were created, and the free elements SHALL be drawn among themselves in the order the document holds, which the user changes with the commands of this capability and with nothing else. A created free element SHALL go on top of the free stack and a created unFIX element SHALL go below every free element (see `shape-lifecycle`). The hit test SHALL follow the drawing: a click where two free elements overlap selects the one drawn in front. Whether a shape is a free element SHALL be read from the rank of its definition and from its mode, never from the name of its kind (see `shape-definitions`).

#### Scenario: The free kinds are drawn above every unFIX element
- **WHEN** the user creates a Post-it, a free text, a legend, imports an image and adds a card, then creates a Base, a Value Stream Crew, an avatar and a Maintenance star over them
- **THEN** in the drawing every one of the five free elements comes after every one of the four unFIX shapes, and a click on a part of the Post-it that overlaps the Crew and no other free element selects the Post-it

#### Scenario: A new free element goes on top of the free stack whatever its kind
- **WHEN** the user creates a free text, then a Post-it, then imports an image, all three overlapping
- **THEN** the paint order of the free elements is the free text, the Post-it, the image, and a click on the part where the three overlap selects the image

#### Scenario: A free element stays above unFIX elements created later
- **WHEN** a document holds a Post-it and the user creates a Platform Crew over it
- **THEN** the Crew is before the Post-it in the paint order, and a click where they overlap selects the Post-it

#### Scenario: A free shape shares the free stack
- **WHEN** the user draws a rectangle, then creates a Post-it over it, then selects the rectangle and presses `]`
- **THEN** the rectangle is after the Post-it in the paint order, and both are after every unFIX element of the page

#### Scenario: A connector shares the free stack
- **WHEN** a page holds two Crew bars joined by a connector and a Post-it that the connector crosses, created after it, and the user creates a third Crew bar over the line of the connector
- **THEN** the connector is after the three Crew bars and before the Post-it in the paint order, and a click on the line where it crosses the third Crew bar, away from the Post-it, selects the connector

## ADDED Requirements

### Requirement: A connector takes its place in the free stack by its line

The system SHALL treat a connector (see `connectors`) as a free element for the four commands of this capability, their shortcuts and the context menu: it SHALL be brought to the front, sent to the back, brought forward and sent backward like any free element, and SHALL stay in front of every unFIX element. For the step commands, a connector and another free element SHALL **overlap** when the line of the connector, as drawn, passes over the outline of the other element as drawn (it crosses it or lies inside it); a line that only passes near the element does not overlap it, and two connectors overlap when their lines cross. A connector SHALL keep its place in the free stack when its elements move and its route changes.

#### Scenario: A connector is brought to the front over a Post-it it crosses
- **WHEN** the free stack holds a connector and then a Post-it that its line crosses, and the user selects the connector and presses `]`
- **THEN** the connector is after the Post-it in the paint order, and a click on the line inside the Post-it selects the connector

#### Scenario: Bring forward passes the free element the line crosses
- **WHEN** the free stack holds a connector A, a Post-it B that its line does not reach and a Post-it C that its line crosses, in that order, and the user selects A and presses Alt+]
- **THEN** the order of the free stack is B, C, A

#### Scenario: A connector keeps its place when its route changes
- **WHEN** the free stack holds a connector and then a Post-it, and the user drags an element of the connector so that its route changes
- **THEN** the connector is still before the Post-it in the paint order
