## ADDED Requirements

### Requirement: The lifecycle badge is one row that carries a number

The system SHALL offer the lifecycle badge of the diagram (A3 to A5 in `unfix/02-lire-le-schema.md`, section 2 of `unfix/07-annotations-du-schema.md`) as **one kind of shape**, one row of the table of definitions, `lifecycleBadge`, in the family of the annotations with the Investment Horizon stars. Each badge SHALL carry a **number**, an integer of 1 or more, which the shape stores (see `document-file`) and which is not limited to 10: the number is the only thing that tells two badges apart, so the stages are not ten kinds. A badge SHALL be drawn as a dark disc with its number in white centred on it and, for the numbers 1 to 10, a small round icon touching the edge of the disc (A3); the colour of the disc and the icon follow the number (see "The look of a badge follows its number"). A badge SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A badge SHALL cast the shadow of every element under its disc and its small icon (see `shape-shadows`), its number casting none of its own, and SHALL NOT rotate. A rule SHALL read the definition of the kind and never its key, and the table is the only place that knows the row; the table of the ten stages (number, name key, icon and colour) is data of the model and is the only place that knows them, so that an eleventh stage would be a new row of that table.

#### Scenario: The table holds the lifecycle badge kind
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `lifecycleBadge`, which carries a number and no text, and no kind of the table holds a number other than it

#### Scenario: A badge is a dark disc with a white number and a small icon
- **WHEN** the user creates a lifecycle badge on an empty board
- **THEN** it is drawn as a disc filled with `#610348` with a white 1 centred on it and a small round icon touching the edge of the disc, and not as a rectangle or a star

#### Scenario: A badge has no text
- **WHEN** the user double clicks a lifecycle badge, then selects it and presses Enter
- **THEN** no text is open for editing and the badge holds no text

#### Scenario: A badge casts the shadow and does not rotate
- **WHEN** the user creates a lifecycle badge while the shadows switch is on and selects it
- **THEN** its disc is drawn with the shadow of every element and no rotation handle is shown

## REMOVED Requirements

### Requirement: The lifecycle badge is one kind that carries a number

**Reason**: Replaced by "The lifecycle badge is one row that carries a number" (change `shadow-direction`, issue #176): the scenario "A badge casts no shadow and does not rotate" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
