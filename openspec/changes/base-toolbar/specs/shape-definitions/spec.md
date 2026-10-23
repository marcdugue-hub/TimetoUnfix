# Spec Delta

## MODIFIED Requirements

### Requirement: Kinds are drawn from their definition

The system SHALL draw a Base as an ellipse outline, in the color of the fill that its shape carries when it has one and with no fill when it has none, whose outline pattern is the one of its type (see `unfix-shapes`); a Crew as a rounded rectangle with the solid fill of its type and a black outline (V2, V3 in `unfix/02-lire-le-schema.md`); a Forum as a white rounded card with a black inner line and an outer rim in the color of its type (V7); a Turf as a rectangle with square corners, the fill `#d9d9d9` and the border `#bfbfbf`; and a Post-it as a rectangle with square corners, the fill `#fff3a0` and the border `#d9c24a`. The fill of a Base is not part of its definition: it belongs to the shape, so that two Bases of one type may carry different fills, and a kind whose definition gives no fill stays an outline. The pictogram and the label of a shape are drawn on it (see `shape-icons`). The Post-it is not an unFIX symbol: its colors are a placeholder of the editor and `unfix/` does not define them. Shapes SHALL be drawn in paint order, which the document holds.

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

#### Scenario: A post-it is a pale yellow square
- **WHEN** a post-it is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#fff3a0` and bordered with `#d9c24a`
