## ADDED Requirements

### Requirement: The names of the legend follow the legend size of the document

The system SHALL draw the names of the rows of the legend at the size the document gives to the legend (see "The document gives a text size to each family of elements" in `text-style`), and its header at that size times 14 / 12, rounded to the nearest whole number; when the document gives none, the names SHALL be drawn at 12 and the header at 14, as today. The sizes are document units, like the rest of the legend. The legend holds no size of its own. The size of the legend SHALL stay the one of "The legend is a free shape of automatic size" — 300 wide, 56 plus 28 for each row high — whatever its text size: a name wider than its field SHALL still be cut at the edge of the legend (see "The legend draws its rows with the figures of the shapes"), and a size taller than a row SHALL be drawn beyond the row, visible and not cut. The miniatures SHALL NOT change. The exports SHALL draw the legend at the same sizes as the board.

#### Scenario: Legend at 10 draws the names at 10 and the header at 12
- **WHEN** a document holds a Governance Crew and a legend, and the user sets the legend size to 10 in the Properties dialog and presses Apply
- **THEN** the name of the Governance Crew row is drawn at 10, the header at 12, and the legend is still 300 by 84

#### Scenario: Without a legend size the legend keeps 12 and 14
- **WHEN** a document that gives the legend no size holds a Governance Crew and a legend
- **THEN** the name of the row is drawn at 12 and the header at 14

#### Scenario: The header is rounded
- **WHEN** the user sets the legend size to 20 and presses Apply
- **THEN** the header of the legend is drawn at 23

#### Scenario: The exported legend keeps its sizes
- **WHEN** the legend size is 10, the page holds a Governance Crew and a legend, and the user exports the page as SVG
- **THEN** in the SVG file the name of the row is drawn at 10 and the header at 12
