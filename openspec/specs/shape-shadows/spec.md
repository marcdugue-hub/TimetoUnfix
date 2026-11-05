# shape-shadows Specification

## Purpose

Defines the soft shadow that separates a filled shape from the board behind it: which shapes cast it and how it looks, the one filter that draws them all, and the document switch that turns them off.

## Requirements

### Requirement: A shape with a filled surface casts a soft shadow

The system SHALL draw a soft shadow under every shape that has a filled surface: a Crew of any of the seven types, a Forum of any of the ten types, a Turf, a Post-it, an avatar disc, and a Base that carries a fill (see `base-toolbar`). The shadow SHALL be black at 15 % opacity, blurred with a standard deviation of 5 document units (about 10 screen pixels at 100 % zoom) and offset 0 horizontally and 3 document units downwards. It SHALL be drawn under the filling surface of the shape, so that the paint order makes it fall on whatever is drawn behind the shape. The shadow SHALL NOT be part of the document, SHALL NOT be selectable, and SHALL NOT change the size, the position, the hit area or the paint order of a shape. The shadow is a choice of the editor and not an unFIX fact: V3 in `unfix/02-lire-le-schema.md` describes a Crew with no shadow, and the switch of "The shadows switch turns every shadow off" takes it away.

#### Scenario: A Crew casts a shadow
- **WHEN** the user creates a Governance Crew
- **THEN** the Crew is drawn with a soft shadow under its surface

#### Scenario: A Forum casts a shadow
- **WHEN** the user creates a Market Forum
- **THEN** the Forum is drawn with a soft shadow under its surface

#### Scenario: A Turf casts a shadow
- **WHEN** the user creates a Turf
- **THEN** the Turf is drawn with a soft shadow under its surface

#### Scenario: A Post-it casts a shadow
- **WHEN** the user creates a post-it
- **THEN** the post-it is drawn with a soft shadow under its surface

#### Scenario: An avatar casts a shadow
- **WHEN** the user creates an avatar
- **THEN** its disc is drawn with a soft shadow under it

#### Scenario: A Base with a fill casts a shadow
- **WHEN** the user gives a Base the fill `#d4d4d4`
- **THEN** the inside of the ellipse is filled and the Base draws a soft shadow under it

#### Scenario: The shadow is black at 15 % and offset downwards
- **WHEN** a shadowed shape is drawn
- **THEN** its shadow is black at 15 % opacity, blurred with a standard deviation of 5 document units, with no horizontal offset and a downward offset of 3 document units

### Requirement: A shape with no surface casts no shadow

The system SHALL draw no shadow for a Base that has no fill, for a free text, and for the parts of a shape that are not its surface: the pictogram of a shape, the label of a shape, the selection outline, the resize handles and the board itself. A Base that carries a fill SHALL cast a shadow and SHALL lose it when the fill is removed, and a Base with no fill SHALL gain one when it is given a fill.

#### Scenario: A Base with no fill casts no shadow
- **WHEN** the user creates a Base and leaves it with no fill
- **THEN** no shadow is drawn for it

#### Scenario: A free text casts no shadow
- **WHEN** the user creates a free text holding a sentence
- **THEN** no shadow is drawn for its text

#### Scenario: A pictogram casts no shadow
- **WHEN** the user creates a Crew, a Forum or a Base with a fill
- **THEN** its pictogram is drawn with no shadow of its own, and the shadow under the shape does not follow the outline of the pictogram

#### Scenario: A selection outline casts no shadow
- **WHEN** the user selects a shadowed shape
- **THEN** the selection outline is drawn with no shadow

#### Scenario: A Base loses its shadow with its fill
- **WHEN** a Base with the fill `#bfbfbf` is selected and the user presses the "No fill" button
- **THEN** no shadow is drawn for the Base any more

#### Scenario: A Base gains a shadow with its fill
- **WHEN** a Base with no fill is selected and the user presses the "White" button
- **THEN** the inside of the ellipse is white and the Base draws a soft shadow under it

### Requirement: One filter draws every shadow, in document units

The system SHALL draw every shadow of the board with one shared filter, whatever the number of shadowed shapes, so that the cost of the shadows does not grow with the number of shapes. The shadow SHALL be drawn in document units, so that it follows the zoom like the shape it belongs to: its blur and its downward offset grow with the zoom and its direction stays straight down. A shape drawn in front of a shadowed shape SHALL be drawn over the shadow, so that the shadow never darkens a shape that the paint order puts in front of it.

#### Scenario: Every shadowed shape shares one filter
- **WHEN** a document of ten Bases and two hundred filled shapes is shown
- **THEN** the drawing holds one shadow filter and every shadowed surface refers to it

#### Scenario: The shadow follows the zoom
- **WHEN** the user zooms from 100 % to 200 % on a post-it
- **THEN** the post-it and its shadow are twice as large on the screen, the shadow still falls straight down, and the distance it reaches under the shape doubles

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
