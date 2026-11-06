## ADDED Requirements

### Requirement: The vertical alignment control is named in both languages

The system SHALL show the group and the three buttons of the vertical alignment (see `rich-text`) in French or in English, following the language of the interface, with the same rules as the rest of the interface: the group is named "Vertical alignment" in English and "Alignement vertical" in French, and the buttons have a tooltip and an accessible name — "Align text to the top", "Align text to the middle" and "Align text to the bottom" in English, "Aligner le texte en haut", "Aligner le texte au milieu" and "Aligner le texte en bas" in French. The names SHALL come from the dictionaries of both languages, which SHALL hold the same keys, and no word SHALL be drawn on the buttons. Switching the language while a label is open for editing SHALL change the names at once, SHALL keep the label open, and SHALL NOT change the text, the selection, the alignment or the document. The test ids and the stored words (`top`, `middle`, `bottom`) are not translated.

#### Scenario: The buttons follow the language
- **WHEN** the interface is in French and the user opens a Turf for editing and reads the tooltips of the three vertical alignment buttons, then switches to English
- **THEN** the tooltips are "Aligner le texte en haut", "Aligner le texte au milieu" and "Aligner le texte en bas", then "Align text to the top", "Align text to the middle" and "Align text to the bottom"

#### Scenario: The group is named in both languages
- **WHEN** the interface is in French and the user opens a Crew for editing, then switches to English
- **THEN** the group is named "Alignement vertical" then "Vertical alignment"

#### Scenario: Switching while editing keeps the edit
- **WHEN** the user types "Plan" in a Turf, gives it the bottom alignment, and switches the language
- **THEN** the Turf is still open, its text is still "Plan", the bottom button is still pressed, and the document is unchanged

#### Scenario: The dictionaries hold the same keys
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the vertical alignment control exists in both, with a non-empty value
