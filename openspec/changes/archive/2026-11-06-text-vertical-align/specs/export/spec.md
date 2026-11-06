## ADDED Requirements

### Requirement: The vertical alignment of a label is exported

The system SHALL draw the label of a Base, a Turf, a Crew and a Forum in an SVG file at the vertical place the board draws it, whatever its vertical alignment (see "The text sits at the top, the middle or the bottom of its text frame" in `text-box`): the same frame, the same block of lines, the same font size and line breaks, so that the file shows the label at the top, in the middle or at the bottom of its frame as the board does. A PNG file, which is rasterized from the same SVG, SHALL show it at the same place. The placement of the text in the file SHALL use the one rule of the board and SHALL NOT draw a different one. The label SHALL stay text in the file. The bounding box of the export SHALL still hold the footprint of the text. A shape with no vertical alignment SHALL be exported exactly as before this requirement, byte for byte for the same document at the same time. Exporting SHALL change nothing in the document, the selection, the camera, the history or the modified state, as for every export.

#### Scenario: The SVG draws the label at the bottom
- **WHEN** a Strongly Aligned Base holds "Payments" with the bottom alignment and the user exports an SVG
- **THEN** the text "Payments" of the file lies lower in the Base than the same text with the top alignment, and ends at the bottom of the default area of the Base less the padding of the kind

#### Scenario: The SVG draws the label in the middle
- **WHEN** a Turf holds "Field" with the middle alignment and the user exports an SVG
- **THEN** the text "Field" of the file is centered in the default area of the Turf, to within one document unit

#### Scenario: The file agrees with the board
- **WHEN** a Turf, a Regional Forum and an Experience Crew hold a label with the bottom alignment, and the user exports an SVG
- **THEN** for each of the three, the position of the text relative to its shape in the file equals the position of the drawn text relative to the shape on the board

#### Scenario: The PNG shows the alignment
- **WHEN** a Strongly Aligned Base holds "Payments" with the bottom alignment and the user exports a PNG
- **THEN** the dark pixels of the text lie in the lower part of the default area of the Base and none in its upper part

#### Scenario: A document with no alignment is exported as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Turf, none of them with a vertical alignment, is exported twice as an SVG
- **THEN** the two files are byte for byte identical and the labels are at the top of their frames

#### Scenario: A text box and an alignment export together
- **WHEN** a Turf holds a text box twice as high as its text and the middle alignment, and the user exports an SVG
- **THEN** the text of the file is centered in that box
