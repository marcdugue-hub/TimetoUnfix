## ADDED Requirements

### Requirement: A connector casts no shadow

The system SHALL draw no shadow under a connector (see `connectors`), the shadows switch being on or off, as its definition says (see `shape-definitions`): a connector is a line of annotation and not a body. Every other shape SHALL keep the shadow of "Every element casts the same soft shadow", and the shadow of a shape SHALL fall on a connector drawn behind it as it falls on any shape behind it.

#### Scenario: A connector has no shadow on the board
- **WHEN** the shadows switch is on and a page holds two rectangles joined by a connector
- **THEN** the drawn group of each rectangle holds a body that refers to the shadow filter, and the drawn group of the connector refers to no filter
