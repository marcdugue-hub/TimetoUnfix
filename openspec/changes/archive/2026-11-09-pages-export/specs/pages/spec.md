## MODIFIED Requirements

### Requirement: The board draws the current page and the export takes it

The system SHALL draw the shapes of the current page only, in the paint order of the page, and SHALL draw again the whole page when the current page changes (a switch, or an undo or a redo that makes another page current), so that nothing of the former page stays on the board. What is drawn SHALL be what the page holds. An export (see `export`) SHALL take the shapes of the current page only, unless the user checks the All pages checkbox of the Export dialog: the export then takes every page that holds a shape, one file per page, each file with the shapes of its own page only (see "The All pages checkbox exports every page, one file each" in `export`). An export of all pages SHALL leave the same page current and drawn, with its selection and its camera, SHALL NOT be a switch that the user sees in the page control, and SHALL NOT change the camera or the selection that any page remembers.

#### Scenario: Only the current page is drawn
- **WHEN** the first page holds two shapes, the second holds one, and the second is current
- **THEN** the board draws one shape

#### Scenario: A switch redraws the page
- **WHEN** the user switches from a page of three shapes to a page of one shape
- **THEN** the board draws the one shape and each drawn shape is at its document position and the camera

#### Scenario: An export takes the current page
- **WHEN** the first page holds a Governance Crew, the second a Market Forum, the second is current, and the user exports an SVG
- **THEN** the file holds the Market Forum and no Governance Crew

#### Scenario: An export of all pages keeps what each page remembers
- **WHEN** the user selects a Base on the first page and zooms, switches to the second page and selects a Crew bar there, exports all pages, and switches to the first page
- **THEN** after the export the second page is current with the Crew bar selected, and after the switch the first page shows the Base selected and the camera it had
