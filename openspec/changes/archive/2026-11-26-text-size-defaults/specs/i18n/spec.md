## ADDED Requirements

### Requirement: The Text sizes section is named in both languages

The system SHALL name the Text sizes section of the Properties dialog (see `document-properties`) in the language of the interface: its heading "Text sizes" in English and "Tailles de texte" in French, and its eleven rows, in English and in French: "Avatar names" / "Noms des avatars", "Base marker names" / "Noms des marqueurs de Base", "Base and Turf titles" / "Titres des Bases et des Turfs", "Crew titles" / "Titres des Crews", "Forum titles" / "Titres des Forums", "Post-its" / "Post-its", "Free texts" / "Textes libres", "Free shapes" / "Formes libres", "Connector labels" / "Étiquettes des connecteurs", "Frame names (on screen)" / "Noms des cadres (à l'écran)" and "Legend" / "Légende". The unFIX terms Base, Turf, Crew and Forum SHALL stay in English (see "unFIX terms are not translated"). The field of each row SHALL be named by its row, and the minus, plus and Auto buttons of each row SHALL carry the names and tooltips of the text size control (see "The text size control is named in both languages"). The numbers and the placeholders of the fields SHALL be the same in both languages. The document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The Text sizes section is named in French
- **WHEN** the interface is in French and the user opens the Properties dialog
- **THEN** the section is named "Tailles de texte", its rows are named "Noms des avatars", "Noms des marqueurs de Base", "Titres des Bases et des Turfs", "Titres des Crews", "Titres des Forums", "Post-its", "Textes libres", "Formes libres", "Étiquettes des connecteurs", "Noms des cadres (à l'écran)" and "Légende", in that order, and the plus button of a row is named "Augmenter la taille du texte"

#### Scenario: The Text sizes section is named in English
- **WHEN** the interface is in English and the user opens the Properties dialog
- **THEN** the section is named "Text sizes" and its rows are named "Avatar names", "Base marker names", "Base and Turf titles", "Crew titles", "Forum titles", "Post-its", "Free texts", "Free shapes", "Connector labels", "Frame names (on screen)" and "Legend", in that order
