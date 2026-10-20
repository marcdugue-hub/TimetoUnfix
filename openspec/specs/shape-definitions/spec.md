# shape-definitions Specification

## Purpose
Defines the kinds of shape the board knows, each by a definition rather than by code: what role it plays, how it is drawn, how large it is when created, and where it sits in the layering. The Base, the Crew bar and the Turf are the kinds of this change; the other unFIX shapes are added later as new definitions.

## Requirements

### Requirement: Every kind has a definition

The system SHALL describe each kind of shape by one definition holding its role, its geometric primitive, its layer rank, its default size, its style, the key of its name, whether it carries text (and then how the text is fitted) and whether it can be resized (and then its minimum size). The role SHALL be one of three: a container (a Base: hit by its outline, carries members, owns a footprint), a member (hit on its whole surface, belongs to a Base, adds to that Base's footprint), or free (hit on its whole surface, no parent, no footprint). The system SHALL hit-test, draw, layer, edit and constrain shapes from their definition and not from the name of the kind, so that adding a kind requires a new definition and no change to the rules of interaction. The palette SHALL list the defined kinds in layer order, back to front.

#### Scenario: The palette lists the defined kinds
- **WHEN** the board is opened
- **THEN** the palette shows one button for each of Base, Turf, Crew bar and Post-it, in that order

#### Scenario: A free shape is hit on its whole surface
- **WHEN** the user clicks the middle of a Turf, away from its edge
- **THEN** the Turf becomes the only selected shape

#### Scenario: A free shape carries no members and has no footprint
- **WHEN** the user drags a Turf across a Base
- **THEN** the Turf follows the pointer without stopping, and the Base does not move

#### Scenario: A free shape moves alone
- **WHEN** a Turf lies over a Base that has members and the user drags the Turf
- **THEN** only the Turf moves

#### Scenario: Only the kinds that carry text open for editing
- **WHEN** the user double clicks a Turf, a Crew bar and a post-it in turn
- **THEN** only the post-it opens for editing

### Requirement: Kinds are drawn from their definition

The system SHALL draw a Base as an ellipse outline with no fill, a Crew bar as a rounded rectangle with the solid fill `#fad45a` and a black outline (V2, V3 in `unfix/02-lire-le-schema.md`; the Crew bar is the placeholder for the Value Stream Crew), a Turf as a rectangle with square corners, the fill `#d9d9d9` and the border `#bfbfbf`, and a Post-it as a rectangle with square corners, the fill `#fff3a0` and the border `#d9c24a`. The Post-it is not an unFIX symbol: its colors are a placeholder of the editor and `unfix/` does not define them. Shapes SHALL be drawn in paint order, which the document holds.

#### Scenario: A Base is an outline
- **WHEN** a Base is shown
- **THEN** it is drawn as an ellipse with a black outline and no fill

#### Scenario: A Crew bar is a filled rounded rectangle
- **WHEN** a Crew bar is shown
- **THEN** it is drawn as a rounded rectangle filled with `#fad45a` and outlined in black

#### Scenario: A Turf is a grey band
- **WHEN** a Turf is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#d9d9d9` and bordered with `#bfbfbf`

#### Scenario: A post-it is a pale yellow square
- **WHEN** a post-it is shown
- **THEN** it is drawn as a rectangle with square corners filled with `#fff3a0` and bordered with `#d9c24a`

### Requirement: Created shapes have the default size of their kind

The system SHALL create each kind at the default size of its definition, taken from the proportions of the kit (`unfix/02-lire-le-schema.md`) where the kit defines them: a Base 416 by 400 document units (about 1.04 to 1), a Crew bar 452 by 44, and a Turf 393 by 112. A Post-it, which the kit does not define, SHALL be created at 200 by 200.

#### Scenario: A Base is created at its default size
- **WHEN** the user creates a Base
- **THEN** its width is 416 and its height is 400

#### Scenario: A Crew bar is created at its default size
- **WHEN** the user creates a Crew bar
- **THEN** its width is 452 and its height is 44

#### Scenario: A Turf is created at its default size
- **WHEN** the user creates a Turf
- **THEN** its width is 393 and its height is 112

#### Scenario: A post-it is created at its default size
- **WHEN** the user creates a post-it
- **THEN** its width is 200 and its height is 200
