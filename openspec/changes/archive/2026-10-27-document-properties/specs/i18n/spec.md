# Spec Delta

## ADDED Requirements

### Requirement: The Properties command and its dialog are translated

The system SHALL show every word of the Properties command and of its dialog in French or in English,
following the language of the interface and with the same rules as the rest of the interface: no
name that falls back to a key, no empty label, and a switch of language that needs no reload. The
Properties button SHALL be named "Properties" in English and "Propriétés" in French, in its
accessible name and in its tooltip; the dialog SHALL be named the same way. The three fields SHALL
be named "Title", "Author" and "Description" in English and "Titre", "Auteur" and "Description" in
French, each from a key of its own; the two buttons of the dialog SHALL be named "Apply" and "Cancel"
in English and "Appliquer" and "Annuler" in French. The toolbar of the Description SHALL carry the
names of the text toolbar of `rich-text` in the language of the interface. The dialog is modal, so
the language is switched with the dialog closed: the dialog SHALL then open in the new language, and
the dialog of each window follows the language of that window. The title, the author and the
description are content: they SHALL NOT be translated.

#### Scenario: The Properties dialog follows the language

- **WHEN** the interface is in French, the user opens the Properties dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Propriétés" and its fields "Titre", "Auteur" and "Description" with the buttons "Appliquer" and "Annuler", then it is named "Properties" with "Title", "Author", "Description", "Apply" and "Cancel"

#### Scenario: The Properties button is named in both languages

- **WHEN** the interface is in French and the user switches to English
- **THEN** the Properties button of the File group is named "Propriétés" then "Properties", and its tooltip carries the same name in the language of the interface

#### Scenario: The description toolbar follows the language

- **WHEN** the Properties dialog is open in French and then in English
- **THEN** the buttons of the Description toolbar are named in French, then in English, and no button of it has an empty name

#### Scenario: A property is not translated

- **WHEN** the document holds the title "Réunion", the author "Alice" and the description "Bonjour", the interface is switched to English and the dialog is opened
- **THEN** the three fields still hold "Réunion", "Alice" and "Bonjour"
