## ADDED Requirements

### Requirement: The document colors are named in both languages

The system SHALL name every word of the Document colors section of the Properties dialog (see `document-properties`) and of the Document colors row of the pickers (see `shape-toolbar`) in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys, with no name that falls back to a key and no empty label: the section heading and the group of the row "Document colors" and "Couleurs du document"; the swatch of a slot "Choose color N" and "Choisir la couleur N"; its hex field "Hex code of color N" and "Code hexadécimal de la couleur N"; its name field "Name of color N" and "Nom de la couleur N"; its clear button "Clear color N" and "Effacer la couleur N", N being the number of the slot; and the message of an invalid hex "Enter a color as #rrggbb." and "Saisissez une couleur au format #rrggbb.". The name of a slot is content: it SHALL NOT be translated, and a swatch of the row that has no name SHALL be named by its hex in both languages. The dialog being modal, it SHALL open in the language that the window has; a picker open while the language changes SHALL rename its row at once, keep the selection and leave the document unchanged. No word of the interface SHALL be written into the document colors of the document.

#### Scenario: The Document colors section follows the language
- **WHEN** the interface is in French, the user opens the Properties dialog, closes it, switches to English and opens it again
- **THEN** the section is named "Couleurs du document" with the controls of slot 1 named "Choisir la couleur 1", "Code hexadécimal de la couleur 1", "Nom de la couleur 1" and "Effacer la couleur 1", then "Document colors" with "Choose color 1", "Hex code of color 1", "Name of color 1" and "Clear color 1"

#### Scenario: The swatch tooltips are the names in both languages
- **WHEN** slot 1 holds `#0a7f5c` named "Marque" and slot 4 holds `#c0392b` with no name, a Crew bar is selected and the icon color palette is opened in French, then the language is switched to English
- **THEN** the row is named "Couleurs du document" then "Document colors", and its swatches are named and described "Marque" and "#c0392b" in both languages, the palette staying open and the Crew bar selected

#### Scenario: The invalid hex message follows the language
- **WHEN** the interface is in French and the user types `#zzz` in the hex field of slot 1 and presses Tab
- **THEN** the message "Saisissez une couleur au format #rrggbb." is shown beside slot 1

#### Scenario: The document color words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the Document colors section, of the row and of the message exists in both, with a non-empty value
