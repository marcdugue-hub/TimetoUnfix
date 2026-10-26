# Spec Delta

## ADDED Requirements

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
