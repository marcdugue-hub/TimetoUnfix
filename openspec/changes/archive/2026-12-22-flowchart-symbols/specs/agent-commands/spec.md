# Spec Delta

## MODIFIED Requirements

### Requirement: A free shape is created with its style

`create` SHALL accept the free shapes of `shapes` with their style: `stroke` and `fill` (a hex, a document colour or `null`), `noFill`, `strokeWidth` (0.5 to 20), `dash` (`solid`, `dashed`, `dotted`) and, for the rectangle and Subprocess, `radius` (0 to 32), each stored as the shape style bar stores it.

#### Scenario: Every free shape can be created
- **WHEN** one element of each of `shapeOval`, `shapeRect`, `shapeDiamond`, `shapeTriangle`, `shapeStart` and `shapeSubprocess` is created
- **THEN** each command succeeds, each element has the kind it named and the default size of its kind, and each is in the free stack

#### Scenario: A rectangle is created with its style
- **WHEN** slot 1 of the document colours holds `#fff8e1` and the command `{"op":"create","kind":"shapeRect","label":"Start","stroke":"#d32f2f","fill":{"slot":1},"dash":"dashed","strokeWidth":5,"radius":12}` is applied
- **THEN** the rectangle holds the label "Start", the stroke `#d32f2f`, the fill `#fff8e1` referring to slot 1, the dash `dashed`, the width 5 and the radius 12

#### Scenario: A radius on an oval is refused
- **WHEN** the command `{"op":"create","kind":"shapeOval","radius":12}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/radius`

#### Scenario: A stroke width out of the bounds is refused
- **WHEN** the command `{"op":"create","kind":"shapeRect","strokeWidth":40}` is applied
- **THEN** the result is `ok: false` with the code `outOfBounds`, the pointer `/strokeWidth`, `min` 0.5 and `max` 20
