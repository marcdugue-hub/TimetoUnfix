# laser-pointer Specification

## Purpose

Turns the board into something to point at during a presentation: the pointer becomes a red dot with a short trail, a press makes a radar ring, the board stops reacting to everything but the camera, and Escape or any press on a control leaves the mode. It lives entirely in the page and changes neither the document, nor the file, nor the history.

## Requirements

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

### Requirement: The board is inert while the mode is on

The system SHALL make the board inert while the mode is on: a primary press on the drawing area SHALL NOT select or deselect a shape, SHALL NOT create one, SHALL NOT start a move, a resize, a rectangle, a lasso, a duplicate drag or the editing of a text, whatever button or modifier is used — Shift, Alt and Control included — and a double press SHALL NOT open a text; the "+" marker of an additive region SHALL NOT appear. The keyboard and the clipboard SHALL NOT act on the board or on the history: Delete, undo, redo, select all, cut, copy, paste, duplicate and group SHALL be ignored. The camera SHALL keep working with the same rules as outside the mode (`board-interaction`, "Camera"): the wheel SHALL pan, and Ctrl with the wheel SHALL zoom around the pointer, in Trackpad mode, and the wheel SHALL zoom around the pointer in Mouse mode; holding Space SHALL turn on the temporary Hand and a middle-button drag SHALL pan (`board-interaction`, "Space and a drag pan the board with a temporary Hand" and "A middle-button drag pans the board"), and while the Hand pans or the middle button is held a press SHALL draw no ring and the mode SHALL stay on; and the zoom controls SHALL zoom (see "A press on a control leaves the mode and still acts"). A press, a movement or a key SHALL leave the document, the history, the selection and the armed tool exactly as they were.

#### Scenario: A press on the board selects nothing
- **WHEN** a Base is selected, the user turns the mode on, and presses the empty board and then a Crew bar
- **THEN** the Base is still the only selected shape

#### Scenario: A drag on the board moves nothing
- **WHEN** the mode is on and the user drags a Base by 100 pixels
- **THEN** the Base has not moved and the history holds no step

#### Scenario: A press on the board creates nothing
- **WHEN** the Crew tile is armed, the user turns the mode on and presses the board
- **THEN** the document holds no Crew bar

#### Scenario: A double press opens no text
- **WHEN** the mode is on and the user double-presses a post-it
- **THEN** no shape is open for editing

#### Scenario: Editing keys and shortcuts are ignored
- **WHEN** the user drags a Base, turns the mode on and presses Delete, then the undo shortcut, then the select-all shortcut
- **THEN** the Base is still there at its dragged position, the history still holds the step, and the selection is unchanged

#### Scenario: Wheel panning and zooming still work
- **WHEN** the mode is on and the user turns the wheel by 100 pixels, then holds Ctrl and turns the wheel
- **THEN** the camera has panned and then zoomed around the pointer, and the document is unchanged

#### Scenario: An Alt drag duplicates nothing
- **WHEN** the mode is on and the user holds Alt and drags a Crew bar by 200 pixels
- **THEN** the document holds the same shapes, the Crew bar has not moved, the history holds no step, and no copy is selected

#### Scenario: A Shift drag starts no rectangle
- **WHEN** the mode is on and the user holds Shift and drags on the board
- **THEN** no rectangle, no lasso and no "+" are drawn, and the selection has not changed

#### Scenario: The Mouse mode wheel zooms in laser mode
- **WHEN** the Mouse button is pressed, the mode is on and the user turns the wheel up by 100 pixels over the board
- **THEN** the camera zoomed in around the pointer, the mode is still on, and the document is unchanged

#### Scenario: Space and a middle drag pan in laser mode without a ring
- **WHEN** the mode is on, the user holds Space and drags the board by 60 pixels, releases Space, then drags the board by 60 pixels with the middle button
- **THEN** the view moved by 120 screen pixels, no ring was drawn by those presses, and the mode is still on

### Requirement: Escape leaves the mode

The system SHALL leave the mode when the user presses Escape, with no other effect: the pointer, the trail, the rings and the hint SHALL go away, the system cursor SHALL come back, the board SHALL react again as it does outside the mode, and the selection, the armed tool, the document, the history and the camera SHALL stay as they were. The Escape key SHALL NOT reach the board as a gesture.

#### Scenario: Escape leaves the mode
- **WHEN** the mode is on and the user presses Escape
- **THEN** the mode is off, the hint is gone, and a click on a Crew bar selects it

#### Scenario: Escape changes nothing else
- **WHEN** the user drags a Base, selects it, turns the mode on and presses Escape
- **THEN** the Base is still selected at its dragged position, and the document and the history are unchanged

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

### Requirement: The hint says how to leave

The system SHALL show, while the mode is on, a hint at the bottom left of the board area, clear of the palette, with `role="status"`: a small rounded dark pill, in the same family as the other floating controls of the page, holding "Press Esc to exit the laser pointer" in English and "Appuyez sur Échap pour quitter le pointeur laser" in French, in the language of the interface. The hint SHALL be shown only while the mode is on and SHALL go away at once when the mode ends. The zoom controls sit at the bottom right of the board area; the hint SHALL keep clear of them and SHALL wrap rather than overlap them, down to a 500 by 360 window.

#### Scenario: The hint is shown only in the mode
- **WHEN** the user turns the mode on and then presses Escape
- **THEN** a status at the bottom left reads "Press Esc to exit the laser pointer" only while the mode is on, and it is gone afterwards

#### Scenario: The hint is written in the language of the interface
- **WHEN** the page is in French with the mode on, then the user switches to English and turns the mode on again
- **THEN** the status reads "Appuyez sur Échap pour quitter le pointeur laser" in French, and "Press Esc to exit the laser pointer" in English

#### Scenario: The hint keeps clear of the zoom controls
- **WHEN** the window is 500 by 360 and the mode is on
- **THEN** the hint and the zoom controls do not overlap, and both are inside the board area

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
