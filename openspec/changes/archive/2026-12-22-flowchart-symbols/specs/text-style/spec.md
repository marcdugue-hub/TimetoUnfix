# Spec Delta

## MODIFIED Requirements

### Requirement: The vertical alignment belongs to the shape and not to its text

The system SHALL record the vertical alignment of the label of a Base, a Turf, a Crew, a Forum and a free shape of `shapes` as a choice of the shape itself — one of **top**, **middle** and **bottom** — never in the text of `rich-text`, never per selection, per paragraph or per mark, and SHALL keep it apart from the kind, the position, the size, the text, the font, the text color, the fill, the disc color, the text box, the parent, the members and the place in the paint order of the shape. A kind SHALL offer the choice only when its definition says so (see `shape-definitions`): Start, the Post-it, the free text and the name of an avatar do not, and a choice recorded on a shape of such a kind SHALL have no effect. The default of a kind that offers the choice is the one its definition gives: **top** for the Base, the Turf, the Crew and the Forum kinds, the vertical place their label had before, and **middle** for the free shapes with inside labels. A shape that holds no vertical alignment SHALL have the default of its kind, and choosing the default SHALL remove the choice from the shape instead of writing it. The effective alignment SHALL apply to the whole label of the shape, as soon as it is chosen, whether its text is open for editing or not, and SHALL be visible at once in the drawing and in the editor (see `text-box`). Choosing the alignment the shape already has SHALL change nothing and SHALL add no undo step (see `undo-redo`). Choosing a font or a text color SHALL NOT change the alignment, and choosing the alignment SHALL NOT change the font nor the text color. A value that is not one of the three SHALL be ignored when read (see `document-file`).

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

### Requirement: The document gives a text size to each family of elements

The system SHALL group the elements that carry text into eleven **text size families**, read from the definition of their kind (see "A definition names the text size family of its kind" in `shape-definitions`): **avatar names** (the name under an avatar, see `avatars`); **Base marker names** (the name below the ring of a Base drawn as a marker, see `base-marker`); **Base and Turf titles** (the label of a Base drawn as a Base and of a Turf); **Crew titles** (the label of every Crew type, the Capability Crew included); **Forum titles**; **Post-its**; **free texts** (a free text in both of its modes, see `free-text`); **free shapes** (the label of an oval, a rectangle, a diamond, a triangle, Start or Subprocess, see `shapes`); **connector labels**; **frame names** (see `frames`); and the **legend** (see `legend`). The labels are free text (V11 in `unfix/02-lire-le-schema.md`) and the names under the avatars and the markers are the names of P5 and B4 (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`): a family size is a style choice of the document, never an unFIX rule. The document MAY give each family one size, a whole number of document units from 6 to 200, set in the Properties dialog (see "The Properties dialog sets the text sizes of the document" in `document-properties`); a new document gives none. An element of a family that holds no size of its own SHALL be drawn at the size of its family when the document gives one, by the rule of "The effective text size of an element follows one rule": the element's own size always wins, and a family the document gives no size keeps the behaviour of today. A family size SHALL be fixed and never fitted, exactly as an imposed size (see "An imposed text size is fixed and never fitted"): a Post-it and a free text grow to hold their text at that size, and every other kind draws its text beyond its box, visible and never clipped, on the board and in the exports; the frame names and the legend follow their own rules (see `frames` and `legend`). A new element of a family SHALL take the size of its family as soon as it is created. A Base reduced to a marker SHALL take the size of the Base marker names, and a marker enlarged to a Base the size of the Base and Turf titles. The text size control of the toolbars (see "The text size is chosen with minus, a field, plus and Auto") SHALL show, for an element that holds no size of its own, the effective size as its greyed placeholder, which is the size of its family when the document gives one, and minus and plus SHALL start from it; its Auto button SHALL remove the element's own size, so that the element follows its family again. A family size SHALL never be written on the elements: it stays in the document, and an element keeps holding no size of its own.

#### Scenario: A new document gives no family size
- **WHEN** the user creates a Post-it, a Governance Crew holding "Ops", a rectangle holding "Go" and an avatar named "Alice" in a new document
- **THEN** the Post-it is fitted as before, "Ops" is drawn at 14, "Go" at 16 and "Alice" at 8

#### Scenario: An avatar with its own size keeps it
- **WHEN** an avatar named "Alice" holds the size 20, an avatar named "Bob" holds none, and the user sets the avatar names size to 12 in the Properties dialog and presses Apply
- **THEN** "Alice" is drawn at 20, "Bob" at 12, and "Alice" still holds the size 20 and "Bob" none

#### Scenario: Base and Turf titles at 20 impose 20
- **WHEN** a Strongly Aligned Base holds "Sales" and a Team of Teams Turf holds "Core", and the user sets the Base and Turf titles size to 20 and presses Apply
- **THEN** "Sales" and "Core" are drawn at 20, and neither shape holds a size of its own

#### Scenario: A title too big for its box overflows visibly
- **WHEN** a Team of Teams Turf holds "Customer onboarding and retention" and the user sets the Base and Turf titles size to 60 and presses Apply
- **THEN** the title is drawn at 60 beyond the box of the Turf, visible and not clipped, and the Turf keeps its size

#### Scenario: Crew titles reach every Crew type
- **WHEN** a Value Stream Crew holds "Pay", a Capability Crew holds "Data" and a Regional Forum holds "EU", and the user sets the Crew titles size to 20 and presses Apply
- **THEN** "Pay" and "Data" are drawn at 20, and "EU" is still fitted as before

#### Scenario: Post-its at 30 grow
- **WHEN** a Post-it of the default size holds eight short paragraphs and the user sets the Post-its size to 30 and presses Apply
- **THEN** the text is drawn at 30 and the Post-it is as high as its text needs at 30, higher than before

#### Scenario: A free text takes its family size
- **WHEN** a free text in its auto mode holds "Plan" and the user sets the free texts size to 30 and presses Apply
- **THEN** "Plan" is drawn at 30 and the free text is one line of 30 high

#### Scenario: A new element takes its family size
- **WHEN** the document gives the Post-its the size 30 and the user creates a Post-it and types "Plan"
- **THEN** "Plan" is drawn at 30 and the Post-it holds no size of its own

#### Scenario: The toolbar placeholder shows the family size
- **WHEN** the document gives the Crew titles the size 20 and the user selects a Governance Crew that holds no size
- **THEN** the field of its toolbar is empty, its placeholder is 20, and its Auto button is pressed

#### Scenario: Minus starts from the family size
- **WHEN** the document gives the Crew titles the size 20, a Governance Crew holds no size, and the user selects it and presses minus
- **THEN** the Crew holds the size 19 and its label is drawn at 19

#### Scenario: Auto goes back to the family size
- **WHEN** the document gives the Post-its the size 30, a Post-it holding "Plan" holds the size 24, and the user selects it and presses Auto
- **THEN** the Post-it holds no size and "Plan" is drawn at 30

#### Scenario: A connector label takes its family size
- **WHEN** a connector carries the label "Yes" and the user sets the connector labels size to 20 and presses Apply
- **THEN** "Yes" is drawn at 20

#### Scenario: The export draws the family sizes
- **WHEN** the document gives the avatar names the size 12 and the Crew titles the size 20, an avatar is named "Alice", a Governance Crew holds "Ops", and the user exports the page as SVG
- **THEN** "Alice" is drawn at 12 and "Ops" at 20 in the SVG file

#### Scenario: Both flowchart labels take the Free shapes size
- **WHEN** the user gives Free shapes the size 28 in Document Properties, then creates and labels a Start and Subprocess
- **THEN** both new labels draw at 28 in their normal positions with neither shape holding an individual size

#### Scenario: Default flowchart labels draw at the Free shapes default size
- **WHEN** the document gives Free shapes no size and the user creates and labels a Start, a Subprocess and a rectangle with the same short text
- **THEN** the three labels are drawn at the same size, 16, none of the shapes holds an individual size, and the label of Start is still placed below its circle

#### Scenario: Individual flowchart label sizes override the family
- **WHEN** the user sets size 20 on each new symbol's label, changes Free shapes to 28 in Document Properties and then uses Auto for each label
- **THEN** both labels initially stay at 20, and Auto makes each use 28 and clears its individual size
