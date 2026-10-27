# Spec Delta

## MODIFIED Requirements

### Requirement: The label is anchored at the top and avoids the pictogram

The system SHALL lay the label out in an area of the shape given by its kind, at the top of the shape (V4), and the area SHALL NOT include the pictogram. On a horizontal bar (Value Stream, Governance, Platform) the area SHALL be the top left of the bar, as wide as the bar less the pictogram. On the vertical bars, the Capability block, the Forum and the Turf the area SHALL be the width of the shape at the top, above the pictogram. On a Base the area SHALL be centered at the top, inside the outline. The area SHALL also leave room for the disc that every pictogram carries (see "Every kind with a pictogram draws a disc behind it"): on the side of the pictogram it SHALL leave 4 more document units, the radius that the disc adds around the pictogram, so that the label never runs under the disc. On a Base the area is at the top and is already clear of the disc. That area is the **default text area** of the label: it is the layout area of a shape that carries no text box, which is the wrapping width limit of the tight box that hugs its text (see "A shape without a text box hugs its text" in `text-box`), and a shape that carries a text box lays its label out in that box instead, wherever the user put it, even over the pictogram (see `text-box`). Each kind has a default alignment for the paragraphs that the user types in its label: left for the three horizontal bars, centered for every other kind. A new paragraph SHALL take that alignment when it is typed, and the alignment SHALL be written in the text like any other (a centered paragraph is written with the center marker, a left paragraph with none, see `rich-text`); the format of the text and the reading of a text without a marker (aligned left) do not change. An alignment chosen with the formatting toolbar SHALL replace the alignment of the paragraph, including a return to left in a kind that is centered by default. The label of a Facilitation Crew and of a Capability Crew SHALL be white; the other labels SHALL be black (section 2 of `unfix/02-lire-le-schema.md`). That color is the Automatic text color of the label: a text color chosen on the shape SHALL replace it for the whole label, and Automatic SHALL give it back (see `text-style`).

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

### Requirement: The label fits its area and never changes the shape

The system SHALL draw the label in its text box — the tight box that hugs the text of a shape in the auto mode, which reproduces the layout of the default text area of its kind, or the box the user gave the shape (see `text-box`) — at the largest whole font size, from 8 to a maximum given by the kind, at which all of it fits in that box with every word whole (the rule of the post-it, see `post-it`), in the font of the shape (see `text-style`), and SHALL derive the size from the text, the box and the font without storing it. The maximum of a label SHALL be much smaller than that of a post-it, so that a label reads as a name. A label SHALL NOT change the size of its shape: a text that does not fit at size 8 SHALL be cut at the edge of the box, the shape keeping its size, and the minimum size of the shape SHALL NOT depend on its label.

#### Scenario: A short label uses the maximum size
- **WHEN** the user types "Ops" in a Platform Crew
- **THEN** the font size is the maximum of a label, which is smaller than the maximum of a post-it

#### Scenario: A long label gets smaller
- **WHEN** the user types "Ops" in a Governance Crew, and a sentence of 30 words in another Governance Crew of the same size
- **THEN** the font size of the second is smaller than that of the first, and at least 8

#### Scenario: A very long label does not grow the shape
- **WHEN** the user types 300 words in a Value Stream Crew
- **THEN** the Crew is still 452 wide and 44 high, and the text does not draw outside the label area

#### Scenario: Resizing a shape refits its label
- **WHEN** the user types a sentence in a Governance Crew and resizes it to twice its width
- **THEN** the font size after the resize is not smaller than before
