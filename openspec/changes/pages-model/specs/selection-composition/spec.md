# Spec Delta

## Purpose

Lets the user put several selected shapes in line or give them the same size with one gesture from a small palette. With this change the selection and the commands work on the current page.

## ADDED Requirements

### Requirement: The selection and the composition commands work on the current page

The system SHALL select only shapes of the current page, by a click, a rectangle, a lasso and the select-all shortcut, SHALL read the reference and the units (see `groups`) among the shapes of that page, and SHALL apply the eight composition commands to the selected shapes of that page, so that no shape of another page is selected, moved or resized by them. The selection is remembered per page (see "Each page remembers its camera and its selection" in `pages`): switching page SHALL show the page with the selection it had, and the composition palette SHALL follow the selection of the page that is current.

#### Scenario: Select all takes the shapes of the page
- **WHEN** the first page holds two Crew bars, the second page holds three, and the user presses the select-all shortcut on the second page
- **THEN** exactly the three shapes of the second page are selected

#### Scenario: A rectangle selects on its page
- **WHEN** the first page holds a Crew bar, and the user drags a selection rectangle around the place of that bar on the second page, which holds no shape there
- **THEN** nothing is selected

#### Scenario: A composition command leaves the other pages alone
- **WHEN** the first page holds a bar 100 wide, the second page holds a bar 200 wide and a bar 300 wide, and the user selects the two bars of the second page and presses "Same width"
- **THEN** the third bar is 200 wide, and the bar of the first page is still 100 wide

#### Scenario: The palette follows the page
- **WHEN** two bars are selected on the first page and the user switches to the second page, where nothing is selected
- **THEN** the composition palette is not shown, and it is shown again for the two bars when the user switches back
