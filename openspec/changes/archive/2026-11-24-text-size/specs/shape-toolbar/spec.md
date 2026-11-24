## ADDED Requirements

### Requirement: The shape toolbar holds the text size control

The system SHALL hold, in the shape toolbar of a Crew, a Forum and a Turf, the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`, right after the text color button: icon color, a divider, the font, the text color, then the text size control (for a Turf, after its four type buttons and their divider). Choosing a size SHALL change the label of the selected Crew, Forum or Turf only, as one undo step (see `undo-redo`), and SHALL NOT change its kind, its fill, its disc color, its font, its text color, its position, its size, its parent, its members or its place in the paint order. A press on the control SHALL NOT change the selection, and the toolbar SHALL keep its place while the user types in the field.

#### Scenario: The shape toolbar holds the size control after the text color
- **WHEN** a Platform Crew is selected
- **THEN** its toolbar holds the icon color button, the font button, the text color button and the text size control, with the test ids `shape-icon-color`, `text-font`, `text-color` and `text-size`, in that order

#### Scenario: The placeholder of a Crew shows its fitted size
- **WHEN** a Governance Crew holding "Ops" with no size is selected
- **THEN** the field of its toolbar is empty and its placeholder is 14

#### Scenario: Choosing a size keeps the other choices of a Turf
- **WHEN** a Turf with the label "Core", the font Caveat and the text color Red is selected and the user presses plus
- **THEN** the label is drawn one size larger, still in Caveat and Red, and the Turf keeps its type and its size
