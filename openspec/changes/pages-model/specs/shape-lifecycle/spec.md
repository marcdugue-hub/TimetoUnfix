# Spec Delta

## Purpose

Defines how shapes are created, placed, contained, issued an id and deleted. With this change these rules apply to the current page.

## ADDED Requirements

### Requirement: Shapes are created, contained and deleted on the current page

The system SHALL create a shape on the current page, SHALL decide its parent only among the shapes of that page (see "Membership of a created shape" and "The parent of a shape is recomputed when a move ends"), and SHALL delete a shape from the page that holds it, with its members and groups of that page. A shape SHALL NOT take a parent on another page, a rule that moves a shape or its members SHALL NOT read the shapes of another page, and the paint order of a page SHALL be independent of that of another page: a new shape takes its place in the paint order of the page it is created on.

#### Scenario: A shape created on a page is on that page
- **WHEN** the user creates a Base on the second page
- **THEN** the second page holds the Base and the first page does not

#### Scenario: A shape created over a Base of another page has no parent
- **WHEN** the first page holds a Base, and the user creates a Crew bar on the second page with its center at the place of that Base
- **THEN** the Crew bar has no parent

#### Scenario: Deleting a Base deletes the members of its page only
- **WHEN** the first page holds a Base with a Crew bar inside it, the second page holds a Crew bar at the same place, and the user deletes the Base on the first page
- **THEN** the first page holds nothing and the Crew bar of the second page is still there

#### Scenario: A new shape is on top of its page
- **WHEN** the second page holds two shapes and the user creates a Post-it on it
- **THEN** the Post-it is the last shape of the second page in the paint order

### Requirement: Shape ids are unique across the pages

The system SHALL give every created shape an id that no shape of any page of the document has, from the one counter of the document (see "Shape ids are issued by the document" and "Ids are unique across the pages" in `pages`). Ids SHALL be unique across the pages even for a shape pasted from another page, a shape created by a duplicate of a page, and a shape that an undo or a redo brings back. An id SHALL never collide with the id of a shape that came from a loaded document, on any of its pages.

#### Scenario: A shape created on another page has a fresh id
- **WHEN** the first page holds a shape with the id `base-3` and a counter at 3, and the user creates a Base on the second page
- **THEN** the new Base has an id other than `base-3`

#### Scenario: A loaded id on another page never collides
- **WHEN** a document whose second page holds a Base with the id `crew-1` and whose counter is at 1 is loaded, and the user creates a Crew on the first page
- **THEN** the new Crew has an id other than `crew-1`

#### Scenario: A deleted page frees no id
- **WHEN** the user creates a Base on the second page, deletes that page, and creates a Base on the first page
- **THEN** the second Base has a different id from the first
