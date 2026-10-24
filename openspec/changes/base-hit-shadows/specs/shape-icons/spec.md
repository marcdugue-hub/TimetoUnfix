# Spec Delta

## REMOVED Requirements

### Requirement: Bases, Turfs, Crews and Forums carry an editable label
**Reason**: A Base now opens its label on a double click anywhere inside its outline, as it already did on its outline. The scenario "A double click inside a Base does nothing" states the opposite of the new behaviour and cannot be carried over under its name.
**Migration**: The requirement is replaced by "The label of a Base, a Turf, a Crew and a Forum is editable", which keeps every other scenario unchanged. "A double click inside a Base does nothing" becomes "A double click inside a Base opens its label", and "Enter still opens the label of a selected Base" states that the keyboard path is unchanged.

## ADDED Requirements

### Requirement: The label of a Base, a Turf, a Crew and a Forum is editable

The system SHALL let the user give a free label, in the formatted text of `rich-text`, to every Base, Turf, Crew and Forum (V11). A shape SHALL be created with an empty label, which draws nothing, and SHALL NOT open for editing on creation. The label SHALL open for editing in the same way as the text of a post-it (see `post-it`: double click, or Enter with the shape alone selected) and SHALL use the same edit mode, the same formatting toolbar, the same links and the same history (one step when the edit mode closes with a change). The label SHALL be stored in the document as the same text string, and SHALL NOT be translated. A Base SHALL open on a double click anywhere inside its outline, as well as on the outline itself.

#### Scenario: A created Crew has an empty label and is not open
- **WHEN** the user creates a Platform Crew
- **THEN** the shape is selected, nothing is open for editing, and no text is drawn on it

#### Scenario: A double click opens the label of a Crew
- **WHEN** the user double clicks a Governance Crew
- **THEN** the Crew is open for editing and the formatting toolbar is shown

#### Scenario: Enter opens the label of the selected Turf
- **WHEN** a Turf is the only selected shape and the user presses Enter
- **THEN** the Turf is open for editing

#### Scenario: The label is kept
- **WHEN** the user types "Management Team" in a Governance Crew and presses Escape
- **THEN** the Crew still shows "Management Team", and the document holds that text for the Crew

#### Scenario: Editing a label is one undo step
- **WHEN** the user types "Guild" in a Regional Forum, leaves the edit mode, and presses undo once
- **THEN** the Forum has an empty label again, and one more undo removes the Forum

#### Scenario: A double click on the outline of a Base opens its label
- **WHEN** the user double clicks the outline of a Base
- **THEN** the Base is open for editing

#### Scenario: A double click inside a Base opens its label
- **WHEN** the user double clicks inside a Base, at a point covered by no member
- **THEN** the Base is the only selected shape, it is open for editing, and the formatting toolbar is shown

#### Scenario: Enter still opens the label of a selected Base
- **WHEN** the user selects a Base with a click inside it and presses Enter
- **THEN** the Base is open for editing

#### Scenario: The label of a Forum has a format
- **WHEN** the user types "Chapter" in a Functional Forum, selects it and presses the bold button
- **THEN** the label is stored in bold
