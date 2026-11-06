# Spec Delta

## MODIFIED Requirements

### Requirement: The pointer is a red dot over the drawing area

The system SHALL hide the system cursor over the drawing area while the mode is on (`cursor: none`) and draw in its place a red dot of 10 screen pixels in the color `#e11d1d`, drawn at 80 % opacity, with a soft aura: a radial gradient of the same red, about 28 screen pixels in radius, starting at about 28 % opacity and fading to 0 (the opacities of the dot and of the aura are 0.8 times what they were, 1 and 35 %). The dot SHALL be drawn at that opacity whether the pointer moves or rests. The dot and the aura SHALL be drawn on a canvas laid over the board area that takes no pointer events, SHALL follow the pointer with no visible lag, and SHALL be sharp on high-DPI screens: the backing store of the canvas follows the device pixel ratio of the screen and its size follows the board area. Over a toolbar, the palette, the zoom controls or any other control, the system cursor SHALL be the control's own and the dot SHALL NOT be drawn, and neither the trail nor a ring SHALL grow there. Leaving the mode SHALL clear the canvas and give the system cursor back.

#### Scenario: The cursor is hidden over the board
- **WHEN** the mode is on and the pointer is over the drawing area
- **THEN** the drawing area shows no system cursor, and a canvas lying over the board area, which takes no pointer events, holds the pointer drawing

#### Scenario: The cursor comes back over a control
- **WHEN** the mode is on and the pointer is over a palette tile
- **THEN** that control shows its own cursor and a movement there adds no point to the trail

#### Scenario: The overlay is sharp on a high-DPI screen
- **WHEN** the page runs at a device pixel ratio of 2 and the mode is on
- **THEN** the backing store of the canvas is twice its size on the screen in each dimension, and the canvas covers the board area

#### Scenario: The dot is 20 % more transparent
- **WHEN** the mode is on and the pointer is over the drawing area
- **THEN** the dot is drawn at an opacity of 0.8 and the aura starts at an opacity of 0.28

#### Scenario: The resting dot keeps the same opacity
- **WHEN** the mode is on, the user moves the pointer and then lets it rest for more than 600 milliseconds, so that the trail is gone
- **THEN** the dot is still drawn, at an opacity of 0.8, and its aura starts at an opacity of 0.28

### Requirement: The trail follows the pointer

The system SHALL draw the path of the pointer over the last 600 milliseconds as a red line in the color `#e11d1d` that thins with age from 8 screen pixels to 1 and fades to transparent, so that the movement stays visible just after it was made. The newest part of the trail SHALL be drawn at 80 % opacity (0.8 times its former full opacity) and the opacity SHALL fall to 0 with age as before. The trail SHALL be drawn as one group, composited once, so that no part of it is darker than the opacity its age gives it: the joints between the pieces of the movement and the places where the movement crosses itself or doubles back SHALL be neither darker nor marked by a seam. The path SHALL be built from the points the pointer passed over while the mode is on, inside the drawing area only, and SHALL lose every point older than 600 milliseconds, so that it disappears when the pointer rests for 600 milliseconds. Leaving the mode SHALL remove the trail at once.

#### Scenario: The trail grows with the movement
- **WHEN** the mode is on and the user moves the pointer over the board in several steps
- **THEN** the trail holds several points

#### Scenario: The trail disappears when the pointer rests
- **WHEN** the mode is on, the user moves the pointer, and the pointer then rests for 600 milliseconds
- **THEN** the trail holds no point

#### Scenario: The trail goes with the mode
- **WHEN** the trail holds points and the user presses Escape
- **THEN** the mode is off and the trail holds no point

#### Scenario: The trail is 20 % more transparent
- **WHEN** the mode is on and the user moves the pointer over the board in several steps
- **THEN** the trail is drawn at an opacity of 0.8 at its newest end, and never above 0.8

#### Scenario: The trail is one group
- **WHEN** the mode is on and the user moves the pointer over the board in several steps
- **THEN** the trail is drawn as a single group in the last frame, whatever the number of its points

#### Scenario: A crossing does not darken the trail
- **WHEN** the mode is on and the user moves the pointer along two segments that cross each other, within the same 100 milliseconds
- **THEN** the pixel at the crossing of the two segments is not more opaque than the most opaque pixel of the rest of the trail

### Requirement: A press makes a radar ring

The system SHALL start a radar ring at the pointer at each primary press on the drawing area while the mode is on: a ring that expands from 8 to 64 screen pixels in radius, its stroke thinning from 3 to 0.5 screen pixels and its opacity falling from 0.72 to 0 (0.8 times the former 0.9), over 700 milliseconds, after which it is removed. Several quick presses SHALL give several rings, each at the point of its press and each living its own 700 milliseconds. A press on a control SHALL make no ring. A ring SHALL be drawn on the same overlay as the dot and SHALL take no pointer events.

#### Scenario: A press starts a ring
- **WHEN** the mode is on and the user presses the drawing area
- **THEN** one ring is alive at the point of the press

#### Scenario: Several presses give several rings
- **WHEN** the mode is on and the user presses the drawing area three times in quick succession
- **THEN** three rings are alive

#### Scenario: A ring goes away after 700 milliseconds
- **WHEN** the mode is on, the user presses the drawing area, and 700 milliseconds pass
- **THEN** no ring is alive

#### Scenario: A press on a control makes no ring
- **WHEN** the mode is on and the user presses a palette tile
- **THEN** no ring is alive

#### Scenario: A new ring is 20 % more transparent
- **WHEN** the mode is on and the user presses the drawing area
- **THEN** the opacity of the new ring is 0.72, and it falls to 0 over 700 milliseconds
