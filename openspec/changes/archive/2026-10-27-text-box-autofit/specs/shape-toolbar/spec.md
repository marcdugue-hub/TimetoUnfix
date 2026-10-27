# Spec Delta

## MODIFIED Requirements

### Requirement: The shape toolbar holds the reset text position button

The system SHALL hold, in the shape toolbar, the reset button of `text-box` as its last button, after the icon color, the font and the text color buttons and after a divider, and, for a Turf, after the four type buttons and their divider, when the Crew, Forum or Turf it belongs to carries a text box, and SHALL NOT show it otherwise: a box in the auto mode of `text-box`, which hugs the text and is not stored, is not a text box for this button. The button SHALL have the accessible name, the tooltip, the test id, the marking and the undo step of `text-box`, SHALL contain no visible word, and SHALL be reachable and operable with the keyboard (Tab, then Enter or Space). A press on it SHALL NOT change the selection and SHALL NOT start a drag or a click on the board. It SHALL NOT change the kind, the fill, the disc color, the font, the text color, the position, the size, the parent, the members or the place in the paint order of the shape.

#### Scenario: The reset button comes after the text color
- **WHEN** a Platform Crew whose label box was moved is selected
- **THEN** its toolbar holds the reset button as its last button, with the test id `reset-text-box`, after the icon color, the font and the text color buttons

#### Scenario: The reset button is shown only with a text box
- **WHEN** the user creates a Turf holding "Field" and selects it, then moves its label box and looks at the toolbar
- **THEN** the first toolbar holds no reset button, and the second holds one

#### Scenario: The reset button changes no other field
- **WHEN** a Governance Crew whose disc color is Plum and whose label "Ops" is drawn in Caveat has its label box reset
- **THEN** it is still the same Governance Crew with its disc, its label, its font and its place in the paint order, and only its text box is gone

#### Scenario: The auto box shows no reset button
- **WHEN** the user creates a Platform Crew, types "Ops", leaves the edit mode and clicks the label so that its box is selected
- **THEN** the box hugs the text, the toolbar is shown, and it holds no reset button
