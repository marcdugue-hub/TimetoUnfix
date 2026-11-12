## MODIFIED Requirements

### Requirement: The laser pointer is a page mode

The system SHALL offer a laser pointer mode, turned on and off only from its toggle in the zoom cluster (`zoom-controls`, "The cluster holds the laser toggle"), as a state of the page and of the session: it SHALL NOT be a shape kind, SHALL NOT be an input of the Rust core, SHALL NOT be written in the document or in the `.ttufx` file, and SHALL NOT add, remove or change an undo step of its own. Turning it on SHALL close a text that is open for editing exactly as Escape does, committing what was typed and keeping the undo step that leaving an edit gives, and SHALL keep the selection and the armed tool. While it is on, the page SHALL show the pointer (see "The pointer is a red dot over the drawing area"), the trail (see "The trail follows the pointer"), the rings of presses (see "A press makes a radar ring"), the inert board (see "The board is inert while the mode is on") and the hint (see "The hint says how to leave"). Starting a presentation (see `presentation`) SHALL turn the mode off, and the mode SHALL be off when the presentation ends; the presentation draws the laser by itself (see "The laser is drawn during a presentation"). A window SHALL start with the mode off, and a page SHALL leave nothing running when the mode ends or when its window is closed: the drawing stops, its listeners are removed, and no timer keeps the mode alive.

#### Scenario: The laser tile turns the mode on and off
- **WHEN** the user presses the laser toggle of the zoom cluster and then presses it again
- **THEN** the mode is on after the first press and off after the second, and the toggle is pressed only while the mode is on

#### Scenario: The mode leaves the document and the history untouched
- **WHEN** the document holds a Base and the user turns the mode on, moves the pointer, presses three times on the board and turns the mode off
- **THEN** the document is unchanged and the history holds no step

#### Scenario: Entering the mode closes an open text
- **WHEN** the user types "Plan" in a post-it that is open for editing and presses the laser toggle
- **THEN** the edit mode is closed, the post-it holds the text "Plan", and no shape is open for editing

#### Scenario: Entering the mode keeps the selection
- **WHEN** a Base is selected and the user turns the mode on
- **THEN** the Base is still the only selected shape

#### Scenario: A reload starts with the mode off
- **WHEN** the mode is on and the user reloads the page
- **THEN** the mode is off, the hint is not shown, and no trail point and no ring is alive

#### Scenario: Starting a presentation turns the mode off
- **WHEN** the document holds a frame, the mode is on, and the presentation is started from the View menu
- **THEN** the presentation runs, and after Escape the mode is off, the laser toggle is not pressed and the hint is not shown

## ADDED Requirements

### Requirement: The laser is drawn during a presentation

The system SHALL draw the laser pointer during a presentation, with no toggle, since the presentation shows no interface and its board is already read-only: the trigger of the laser in the editor stays the toggle of the zoom cluster, and the presentation keeps the triggers that this spec defines for the drawing itself. While the highlighter of the presentation is off, the system cursor SHALL be hidden over the screen and the red dot SHALL follow the pointer (see "The pointer is a red dot over the drawing area"), with its trail (see "The trail follows the pointer"), and each primary press SHALL make a radar ring at the pointer (see "A press makes a radar ring"), the press also going to the next slide as the presentation defines. The dot, the trail and the rings SHALL be drawn in screen pixels above the slide, the cover and the highlighter strokes, with the colors, sizes, opacities and durations of this spec. While the highlighter is on, the dot, the trail and the rings SHALL NOT be drawn. The hint SHALL NOT be shown, and the keys SHALL belong to the presentation: Escape ends the presentation, not a laser mode. Ending the presentation SHALL remove the dot, the trail and the rings at once and give the system cursor back.

#### Scenario: The laser follows the pointer in a presentation
- **WHEN** the presentation runs and the user moves the pointer over the slide in several steps
- **THEN** the screen shows no system cursor, the dot is drawn at the pointer, and the trail holds several points

#### Scenario: A press makes a ring in a presentation
- **WHEN** the presentation shows "A" of "A", "B" and the user presses the slide
- **THEN** one ring is alive at the point of the press and the presentation shows "B"

#### Scenario: The highlighter hides the laser
- **WHEN** the presentation runs, the user presses H and moves the pointer over the slide
- **THEN** no dot is drawn, the trail holds no point, and a drag draws a highlighter stroke and makes no ring

#### Scenario: The laser goes with the presentation
- **WHEN** the presentation runs, the user moves the pointer and presses Escape
- **THEN** no dot, no trail point and no ring is alive, the laser mode is off, and the board shows the system cursor
