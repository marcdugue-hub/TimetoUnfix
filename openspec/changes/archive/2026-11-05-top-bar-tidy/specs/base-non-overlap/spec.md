# Spec Delta

## MODIFIED Requirements

### Requirement: The member resize rule is a document setting of its own

The system SHALL keep the rule of the previous requirement in a document setting, separate from the Base non-overlap setting, on by default, and stored in the document and in the file. The user SHALL turn it on and off with its own switch in the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), which SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change the Base non-overlap setting. The Base non-overlap setting SHALL NOT change this one. The two settings SHALL be independent: the member resize rule is applied or not according to its own setting alone.

#### Scenario: The member resize rule is on by default
- **WHEN** the board is opened
- **THEN** the member resize switch is on and a resize past the contact stops, as above

#### Scenario: Turning it off lets a member overlap another Base
- **WHEN** the user turns the member resize switch off and drags the right handle of a Crew toward another Base, past the point of contact
- **THEN** the Crew takes the size asked and its Base overlaps the other Base

#### Scenario: The two settings do not affect each other
- **WHEN** the user turns the member resize switch off
- **THEN** the Base non-overlap switch is unchanged, and a Base dragged toward another Base still stops at contact

#### Scenario: The member resize rule works with the Base rule off
- **WHEN** the user turns the Base non-overlap switch off and leaves the member resize switch on, and drags the right handle of a Crew past the contact with another Base
- **THEN** the Crew stops at contact

#### Scenario: The setting is not an undo step
- **WHEN** the user turns the member resize switch off and presses undo
- **THEN** the switch is still off and the undo acts on the step before the switch

#### Scenario: The setting travels with the file
- **WHEN** the user turns the member resize switch off, saves, and a fresh page opens the file
- **THEN** the member resize switch is off in the fresh page
