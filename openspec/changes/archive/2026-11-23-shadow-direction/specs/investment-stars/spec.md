## ADDED Requirements

### Requirement: The four Investment Horizon stars are four rows of one table

The system SHALL offer the Investment Horizon annotation of the diagram (A1 and A2 in `unfix/02-lire-le-schema.md`, section 1 of `unfix/07-annotations-du-schema.md`) as four kinds of shape, each one row of the table of definitions: **Maintenance** (`starMaintenance`, the letter **M**, the fill `#c20606`), **Improvement** (`starImprovement`, **I**, `#c29506`), **Extension** (`starExtension`, **E**, `#1cc206`) and **Disruption** (`starDisruption`, **D**, `#0633c2`), from horizon 0 to horizon 3. A star SHALL be drawn as an 8-point star filled with the colour of its kind, outlined in black, with its letter in white centred on it (A1). The letter is a property of the kind and SHALL NOT depend on the language of the interface: the card of the green star says E and the visual kit of the official diagrams says A, and the French library writes A on the gold star (`unfix/07-annotations-du-schema.md`, section 1), so the colour and the rank are the stable marker and the letters are fixed to M, I, E and D whatever the language. The four kinds SHALL share one behaviour: they are one annotation with four types, not four different shapes, and a rule SHALL read the definition of the kind and never its key. A star SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A star SHALL cast the shadow of every element under its 8-point star (see `shape-shadows`), its letter casting none of its own, and SHALL NOT rotate. The table is the only place that knows the four rows; a fifth horizon would be a new row.

#### Scenario: The table holds the four star kinds
- **WHEN** the board is opened
- **THEN** the definitions hold the kinds `starMaintenance`, `starImprovement`, `starExtension` and `starDisruption`, each with its letter and its colour as listed above, and none of them carries text

#### Scenario: A Maintenance star is a red 8-point star with a white M
- **WHEN** the user creates a Maintenance star
- **THEN** it is drawn as an 8-point star filled with `#c20606` and outlined in black, with a white letter M centred on it

#### Scenario: The four stars differ by colour and letter
- **WHEN** a document holds one star of each of the four kinds
- **THEN** they are drawn with the fills `#c20606`, `#c29506`, `#1cc206` and `#0633c2` and the letters M, I, E and D

#### Scenario: The letters do not depend on the language
- **WHEN** a document holds an Extension star and the interface is switched from English to French
- **THEN** the star still shows the letter E and its colour is unchanged

#### Scenario: A star has no text
- **WHEN** the user double clicks a star, then selects it and presses Enter
- **THEN** no text is open for editing and the star holds no text

#### Scenario: A star casts the shadow and does not rotate
- **WHEN** the user creates a star while the shadows switch is on and selects it
- **THEN** its 8-point star is drawn with the shadow of every element and no rotation handle is shown

## REMOVED Requirements

### Requirement: The four Investment Horizon stars are four kinds of one table

**Reason**: Replaced by "The four Investment Horizon stars are four rows of one table" (change `shadow-direction`, issue #176): the scenario "A star casts no shadow and does not rotate" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
