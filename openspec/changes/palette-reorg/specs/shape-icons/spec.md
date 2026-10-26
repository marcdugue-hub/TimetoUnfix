# Spec Delta

## MODIFIED Requirements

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

### Requirement: Pictograms come from the open-license placeholder set

The system SHALL draw only pictograms from `assets/pictos/`, whose licenses are recorded in `assets/README.md` and `assets/pictos/README.md`, and SHALL NOT use the official unFIX images or Microsoft Office icons (`AGENTS.md`, decision 0004). Every pictogram added to the set by this change SHALL be recorded there with its upstream name, set and license.

#### Scenario: Every pictogram is declared
- **WHEN** the files of `assets/pictos/` are listed
- **THEN** each one has a row in `assets/pictos/README.md` with its set and license

#### Scenario: The four Turf pictograms are declared
- **WHEN** the four pictograms of the Turf types are added to `assets/pictos/`
- **THEN** each has a row in `assets/pictos/README.md` with its upstream name, its set and its license
