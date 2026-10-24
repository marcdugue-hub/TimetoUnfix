# Spec Delta

## ADDED Requirements

### Requirement: A composition command stops Bases at contact

While the Base non-overlap setting is on, the Bases that a composition command (see `selection-composition`) moves or resizes SHALL stop at exact contact with the Bases that the command leaves in place or has already placed, instead of overlapping them. The reference SHALL stay where it is. The other Bases SHALL be processed one by one, from the nearest to the farthest from the reference, each one stopping at the first contact it meets on its way from where it is to the place or the size the command gives it, and the result SHALL NOT need to be exactly aligned. No message SHALL be shown. The footprint of a Base is its outline plus all its members, including the parts that overhang (B2 in `unfix/17-regles-implicites.md`); the footprint of a Base whose size the command changes is the one it has after its members are scaled. A Base whose footprint already overlaps another Base when the command starts SHALL NOT be constrained by it for that command. With the setting off, every shape SHALL take exactly the place and the size the command gives.

#### Scenario: An alignment stops a Base at contact
- **WHEN** the user aligns a Base left on the reference while another Base that is not selected stands between them
- **THEN** the moving Base stays touching the Base in its way without overlapping it, and no message is shown

#### Scenario: The Bases are placed from the nearest to the farthest
- **WHEN** two Bases on the same side of the reference are aligned left on it, the nearer one first
- **THEN** the nearer Base stops at contact with the reference and the farther one stops at contact with the nearer one

#### Scenario: The footprint of a stopped Base counts its members
- **WHEN** a Base holding a Crew bar that overhangs its outline is aligned toward another Base, member first
- **THEN** the Base stops when the overhanging Crew bar touches the other Base, before the two outlines touch

#### Scenario: With the rule off an alignment is exact
- **WHEN** the user turns the Base non-overlap switch off and aligns a Base on the reference through another Base
- **THEN** the moving Base takes the place the command gives and the two Bases overlap

#### Scenario: Same width stops a Base at contact
- **WHEN** the user presses "Same width" on a Base that would grow into another Base while the rule is on
- **THEN** the Base stops touching the other Base without overlapping it, and no message is shown

#### Scenario: A Base stopped by same width uses the members at their current size
- **WHEN** the member scaling switch is off and a Base holding an overhanging Crew bar is grown by "Same width" toward another Base
- **THEN** the Base stops at contact using the footprint its members have at their current size

#### Scenario: Bases that already overlap are not constrained
- **WHEN** two Bases whose footprints already overlap are selected and one is moved by a command
- **THEN** it takes the place the command gives, freely

### Requirement: A member resized by a composition command respects the member resize rule

While the member resize setting is on (see "The member resize rule is a document setting of its own"), a member whose size a composition command (see `selection-composition`) changes — "same width" or "same height" on a member whose Base is not selected — SHALL stop at exact contact with the footprint of another Base, as if its handle had been dragged: its size SHALL stop at the first contact, with no message and no sliding. With the setting off, the member SHALL take exactly the size the command gives. This requirement SHALL depend on the member resize setting alone, whatever the state of the Base non-overlap setting.

#### Scenario: A member resized by same width stops at another Base
- **WHEN** the user presses "Same width" on a Crew bar that is a member of a Base, so that it would grow into another Base, while the member resize switch is on
- **THEN** the Crew bar stops touching the other Base without overlapping it, and no message is shown

#### Scenario: With the member resize setting off it takes the size
- **WHEN** the user turns the member resize switch off and presses "Same width" on a member that would grow into another Base
- **THEN** the member takes the width the command gives and its Base overlaps the other Base
