# Spec Delta

## ADDED Requirements

### Requirement: The free text uses the formatting of a post-it

The system SHALL apply every rule of this capability to the free text exactly as to a Post-it: the same stored format, the same formatting commands and shortcuts, the same formatting toolbar anchored to the shape, the same link button and link field, the same keys, the same Enter and Escape behavior and the same undo of the typing inside the session. The shape is recognized by the definition of its kind (see `shape-definitions`), not by its name, so a kind that carries rich text needs no rule of its own. The text of a free text is content and SHALL NOT be translated (see `i18n`).

#### Scenario: The bold shortcut works in a free text
- **WHEN** the user types "un deux" in a free text, selects "deux", presses the bold shortcut, and leaves the edit mode
- **THEN** the text in the document is `un **deux**` and "deux" is drawn in bold

#### Scenario: A heading marker works in a free text
- **WHEN** the user types `# Titre` at the start of the paragraph of a free text
- **THEN** the paragraph is a heading 1 showing "Titre", and the text in the document is `# Titre`

#### Scenario: The toolbar formats a free text
- **WHEN** the user selects "Alpha" in a free text and presses the bold button of the formatting toolbar
- **THEN** the text in the document, after leaving the edit mode, is `**Alpha**`, and the free text stayed open until the user left it

#### Scenario: The formatting toolbar is anchored to a free text
- **WHEN** the user opens a free text for editing
- **THEN** the formatting toolbar is shown above it, inside the board, with the same size on the screen at 100 % and at 200 % zoom

#### Scenario: An address with no scheme is completed in a free text
- **WHEN** the user links the selection "site" of a free text to `exemple.org`
- **THEN** the text in the document is `[site](https://exemple.org)`

#### Scenario: Escape leaves a free text and keeps its text
- **WHEN** the user types "Plan" in an open free text and presses Escape
- **THEN** the edit mode is closed, the free text holds "Plan" and it is still the only selected shape
