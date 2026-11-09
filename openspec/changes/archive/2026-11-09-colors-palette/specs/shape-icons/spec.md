## MODIFIED Requirements

### Requirement: The pictogram follows the color of the disc

The system SHALL draw the pictogram of a kind in white `#ffffff` when the relative luminance of the disc color is under 0.4, and in the color that the definition of the kind gives it otherwise (see "Every unFIX shape shows its pictogram"). The relative luminance SHALL be computed from the color the shape holds, with the formula of the sRGB space, so that the rule holds for a color that the palette does not offer (a file written by another version or by hand). The rule SHALL be a pure function of the disc color and of the color of the definition, and SHALL be covered by a unit test. It SHALL NOT change the disc, the shape, the document or the file.

#### Scenario: A dark disc gives a white pictogram
- **WHEN** the user gives a Governance Crew the disc color Black
- **THEN** its pictogram is drawn white

#### Scenario: A black disc gives a white house
- **WHEN** the user gives a Base the disc color Black
- **THEN** its house is drawn white

#### Scenario: A light grey disc keeps the black pictogram
- **WHEN** a `.ttufx` file whose Governance Crew holds the disc color `#d0d0d0` (the Light grey of the earlier palette, which the palette no longer offers) is opened
- **THEN** its pictogram is still drawn black

#### Scenario: A white disc keeps the black pictogram
- **WHEN** the user creates a Platform Crew and leaves its disc white
- **THEN** its pictogram is drawn black

#### Scenario: A tinted Forum pictogram turns white on a dark disc
- **WHEN** the user gives a Regional Forum the disc color Violet
- **THEN** its pictogram is drawn white, and it is tinted again when the disc is White

#### Scenario: Every colored swatch of the palette gives a white pictogram
- **WHEN** the user gives a Governance Crew, in turn, each of the fourteen disc colors of the palette other than White
- **THEN** its pictogram is drawn white for each of them

#### Scenario: A color outside the palette follows the same rule
- **WHEN** a `.ttufx` file whose Governance Crew holds the disc color `#123456` is opened
- **THEN** the pictogram of the Crew is drawn white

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
- **WHEN** the user types "A" in a Facilitation Crew and gives it the text color `#bf3a39`
- **THEN** the label is drawn `#bf3a39`

#### Scenario: Automatic gives the white label back
- **WHEN** a Facilitation Crew whose label is drawn `#bf3a39` is selected and the user presses the Automatic swatch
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
