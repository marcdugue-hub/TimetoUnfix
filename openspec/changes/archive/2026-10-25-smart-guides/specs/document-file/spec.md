# Spec Delta

## MODIFIED Requirements

### Requirement: The document settings are written in the file

The system SHALL write every setting of the document in `document.json`, with the shapes, so that opening the file gives them back exactly: the Base non-overlap rule, the member resize rule, the member scaling rule (`shape-resize`), the shadows of the shapes (`shape-shadows`), the grid and the magnet (`grid-snap`), and the alignment guides (`alignment-guides`). A setting that is on by default and missing from a file SHALL read as on, and a setting that is off by default and missing from a file SHALL read as off, so that a file written before a setting existed opens with the default of that setting. Saving and opening SHALL NOT change a setting, and a setting SHALL never be written anywhere else in the file.

#### Scenario: The member scaling setting survives a save and an open
- **WHEN** the user turns the member scaling switch off, resizes a Base so that its members stay still, saves, and a fresh page opens the file
- **THEN** the member scaling switch is off in the fresh page, and resizing the Base there leaves its members still

#### Scenario: A file without the setting opens with it on
- **WHEN** a `.ttufx` file whose `document.json` holds no member scaling setting is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: The shadows setting survives a save and an open
- **WHEN** the user turns the shadows switch off, saves, and a fresh page opens the file
- **THEN** the shadows switch is off in the fresh page and no shape of the board draws a shadow

#### Scenario: A file without the shadows setting opens with shadows on
- **WHEN** a `.ttufx` file whose `document.json` holds no shadows setting is opened
- **THEN** the shadows switch is on, the setting is in the document of the new window, and the filled shapes draw their shadows

#### Scenario: The three settings travel together
- **WHEN** the user turns the Base non-overlap switch off, turns the member resize switch off, leaves the member scaling switch on, saves, and opens the file
- **THEN** the three switches are off, off and on in the new window

#### Scenario: The grid and snap settings survive a save and an open
- **WHEN** the user turns the grid switch and the snap switch on, saves, and a fresh page opens the file
- **THEN** both switches are on in the fresh page, the dots are drawn, and dragging a shape there lands it on a grid point

#### Scenario: A file without the grid and snap settings opens with them off
- **WHEN** a `.ttufx` file whose `document.json` holds no grid setting and no snap setting is opened
- **THEN** the grid switch and the snap switch are off, no dot is drawn, and a dragged shape stops where the pointer puts it

#### Scenario: The guides setting survives a save and an open
- **WHEN** the user turns the guides switch off, saves, and a fresh page opens the file
- **THEN** the guides switch is off in the fresh page and a shape dragged to an alignment there neither snaps nor draws a guide

#### Scenario: A file without the guides setting opens with the guides on
- **WHEN** a `.ttufx` file whose `document.json` holds no guides setting is opened
- **THEN** the guides switch is on in the new window, and dragging a shape to an alignment there snaps it and draws a guide
