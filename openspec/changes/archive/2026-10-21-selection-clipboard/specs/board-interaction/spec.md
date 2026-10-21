# Spec Delta

## ADDED Requirements

### Requirement: Selecting with a rectangle

The system SHALL start a rectangle selection when the user presses the primary button on the background of the board and moves the pointer 4 screen pixels or more. The background is any point where a click would hit no shape (see "Selecting shapes"), so it includes the empty inside of a Base. The rectangle runs from the press point to the pointer and is drawn while the pointer moves, at every zoom level. The shapes it touches SHALL be selected live, while the pointer moves, and the selection SHALL stay when the pointer is released; the rectangle then disappears. A Base is touched when the rectangle crosses its outline or contains it, and is not touched by a rectangle that lies wholly inside its outline, so that the members and the canvas inside a Base stay reachable. A member or any other shape is touched when the rectangle overlaps any part of its surface, including a part beyond the outline of its Base. Selecting a Base does not select its members. The rectangle replaces the selection, unless Shift was held at the press: then the shapes it touches are added to the selection of before the press. Whether Shift is held is read at the press only. A shape that the rectangle no longer touches SHALL leave the selection, unless it was selected before the press and Shift was held. Selecting with a rectangle SHALL NOT move or change any shape.

#### Scenario: A drag from the background draws a rectangle
- **WHEN** the user presses on the background and moves the pointer 100 pixels right and 60 pixels down without releasing
- **THEN** a rectangle is drawn between the press point and the pointer

#### Scenario: The rectangle selects the shapes it crosses
- **WHEN** two Bases and a Turf are on the board and the user drags a rectangle across the outlines of the two Bases only
- **THEN** exactly the two Bases are selected

#### Scenario: A rectangle that wraps a shape selects it
- **WHEN** the user drags a rectangle that contains a whole Crew bar and a whole Base
- **THEN** the Crew bar and the Base are selected

#### Scenario: A rectangle inside a Base selects its members and not the Base
- **WHEN** a Base has two Crew bars as members and the user presses on the empty inside of the Base and drags a rectangle over both bars without crossing the outline
- **THEN** the two bars are selected and the Base is not

#### Scenario: A rectangle reaches the overhanging part of a member
- **WHEN** the user drags a rectangle that overlaps only the part of a member lying outside the outline of its Base
- **THEN** that member is selected

#### Scenario: The selection is live
- **WHEN** the user drags a rectangle over a Crew bar and has not yet released
- **THEN** the Crew bar is already selected

#### Scenario: A shape leaves the selection when the rectangle retreats
- **WHEN** the user drags a rectangle over a Crew bar, then moves the pointer back so that the rectangle no longer touches it, without releasing
- **THEN** the Crew bar is no longer selected

#### Scenario: The selection stays after the release
- **WHEN** the user drags a rectangle over a Crew bar and releases
- **THEN** the Crew bar is still selected and no rectangle is drawn

#### Scenario: A rectangle replaces the selection
- **WHEN** a Base is selected and the user drags a rectangle over a Crew bar only
- **THEN** only the Crew bar is selected

#### Scenario: Shift keeps the previous selection
- **WHEN** a Base is selected and the user, holding Shift, presses on the background and drags a rectangle over a Crew bar
- **THEN** the Base and the Crew bar are selected

#### Scenario: A rectangle over nothing clears the selection
- **WHEN** a Base is selected and the user drags a rectangle that touches no shape
- **THEN** no shape is selected

#### Scenario: A small movement is a click
- **WHEN** a Base is selected and the user presses on the background, moves the pointer 3 pixels and releases
- **THEN** no shape is selected and no rectangle was drawn

#### Scenario: The rectangle follows the pointer at any zoom
- **WHEN** the camera is zoomed to 200 % and the user drags a rectangle that covers a Crew bar on the screen
- **THEN** the Crew bar is selected, and a Crew bar outside the screen rectangle is not

#### Scenario: Selecting with a rectangle moves nothing
- **WHEN** the user drags a rectangle over a Base with its members
- **THEN** the Base and its members are at their positions from before

### Requirement: Selecting with a lasso

The system SHALL start a lasso selection when the user presses the primary button on the background of the board (as in "Selecting with a rectangle") with the Control key held, and moves the pointer 4 screen pixels or more. This is the physical Control key on every platform, on macOS as well; Cmd is not Control. The lasso follows the path the pointer takes, is closed by a straight line from the pointer back to the press point, and is drawn while the pointer moves. A shape is selected when its outline (a Base) or its surface (any other shape) lies inside the closed loop or is crossed by it; the loop and not its bounding box decides. The lasso SHALL follow the same rules as the rectangle for live selection, for the selection after the release, for replacing the selection, for Shift held at the press, for a shape that leaves the loop, and for a movement under 4 screen pixels, which is a click on the background. Whether Control is held is read at the press only: releasing it during the gesture does not change the gesture. A press with Control held on a shape SHALL act as a press without Control. A press with Control held on the board SHALL NOT open the context menu of the browser, so that the gesture works the same on macOS, where Control and a click is a right click.

#### Scenario: A Control drag on the background draws a lasso
- **WHEN** the user holds Control, presses on the background and moves the pointer along a curve without releasing
- **THEN** a lasso following the path of the pointer is drawn, closed back to the press point, and no rectangle is drawn

#### Scenario: The lasso selects the shapes it encloses
- **WHEN** two Crew bars lie side by side and the user draws a lasso loop around the first one only
- **THEN** the first Crew bar is selected and the second is not

#### Scenario: The lasso selects the shapes it crosses
- **WHEN** the user draws a lasso whose path crosses the outline of a Base without enclosing it
- **THEN** the Base is selected

#### Scenario: The loop decides and not its bounding box
- **WHEN** two Crew bars lie at the two ends of a diagonal and the user draws an L-shaped lasso whose loop encloses the first bar and whose bounding box also contains the second bar
- **THEN** the first bar is selected and the second is not

#### Scenario: A lasso inside a Base selects its members and not the Base
- **WHEN** a Base has a Crew bar as member and the user holds Control, presses on the empty inside of the Base and draws a loop around the bar without crossing the outline
- **THEN** the bar is selected and the Base is not

#### Scenario: The lasso selection is live
- **WHEN** the user draws a lasso around a Crew bar and has not yet released
- **THEN** the Crew bar is already selected

#### Scenario: A lasso replaces the selection
- **WHEN** a Base is selected and the user draws a lasso around a Crew bar only
- **THEN** only the Crew bar is selected

#### Scenario: Shift keeps the previous selection with a lasso
- **WHEN** a Base is selected and the user holds Shift and Control, presses on the background and draws a lasso around a Crew bar
- **THEN** the Base and the Crew bar are selected

#### Scenario: Releasing Control during the gesture changes nothing
- **WHEN** the user starts a lasso, releases Control while the button is still down, and goes on drawing around a Crew bar
- **THEN** the lasso goes on and the Crew bar is selected on release, with no rectangle drawn

#### Scenario: A Control press on a shape does not start a lasso
- **WHEN** the user holds Control, presses on the outline of a Base and drags 40 pixels to the right
- **THEN** the Base is selected and has moved, and no lasso is drawn

#### Scenario: A Control click on the background clears the selection
- **WHEN** a Base is selected and the user holds Control, presses on the background, moves the pointer 3 pixels and releases
- **THEN** no shape is selected and no lasso was drawn

#### Scenario: A Control press does not open the browser menu
- **WHEN** the user holds Control and presses on the background
- **THEN** the context menu event of that press is canceled by the page and no menu opens

## MODIFIED Requirements

### Requirement: Canceling a gesture

The system SHALL restore the state from before a drag when the user presses Escape during it, and SHALL ignore the rest of that gesture, including the pointer release. Pressing Escape during a rectangle or a lasso selection SHALL give back the selection of before the press, remove the rectangle or the lasso, and ignore the rest of the gesture.

#### Scenario: Escape restores positions
- **WHEN** the user drags a Base with its members, presses Escape while the pointer is still down, then releases
- **THEN** the Base and its members are at their positions from before the drag

#### Scenario: Pointer moves after Escape do nothing
- **WHEN** the user presses Escape during a drag and keeps moving the pointer before releasing
- **THEN** no shape moves

#### Scenario: Escape cancels a rectangle
- **WHEN** a Base is selected, the user drags a rectangle over a Crew bar, presses Escape while the pointer is still down, then releases
- **THEN** only the Base is selected and no rectangle is drawn

#### Scenario: Escape cancels a lasso
- **WHEN** a Base is selected, the user draws a lasso around a Crew bar, presses Escape while the pointer is still down, then releases
- **THEN** only the Base is selected and no lasso is drawn

#### Scenario: Pointer moves after Escape do not select
- **WHEN** the user presses Escape during a rectangle selection and keeps moving the pointer over a Crew bar before releasing
- **THEN** the Crew bar is not selected
