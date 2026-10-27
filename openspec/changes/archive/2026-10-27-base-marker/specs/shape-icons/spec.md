# Spec Delta

## MODIFIED Requirements

### Requirement: The pictogram has a fixed size and an anchor

The system SHALL draw the pictogram at a size given by the kind and SHALL keep that size when the shape is resized (V5). The anchor SHALL also be given by the kind and not by the current proportions of the shape: at the right end of the shape, vertically centered, for a Value Stream, Governance or Platform Crew; at the bottom center of the shape for the other Crews, for a Forum and for a Turf; at the bottom center of a Base, centered on the outline (the house sits astride the line). A shape that is resized SHALL keep its pictogram in its anchor. A Base drawn as a marker SHALL draw its house centered inside its ring, at a size the marker gives, since the house no longer sits on the outline of a full Base (see `base-marker`); the disc behind the house SHALL stay the disc that carries the colour of the shape, so that the icon colour button acts on it in marker mode too.

#### Scenario: The pictogram of a bar is at its right end
- **WHEN** the user creates a Value Stream Crew
- **THEN** its pictogram lies inside the right end of the bar, vertically centered

#### Scenario: The pictogram of a vertical bar is at the bottom
- **WHEN** the user creates an Experience Crew
- **THEN** its pictogram is horizontally centered and lies at the bottom of the bar

#### Scenario: The pictogram of a Base straddles the outline
- **WHEN** the user creates a Base
- **THEN** its house is horizontally centered and crosses the bottom of the outline

#### Scenario: The outline does not cross the house
- **WHEN** the user creates a Base
- **THEN** its house has a backing of the color of the board behind it, so that the outline is hidden behind the house and does not cross its drawing (the kit does the same, `unfix/images/kit/exemple-1-fully-integrated.png`)

#### Scenario: The pictogram keeps its size when the shape is resized
- **WHEN** the user doubles the width of a Governance Crew with its right handle
- **THEN** its pictogram has the same size as before and is still at the right end

#### Scenario: The anchor follows the kind, not the proportions
- **WHEN** the user resizes a Value Stream Crew until it is taller than wide
- **THEN** its pictogram is still at the right end, vertically centered

#### Scenario: A marker draws its house inside the ring
- **WHEN** a Base is shrunk under the threshold
- **THEN** its house is centered inside the ring, entirely inside the outline, and it is drawn on the disc of the shape

### Requirement: The label is anchored at the top and avoids the pictogram

The system SHALL lay the label out in an area of the shape given by its kind, at the top of the shape (V4), and the area SHALL NOT include the pictogram. On a horizontal bar (Value Stream, Governance, Platform) the area SHALL be the top left of the bar, as wide as the bar less the pictogram. On the vertical bars, the Capability block, the Forum and the Turf the area SHALL be the width of the shape at the top, above the pictogram. On a Base the area SHALL be centered at the top, inside the outline. The area SHALL also leave room for the disc that every pictogram carries (see "Every kind with a pictogram draws a disc behind it"): on the side of the pictogram it SHALL leave 4 more document units, the radius that the disc adds around the pictogram, so that the label never runs under the disc. On a Base the area is at the top and is already clear of the disc. That area is the **default text area** of the label: it is the layout area of a shape that carries no text box, which is the wrapping width limit of the tight box that hugs its text (see "A shape without a text box hugs its text" in `text-box`), and a shape that carries a text box lays its label out in that box instead, wherever the user put it, even over the pictogram (see `text-box`). A Base drawn as a marker SHALL lay its name out below its ring instead, in the field and with the plain line of `base-marker`, and the text box of the shape SHALL NOT apply to it (see `text-box`). Each kind has a default alignment for the paragraphs that the user types in its label: left for the three horizontal bars, centered for every other kind. A new paragraph SHALL take that alignment when it is typed, and the alignment SHALL be written in the text like any other (a centered paragraph is written with the center marker, a left paragraph with none, see `rich-text`); the format of the text and the reading of a text without a marker (aligned left) do not change. An alignment chosen with the formatting toolbar SHALL replace the alignment of the paragraph, including a return to left in a kind that is centered by default. The label of a Facilitation Crew and of a Capability Crew SHALL be white; the other labels SHALL be black (section 2 of `unfix/02-lire-le-schema.md`). That color is the Automatic text color of the label: a text color chosen on the shape SHALL replace it for the whole label, and Automatic SHALL give it back (see `text-style`).

#### Scenario: The label of a bar does not run under the pictogram
- **WHEN** the user types a very long label in a Value Stream Crew
- **THEN** the drawn text ends before the left edge of the pictogram

#### Scenario: The label of a bar ends before the disc
- **WHEN** the user types a very long label in a Value Stream Crew
- **THEN** the drawn text ends before the left edge of the disc, which is 4 document units left of the pictogram

#### Scenario: The label of a vertical bar stays above the disc
- **WHEN** the user types a very long label in an Experience Crew
- **THEN** the drawn text ends above the top of the disc

#### Scenario: The label of a Turf stays above the disc
- **WHEN** the user types a very long label in a Turf
- **THEN** the drawn text ends above the top of the disc

#### Scenario: The label of a bar starts at the left
- **WHEN** the user types "Checkout" in a Governance Crew
- **THEN** the text starts at the left of the bar and is not centered

#### Scenario: The label of a vertical bar is centered at the top
- **WHEN** the user types "Design" in an Experience Crew
- **THEN** the text is horizontally centered and lies above the pictogram, and the stored text starts with the center marker

#### Scenario: The label of a Base is centered at the top
- **WHEN** the user types "Payments" in a Base
- **THEN** the text is horizontally centered in the upper part of the Base, inside its outline

#### Scenario: Two Crews have white labels
- **WHEN** the user types "A" in a Facilitation Crew, in a Capability Crew and in a Platform Crew
- **THEN** the first two texts are white and the third is black

#### Scenario: A chosen text color replaces the white label
- **WHEN** the user types "A" in a Facilitation Crew and gives it the text color `#8d4540`
- **THEN** the label is drawn `#8d4540`

#### Scenario: Automatic gives the white label back
- **WHEN** a Facilitation Crew whose label is drawn `#8d4540` is selected and the user presses the Automatic swatch
- **THEN** the label is drawn white again

#### Scenario: The toolbar alignment replaces the default
- **WHEN** the user types "Ops" in a Governance Crew, selects it and presses the center button
- **THEN** the text is centered in the label area

#### Scenario: A return to left is kept in a centered kind
- **WHEN** the user types "Design" in an Experience Crew, selects it, presses the left button, leaves the edit mode and opens the Crew again
- **THEN** the text is aligned left, and the stored text has no center marker

#### Scenario: A second paragraph takes the default alignment
- **WHEN** the user types "One", presses Enter and types "Two" in a Forum
- **THEN** both paragraphs are centered
