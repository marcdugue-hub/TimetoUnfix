# Spec Delta

## ADDED Requirements

### Requirement: The properties of the document travel in the file

The manifest SHALL record the author and the title that the Properties dialog gives the document
(see `document-properties`) in the fields that already exist, and the document SHALL record the
description in an optional `description` field of `document.json`, written only when the document
holds one, so that a document without a description is written exactly as before this change and the
format version stays 1. The description SHALL be written character for character, as a string of the
format of `rich-text`, with no font size and no rendered formatting. The description SHALL also be
copied into `README.md` of the archive, under a heading that names it, as the plain text of that
string; `README.md` SHALL stay for people only and the application SHALL never read it back. Opening
a file SHALL give the three properties back as they were written, and saving it again without a
gesture on the dialog SHALL write them again unchanged. A file whose manifest names no author or no
title and whose document holds no description SHALL open with the three properties absent, and saving
it again SHALL add none of them: the application never invents them. Saving SHALL stay repeatable:
two saves of the same document at the same time SHALL give the same bytes, with or without the
properties.

#### Scenario: The title and the author reach the manifest

- **WHEN** the user sets the Title to "Plan 2027" and the Author to "Alice" in the Properties dialog, presses Apply, saves, and reads `manifest.json` of the file
- **THEN** the manifest holds the title "Plan 2027" and the author "Alice"

#### Scenario: The description travels in document.json

- **WHEN** the user writes "La revue de **mars**" in the Description, presses Apply, saves, and reads `document.json` of the file
- **THEN** the document holds the description `La revue de **mars**`, and no shape of the document holds that text

#### Scenario: A document without a description writes no field

- **WHEN** the user creates a shape, opens the Properties dialog, presses Apply without typing, saves, and reads `document.json` and `manifest.json` of the file
- **THEN** the document has no `description` field, and the manifest names neither an author nor a title

#### Scenario: The description is copied into the README

- **WHEN** the user writes "La revue de mars" in the Description, presses Apply, saves, and reads `README.md` of the file
- **THEN** the README holds the text "La revue de mars" under a heading that names the description

#### Scenario: The properties survive a save and an open

- **WHEN** the user sets a title, an author and a description, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows the same three values, in the language and the formatting they had

#### Scenario: A file without properties opens without them

- **WHEN** a `.ttufx` file whose manifest names no author and no title and whose document holds no description is opened and saved again
- **THEN** the new manifest names neither an author nor a title, and the new `document.json` has no `description` field

#### Scenario: Saving the properties is repeatable

- **WHEN** the clock is fixed and a document with a title, an author and a description is saved twice
- **THEN** the two files are byte for byte identical
