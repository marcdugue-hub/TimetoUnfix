## ADDED Requirements

### Requirement: The mouse and pen gestures stay the same on every device

The gestures of this spec SHALL be those of a mouse and of a pen, and SHALL stay unchanged on every device class of `touch-input`, a tablet and a phone included: a mouse or pen press on the background draws a rectangle, on a shape selects and drags it, and the wheel pans and zooms the camera, as the other requirements of this spec state. A touch pointer SHALL follow `touch-input` instead, and the phone class, which is view only, SHALL also refuse every change a mouse gesture would make (see "A phone is view only" in `touch-input`).

#### Scenario: A mouse drag on the background of a tablet page draws a rectangle
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user presses the mouse on an empty place of the board and drags over the Post-it
- **THEN** a rectangle is drawn during the drag, the Post-it is selected, and the camera has not moved

#### Scenario: A mouse drag on a shape of a tablet page moves it
- **GIVEN** a browser emulating a tablet, on a board page holding a Post-it
- **WHEN** the user drags the Post-it 40 pixels to the right with the mouse
- **THEN** the Post-it has moved right by 40 screen pixels and Cmd/Ctrl+Z puts it back
