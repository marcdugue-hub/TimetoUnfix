## ADDED Requirements

### Requirement: The line color of a connector can be a document color

The system SHALL show the Document colors row of "Every color picker of the shared palette shows the document colors" in `shape-toolbar` in the line color palette of the connector style bar, after the fifteen swatches. Pressing a swatch of the row SHALL give every selected connector the color of its slot as its stroke and a reference to that slot, under the rules of "A document color picked for an element follows its slot" in `shape-toolbar`, as **one** undo step for all of them (see "The connector style bar applies to every connector of the selection"), and SHALL close the palette. The arrowheads SHALL be drawn in that color as in every line color. Every swatch of the palette SHALL remove the reference, Black included. A swatch of the row SHALL be pressed when every selected connector references its slot; no swatch of the row SHALL be pressed when they reference different slots or when some reference none. The reference SHALL change neither the dash style, nor the heads, nor the route, nor the width, nor the label of a connector; the text color of the label of a connector is a text color (see `text-style`) with a reference of its own.

#### Scenario: Choosing a document color colors the line and its heads
- **WHEN** slot 2 holds `#336699`, a connector is selected and the user presses `doc-color-2` in its line color palette
- **THEN** the line and the open arrow at its end are drawn `#336699`, the document holds the stroke `#336699` and a reference to slot 2 for the connector, and the palette is closed

#### Scenario: Choosing a document color for a line is one undo step
- **WHEN** slot 2 holds `#336699`, two connectors with a red and a blue line are selected, the user presses `doc-color-2`, presses undo once and then redo once
- **THEN** the undo gives the first line red and the second blue again with no reference, and the redo draws both `#336699` with their references to slot 2

#### Scenario: A palette line color drops the reference
- **WHEN** slot 2 holds `#336699`, a connector's line references slot 2, the user chooses the Green swatch, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the line is drawn `#227901` after both, and the connector holds no reference
