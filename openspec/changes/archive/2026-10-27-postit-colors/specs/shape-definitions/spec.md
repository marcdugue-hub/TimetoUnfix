# Spec Delta

## MODIFIED Requirements

### Requirement: Kinds are drawn from their definition

The system SHALL draw a Base as an ellipse outline, in the color of the fill that its shape carries when it has one and with no fill when it has none, whose outline pattern is the one of its type (see `unfix-shapes`); a Crew as a rounded rectangle with the solid fill of its type and a black outline (V2, V3 in `unfix/02-lire-le-schema.md`); a Forum as a white rounded card with a black inner line and an outer rim in the color of its type (V7); a Turf as a rectangle with square corners, the fill `#d9d9d9` and the border `#bfbfbf`, whatever its type and its pictogram; a Post-it as a rectangle with square corners, drawn in the fill of its shape when it holds one (see `post-it`) and otherwise in the fill `#fff3a0` of its kind with the border `#d9c24a`, its border being a tone of the fill it draws that is slightly darker than it; and a free text as its text alone, with no filled surface and no outline, so that only the text and the selection outline are visible. The fill of a Base is not part of its definition: it belongs to the shape, so that two Bases of one type may carry different fills, and a kind whose definition gives no fill stays an outline. The fill of a Post-it brings the two together: its kind gives the default color and the border of that color, and a fill held by the shape replaces both, so that two Post-its of the board may carry different colors. The pictogram and the label of a shape are drawn on it (see `shape-icons`). The Post-it and the free text are not unFIX symbols: their colors are a placeholder of the editor and `unfix/` does not define them. Shapes SHALL be drawn in paint order, which the document holds.

#### Scenario: A Base is an outline
- **WHEN** a Base is shown
- **THEN** it is drawn as an ellipse with a black outline and no fill

#### Scenario: A Base is drawn with the fill of its shape
- **WHEN** two Strongly Aligned Bases are shown, one with the fill `#a6a6a6` and one with no fill
- **THEN** the first is drawn with its inside filled and the second with no fill, and both keep the long dashes of their type

#### Scenario: A Crew bar is a filled rounded rectangle
- **WHEN** a Crew bar, which is the Value Stream Crew, is shown
- **THEN** it is drawn as a rounded rectangle filled with `#fad45a` and outlined in black

#### Scenario: A Forum is a white card with a double outline
- **WHEN** a Market Forum is shown
- **THEN** it is drawn white, with a black inner line and an outer rim `#bbe4fd`

#### Scenario: A Turf is a grey band
- **WHEN** a Turf is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#d9d9d9` and bordered with `#bfbfbf`

#### Scenario: Every Turf type is drawn by the same figure
- **WHEN** one Turf of each of the four types is shown
- **THEN** each is a rectangle with square corners filled with `#d9d9d9` and bordered with `#bfbfbf`, and only their pictograms differ

#### Scenario: A post-it is a pale yellow square
- **WHEN** a post-it is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#fff3a0` and bordered with `#d9c24a`

#### Scenario: A Post-it is drawn with the fill of its shape
- **WHEN** two Post-its are shown, one with the fill `#ffd1dc` and one with no fill
- **THEN** the first is drawn `#ffd1dc` with a border darker than it, and the second is drawn `#fff3a0` with the border `#d9c24a` of its kind

#### Scenario: A free text is its text alone
- **WHEN** a free text holding "Plan" is shown, selected and then deselected
- **THEN** only the text is drawn around the box when it is not selected, and only the text and the selection outline when it is
