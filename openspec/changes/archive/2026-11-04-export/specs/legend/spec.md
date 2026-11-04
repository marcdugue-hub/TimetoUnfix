# Spec Delta

## ADDED Requirements

### Requirement: The legend is part of the export

The system SHALL export the legend (see `export`) as a shape like the others, drawn by the same figure code as on the board from the rows it derives at that moment, in the language of the document, so that the exported legend never shows a symbol, a name or a count that the board does not show. The file SHALL hold the header, the line of the empty legend or one line per row, and the miniatures of the rows with the shapes, colors, patterns and letters that the legend draws (see "The legend is drawn from its rows with the figures of the shapes"), and the legend SHALL be in the paint order of the board, in front of the shapes of a lower rank. The legend SHALL cast no shadow in the file whatever the shadows switch says, and its card SHALL be inside the box of the export with the margin. A legend that is selected on the board SHALL be exported without its selection outline. The export SHALL NOT recompute the rows in a second place: it SHALL take the drawing of the legend that the board holds.

#### Scenario: The exported legend lists the symbols used
- **WHEN** a document holds a Governance Crew and a Strongly Aligned Base and a legend, and the user exports an SVG
- **THEN** the file holds the header "Legend" and the rows "Governance Crew" and "Strongly Aligned Base" as text, and a miniature filled with `#5abdfa` for the first row

#### Scenario: The exported legend is in the language of the document
- **WHEN** a document whose language is French holds a Governance Crew and a legend, and the user exports an SVG
- **THEN** the file holds the header "Légende" and the row "Crew gouvernance", and no English name of the legend

#### Scenario: The exported legend has no shadow
- **WHEN** the shadows switch is on, the document holds a legend, and the user exports an SVG
- **THEN** the drawn group of the legend in the file has no shadow filter

#### Scenario: The legend counts in the box of the export
- **WHEN** a document holds a legend at (0, 0) of size 300 by 84 and nothing else, and the user exports an SVG
- **THEN** the view box is -32 -32 364 148

#### Scenario: A selected legend is exported without its outline
- **WHEN** the legend is the only selected shape and the user exports an SVG
- **THEN** the file holds the legend and no selection outline
