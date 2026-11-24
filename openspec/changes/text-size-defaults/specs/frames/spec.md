## ADDED Requirements

### Requirement: The name of a frame follows the frame names size of the document

The name of a frame SHALL be drawn at the size the document gives to the frame names (see "The document gives a text size to each family of elements" in `text-style`), and at 12 screen pixels when the document gives none, as "A frame is a discreet marker drawn only while editing" states. That size SHALL be a **screen size**, in screen pixels and not in document units, so that the name keeps it on the screen at every zoom, as the 12 of today does; the gap of 4 screen pixels between its baseline and the top edge of the frame, its font, its color and its place SHALL NOT change. A frame holds no size of its own: the frame names size is the only size of its name. The part of the name that a press hits (see "A frame is selected by its border and its name") SHALL follow the size of the drawn name. The name SHALL still be drawn in no export.

#### Scenario: Frame names at 16 are drawn at 16 screen pixels at any zoom
- **WHEN** the board holds a frame named "Intro", the user sets the frame names size to 16 in the Properties dialog and presses Apply, and zooms to 200 % and then to 25 %
- **THEN** at 100 %, at 200 % and at 25 % the name "Intro" is drawn at 16 screen pixels, its baseline 4 screen pixels above the top edge

#### Scenario: Without a frame names size the name keeps 12
- **WHEN** the document gives the frame names no size and the board holds a frame named "Intro"
- **THEN** the name is drawn at 12 screen pixels

#### Scenario: A larger name is hit on its whole width
- **WHEN** the frame names size is 24 and the user clicks the last letter of the name "Introduction" of a frame
- **THEN** the frame becomes the only selected shape
