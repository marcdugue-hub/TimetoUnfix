# Spec Delta

## ADDED Requirements

### Requirement: The language of the document travels in the file

The document SHALL record the language of its interface in an optional `language` field of
`document.json`, holding one of the two codes `fr` and `en` and nothing else, written only when the
user chose a language with the language control of the toolbar (see `i18n`), so that a document
whose language was never chosen is written exactly as before this change and the format version
stays 1. The field SHALL be read back as it was written, so that opening a file gives its document,
and therefore its window, the language it records. A file without the field SHALL open with no
language and follow the locale of the host, and a value that is neither `fr` nor `en` SHALL read as
no language: the file SHALL NOT be refused, the window SHALL use the locale of the host, and the
next save SHALL write no `language` field. The field SHALL NOT change the shapes, the settings, the
assets, the groups or the history of the document, and saving SHALL stay repeatable: two saves of
the same document at the same time SHALL give the same bytes, with or without a language.

#### Scenario: The chosen language is written in the file
- **WHEN** the interface is in English, the user switches to French with the language control, saves, and reads `document.json` of the file
- **THEN** the document holds `"language": "fr"`, and no shape of the document holds a word of the interface

#### Scenario: A document that never chose a language writes no field
- **WHEN** the board is opened with a French locale, the user draws a shape, never uses the language control, saves, and reads `document.json` of the file
- **THEN** the document has no `language` field

#### Scenario: An older file opens with no language
- **WHEN** a `.ttufx` file whose `document.json` holds no `language` field is opened and saved again
- **THEN** the document opens without an error and with no language, and the new `document.json` has no `language` field

#### Scenario: A language the application does not know reads as absent
- **WHEN** a `.ttufx` file whose `document.json` holds `"language": "de"` is opened and saved again
- **THEN** no alert is shown, the document of the window records no language, and the new `document.json` has no `language` field

#### Scenario: The language survives a save and an open
- **WHEN** the user switches to French, saves, and a fresh page opens the file
- **THEN** the document of the new window records `"fr"`

#### Scenario: Saving the language is repeatable
- **WHEN** the clock is fixed and the same document, whose language is French, is saved twice
- **THEN** the two files are byte for byte identical

## MODIFIED Requirements

### Requirement: Saving is repeatable

The system SHALL produce the same bytes when the same document is saved twice at the same time,
whatever the interface language of the window that saves it — the file records the language of the
document, not the language of the window that wrote it (see "The language of the document travels in
the file") — and whatever the order of the previous gestures that led to the document. The time of a
save SHALL come from the host, and the entries of the archive SHALL carry a fixed date.

#### Scenario: Two saves at the same time are identical
- **WHEN** the clock is fixed and the user saves the same document twice
- **THEN** the two files are byte for byte identical

#### Scenario: The language does not change the file
- **WHEN** the clock is fixed and the same document, which records no language, is saved from a window whose interface is in French and from a window whose interface is in English
- **THEN** the two files are byte for byte identical
