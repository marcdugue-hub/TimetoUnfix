## ADDED Requirements

### Requirement: A frame belongs to its page

The system SHALL keep each frame (see `frames`) on the page that holds it, as every shape: the board SHALL draw the frames of the current page only, the Export dialog SHALL list the frames of the current page only (see `export`), and the number of the default name of a new frame SHALL be counted on its own page. Duplicating a page SHALL copy its frames with its other shapes, each copy keeping the name, the position and the size of its frame, under a new id, behind every other shape of the new page in the order of the original page; the original page SHALL NOT change. Switching the page SHALL change no frame.

#### Scenario: A frame is drawn on its page only
- **WHEN** the first page holds a frame named "Intro", the second page holds a frame named "Detail", and the second page is current
- **THEN** the board draws one frame, named "Detail"

#### Scenario: Duplicating a page copies its frames
- **WHEN** the first page holds the frames "Intro" and "Detail" and a Crew bar, and the user duplicates the page
- **THEN** the new page holds two frames named "Intro" and "Detail", in that order, before the copy of the Crew bar in the paint order, none of their ids is an id of the first page, and the first page still holds its two frames
