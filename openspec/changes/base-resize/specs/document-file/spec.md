# Spec Delta

## ADDED Requirements

### Requirement: The document settings are written in the file

The system SHALL write every setting of the document in `document.json`, with the shapes, so that opening the file gives them back exactly: the Base non-overlap rule, the member resize rule and the member scaling rule (`shape-resize`). A setting that is on by default and missing from a file SHALL read as on, so that a file written before a setting existed opens with that setting on. Saving and opening SHALL NOT change a setting, and a setting SHALL never be written anywhere else in the file.

#### Scenario: The member scaling setting survives a save and an open
- **WHEN** the user turns the member scaling switch off, resizes a Base so that its members stay still, saves, and a fresh page opens the file
- **THEN** the member scaling switch is off in the fresh page, and resizing the Base there leaves its members still

#### Scenario: A file without the setting opens with it on
- **WHEN** a `.ttufx` file whose `document.json` holds no member scaling setting is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: The three settings travel together
- **WHEN** the user turns the Base non-overlap switch off, turns the member resize switch off, leaves the member scaling switch on, saves, and opens the file
- **THEN** the three switches are off, off and on in the new window
