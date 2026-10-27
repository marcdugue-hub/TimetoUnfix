# Spec Delta

## MODIFIED Requirements

### Requirement: The laser pointer is a page mode

The system SHALL offer a laser pointer mode, turned on and off only from its toggle in the zoom
cluster (`zoom-controls`, "The cluster holds the laser toggle"), as a state of the page and of the
session: it SHALL NOT be a shape kind, SHALL NOT be an input of the Rust core, SHALL NOT be written
in the document or in the `.ttufx` file, and SHALL NOT add, remove or change an undo step of its own.
Turning it on SHALL close a text that is open for editing exactly as Escape does, committing what was
typed and keeping the undo step that leaving an edit gives, and SHALL keep the selection and the armed
tool. While it is on, the page SHALL show the pointer (see "The pointer is a red dot over the drawing
area"), the trail (see "The trail follows the pointer"), the rings of presses (see "A press makes a
radar ring"), the inert board (see "The board is inert while the mode is on") and the hint (see "The
hint says how to leave"). A window SHALL start with the mode off, and a page SHALL leave nothing
running when the mode ends or when its window is closed: the drawing stops, its listeners are removed,
and no timer keeps the mode alive.

#### Scenario: The laser tile turns the mode on and off

- **WHEN** the user presses the laser toggle of the zoom cluster and then presses it again
- **THEN** the mode is on after the first press and off after the second, and the toggle is pressed
  only while the mode is on

#### Scenario: The mode leaves the document and the history untouched

- **WHEN** the document holds a Base and the user turns the mode on, moves the pointer, presses three
  times on the board and turns the mode off
- **THEN** the document is unchanged and the history holds no step

#### Scenario: Entering the mode closes an open text

- **WHEN** the user types "Plan" in a post-it that is open for editing and presses the laser toggle
- **THEN** the edit mode is closed, the post-it holds the text "Plan", and no shape is open for
  editing

#### Scenario: Entering the mode keeps the selection

- **WHEN** a Base is selected and the user turns the mode on
- **THEN** the Base is still the only selected shape

#### Scenario: A reload starts with the mode off

- **WHEN** the mode is on and the user reloads the page
- **THEN** the mode is off, the hint is not shown, and no trail point and no ring is alive

### Requirement: A press on a control leaves the mode and still acts

The system SHALL leave the mode at a press of the primary button on any control outside the drawing
area — the palette, either group of the top bar, the zoom cluster with its menu and the laser toggle,
a selection toolbar, and the toolbars of a Base, an avatar or a text — and SHALL let the press reach
that control, so that it does its normal action: the leaving SHALL be observed before the control
acts, without consuming the event. A press on the laser toggle itself SHALL only leave the mode and
do nothing else. A press on the page outside the board area and outside every control SHALL leave the
mode too.

#### Scenario: A press on the palette leaves the mode and arms its tool

- **WHEN** the mode is on and the user presses the Governance Crew tile
- **THEN** the mode is off, that tile is pressed, and a click on the board creates a Governance Crew

#### Scenario: A press on the top toolbar leaves the mode and acts

- **WHEN** the mode is on and the user presses the shadows switch
- **THEN** the mode is off, the switch is off, and no shape of the board draws a shadow

#### Scenario: A press on the zoom controls leaves the mode and zooms

- **WHEN** the camera is at 100 %, the mode is on, and the user presses the plus button
- **THEN** the mode is off and the camera is at 110 %

#### Scenario: A press on the laser tile only leaves the mode

- **WHEN** the mode is on and the user presses the laser toggle of the zoom cluster
- **THEN** the mode is off, no shape tile is pressed, and the document is unchanged
