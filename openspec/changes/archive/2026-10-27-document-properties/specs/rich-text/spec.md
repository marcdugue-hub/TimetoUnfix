# Spec Delta

## ADDED Requirements

### Requirement: The description of the document uses the formatting of a text

The system SHALL apply every rule of this capability to the description of the document (see
`document-properties`) exactly as to a text of a shape: the same stored format in `document.json`,
the same formatting commands and shortcuts, the same formatting button row (bold, italic,
underline, heading 1, 2 and 3, bullet list, link, and align left, center and right), the same link
button and link field with the same accepted schemes, and the same typing rules for the `# `, `## `,
`### ` and `- ` markers, Enter, Shift and Enter and an empty bullet item. The description SHALL be
read by the codec of the core that reads every text, so that a string read from a file is shown as
the same formatted text and written back without loss. The description SHALL NOT be given the font
sub-menu and the text colour sub-menu of the shape toolbar, which style a shape (`text-style`) and
have no field in the document for a text that belongs to no shape. The description SHALL have no
font size and SHALL be content: it SHALL NOT be translated (`i18n`).

#### Scenario: The description is stored in the format of a text

- **WHEN** the user writes "Plan" in the Description, selects it, presses the bold shortcut, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `**Plan**`

#### Scenario: A marker typed at the start of a description paragraph makes a heading

- **WHEN** the user types `# Plan` at the start of an empty paragraph of the Description, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `# Plan`, and the `# ` typed is not part of its letters

#### Scenario: A bullet by marker works in the description

- **WHEN** the user types `- Un` at the start of an empty paragraph of the Description, presses Enter, types "Deux", presses Enter twice, presses Apply and saves
- **THEN** the description of the document is `- Un`, `- Deux` and an empty line, and no list is nested

#### Scenario: An unsafe address is refused in the description

- **WHEN** the user selects "x" in the Description, presses the link button, types `javascript:alert(1)` and presses Enter, and presses Apply
- **THEN** the field stays open with the dialog, and the description of the document has no link

#### Scenario: The description of a file is written back unchanged

- **WHEN** a file whose description is `un **deux** ++**trois**++` is opened, the dialog is opened and applied without a change, and the document is saved again
- **THEN** the new `document.json` holds the same description string, character for character
