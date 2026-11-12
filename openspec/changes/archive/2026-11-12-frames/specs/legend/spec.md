## ADDED Requirements

### Requirement: The legend does not list the frames

The system SHALL NOT list the frames of `frames` in the legend: a frame marks a slide of a presentation and is not a symbol of the diagram, as the Post-its, the free shapes and the connectors are not (see "The legend lists the symbols actually used"). Their definition states no heading of the legend (see `shape-definitions`). Creating, moving, resizing, renaming or deleting a frame SHALL NOT change the rows of the legend, on the board or in an export, and a frame SHALL NOT change the place or the size of the legend.

#### Scenario: A page of frames gives an empty legend
- **WHEN** a page holds two frames and nothing else, and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A frame adds no row beside a symbol
- **WHEN** a page holds a Value Stream Crew, a legend and a frame around them, and the user creates a second frame
- **THEN** the legend still shows one row, "Value Stream Crew"
