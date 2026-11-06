## ADDED Requirements

### Requirement: The formatting toolbar offers the vertical alignment of a label

The system SHALL add to the formatting toolbar of an open label of a kind that offers the vertical alignment (a Base, a Turf, a Crew, a Forum, see `text-style` and `shape-definitions`) a group of three buttons, **top**, **middle** and **bottom**, after the buttons that align left, center and right and a divider. The group SHALL carry `data-testid="text-valign"` and the role `group` with an accessible name, and the buttons SHALL carry `data-testid="text-valign-top"`, `"text-valign-middle"` and `"text-valign-bottom"`, contain no visible word, show a pictogram each (see `assets/README.md`), have a tooltip and an accessible name in the language of the interface (see `i18n`), and expose the effective alignment of the shape with `aria-pressed`: exactly one of the three SHALL be pressed. The group SHALL NOT be shown for a Post-it, a free text, the name of an avatar, a Base drawn as a marker, nor for the description of the document. Pressing a button SHALL give the alignment to the shape at once, as one undo step (see `undo-redo`), SHALL show it in the open editor without closing the edit mode and without changing the text, the selection or the caret, and SHALL NOT change the size or the place of the toolbar. Each button SHALL be reachable with Tab and operable with Enter or Space, like the other buttons of the toolbar. The group SHALL disappear with the toolbar when the edit mode closes. The alignment SHALL be kept when the label is opened again.

#### Scenario: The control is shown for a Crew, a Forum, a Turf and a Base
- **WHEN** the user opens for editing, in turn, a Governance Crew, a Regional Forum, a Turf and a Strongly Aligned Base
- **THEN** the toolbar of each holds the vertical alignment group with its three buttons, after the buttons that align left, center and right

#### Scenario: The control is not shown for a Post-it or a free text
- **WHEN** the user opens a Post-it and then a free text for editing
- **THEN** neither toolbar holds the vertical alignment group

#### Scenario: The control is not shown for the name of an avatar or a marker
- **WHEN** the user opens the name of an avatar and the name of a Base drawn as a marker for editing
- **THEN** neither toolbar holds the vertical alignment group

#### Scenario: The top button is pressed by default
- **WHEN** the user opens a Turf with no vertical alignment for editing
- **THEN** the top button is shown as pressed and the middle and bottom buttons are not

#### Scenario: A button gives the alignment and keeps the edit
- **WHEN** the user opens a Turf holding "Field", selects the word, and presses the bottom button
- **THEN** the bottom button is pressed, the text is drawn at the bottom of its area, "Field" is still selected, the Turf is still open and its text is still "Field"

#### Scenario: One press changes the pressed button
- **WHEN** the user presses the middle button, then the bottom button, then the top button of an open Turf
- **THEN** after each press that button is the only one shown as pressed

#### Scenario: The toolbar keeps its place
- **WHEN** the user opens a Strongly Aligned Base, notes the box of the toolbar, and presses the bottom button
- **THEN** the toolbar has the same box as before

#### Scenario: The alignment is kept when the label is opened again
- **WHEN** the user gives a Crew the middle alignment, leaves the edit mode and opens the label again
- **THEN** the middle button is the only one shown as pressed

#### Scenario: The buttons are operated with the keyboard
- **WHEN** the user opens a Turf, presses Tab until the bottom button has the focus, and presses Enter
- **THEN** the bottom button is pressed, the text is drawn at the bottom of its area and the Turf is still open

#### Scenario: The description of the document has no vertical alignment
- **WHEN** the user opens the description of the document in the Properties dialog
- **THEN** its formatting row holds no vertical alignment group
