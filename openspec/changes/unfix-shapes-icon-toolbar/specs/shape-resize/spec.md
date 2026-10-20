# Spec Delta

## MODIFIED Requirements

### Requirement: Eight handles on a selected resizable shape

The system SHALL show eight handles around a shape when it is the only selected shape and its definition says it can be resized (see `shape-definitions`): one at each corner and one in the middle of each edge. A handle SHALL be a square of 8 screen pixels whatever the zoom and SHALL be hit within 6 screen pixels of its center; a corner SHALL win over an edge when both are hit. The pointer over a handle SHALL show the resize cursor of its direction. No handle SHALL be shown for a shape that cannot be resized, for several selected shapes, for a shape that is open for editing, or during a drag.

#### Scenario: A selected post-it shows eight handles
- **WHEN** the user selects a post-it
- **THEN** eight handles are shown, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: A selected Crew shows eight handles
- **WHEN** the user selects a Governance Crew
- **THEN** eight handles are shown, each 8 screen pixels wide

#### Scenario: Handles keep their size at every zoom
- **WHEN** the user zooms from 100 % to 400 % on a selected post-it
- **THEN** the handles are still 8 screen pixels wide and are still at the corners and the middle of the edges

#### Scenario: Shapes that cannot be resized show none
- **WHEN** the user selects in turn a Base of each of the four types
- **THEN** no handle is shown for any of them

#### Scenario: Several shapes show none
- **WHEN** the user selects two post-its with Shift
- **THEN** no handle is shown

#### Scenario: An open post-it shows none
- **WHEN** the user opens a selected post-it for editing
- **THEN** no handle is shown, and they are back after the user leaves the edit mode

#### Scenario: An open Crew shows none
- **WHEN** the user opens a selected Forum for editing
- **THEN** no handle is shown, and they are back after the user leaves the edit mode

#### Scenario: The cursor shows the direction
- **WHEN** the pointer is over the top left handle, then over the right handle
- **THEN** the cursors are the diagonal resize cursor of the top left and the horizontal resize cursor

#### Scenario: A corner wins over an edge on a small post-it
- **WHEN** a post-it is at its smallest on the screen and the user presses where a corner handle and an edge handle are both hit
- **THEN** the corner handle is the one that is dragged

## REMOVED Requirements

### Requirement: A kind says whether it can be resized, and its minimum size
**Reason**: Crews, Forums and the Turf become resizable, so the scenario "Only the post-it is resizable" no longer holds; the requirement is replaced by the one below with the same rule, a wider list of resizable kinds and the label that no longer raises the minimum.
**Migration**: See "The definition of a kind says whether it can be resized, and its minimum size".

## ADDED Requirements

### Requirement: The definition of a kind says whether it can be resized, and its minimum size

The system SHALL decide whether a shape can be resized from the definition of its kind and not from its name. The Post-it SHALL be resizable with a minimum size of 60 by 60 document units; every Crew, every Forum and the Turf SHALL be resizable with a minimum size of 40 by 40 document units, enough to hold the pictogram; the Base, of every type, SHALL NOT be resizable in this version. The minimum size of a kind whose text is allowed to grow its shape (the Post-it) SHALL be raised to the box that holds its text at the smallest font size (see `post-it`); the minimum size of the other kinds SHALL NOT depend on their label (see `shape-icons`). A Crew, a Forum or a Turf SHALL keep its orientation-independent identity when resized: a bar made taller than wide is still a bar of its kind.

#### Scenario: Which kinds are resizable
- **WHEN** the user selects in turn a Base, a Turf, a Value Stream Crew, a Capability Crew, a Forum and a post-it
- **THEN** handles are shown for all of them except the Base

#### Scenario: The minimum size of a post-it is 60 by 60
- **WHEN** the user drags the bottom right handle of an empty post-it far towards its top left corner
- **THEN** the post-it is 60 by 60

#### Scenario: The minimum size of a Crew is 40 by 40
- **WHEN** the user drags the bottom right handle of a Platform Crew far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: The label does not raise the minimum of a Crew
- **WHEN** a Governance Crew holds a label of 30 words and the user drags its bottom right handle far towards its top left corner
- **THEN** the Crew is 40 by 40

#### Scenario: A resized Crew keeps its kind
- **WHEN** the user resizes a Value Stream Crew until it is taller than wide
- **THEN** it keeps its fill and its pictogram, and it is still a Value Stream Crew in the document

#### Scenario: Resizing a Forum is one undo step
- **WHEN** the user resizes a Business Model Forum with a handle and presses undo once
- **THEN** the Forum is back at its size before the resize
