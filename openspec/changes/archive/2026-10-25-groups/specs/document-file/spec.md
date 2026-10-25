# Spec Delta

## ADDED Requirements

### Requirement: The groups of the document travel in the file

The system SHALL write the group of a shape in an optional `group` field of the shape in `document.json`, and the groups of the document in an optional `groups` list, each group holding its id and an optional parent group. Both SHALL be written only when they exist, so that a document with no group is written exactly as before this change and the format version stays 1. Group ids SHALL be read back character for character, and the nesting of the groups SHALL be written and read as it is, so that opening a saved file gives back the same groups, their ids, their parents and the group of every shape. A file written before groups SHALL open with no group on any shape and no group in the document. A file whose group data is inconsistent — a shape that points to an unknown group, a group whose parent is unknown, a cycle of parents, or a group with fewer than two children — SHALL open with the faulty groups dissolved as "A group keeps at least two children" in `groups` states, without an error, and SHALL leave every shape, its membership of a Base and the paint order unchanged. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes, with or without groups.

#### Scenario: A group survives a save and an open
- **WHEN** the user groups two Crew bars, saves, and a fresh page opens the file
- **THEN** the two bars belong to one group with the same id, and a click on one of them selects both

#### Scenario: A nested group survives a save and an open
- **WHEN** the user groups an inner group of two bars with a Turf, saves, and a fresh page opens the file
- **THEN** the imported group holds the inner group with its two bars and the Turf, and a click on a bar selects the three shapes

#### Scenario: A document with no group is written as before
- **WHEN** the clock is fixed and a document with a Base, a Crew and a Post-it, none of them in a group, is saved twice
- **THEN** no shape of `document.json` has a `group` field, the document has no `groups` field, and the two files are byte for byte identical

#### Scenario: An older file opens without groups
- **WHEN** a `.ttufx` file whose `document.json` holds no `group` and no `groups` field is opened
- **THEN** the document opens with no group and a click on a shape selects that shape alone

#### Scenario: Saving a document with groups is repeatable
- **WHEN** the clock is fixed and the same document with a group is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: A shape pointing to an unknown group opens without it
- **WHEN** a `.ttufx` file whose `document.json` gives a shape the group `no-such-group` is opened
- **THEN** the document opens without an error and the shape belongs to no group

#### Scenario: A cycle of groups opens dissolved
- **WHEN** a `.ttufx` file whose `document.json` makes two groups the parent of each other is opened
- **THEN** the document opens without an error, no group is its own ancestor, and every shape keeps its position and its membership of a Base

#### Scenario: A group with one child opens dissolved
- **WHEN** a `.ttufx` file whose `document.json` holds a group with one shape as its only child is opened
- **THEN** the document opens without an error, the group is gone, and the shape belongs to no group
