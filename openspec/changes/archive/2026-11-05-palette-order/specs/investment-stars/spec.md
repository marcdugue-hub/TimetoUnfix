# Spec Delta

## MODIFIED Requirements

### Requirement: The Annotations tile creates a Maintenance star

The system SHALL add one tile to the palette, in a group named **Annotations** that follows the Avatars group and is followed by the Facilitation tools group (see `icon-toolbar`), and pressing it SHALL arm the creation tool of the kind Maintenance, with the rules of "Creating a shape with an armed tool" in `shape-lifecycle`: a click creates exactly one star centred on the pointer, disarms the tool and selects the star, Escape disarms it, a second press on the pressed tile disarms it, and creating the star is one undo step. The tile SHALL show an open-license star pictogram (see `assets/pictos/README.md`) in the colour of the Maintenance star, with no text. The three other kinds have no tile: they are reached from the toolbar of a selected star. The tile test id SHALL be `palette-starMaintenance`.

#### Scenario: The Annotations tile creates a Maintenance star
- **WHEN** the user presses the Annotations tile and clicks the empty canvas
- **THEN** exactly one star of the kind Maintenance is created at 28 by 28, it is the only selected shape and no tile is pressed

#### Scenario: Pressing the Annotations tile twice creates nothing
- **WHEN** the user presses the Annotations tile twice and clicks the empty canvas
- **THEN** no shape is created and the history holds no new step

#### Scenario: Creating a star is one undo step
- **WHEN** the user creates a star and presses undo once
- **THEN** the star is gone and the history holds no more step than before the creation
