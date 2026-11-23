## ADDED Requirements

### Requirement: A copy keeps the document color references it can

The system SHALL keep, in every copy, cut, duplicate and drag with Alt, the colors of a shape (its text color, disc color, stroke and fill) as it keeps them today, and SHALL carry with each of them its reference to a slot of the document colors (see "A document color picked for an element follows its slot" in `shape-toolbar`): the text of the clipboard SHALL hold, for each copied shape, the references it holds, by slot number. The text of the clipboard SHALL still hold no setting of the document: the document colors themselves are not copied. When the copy is pasted, a duplicated or Alt-dragged shape included, each reference SHALL be **kept only when the slot of that number in the document pasted into is filled with the same hex** as the field of the pasted shape (compared without regard to case); otherwise the pasted shape SHALL keep the hex and SHALL lose that reference. A paste SHALL therefore never recolor a shape: every pasted shape is drawn with the colors it was copied with. A duplicate and a drag with Alt, which stay in the same document, SHALL keep every reference whose slot still holds the hex. A reference that names a number other than 1 to 6, or that is not a number, SHALL be dropped on paste and SHALL NOT refuse the paste. A copy SHALL NOT change the references of its original, and each paste, duplicate and drag with Alt SHALL stay one undo step.

#### Scenario: The copy holds the references
- **WHEN** slot 2 holds `#336699`, a Post-it whose text color references slot 2 is selected and the user presses the copy shortcut
- **THEN** the text on the clipboard holds the text color `#336699` and a reference to slot 2 for the Post-it, and holds no document color

#### Scenario: Paste within the document keeps the reference
- **WHEN** slot 2 holds `#336699`, the user copies a rectangle whose stroke references slot 2, pastes it, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** both the original and the pasted rectangle are drawn with the stroke `#aa3300`

#### Scenario: Duplicate keeps the reference
- **WHEN** slot 2 holds `#336699`, the user duplicates a Turf whose disc references slot 2 with the duplicate shortcut
- **THEN** the copy holds the disc color `#336699` and a reference to slot 2

#### Scenario: Paste into a document whose slot differs drops the reference
- **WHEN** slot 2 holds `#336699` in a first window, the user copies a Post-it whose text color references slot 2, opens a file whose slot 2 holds `#aa3300` in a second window and pastes there
- **THEN** the pasted Post-it is drawn `#336699` and holds no reference, and the Post-its of the second window that reference slot 2 are unchanged

#### Scenario: Paste into a document with the same slot keeps the reference
- **WHEN** a first window and a second window both hold `#336699` in slot 2, and the user copies a connector whose line references slot 2 in the first and pastes it in the second
- **THEN** the pasted connector holds the stroke `#336699` and a reference to slot 2
