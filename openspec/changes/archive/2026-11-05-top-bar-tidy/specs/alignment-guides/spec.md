# Spec Delta

## MODIFIED Requirements

### Requirement: The guides are a document setting that is on by default

The system SHALL keep the guides in a document setting, `guides`, in the document and in the file (see `document-file`), on by default, so that a new document and a file written before the setting existed both have the guides on. The user SHALL turn the setting on and off with a switch of the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), which SHALL take effect at once, SHALL NOT be an undo step, SHALL NOT change another setting and SHALL move no shape. With the setting off, a move and a resize SHALL NOT shift an edge or a size onto an alignment, and no guide and no size marker SHALL be drawn. No modifier key SHALL suspend the guides: the only control that turns them off is the switch. Alt starts a rectangle selection (see `board-interaction`) and is never an exception for the guides, and Shift and Alt keep only the effects that "A resize snaps the dragged edges and the sizes to the other shapes" gives them; neither ever stops the edge alignment.

#### Scenario: The guides are on in a new document
- **WHEN** the board is opened
- **THEN** the guides switch is on and exposed as `aria-checked="true"`, and a move that comes within the threshold of an alignment snaps and draws a guide

#### Scenario: The guides switch off stops the snapping and the guides
- **WHEN** the user turns the guides switch off and drags a shape so that its left edge would land within the threshold of another shape's left edge
- **THEN** the shape stops where the pointer puts it, off the other's left edge, and no guide is drawn

#### Scenario: Turning the guides switch moves nothing
- **WHEN** shapes are on the board with one of them selected and the user turns the guides switch off and then on
- **THEN** no shape has moved or changed size, the selection is unchanged, and the history holds no new step

#### Scenario: The guides switch changes no other setting
- **WHEN** the user turns the guides switch off
- **THEN** the Base non-overlap, member resize, member scaling, shadows, grid and snap switches keep their state
