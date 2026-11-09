# shape-icons Specification

## Purpose
Defines the pictogram that each unFIX shape shows, where it sits and how it keeps its size, and the free label that Bases, Turfs, Crews and Forums carry. It gives the shapes the two things the norm adds to their color and outline: an icon and a name (V4, V5, V11 in `unfix/02-lire-le-schema.md`).

## Requirements

### Requirement: Every unFIX shape shows its pictogram

The system SHALL draw on every Base, Turf, Crew and Forum the pictogram of its kind, taken from the placeholder set in `assets/pictos/` (see `assets/README.md`): the house on a Base of any type, the pictogram of its type on each Turf and on each Crew and each Forum, and the fence on the old `turf` kind. The pictogram of a Crew and of a Turf SHALL be black, and the pictogram of an old `turf` SHALL keep the grey of its definition; the pictogram of a Forum SHALL be drawn in a darker tone of the rim of its type, so that it stays legible on white (the tone is an editor choice, evidence level I). Both SHALL turn white when the disc behind them is dark, and only then (see "The pictogram follows the color of the disc"). The four Turf types SHALL have four different pictograms: people with waves for Team of Teams, a house with a window for House, a dashed square with diagonal arrows for Product Area, and a gear with a curve for Business Unit (`unfix/05-base-turf-gouvernance.md`, "Les 4 types de Turf", cards 209 to 212). A Post-it, a free text and an avatar SHALL show no pictogram, the disc and the face of an avatar not being one. The pictogram SHALL be part of the drawing only: a press on it SHALL act on the shape under it, and it SHALL NOT be a separate selectable object.

#### Scenario: A Governance Crew shows its pictogram
- **WHEN** the user creates a Governance Crew
- **THEN** the shape shows one pictogram, drawn in black

#### Scenario: Every kind shows one pictogram
- **WHEN** the user creates one shape of each kind that has a pictogram
- **THEN** each shows exactly one pictogram, and the pictograms of two Crew types are different from one another

#### Scenario: A Forum pictogram is tinted
- **WHEN** the user creates a Regional Forum
- **THEN** its pictogram is neither black nor white

#### Scenario: A House Turf shows its house
- **WHEN** the user creates a House Turf
- **THEN** its pictogram is the house with a window of its type, at the bottom center of the band

#### Scenario: The four Turf types have four pictograms
- **WHEN** one shape of each of the four Turf types is shown
- **THEN** the four pictograms are different from one another, and each is neither the fence of the old Turf nor the house of a Base

#### Scenario: The old Turf keeps its fence
- **WHEN** a document holds a shape of the old `turf` kind
- **THEN** its pictogram is the fence of its definition

#### Scenario: A post-it shows no pictogram
- **WHEN** the user creates a post-it
- **THEN** it shows no pictogram

#### Scenario: An avatar shows no pictogram
- **WHEN** the user creates an avatar
- **THEN** it shows no pictogram, only its disc, its ring if it is a Lead, and its face

#### Scenario: A press on the pictogram selects the shape
- **WHEN** the user clicks on the pictogram of a Platform Crew
- **THEN** the Platform Crew becomes the only selected shape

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

### Requirement: Every kind with a pictogram draws a disc behind it

The system SHALL draw a disc behind the pictogram of every kind that has one: the four Base types, the ten Forums, the four Turf types, the old Turf kind and the seven Crews. The disc SHALL be a circle centered on the pictogram, of a diameter 8 document units larger than the pictogram (the size of the pictogram plus 2 × 4 document units), with no outline, filled with the disc color of the shape: white `#ffffff` when the shape holds no disc color (the color is chosen with a toolbar, see `shape-toolbar` and `base-toolbar`). The disc SHALL be the same on every kind, SHALL keep the size of the pictogram when the shape is resized (V5 in `unfix/02-lire-le-schema.md`), and SHALL NOT change the size, the anchor or the drawing of the pictogram. A Post-it, a free text and an avatar SHALL draw no disc, since they have no pictogram. The disc is part of the drawing of its shape and not a shape of its own: a press on it SHALL act on the shape under it, and it SHALL NOT be a separate selectable object.

#### Scenario: A Base has a disc behind its house
- **WHEN** the user creates a Fully Integrated Base
- **THEN** a white disc is drawn centered on the house, 8 document units larger than it, and the house is drawn over the disc

#### Scenario: A Crew has a disc behind its pictogram
- **WHEN** the user creates a Governance Crew
- **THEN** a white disc is drawn centered on its pictogram, 8 document units larger than it

#### Scenario: A Forum has a disc behind its pictogram
- **WHEN** the user creates a Regional Forum
- **THEN** a white disc is drawn centered on its pictogram, 8 document units larger than it

#### Scenario: A Turf type has a disc behind its pictogram
- **WHEN** the user creates a Product Area Turf
- **THEN** a white disc is drawn centered on its pictogram, 8 document units larger than it

#### Scenario: A Turf has a disc behind its fence
- **WHEN** a document holds a shape of the old `turf` kind
- **THEN** a white disc is drawn centered on its fence, 8 document units larger than it

#### Scenario: The disc keeps its size when the shape is resized
- **WHEN** the user doubles the width of a Governance Crew with its right handle
- **THEN** its disc has the same diameter as before and is still centered on the pictogram

#### Scenario: The disc has no outline
- **WHEN** a Platform Crew is shown
- **THEN** its disc is drawn as one filled circle with no line of another color around it

#### Scenario: A Post-it, a Text and an avatar draw no disc
- **WHEN** the user creates a Post-it, a free text and an avatar in turn
- **THEN** none of the three shows a disc

#### Scenario: A press on the disc selects the shape
- **WHEN** the user clicks on the disc of a Platform Crew
- **THEN** the Platform Crew becomes the only selected shape

### Requirement: The disc is drawn above its shape and under the pictogram

The system SHALL draw the disc after the outline and the fill of the shape that owns it and before its pictogram, inside the drawing of that shape. The disc of a Base SHALL hide the part of the outline it crosses, since the house sits astride the bottom edge of the outline; the pictogram SHALL always be drawn over the disc. A shape in front of the shape that owns the disc — a member of a Base, a Post-it, or any shape of a higher layer rank in the layering of `unfix/02-lire-le-schema.md` — SHALL cover the disc and SHALL never be covered by it. The disc SHALL cast no shadow, whatever the shadows setting of `shape-shadows`, and SHALL NOT change the place of its shape in the paint order, the members of a Base, its footprint or its hit area.

#### Scenario: The disc is drawn over the outline and under the pictogram
- **WHEN** a Governance Crew is shown
- **THEN** in its drawing the disc comes after the body of the Crew and before its pictogram

#### Scenario: The disc hides the outline where it crosses
- **WHEN** the user creates a Base
- **THEN** the part of the outline that the disc covers is not visible, and the house is drawn over the disc

#### Scenario: A shape in front covers the disc
- **WHEN** a document holds a Base with a Crew bar as member over the bottom of the Base, and the user selects nothing
- **THEN** the Crew bar is drawn over the disc of the Base

#### Scenario: The disc casts no shadow
- **WHEN** the shadows are on and a Platform Crew is shown
- **THEN** the disc has no shadow of its own while the body of the Crew does

#### Scenario: The disc leaves the members in front
- **WHEN** a Base holding a Crew bar receives the disc color Black, and the user drags the Base
- **THEN** the Crew bar is still drawn over the disc and still moves with the Base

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

### Requirement: The label of a Base, a Turf, a Crew and a Forum is editable

The system SHALL let the user give a free label, in the formatted text of `rich-text`, to every Base, Turf, Crew and Forum (V11). A shape SHALL be created with an empty label, which draws nothing, and SHALL NOT open for editing on creation. The label SHALL open for editing in the same way as the text of a post-it (see `post-it`: double click, or Enter with the shape alone selected) and SHALL use the same edit mode, the same formatting toolbar, the same links and the same history (one step when the edit mode closes with a change). The label SHALL be stored in the document as the same text string, and SHALL NOT be translated. A Base SHALL open on a double click anywhere inside its outline, as well as on the outline itself.

#### Scenario: A created Crew has an empty label and is not open
- **WHEN** the user creates a Platform Crew
- **THEN** the shape is selected, nothing is open for editing, and no text is drawn on it

#### Scenario: A double click opens the label of a Crew
- **WHEN** the user double clicks a Governance Crew
- **THEN** the Crew is open for editing and the formatting toolbar is shown

#### Scenario: Enter opens the label of the selected Turf
- **WHEN** a Turf is the only selected shape and the user presses Enter
- **THEN** the Turf is open for editing

#### Scenario: The label is kept
- **WHEN** the user types "Management Team" in a Governance Crew and presses Escape
- **THEN** the Crew still shows "Management Team", and the document holds that text for the Crew

#### Scenario: Editing a label is one undo step
- **WHEN** the user types "Guild" in a Regional Forum, leaves the edit mode, and presses undo once
- **THEN** the Forum has an empty label again, and one more undo removes the Forum

#### Scenario: A double click on the outline of a Base opens its label
- **WHEN** the user double clicks the outline of a Base
- **THEN** the Base is open for editing

#### Scenario: A double click inside a Base opens its label
- **WHEN** the user double clicks inside a Base, at a point covered by no member
- **THEN** the Base is the only selected shape, it is open for editing, and the formatting toolbar is shown

#### Scenario: Enter still opens the label of a selected Base
- **WHEN** the user selects a Base with a click inside it and presses Enter
- **THEN** the Base is open for editing

#### Scenario: The label of a Forum has a format
- **WHEN** the user types "Chapter" in a Functional Forum, selects it and presses the bold button
- **THEN** the label is stored in bold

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

### Requirement: Pictograms come from the open-license placeholder set

The system SHALL draw only pictograms from `assets/pictos/`, whose licenses are recorded in `assets/README.md` and `assets/pictos/README.md`, and SHALL NOT use the official unFIX images or Microsoft Office icons (`AGENTS.md`, decision 0004). Every pictogram added to the set by this change SHALL be recorded there with its upstream name, set and license.

#### Scenario: Every pictogram is declared
- **WHEN** the files of `assets/pictos/` are listed
- **THEN** each one has a row in `assets/pictos/README.md` with its set and license

#### Scenario: The four Turf pictograms are declared
- **WHEN** the four pictograms of the Turf types are added to `assets/pictos/`
- **THEN** each has a row in `assets/pictos/README.md` with its upstream name, its set and its license
