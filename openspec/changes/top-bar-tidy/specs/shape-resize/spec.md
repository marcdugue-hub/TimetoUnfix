# Spec Delta

## MODIFIED Requirements

### Requirement: The member scaling is a document setting

The system SHALL keep the member scaling in a document setting of its own, on by default, written in the document and in the file (see `document-file`). The user SHALL turn it on and off with the third switch of the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"). The switch SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change either non-overlap setting. When the setting is off, resizing a container SHALL NOT move or resize the shapes it holds: only the container changes. Turning the setting on SHALL move nothing until the next resize. A file written before the setting existed SHALL open with it on.

#### Scenario: The member scaling is on by default
- **WHEN** a new document is opened
- **THEN** the member scaling switch is on and resizing a Base scales its members

#### Scenario: Turning it off keeps the members still
- **WHEN** the user turns the member scaling switch off and resizes a Base that holds a Crew
- **THEN** the Base takes the size asked and the Crew has not moved and has not changed size

#### Scenario: With the setting off a resized Turf leaves its tree still
- **WHEN** the user turns the member scaling switch off and resizes a Turf that holds a Crew bar that holds an avatar
- **THEN** the Turf takes the size asked, and the bar and the avatar have not moved and have not changed size

#### Scenario: Turning it on moves nothing
- **WHEN** the user resizes a Base with the member scaling off, then turns the switch on
- **THEN** neither the Base nor its members move, and the next resize scales the members

#### Scenario: The setting does not change the non-overlap switches
- **WHEN** the user turns the member scaling switch off
- **THEN** the Base non-overlap switch and the member resize switch are unchanged
