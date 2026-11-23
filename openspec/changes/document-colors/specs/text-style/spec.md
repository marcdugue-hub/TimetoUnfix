## ADDED Requirements

### Requirement: The text color can be a document color

The system SHALL show the Document colors row of "Every color picker of the shared palette shows the document colors" in `shape-toolbar` in every text color palette — the toolbars of a Base, a Crew, a Forum, a Turf, a Post-it, a free text, an avatar, a free shape and the toolbar of an open text, a connector label included — after the fifteen swatches, the Automatic swatch keeping its row above them. Pressing a swatch of the row SHALL give the whole text of the selected shape the color of its slot and a reference to that slot, under the rules of "A document color picked for an element follows its slot" in `shape-toolbar`, SHALL close the palette and SHALL be one undo step (see `undo-redo`). Automatic and every swatch of the palette SHALL remove the reference of the text color. A choice made while the text is open for editing SHALL show at once, as every text color does. The text color reference SHALL NOT change the font, the vertical alignment, the disc color, the fill or the other references of the shape. A link SHALL keep its own color whatever the document color of the text.

#### Scenario: Choosing a document color colors the text
- **WHEN** slot 2 holds `#336699`, a Post-it holding three paragraphs is selected and the user presses `doc-color-2` in its text color palette
- **THEN** every paragraph is drawn `#336699`, the document holds the text color `#336699` and a reference to slot 2 for the Post-it, and the palette is closed

#### Scenario: Choosing a document color for the text is one undo step
- **WHEN** slot 2 holds `#336699`, the user gives a Governance Crew the text color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo draws the label in the color of its kind with no text color and no reference, and the redo draws it `#336699` with its reference to slot 2

#### Scenario: Automatic drops the reference of the text color
- **WHEN** slot 2 holds `#336699`, a Post-it's text color references slot 2, the user presses the Automatic swatch, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the text is drawn `#1f1f1f` after Automatic and after the Apply, and the Post-it holds no text color and no reference

#### Scenario: The referenced text color is marked
- **WHEN** slot 2 holds `#336699`, a free text's text color references slot 2 and the user opens its text color palette
- **THEN** `doc-color-2` is the only swatch pressed, Automatic included

#### Scenario: A document color chosen while editing shows at once
- **WHEN** slot 2 holds `#336699`, the user types "Plan" in an open Post-it and presses `doc-color-2` in the text color palette of the toolbar of the open text
- **THEN** the text in the editor is drawn `#336699` at once, the Post-it is still open, and after the edit session the Post-it references slot 2 for its text color
