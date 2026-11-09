## ADDED Requirements

### Requirement: The legend does not list the free shapes

The system SHALL NOT list the free shapes of `shapes` — the ovals, the rectangles, the diamonds and the triangles — in the legend: they are not symbols of the diagram, as the Post-its, the free texts, the images and the cards are not (see "The legend lists the symbols actually used"). Their definitions state no heading of the legend (see `shape-definitions`). Creating, changing or deleting a free shape SHALL NOT change the rows of the legend, on the board or in an export.

#### Scenario: A page of free shapes gives an empty legend
- **WHEN** a page holds an oval, a rectangle, a diamond and a triangle and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A free shape adds no row beside a symbol
- **WHEN** a page holds a Value Stream Crew, a rectangle and a legend, and the user draws a triangle
- **THEN** the legend still shows one row, "Value Stream Crew"
