# Spec Delta

## MODIFIED Requirements

### Requirement: Camera

The system SHALL pan the camera with the mouse wheel or trackpad scroll, and SHALL zoom with Ctrl plus the wheel or a pinch, around the pointer position so that the point under the pointer stays where it is. Zoom SHALL stay between 5 % and 800 %. The system SHALL also be able to zoom to a level that the user chooses, about the centre of the visible board area (the controls are in `zoom-controls`): the document point under that centre SHALL stay under it, and the level SHALL be kept within the same bounds. A change of the camera SHALL NOT change the document. Shapes keep their document coordinates whatever the camera does.

#### Scenario: Wheel pans the canvas

- **WHEN** the user scrolls the wheel down by 100 pixels over the canvas
- **THEN** every shape appears 100 screen pixels higher and no shape has moved in the document

#### Scenario: Ctrl and wheel zoom around the pointer

- **WHEN** the user zooms in with Ctrl and the wheel while the pointer is over a given point of a Base
- **THEN** the Base appears larger and that point of the Base is still under the pointer

#### Scenario: Zoom is bounded

- **WHEN** the user zooms out repeatedly with Ctrl and the wheel
- **THEN** the zoom stops at 5 %, and likewise stops at 800 % when zooming in
