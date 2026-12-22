# Spec Delta

## MODIFIED Requirements

### Requirement: Creating a shape with an armed tool

The system SHALL offer a palette with one button per kind that the palette shows (see `shape-definitions`). Choosing a kind SHALL arm the creation tool for that kind and mark its button as pressed; only one tool is armed at a time, and choosing another kind replaces the armed one. Choosing the kind that is already armed SHALL disarm the tool and unmark its button, exactly as Escape does: a second press on a pressed tile SHALL leave no tool armed and SHALL create nothing. While a tool is armed, a click on the canvas SHALL create exactly one shape of that kind, centered on the pointer, with the default size of its kind, and SHALL NOT select or move whatever lies under the pointer, including a shape. A click is a press released before the pointer moved 4 screen pixels. After the creation the tool SHALL be disarmed and the new shape SHALL be the only selected shape. A press that moves 4 screen pixels or more SHALL create nothing and SHALL leave the tool armed, unless the definition of the armed kind says that it is drawn by a drag: the press and the pointer then set two opposite corners of the box of the new shape, which is drawn as the pointer moves and created at the release as one undo step, with the tool disarmed and the new shape selected (see "A drag with a shape tool draws the shape" in `shapes`); the free shapes of `shapes` are drawn by a drag, as is the frame under the rules of `frames`. Escape SHALL disarm the tool without creating anything. The creation SHALL be exact at every zoom level and camera position: the center of the shape is the document point under the pointer. While the magnet is on (see `grid-snap`), the top-left corner of the created shape SHALL land on the nearest grid point instead, and the placement rule of `base-non-overlap` SHALL then apply and SHALL win over the magnet. Creating a shape SHALL be one undo step; arming, disarming and pressing a pressed tile SHALL NOT. A created Base whose place the placement rule of `base-non-overlap` changes SHALL still be one creation: it SHALL be the only selected shape, the step SHALL hold the place found, and redo SHALL give back that place without running the search again.

#### Scenario: Choosing a kind arms the tool
- **WHEN** the user chooses the Crew bar button in the palette
- **THEN** that button is pressed and no other palette button is pressed

#### Scenario: Choosing another kind replaces the tool
- **WHEN** the user chooses the Crew bar button and then the Turf button
- **THEN** only the Turf button is pressed

#### Scenario: A click creates a shape centered on the pointer
- **WHEN** the user arms the Crew bar tool and clicks the empty canvas at a given point
- **THEN** the document holds one more shape, of kind Crew bar, at the default size of that kind, whose center is the document point of the click

#### Scenario: Creation is exact when the camera is moved and zoomed
- **WHEN** the camera is at 200 % zoom after a scroll, and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the center of the new shape is the document point under the pointer, within one hundredth of a document unit

#### Scenario: The tool disarms and the new shape is selected
- **WHEN** the user arms a tool and clicks the canvas
- **THEN** no palette button is pressed and the new shape is the only selected shape, with a selection outline drawn

#### Scenario: A click on an existing shape creates instead of selecting
- **WHEN** the user arms the Crew bar tool and clicks the outline of a Base
- **THEN** a new shape is created and the Base is not selected

#### Scenario: A press that becomes a drag creates nothing
- **WHEN** the user arms a tool of a kind that is not drawn by a drag, such as the Crew bar, presses on the canvas, moves the pointer 40 pixels and releases
- **THEN** the document is unchanged and the tool is still armed

#### Scenario: Escape disarms the tool
- **WHEN** the user arms a tool, presses Escape, and clicks the canvas
- **THEN** no palette button is pressed and no shape is created

#### Scenario: Pressing the armed tile disarms the tool
- **WHEN** the user presses the Governance Crew tile and then presses it again
- **THEN** no palette button is pressed, the tool is disarmed, no shape is created, and the history holds no new step

#### Scenario: A disarmed tile creates nothing
- **WHEN** the user presses the Text tile twice and then clicks the empty canvas
- **THEN** no shape is created and nothing is selected

#### Scenario: Creating one shape is one undo step
- **WHEN** the user creates a shape
- **THEN** the history holds exactly one more undo step, and arming the tool alone added none

#### Scenario: A created shape lands its top-left corner on the grid
- **WHEN** the magnet is on and the user arms the Crew bar tool and clicks a point of the canvas
- **THEN** the new shape has the default size of its kind and its top-left corner is at a multiple of 20 on both axes

#### Scenario: Redo gives back the place of a created Base
- **WHEN** the user creates a Base over another Base, presses undo, then redo
- **THEN** the Base is back with the same id and at the exact place the placement rule found, and the history holds one step for the creation

#### Scenario: A drag with the tool of a free shape draws it
- **WHEN** the user arms the rectangle tool, presses on the canvas, moves the pointer 120 pixels to the right and 80 down and releases
- **THEN** one rectangle of 120 by 80 is created with its top left corner at the press, it is the only selected shape, no tile is pressed, and the history holds one more step
