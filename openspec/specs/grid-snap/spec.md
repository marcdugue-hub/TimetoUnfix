# grid-snap Specification

## Purpose

Defines the dot grid drawn behind the board and the magnet that snaps gestures to its points, as two independent document settings: what the grid looks like, when it is visible, which gestures snap, and how the magnet yields to the rules that own a gesture.

## Requirements

### Requirement: The board draws a dot grid

The system SHALL draw the grid as dots only, in the board background layer under every shape, so that no dot is ever drawn over a Crew, a Turf, a Post-it or a Base that carries a fill, and so that the dots show through a Base with no fill. The dots SHALL sit at multiples of 20 document units from the origin (0, 0) on both axes. A dot SHALL be a disc about 1.2 screen pixels in radius whatever the zoom, in the color that the background of the current page gives the dots (see "The color of the dots follows the background of the page"): the light grey `#c4c4c4` on the default board background `#f2f2f2`. The dots SHALL follow the camera on pan and zoom. When the spacing between dots on screen is under 8 pixels, the dots SHALL NOT be drawn. The drawing SHALL use no DOM node per dot: one pattern SHALL draw them all, so that the cost does not grow with the visible area or the zoom.

#### Scenario: The grid is off in a new document
- **WHEN** the board is opened
- **THEN** the grid is off, no dot is drawn, and the document holds the grid setting as off

#### Scenario: The grid draws a dot at every grid point
- **WHEN** the user turns the grid on, on a page with the default background
- **THEN** a dot is drawn at every multiple of 20 document units on both axes, as a disc of radius 1.2 screen pixels in `#c4c4c4`

#### Scenario: The dots keep their size at every zoom
- **WHEN** the user zooms the board to 400 %
- **THEN** each dot is still 1.2 screen pixels in radius, and two neighbouring dots are 80 screen pixels apart

#### Scenario: The dots follow a pan
- **WHEN** the user pans the board by 37 screen pixels
- **THEN** every dot has moved by 37 screen pixels with the shapes, and the dot under a given document point is still under it

#### Scenario: The dots follow a zoom
- **WHEN** the user zooms the board to 200 %
- **THEN** two neighbouring dots are 40 screen pixels apart, and the dot under the pointer stays under it

#### Scenario: The dots are hidden when their spacing is under 8 pixels
- **WHEN** the camera is at 35 % and then at 40 %
- **THEN** no dot is drawn at 35 %, and the dots are drawn at 40 %

#### Scenario: The grid is drawn under every shape
- **WHEN** the board holds a Base, a Crew, a Turf and a Post-it and the grid is on
- **THEN** the grid layer comes before every shape in the drawing, so that no dot is drawn over a shape

#### Scenario: A Base with no fill shows the dots through it
- **WHEN** a Base with no fill covers a grid point and the grid is on
- **THEN** the dot of that grid point is drawn inside the outline of the Base

#### Scenario: The grid adds one pattern and no node per dot
- **WHEN** the grid is on, whatever the zoom and the visible area
- **THEN** the drawing holds one rectangle filled by one pattern, and no element per dot

### Requirement: The grid and the magnet are two independent document settings

The system SHALL keep the grid and the magnet in two document settings, `grid` and `snap`, both off by default, each written in the document and in the file (see `document-file`), each with its own switch in the settings panel of the Display group, next to the rule switches (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"). The two settings SHALL be independent: the magnet SHALL work with the grid hidden, and the grid SHALL be drawn with the magnet off. Turning either setting on or off SHALL change no shape, SHALL NOT change the other setting, and SHALL NOT add an undo step.

#### Scenario: Both settings are off in a new document
- **WHEN** the board is opened
- **THEN** the grid switch and the snap switch are off, no dot is drawn, and the document holds both settings as off

#### Scenario: The magnet works with the grid hidden
- **WHEN** the user turns the snap switch on, leaves the grid off, and drags a shape
- **THEN** the shape lands on a grid point and no dot is drawn

#### Scenario: The grid is drawn with the magnet off
- **WHEN** the user turns the grid on, leaves the snap off, and drags a shape
- **THEN** the dots are drawn and the shape stops where the pointer puts it

#### Scenario: Turning a switch moves nothing
- **WHEN** shapes are on the board and the user turns the grid on and then the snap on
- **THEN** no shape moves or changes size, and the selection is unchanged

#### Scenario: Turning the grid off hides the dots
- **WHEN** the grid is on and the user turns the grid switch off
- **THEN** no dot is drawn, and the shapes and the snap switch are unchanged

#### Scenario: With the magnet off a drag is free
- **WHEN** the snap switch is off and the user drags a shape by a distance that is not a multiple of 20 document units
- **THEN** the shape keeps the exact offset of the pointer and its top-left is not on a grid point

#### Scenario: The two settings do not change each other
- **WHEN** the user turns the grid off and then the snap off
- **THEN** each switch leaves the other one as it was

### Requirement: The magnet snaps to the nearest grid point

While the magnet setting is on, the system SHALL snap a gesture to the nearest grid point, with no distance threshold: on each axis independently, the value SHALL become the multiple of 20 closest to the unsnapped value. For a shape that carries an angle (see `rotation`), the value that lands on the grid SHALL be the top-left corner of the axis-aligned bounding box of its turned outline, as for the box of a shape that carries none, and the edges of a shape whose angle is not 0 SHALL NOT snap when it is resized. A snap SHALL be computed from the unsnapped pointer position of each pointer move, never accumulated, so that a shape follows the pointer in steps and does not drift. On an axis where an alignment guide applies (see `alignment-guides`), the magnet SHALL NOT snap, because the guide wins on that axis; on the other axis the magnet SHALL still snap, from the same unsnapped pointer. Commands that place or move shapes without a pointer gesture — a duplicate, a paste, a composition command (see `selection-composition`) and a keyboard nudge where the board offers one — SHALL NOT snap.

#### Scenario: A drag lands on the nearest grid point
- **WHEN** the magnet is on and the user drags a shape whose top-left is at (100, 100) by 13 pixels to the right and 7 pixels down at 100 % zoom
- **THEN** its top-left is at (120, 100), the nearest grid point on each axis

#### Scenario: The nearest point is chosen with no threshold
- **WHEN** the magnet is on and the user drags a shape whose top-left is at (103, 103) by 1 pixel to the right and 1 pixel down
- **THEN** its top-left is at (100, 100), the nearest grid point, although the pointer has moved only 1 pixel

#### Scenario: The snap is computed from the pointer and not accumulated
- **WHEN** the magnet is on, the shape starts on a grid point, and the user moves the pointer 6 pixels, then 18 pixels, then 6 pixels from the press before releasing at 100 % zoom
- **THEN** the top-left of the shape is back at its starting grid point, because the last pointer position is 6 units away and snaps to it

#### Scenario: A duplicate is not snapped
- **WHEN** the magnet is on and the user duplicates a shape whose top-left is on a grid point
- **THEN** the copy is 24 document units to the right and 24 down from the original, off the grid

#### Scenario: A paste is not snapped
- **WHEN** the magnet is on and the user pastes a shape with the pointer over the board
- **THEN** the pasted shape is placed where the paste puts it, with no snap to a grid point

#### Scenario: A composition command is not snapped
- **WHEN** the magnet is on and the user aligns a shape left on a reference whose left edge is not on a grid point
- **THEN** the shape takes the left edge of the reference, off the grid

#### Scenario: A guide wins over the magnet on its axis
- **WHEN** the magnet and the guides are on and the user drags a shape so that its left edge would land 4 document units from the left edge of another shape that is not on a grid point
- **THEN** the left edge is on the other shape's left edge, off the grid, and one vertical guide is drawn

#### Scenario: The magnet still snaps on the other axis
- **WHEN** the magnet and the guides are on and the user drags a shape so that a vertical guide applies on one axis while no alignment is within the threshold on the other axis
- **THEN** the aligned edge is on the guide line and the other coordinate is a multiple of 20

#### Scenario: The magnet lands the box of a turned shape on the grid
- **WHEN** the magnet is on, a Post-it carries the angle 30 and the user drags it by 13 pixels to the right and 7 pixels down at 100 % zoom
- **THEN** the top-left corner of the axis-aligned bounding box of its turned outline is at a multiple of 20 on both axes, and the Post-it has moved by the same offset as that box

### Requirement: The magnet gives the arrow keys their step

While the magnet setting is on, the system SHALL give an arrow press of `board-interaction` the grid step of the magnet as its distance: one press SHALL move the selection by 20 document units, one grid step, and one press with Shift by 200 document units, ten grid steps, whatever the zoom. The step SHALL NOT be a snap: the press SHALL move every selected shape by exactly that distance from where it is, so that a shape whose top-left corner is off the grid stays off the grid at the same distance, and the system SHALL NOT move it onto the nearest grid point as it does for a gesture of the pointer. The magnet SHALL change nothing else about the arrow keys: the non-overlap rule still clamps the move as it does for a drag (see `base-non-overlap`), and the alignment guides still do not apply to an arrow press (see "The arrow keys move the selection" in `board-interaction`).

#### Scenario: A press steps by one grid step

- **WHEN** the magnet is on, a Crew bar with its top-left corner at (100, 100) is selected, and the user presses ArrowRight
- **THEN** the top-left corner of the bar is at (120, 100)

#### Scenario: Shift and a press step by ten grid steps

- **WHEN** the magnet is on, a Crew bar with its top-left corner at (100, 100) is selected, and the user holds Shift and presses ArrowDown
- **THEN** the top-left corner of the bar is at (100, 300)

#### Scenario: A press is not snapped onto a grid point

- **WHEN** the magnet is on, a Crew bar with its top-left corner at (103, 103) is selected, and the user presses ArrowRight
- **THEN** the top-left corner of the bar is at (123, 103): it moved by one grid step and stayed off the grid

#### Scenario: The step is the same at every zoom

- **WHEN** the magnet is on, the camera is at 200 %, a Crew bar is selected, and the user presses ArrowRight once
- **THEN** the bar has moved 20 document units

### Requirement: The color of the dots follows the background of the page

The system SHALL give the dots of the grid a color computed from the background color of the page they are drawn on (see "Each page has a background color" in `pages`), by one rule shared by the board and the export (see `export`), so that the dots stay visible but discreet on every background. The color SHALL be a grey (its three channels equal) whose contrast ratio with the background, in the sense of WCAG 2.1 (relative luminance), is the contrast ratio of `#c4c4c4` on `#f2f2f2`, about 1.56:1: a grey darker than the background when the relative luminance of the background is at least the luminance at which a darker and a lighter grey are equally possible (about 0.179), and a grey lighter than the background otherwise, each channel rounded to the nearest whole value. The rule SHALL give exactly `#c4c4c4` for the default background `#f2f2f2`, so that a page with the default background draws its dots as before this change. The rule SHALL depend on the background color alone: not on the zoom, the shapes or the settings.

#### Scenario: The default background gives the grey of the grid
- **WHEN** the grid is on and the current page has the default background
- **THEN** the dots are drawn in `#c4c4c4`

#### Scenario: A black background gives lighter dots
- **WHEN** the grid is on and the user sets the background of the current page to `#000000` with the hex field of its background dialog
- **THEN** the dots are drawn in `#2f2f2f`, lighter than the background

#### Scenario: A white background gives darker dots
- **WHEN** the grid is on and the user sets the background of the current page to White in its background dialog
- **THEN** the dots are drawn in `#cfcfcf`, darker than the background

#### Scenario: A dark background keeps the dots discreet
- **WHEN** the grid is on and the current page has the background `#1f1f1f`
- **THEN** the dots are drawn in `#3f3f3f`, whose contrast ratio with `#1f1f1f` is that of `#c4c4c4` on `#f2f2f2` within 0.05

#### Scenario: The dots follow a switch of page
- **WHEN** the grid is on, the first page has the background `#000000`, the second page has the default background, and the user switches from the first page to the second
- **THEN** the dots are drawn in `#2f2f2f` on the first page and in `#c4c4c4` on the second
