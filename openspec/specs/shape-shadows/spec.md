# shape-shadows Specification

## Purpose

Defines the soft shadow that separates a filled shape from the board behind it: which shapes cast it and how it looks, the one filter that draws them all, and the document switch that turns them off.

## Requirements

### Requirement: One filter draws every shadow, in document units

The system SHALL draw every shadow of the board with one shared filter, whatever the number of shapes, so that the drawing holds one shadow definition and every shape refers to it. The shadow SHALL be drawn in document units, so that it follows the zoom like the shape it belongs to: its blur and its offset grow with the zoom and its direction stays down and to the right. A shape drawn in front of a shadowed shape SHALL be drawn over the shadow, so that the shadow never darkens a shape that the paint order puts in front of it.

#### Scenario: Every shadowed shape shares one filter
- **WHEN** a document of 200 shapes, ten Bases with no fill and nineteen Crew bars in each, is shown
- **THEN** the drawing holds one shadow filter, and each of the 200 shapes holds exactly one body that refers to it

#### Scenario: The shadow follows the zoom
- **WHEN** the user zooms from 100 % to 200 % on a post-it
- **THEN** the post-it and its shadow are twice as large on the screen, the shadow still falls down and to the right, and the distance it reaches under the shape doubles

#### Scenario: The shadow falls on what is behind the shape
- **WHEN** a Crew lies behind a post-it that covers the lower edge of the Crew
- **THEN** the shadow of the Crew darkens the board under its free lower edge, and the part of the post-it that covers it is drawn in its own color, undarkened

### Requirement: The shadows switch turns every shadow off

The system SHALL offer a switch for the shadows in the settings panel of the Display group, next to the switches of the rules (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), on at start. With the switch off, no shadow SHALL be drawn anywhere on the board; with the switch back on, every shadow SHALL be drawn again. The switch SHALL change the `shadows` setting of the document (see `document-file`) and nothing else: no shape SHALL move or change, and the selection, the camera, an armed tool and an open text SHALL stay as they are.

#### Scenario: The switch is on by default
- **WHEN** the board is opened
- **THEN** the shadows switch is on and the filled shapes of the board draw their shadows

#### Scenario: The switch turns every shadow off
- **WHEN** the user presses the shadows switch and it turns off
- **THEN** no shadow is drawn for any shape of the board

#### Scenario: The switch turns every shadow back on
- **WHEN** the shadows switch is off and the user presses it again
- **THEN** every filled shape of the board draws its shadow again

#### Scenario: The switch changes nothing else
- **WHEN** a shape is selected, a tool is armed and the user presses the shadows switch
- **THEN** the shape is at its position and size, still selected, the tool is still armed, and the document differs only in its shadows setting

### Requirement: The shadows keep the board fluid

The system SHALL keep the budget of "Interaction stays fluid at baseline size" (see `board-core`) with every shadow drawn: a pointer move event SHALL be handled, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and the median frame interval SHALL stay within 10 % of the refresh interval of an idle page, on a document of 10 Bases and 200 shapes in which every kind of the table casts its shadow, with the shadows switch on. The budget SHALL hold with the shadow of "Every element casts the same soft shadow, lit from the top left" as it is drawn, not with the shadows turned off or simplified during a gesture that moves, draws or resizes shapes. While the camera moves, the shadows rest as "The shadows rest while the camera moves" says.

#### Scenario: Free drag with every shadow at baseline size
- **WHEN** the shadows switch is on, the document holds 10 Bases and 200 shapes among which every kind of the table appears (Bases with and without a fill, Turfs, Crews, Forums, avatars, stars, badges, teaming options, Post-its, free texts, images, cards and a legend), and the user drags a Base with 19 members through free area with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

### Requirement: A connector casts no shadow

The system SHALL draw no shadow under a connector (see `connectors`), the shadows switch being on or off, as its definition says (see `shape-definitions`): a connector is a line of annotation and not a body. Every other shape SHALL keep the shadow of "Every element casts the same soft shadow, lit from the top left", and the shadow of a shape SHALL fall on a connector drawn behind it as it falls on any shape behind it.

#### Scenario: A connector has no shadow on the board
- **WHEN** the shadows switch is on and a page holds two rectangles joined by a connector
- **THEN** the drawn group of each rectangle holds a body that refers to the shadow filter, and the drawn group of the connector refers to no filter

### Requirement: Every element casts the same soft shadow, lit from the top left

The system SHALL draw the same soft shadow under every shape of the board, whatever its kind: the Bases of the four types, with or without a fill, drawn as a Base or as a marker (see `base-marker`), the Turfs, the Crews, the Forums, the avatars, the stars, the lifecycle badges, the teaming options, the Post-its, the free texts, the images, the cards, the legend and the four free shapes of `shapes`, the oval, the rectangle, the diamond and the triangle. A kind that a later change adds SHALL cast it too unless its definition says otherwise (see `shape-definitions`). There SHALL be one shadow definition for every element, with no setting other than the switch of "The shadows switch turns every shadow off": black at 15 % opacity, blurred with a standard deviation of 5 document units (about 10 screen pixels at 100 % zoom), offset 4 document units to the right and 4 document units downwards, so that the light seems to come from the top left of the board. A shape SHALL cast the shadow of what it paints as its body and of nothing else: the filled surface of a Crew, a Forum, a Turf, a Post-it, a filled Base, the disc and the rings of an avatar, the star of an Investment Horizon, the disc of a lifecycle badge; the outline alone of a Base with no fill (a thin soft shadow around its stroke, the inside of its ellipse staying the colour of what lies behind it) and the ring of a Base drawn as a marker; the circle, the dots and the arrows of a teaming option; the glyphs of the text of a free text; the picture of an image; the picture and the banner of a card; the card of the legend; the filled figure and the outline of a free shape, in its own fill, stroke, width and dash, so that the shadow of an oval, a diamond or a triangle follows its figure and not its box. The pictogram of a shape, its disc, its label, the face of an avatar, the name below an avatar or a marker and the miniatures and names of the legend SHALL cast no shadow of their own, and the shadow under the body SHALL NOT follow their outline. The shadow SHALL be drawn under the body of the shape, so that the paint order makes it fall on whatever is drawn behind the shape and never on a shape drawn in front of it: the members of a container, drawn after it, stay drawn in their own colours over the shadow of the container. The shadow SHALL NOT be part of the document, SHALL NOT be selectable, and SHALL NOT change the size, the position, the hit area or the paint order of a shape. The selection outline, the handles, the alignment guides and the board itself SHALL cast no shadow. The shadow is a choice of the editor and not an unFIX fact: V3 in `unfix/02-lire-le-schema.md` describes a Crew with no shadow, and the owner decided to depart from it.

#### Scenario: Every kind of the palette casts the shadow
- **WHEN** the user creates one shape of each of the 32 kinds of the palette
- **THEN** each of the 32 shapes is drawn with a soft shadow under its body, and every one of them refers to the same shadow filter

#### Scenario: An image, a card and the legend cast the shadow
- **WHEN** the user imports a PNG, adds a card and presses the Legend button
- **THEN** the image, the card and the legend are each drawn with a soft shadow under their body, from the same shadow filter as a Crew

#### Scenario: The shadow is black at 15 % and offset down and to the right
- **WHEN** a shape is drawn
- **THEN** its shadow is black at 15 % opacity, blurred with a standard deviation of 5 document units, with an offset of 4 document units to the right and 4 document units downwards

#### Scenario: A Base with no fill casts the shadow of its outline
- **WHEN** the user creates a Base and leaves it with no fill
- **THEN** a soft shadow is drawn along its outline, the board just under the bottom of the outline is darker than the board color, and the middle of its ellipse, away from the outline and from any member, is the board color

#### Scenario: A Base with a fill casts a shadow
- **WHEN** the user gives a Base the fill `#d4d4d4`
- **THEN** the inside of the ellipse is filled and the Base draws a soft shadow under its filled surface

#### Scenario: A Base keeps a shadow when it loses its fill
- **WHEN** a Base with the fill `#bfbfbf` is selected and the user presses the "No fill" button
- **THEN** the Base still draws a soft shadow along its outline, and the middle of its ellipse is the board color

#### Scenario: A Base drawn as a marker casts the shadow of its ring
- **WHEN** a 40 by 40 Strongly Aligned Base is shown
- **THEN** its ring is drawn with a soft shadow, and its name below the ring casts none

#### Scenario: A free text casts the shadow of its text
- **WHEN** the user creates a free text holding "Plan"
- **THEN** the text is drawn with a soft shadow under its glyphs, and no rectangle is drawn or darkened around it

#### Scenario: A pictogram, a label and a face cast no shadow of their own
- **WHEN** the user creates a Crew with a label, a Forum and an avatar
- **THEN** the pictogram, the disc behind it, the label and the face of the avatar are drawn outside the shadowed body, with no shadow of their own

#### Scenario: A selection outline casts no shadow
- **WHEN** the user selects a shadowed shape
- **THEN** the selection outline and the handles are drawn with no shadow

#### Scenario: The shadow of a container does not darken its members
- **WHEN** a Governance Crew lies inside a Turf that lies inside a Base with the fill `#d4d4d4`
- **THEN** the middle of the right end of the Crew bar is drawn `#5abdfa`, undarkened by the shadows of the Turf and of the Base

#### Scenario: A free shape casts the shadow of its figure
- **WHEN** the user creates a diamond of 140 by 100 on an empty board
- **THEN** the diamond is drawn with a soft shadow under its figure, the board 6 screen pixels below its bottom vertex is darker than the board color, and the board in the top left corner of its box, away from its sides, is the board color

#### Scenario: The label of a free shape casts no shadow of its own
- **WHEN** a rectangle holds "Plan"
- **THEN** the figure of the rectangle is inside the shadowed body and its label is drawn outside it, with no shadow of its own

#### Scenario: Every element casts its shadow down and to the right
- **WHEN** a Base with no fill, a Crew bar, a Post-it, an image and a Post-it turned by 30 degrees lie apart from one another on an empty board at 100 % zoom
- **THEN** for each of the five, the board 6 screen pixels right of the middle of the right side of its outline box is darker than the board 6 screen pixels left of the middle of its left side

### Requirement: The shadow keeps its direction when the element turns

The system SHALL draw the shadow of a turned shape (see `rotation`) as if the light did not move: the offset of the shadow SHALL stay 4 document units to the right and 4 document units downwards on the board, whatever the angle of the shape, and its blur and its opacity SHALL be those of an upright shape, so that the shadow of a Post-it, a free text, an image or a card turned by any angle falls in the same screen direction as the shadow of the shapes around it. The body that casts the shadow SHALL turn with the shape: only the direction of the offset is fixed. The same SHALL hold during a rotation gesture, after it, after an undo or a redo, at every zoom, and in an exported file (see `export`).

#### Scenario: The shadow of a turned Post-it falls down and to the right
- **WHEN** a 200 by 200 Post-it carries the angle 90 on an empty board
- **THEN** the board 6 screen pixels below the bottom edge of its turned outline is darker than the board 6 screen pixels above its top edge, and the board 6 screen pixels right of the middle of its right edge is darker than the board 6 screen pixels left of the middle of its left edge

#### Scenario: The shadow of an image keeps its direction while it turns
- **WHEN** the user imports a PNG and drags its rotation handle half a turn around its centre
- **THEN** the image carries the angle 180, the board 6 screen pixels below the bottom edge of its outline is darker than the board 6 screen pixels above its top edge, the board 6 screen pixels right of the middle of its right edge is darker than the board 6 screen pixels left of the middle of its left edge, and the element that carries the shadow is not turned on the screen

### Requirement: The shadows rest while the camera moves

The system SHALL draw the board without any shadow while the camera moves: from a camera step that follows another within the rest delay of 150 ms, whatever moves the camera (wheel, drag of the board, pinch, zoom, follow mode). Once the camera has been still for the rest delay, every shadow SHALL be drawn again as at rest. A single camera step SHALL keep the shadows. The document, the shadows setting, the history and exports SHALL NOT change.

#### Scenario: The shadows rest during a wheel pan
- **GIVEN** the shadows switch is on and a page holds a Post-it and a Crew
- **WHEN** the user pans the board with 20 wheel steps, one every 16 ms
- **THEN** before the last step the bodies of the Post-it and of the Crew draw no shadow, and the shadows switch is still on

#### Scenario: The shadows rest during a wheel zoom
- **GIVEN** the shadows switch is on and a page holds a Post-it
- **WHEN** the user zooms with 20 wheel steps with Cmd/Ctrl held, one every 16 ms
- **THEN** before the last step the body of the Post-it draws no shadow

#### Scenario: The shadows come back when the camera rests
- **GIVEN** the user has panned a page holding a Post-it and a Crew with 20 wheel steps
- **WHEN** the camera stays still after the last step
- **THEN** no shadow is drawn during the first 100 ms after the last step, and within 500 ms of it each body refers to the shadow filter again and draws the shadow of "Every element casts the same soft shadow, lit from the top left"

#### Scenario: A single camera step keeps the shadows
- **GIVEN** the shadows switch is on and a page holds a Post-it
- **WHEN** the user presses the zoom-in button of the zoom controls once
- **THEN** the body of the Post-it draws its shadow at once and at every moment of the next 300 ms

#### Scenario: A drag keeps its shadows
- **GIVEN** the shadows switch is on and a page holds two Post-its
- **WHEN** the user drags one Post-it 200 pixels to the right in 30 pointer moves, one every 16 ms
- **THEN** during the drag the bodies of both Post-its draw their shadows

#### Scenario: Resting shadows change nothing else
- **GIVEN** a Post-it is selected and the history holds one step
- **WHEN** the user pans the board with 20 wheel steps and the camera rests again
- **THEN** the document is the one before the pan, the Post-it is still selected, the history still holds one step, and the shadows switch is on
