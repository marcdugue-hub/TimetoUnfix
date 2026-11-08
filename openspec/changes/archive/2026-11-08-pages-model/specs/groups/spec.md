# Spec Delta

## Purpose

Defines groups: sets of shapes that are selected, moved and copied together. With this change a group belongs to one page.

## ADDED Requirements

### Requirement: A group belongs to one page

The system SHALL keep every group on one page: a group holds shapes of that page only, a group of a page is nested only in a group of the same page, and grouping, ungrouping and the click that descends a group act on the groups of the current page. Group ids SHALL come from the one counter of the document and be unique across the pages. A group SHALL be deleted with its page and copied with its page (see "Duplicating a page" in `pages`), the copy getting new group ids. Grouping and ungrouping SHALL be one undo step on the page they were made on (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`).

#### Scenario: A group stays on its page
- **WHEN** the user groups two Crew bars on the second page and switches to the first page
- **THEN** the first page holds no group, and a click on a shape of the first page selects that shape alone

#### Scenario: Group ids are unique across the pages
- **WHEN** the user groups two bars on the first page, and two bars on the second page
- **THEN** the two groups have different ids

#### Scenario: Deleting a page deletes its groups
- **WHEN** the user groups two bars on the second page and deletes that page
- **THEN** the document holds no group

#### Scenario: Undoing a grouping made on another page
- **WHEN** the user groups two bars on the first page, switches to the second page and presses undo once
- **THEN** the first page is current and its two bars belong to no group
