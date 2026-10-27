# Spec Delta

## MODIFIED Requirements

### Requirement: The zoom controls sit at the bottom right of the board area

The system SHALL show a zoom control cluster fixed in screen coordinates at the bottom right of the
board area, 12 screen pixels from its right and bottom edges, drawn over the board, to the right of
the palette and clear of it. The cluster SHALL NOT move when the board is panned or zoomed. A press
on the board beside the cluster SHALL act on the board as if the cluster were not there. The cluster
SHALL hold one group named after the zoom, and that group SHALL show, from left to right, a minus
button, the current zoom as a whole percentage, and a plus button; after that group the cluster
SHALL hold a small vertical separator and then the laser pointer toggle, which closes it (see "The
cluster holds the laser toggle"). The cluster SHALL NOT overlap the formatting toolbar of an open
text nor the toolbar of a selected avatar: when the board area has room, those toolbars SHALL be
placed clear of it. This cluster is not a group of the top bar of `icon-toolbar` and SHALL hold no
other command than its zoom commands and the laser pointer toggle.

#### Scenario: The controls sit in the corner of the board area

- **WHEN** the board is opened
- **THEN** the right and bottom edges of the zoom cluster are 12 pixels from the right and bottom
  edges of the board area, and its left edge is right of the palette

#### Scenario: The controls do not move with the board

- **WHEN** the user pans the board with the wheel and zooms in with Ctrl and the wheel
- **THEN** the cluster is at the same screen position as before

#### Scenario: A press beside the controls acts on the board

- **WHEN** a Base is selected and the user clicks the empty board just left of the cluster
- **THEN** no shape is selected, because the press reached the board

#### Scenario: The text toolbar stays clear of the controls

- **WHEN** a post-it near the bottom right corner of the board is opened for editing
- **THEN** the formatting toolbar of the text and the zoom cluster do not overlap

#### Scenario: The avatar toolbar stays clear of the controls

- **WHEN** an avatar near the bottom right corner of the board is selected
- **THEN** its toolbar and the zoom cluster do not overlap

## ADDED Requirements

### Requirement: The cluster holds the laser toggle

The system SHALL end the zoom cluster with the laser pointer toggle, after the plus button, with a
small vertical separator standing between the zoom commands and it. The separator SHALL be a thin
vertical line in the colour of the border of the cluster, SHALL take no pointer events, SHALL hold no
text and SHALL NOT be a button. The toggle SHALL be the control that turns the laser pointer mode on
and off (see `laser-pointer`): it SHALL be a toggle that keeps a pressed state exposed to assistive
technology (`aria-pressed`), and it SHALL keep the behaviour, the `data-testid` (`laser-tile`), the
drawing and the exit rules of the tile it replaces. Its pictogram SHALL be an open-license icon of the
pointer recorded in `assets/pictos/README.md` with its set and its license, it SHALL hold no word, and
its accessible name and tooltip SHALL be "Laser pointer" in English and "Pointeur laser" in French.
The toggle SHALL NOT be a shape kind: it SHALL NOT come from the definitions, SHALL NOT arm a creation
tool, SHALL add nothing to the table of definitions, the document, the file or the history, and
pressing it SHALL add no undo step. It SHALL be reachable and operable with the keyboard (Tab, then
Enter or Space) and SHALL show its tooltip when the pointer rests on it and when it has the keyboard
focus. The cluster SHALL keep its 12 screen pixels from the right and bottom edges of the board area
with the toggle in it, and the clearance that the floating toolbars of the board keep from the
cluster SHALL cover the whole cluster, toggle included.

#### Scenario: The laser toggle sits at the end of the cluster

- **WHEN** the board is opened
- **THEN** the buttons of the cluster are, in order, the minus button, the number, the plus button and
  the laser toggle, a visible vertical separator stands between the plus button and the toggle, and
  no other button lies between them

#### Scenario: The laser toggle is named in both languages

- **WHEN** the interface is in French and the user switches to English
- **THEN** the laser toggle is named "Pointeur laser" then "Laser pointer", and its tooltip carries
  that name in the language of the interface

#### Scenario: The laser toggle shows its pressed state

- **WHEN** the user presses the laser toggle
- **THEN** the toggle is marked `aria-pressed="true"`, no tile of the palette is pressed and the
  pressed state goes back to false when the mode ends

#### Scenario: The laser toggle arms no tool

- **WHEN** the user presses the laser toggle, presses Escape and clicks the empty board
- **THEN** the document holds no shape, no tile of the palette is pressed, and the toggle is marked
  `aria-pressed="false"`

#### Scenario: The laser toggle works from the keyboard

- **WHEN** the laser toggle has the focus and the user presses Enter, then presses Enter again
- **THEN** the mode is on with the toggle marked `aria-pressed="true"` after the first press, and off
  with the toggle marked `aria-pressed="false"` after the second
