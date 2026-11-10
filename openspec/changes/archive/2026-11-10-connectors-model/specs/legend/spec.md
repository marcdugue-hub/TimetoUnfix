## ADDED Requirements

### Requirement: The legend does not list the connectors

The system SHALL NOT list the connectors of `connectors` in the legend: they are an annotation outside the unFIX norm and not a symbol of the diagram (V9, `unfix/02-lire-le-schema.md`), as the Post-its and the free shapes are not (see "The legend lists the symbols actually used"). Their definition states no heading of the legend (see `shape-definitions`). Adding, changing or deleting a connector SHALL NOT change the rows of the legend, on the board or in an export.

#### Scenario: A page of connectors gives an empty legend
- **WHEN** a page holds a connector with two free ends and nothing else, and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A connector adds no row beside a symbol
- **WHEN** a page holds two Value Stream Crews joined by a connector and a legend
- **THEN** the legend shows one row, "Value Stream Crew"
