## MODIFIED Requirements

### Requirement: The effective text size of an element follows one rule

The system SHALL compute the size at which the text of an element is drawn and measured with one rule, the same for the board, the editor of an open text, the measures that reach the core and the exports: the imposed size of the element when it holds one; otherwise the size the document gives to the text size family of the element, when it gives one (see "The document gives a text size to each family of elements"); otherwise the behaviour of its kind as it is without a size, a fixed size or a fit to its box (see "With no imposed size every text keeps its size of today"). The rule SHALL read the definition of the kind and the mode of the shape (a Base drawn as a marker, see `base-marker`), never its key. An element drawn at an imposed size or at the size of its family SHALL be drawn at the same size on the board, in the open editor and in the exported file, with the same line breaks.

#### Scenario: The board, the editor and the export draw the same size
- **WHEN** a Post-it holding "Plan" has the size 24, the user opens its text, leaves it, and exports the page as SVG
- **THEN** "Plan" is drawn at 24 on the board, at 24 in the open editor, and at 24 in the SVG file

#### Scenario: An element with no size keeps the size of its kind
- **WHEN** a Post-it holding "Plan" has the size 24 and the user presses the Auto button of its toolbar
- **THEN** the Post-it holds no size and "Plan" is drawn at the size the fit of a Post-it gives it, as before the size was chosen

#### Scenario: The family size is drawn the same on the board, in the editor and in the export
- **WHEN** the document gives the Post-its the size 30, a Post-it holding "Plan" holds no size, the user opens its text, leaves it, and exports the page as SVG
- **THEN** "Plan" is drawn at 30 on the board, at 30 in the open editor, and at 30 in the SVG file

## ADDED Requirements

### Requirement: The document gives a text size to each family of elements

The system SHALL group the elements that carry text into eleven **text size families**, read from the definition of their kind (see "A definition names the text size family of its kind" in `shape-definitions`): **avatar names** (the name under an avatar, see `avatars`); **Base marker names** (the name below the ring of a Base drawn as a marker, see `base-marker`); **Base and Turf titles** (the label of a Base drawn as a Base and of a Turf); **Crew titles** (the label of every Crew type, the Capability Crew included); **Forum titles**; **Post-its**; **free texts** (a free text in both of its modes, see `free-text`); **free shapes** (the label of an oval, a rectangle, a diamond and a triangle, see `shapes`); **connector labels**; **frame names** (see `frames`); and the **legend** (see `legend`). The labels are free text (V11 in `unfix/02-lire-le-schema.md`) and the names under the avatars and the markers are the names of P5 and B4 (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`): a family size is a style choice of the document, never an unFIX rule. The document MAY give each family one size, a whole number of document units from 6 to 200, set in the Properties dialog (see "The Properties dialog sets the text sizes of the document" in `document-properties`); a new document gives none. An element of a family that holds no size of its own SHALL be drawn at the size of its family when the document gives one, by the rule of "The effective text size of an element follows one rule": the element's own size always wins, and a family the document gives no size keeps the behaviour of today. A family size SHALL be fixed and never fitted, exactly as an imposed size (see "An imposed text size is fixed and never fitted"): a Post-it and a free text grow to hold their text at that size, and every other kind draws its text beyond its box, visible and never clipped, on the board and in the exports; the frame names and the legend follow their own rules (see `frames` and `legend`). A new element of a family SHALL take the size of its family as soon as it is created. A Base reduced to a marker SHALL take the size of the Base marker names, and a marker enlarged to a Base the size of the Base and Turf titles. The text size control of the toolbars (see "The text size is chosen with minus, a field, plus and Auto") SHALL show, for an element that holds no size of its own, the effective size as its greyed placeholder, which is the size of its family when the document gives one, and minus and plus SHALL start from it; its Auto button SHALL remove the element's own size, so that the element follows its family again. A family size SHALL never be written on the elements: it stays in the document, and an element keeps holding no size of its own.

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
