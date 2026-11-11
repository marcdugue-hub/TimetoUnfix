## MODIFIED Requirements

### Requirement: The description is formatted with the text toolbar

The dialog SHALL give the Description the formatting of a text: the same stored format, the same
writing rules and the same button row as the toolbar of an open text — bold, italic, underline,
strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right — with the
same effect as their shortcuts (the strikethrough button, which has no shortcut, with the effect of
"Strikethrough" in `rich-text`), each with an accessible name and a tooltip in the language of the interface, and a
button shown pressed when the caret or the selection has that format. The board's formatting
shortcuts SHALL act inside the Description field while the dialog is open, as they do in an open
text. The row SHALL NOT change the size or the place of the dialog. The font sub-menu and the text
colour sub-menu of a shape's toolbar SHALL NOT be shown: they style a shape, and the description holds
no shape (see `text-style` and `rich-text`).

#### Scenario: The toolbar of the dialog formats the description

- **WHEN** the user writes "La revue de mars" in the Description, selects "mars" and presses the bold button of the dialog's toolbar, and presses Apply and then opens the dialog again
- **THEN** the Description shows "mars" in bold, and the bold button is pressed when the caret is inside it

#### Scenario: A heading button makes a heading in the description

- **WHEN** the user writes "Plan" in the Description, with the caret in it and nothing selected, presses the heading 2 button and then the center button, and presses Apply
- **THEN** the description of the document is the line `::center:: ## Plan`

#### Scenario: A link is created in the description

- **WHEN** the user writes "site" in the Description, selects it, presses the link button, types `exemple.org` and presses Enter, and presses Apply
- **THEN** the description of the document holds `[site](https://exemple.org)`

#### Scenario: The description has no font or text colour menu

- **WHEN** the Properties dialog is open
- **THEN** the toolbar of the Description holds the marks (bold, italic, underline and strikethrough), the three headings, the bullet, the link and the three alignments, and holds no font button and no text colour button

#### Scenario: A description read from a file shows its formatting

- **WHEN** a file whose description is `::center:: ## Plan` is opened and the user presses the Properties button
- **THEN** the Description field shows "Plan" as a centered heading 2

#### Scenario: The strikethrough button strikes the description

- **WHEN** the user writes "ancien plan" in the Description, selects "ancien", presses the strikethrough button of the dialog's toolbar, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `~~ancien~~ plan`, and the strikethrough button is pressed when the caret is inside "ancien" after the dialog is opened again
