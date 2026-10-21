# Spec Delta

## ADDED Requirements

### Requirement: Resizing a member respects the footprint

The system SHALL stop a member (a Crew or a Forum) that is resized at exact contact with another Base when the resize would make the footprint of its Base (the outline plus all its members, B2 in `unfix/17-regles-implicites.md`) overlap that other Base. The member SHALL stop growing with no message and no sliding, and SHALL follow the pointer again as soon as the pointer moves back so that the resize no longer causes an overlap. A resize that causes no overlap SHALL NOT be constrained. A free shape that is resized (the Turf, the Post-it) SHALL NOT be constrained. Contact SHALL be exact in document coordinates at every zoom level. This requirement applies only while the member resize setting is on (see below), whatever the state of the Base non-overlap setting.

#### Scenario: A Crew stops growing at contact with another Base
- **WHEN** a Platform Crew is a member of a Base and the user drags its right handle toward another Base, past the point of contact
- **THEN** the Crew stops at contact with the other Base without overlapping it, and no message is shown

#### Scenario: A Crew follows the pointer again after retreating
- **WHEN** the user drags the right handle of a Crew past the point of contact and then moves the pointer back
- **THEN** the Crew follows the pointer again as soon as it no longer causes an overlap

#### Scenario: A resize that overlaps nothing is free
- **WHEN** the user resizes a Crew inside its Base, away from any other Base
- **THEN** the Crew takes the size asked

#### Scenario: A Forum stops at contact too
- **WHEN** a Forum is a member of a Base and the user drags its top handle toward another Base, past the point of contact
- **THEN** the Forum stops at contact with the other Base without overlapping it

#### Scenario: A Turf may be resized over a Base
- **WHEN** the user resizes a Turf so that it covers two Bases
- **THEN** the Turf takes the size asked and the Bases have not moved

#### Scenario: Escape cancels a stopped resize
- **WHEN** the user drags the handle of a Crew past the point of contact, presses Escape, and releases
- **THEN** the Crew is back at the size it had before the gesture

### Requirement: The member resize rule is a document setting of its own

The system SHALL keep the rule of the previous requirement in a document setting, separate from the Base non-overlap setting, on by default, and stored in the document and in the file. The user SHALL turn it on and off with its own switch in the toolbar (see `icon-toolbar`), which SHALL act at once, SHALL NOT be an undo step, and SHALL NOT change the Base non-overlap setting. The Base non-overlap setting SHALL NOT change this one. The two settings SHALL be independent: the member resize rule is applied or not according to its own setting alone.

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
