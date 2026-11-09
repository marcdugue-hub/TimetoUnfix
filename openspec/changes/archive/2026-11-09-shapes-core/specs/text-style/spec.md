## MODIFIED Requirements

### Requirement: The vertical alignment belongs to the shape and not to its text

The system SHALL record the vertical alignment of the label of a Base, a Turf, a Crew, a Forum and a free shape of `shapes` as a choice of the shape itself — one of **top**, **middle** and **bottom** — never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep it apart from the kind, the position, the size, the text, the font, the text color, the fill, the disc color, the text box, the parent, the members and the place in the paint order of the shape. A kind SHALL offer the choice only when its definition says so (see `shape-definitions`): the Post-it, the free text and the name of an avatar do not, and a choice recorded on a shape of such a kind SHALL have no effect. The default of a kind that offers the choice is the one its definition gives: **top** for the Base, the Turf, the Crew and the Forum kinds, the vertical place their label had before, and **middle** for the four free shapes. A shape that holds no vertical alignment SHALL have the default of its kind, and choosing the default SHALL remove the choice from the shape instead of writing it. The effective alignment SHALL apply to the whole label of the shape, as soon as it is chosen, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor (see `text-box`). Choosing the alignment the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`). Choosing a font or a text color SHALL NOT change the alignment, and choosing the alignment SHALL NOT change the font nor the text color. A value that is not one of the three SHALL be ignored when read (see `document-file`).

#### Scenario: The alignment is not in the text
- **WHEN** the user gives a Governance Crew holding `**Ops**` the bottom alignment
- **THEN** the text in the document is still `**Ops**`

#### Scenario: The alignment keeps the other fields of the shape
- **WHEN** a Strongly Aligned Base with the fill `#bfbfbf`, the disc color Violet, the label "Sales", the font Lora and the text color `#227901` receives the middle alignment
- **THEN** the Base is still a Strongly Aligned Base with the same id, position, size, label, fill, disc color, font and text color, and only its vertical alignment changed

#### Scenario: The font, the color and the alignment are independent
- **WHEN** the user gives a Turf the font Caveat, the text color Red and the bottom alignment, then chooses the font System
- **THEN** the Turf is still bottom-aligned and Red, and only the font changed

#### Scenario: The default is top
- **WHEN** the user creates a Base, a Turf, a Crew and a Forum, types a label in each, and opens the text toolbar of each
- **THEN** the top button is the only one shown as pressed for each of the four, and the document holds no vertical alignment for any of them (the scenario keeps its name, which the validator requires; the default of a free shape is middle, see the next scenarios)

#### Scenario: Choosing the default removes the choice
- **WHEN** the user gives a Turf the bottom alignment, then the top alignment, saves, and reads `document.json`
- **THEN** the shape of the Turf has no `verticalAlign` field

#### Scenario: The current alignment changes nothing
- **WHEN** a Turf has the middle alignment and the user presses the middle button again
- **THEN** the document is unchanged and no undo step was added

#### Scenario: A choice on a kind that offers none has no effect
- **WHEN** a `.ttufx` file whose Post-it holds the vertical alignment `bottom` is opened
- **THEN** the Post-it lays out its text as a Post-it without a choice does, and the toolbar of its open text holds no vertical alignment button

#### Scenario: The default of a free shape is middle
- **WHEN** the user creates an oval, a rectangle, a diamond and a triangle, types a label in each, and opens the text toolbar of each
- **THEN** the middle button is the only one shown as pressed for each of the four, and the document holds no vertical alignment for any of them

#### Scenario: Choosing middle on a free shape removes the choice
- **WHEN** the user gives a rectangle the top alignment, then the middle alignment, saves, and reads `document.json`
- **THEN** the shape of the rectangle has no `verticalAlign` field
