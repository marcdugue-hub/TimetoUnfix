## ADDED Requirements

### Requirement: The stroke and the fill of a free shape can be document colors

The system SHALL show the Document colors row of "Every color picker of the shared palette shows the document colors" in `shape-toolbar` in the stroke color palette and in the fill color palette of the shape style bar, after the fifteen swatches, and in the fill palette after the twelve light tones. Pressing a swatch of the row SHALL give every selected free shape the color of its slot in that field (the stroke or the fill) and a reference to that slot, under the rules of "A document color picked for an element follows its slot" in `shape-toolbar`, as **one** undo step for all of them (see "The style bar applies to every free shape of the selection"), and SHALL close the palette; a fill choice SHALL also turn no fill off for every selected shape that had it, in the same step, as every fill choice does. Every swatch of the palette SHALL remove the reference of that field, Black and White included. A swatch of the row SHALL be pressed when every selected shape references its slot for that field; no swatch SHALL be pressed when the selected shapes reference different slots or when some reference none. Turning no fill on or off SHALL keep the fill and its reference. The stroke reference and the fill reference of a shape are independent: a choice of one SHALL NOT change the other, the width, the dash, the radius or the text color.

#### Scenario: Choosing a document color for the stroke colors the outline
- **WHEN** slot 2 holds `#336699`, a rectangle and an oval are selected and the user presses `doc-color-2` in the stroke color palette
- **THEN** both outlines are drawn `#336699`, both shapes hold the stroke `#336699` and a reference to slot 2 for it, and both are still selected

#### Scenario: Choosing a document color for the fill fills the shape
- **WHEN** slot 2 holds `#336699`, a diamond with no fill is selected and the user presses `doc-color-2` in the fill color palette
- **THEN** the diamond is filled `#336699`, the no fill switch is off, and the document holds the fill `#336699` and a reference to slot 2 for it

#### Scenario: Choosing a document color for the fill is one undo step
- **WHEN** slot 2 holds `#336699`, the user gives a triangle the fill `doc-color-2`, presses undo once and then redo once
- **THEN** the undo fills the triangle `#ffffff` with no fill field and no reference, and the redo fills it `#336699` with its reference to slot 2

#### Scenario: Black drops the reference of the stroke
- **WHEN** slot 2 holds `#336699`, a rectangle's stroke references slot 2, the user chooses the Black swatch of the stroke palette, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the outline is drawn `#000000` after both, and the rectangle holds no stroke field and no reference for it

#### Scenario: Mixed references press no document swatch
- **WHEN** slots 1 and 2 are filled, an oval's stroke references slot 1, a triangle's stroke references slot 2, both are selected and the user opens the stroke palette
- **THEN** no swatch of the palette is pressed, `doc-color-1` and `doc-color-2` included

#### Scenario: No fill keeps the reference of the fill
- **WHEN** slot 2 holds `#336699`, a rectangle's fill references slot 2, the user turns no fill on, sets slot 2 to `#aa3300` and presses Apply, and turns no fill off
- **THEN** the rectangle is filled `#aa3300` and still references slot 2 for its fill
