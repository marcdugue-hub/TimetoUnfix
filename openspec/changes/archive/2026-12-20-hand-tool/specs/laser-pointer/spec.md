## MODIFIED Requirements

### Requirement: A press on a control leaves the mode and still acts

The system SHALL leave the mode at a press of the primary button on any control outside the drawing area — the palette, either group of the top bar and the settings panel of the Display group, the zoom cluster with its menu, the Hand toggle and the laser toggle, a selection toolbar, and the toolbars of a Base, an avatar or a text — and SHALL let the press reach that control, so that it does its normal action: the leaving SHALL be observed before the control acts, without consuming the event. A press on the laser toggle itself SHALL only leave the mode and do nothing else. A press on the page outside the board area and outside every control SHALL leave the mode too.

#### Scenario: A press on the palette leaves the mode and arms its tool
- **WHEN** the mode is on and the user presses the Governance Crew tile
- **THEN** the mode is off, that tile is pressed, and a click on the board creates a Governance Crew

#### Scenario: A press on the top toolbar leaves the mode and acts
- **WHEN** the mode is on, the settings panel is unfolded and the user presses the shadows switch
- **THEN** the mode is off, the switch is off, and no shape of the board draws a shadow

#### Scenario: A press on the zoom controls leaves the mode and zooms
- **WHEN** the camera is at 100 %, the mode is on, and the user presses the plus button
- **THEN** the mode is off and the camera is at 110 %

#### Scenario: A press on the laser tile only leaves the mode
- **WHEN** the mode is on and the user presses the laser toggle of the zoom cluster
- **THEN** the mode is off, no shape tile is pressed, and the document is unchanged

#### Scenario: A press on the Help button leaves the mode and opens the dialog
- **WHEN** the mode is on and the user presses the Help button of the File group
- **THEN** the mode is off and the Help dialog is shown

#### Scenario: A press on the Hand toggle leaves the mode and turns the Hand on
- **WHEN** the mode is on and the user presses the Hand toggle of the zoom cluster, then drags the background by 60 pixels
- **THEN** the mode is off, the Hand toggle is pressed, no ring was drawn by the drag, and the view moved by 60 screen pixels
