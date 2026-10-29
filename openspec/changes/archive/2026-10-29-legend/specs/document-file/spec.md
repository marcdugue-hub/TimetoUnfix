# Spec Delta

## ADDED Requirements

### Requirement: The legend travels in the file

The system SHALL write the legend in `document.json` like any other shape, with the key of its kind (`legend`), its position, its size and its place in the paint order, and SHALL read it back so that the legend is the same. The key is a defined kind: a file that holds a legend SHALL open with no alert. The rows of the legend are derived from the other shapes and from the language of the document, so the document and the file SHALL hold no row, no name, no text, no count and no miniature for the legend (see "The document holds no interface text" in `i18n`): the legend SHALL be written with no `text` field, no avatar field, no `number` field, no fill and no parent, and no field SHALL be added to the document or to the file for it. The format version SHALL stay 1. A document written before this change, which holds no legend, SHALL be written and read exactly as before. When a file is opened, the legend SHALL show the rows of the document that the file holds, in the language that the file records or, when it records none, in the language of the host, and its size SHALL be the size that those rows give (see "The legend is a free shape of automatic size" in `legend`), whatever size the file wrote, so that a file edited by hand or written when the legend had other rows never shows a legend that does not fit its rows. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes. A file that holds more than one legend SHALL open with no alert and keep every one of them, each showing the same rows; the Legend button then selects the first of them in the paint order.

#### Scenario: A legend survives a save and an open
- **WHEN** the user creates a Governance Crew and a Market Forum, inserts a legend, moves it 120 pixels to the right, saves and opens the file
- **THEN** the new window shows one legend at the same place, with the same size, and the rows "Governance Crew" and "Market Forum"

#### Scenario: A legend writes only its kind
- **WHEN** the user saves a document with a Governance Crew and a legend and reads `document.json`
- **THEN** the legend holds the kind key `legend`, its position and its size, and no `text`, `number`, avatar, fill, parent or row field, no name of a row appears anywhere in the file, and the manifest has the format version 1

#### Scenario: A document without a legend is unchanged
- **WHEN** a document with a Base and a Crew bar and no legend is saved
- **THEN** no shape of `document.json` has the kind `legend`, and the file holds no field it did not hold before this change

#### Scenario: The size comes from the rows when the file is opened
- **WHEN** the user opens a file written by hand with a Governance Crew and a legend 500 wide and 900 high
- **THEN** the legend is 300 wide and 84 high, its top left corner is where the file put it, and it holds one row

#### Scenario: The rows are drawn in the language of the file
- **WHEN** the user saves a document whose language is French, with a Governance Crew and a legend, and a fresh window whose host locale is English opens the file
- **THEN** the header of the legend reads "Légende" and its row reads "Crew gouvernance"

#### Scenario: Saving a legend is repeatable
- **WHEN** the clock is fixed and a document with a legend is saved twice
- **THEN** the two files are byte for byte identical

#### Scenario: The same file gives the same document in both languages
- **WHEN** the same document with a legend is saved from a window in English and from a window in French
- **THEN** the two `document.json` are identical, apart from the language the document records

#### Scenario: A file with two legends opens
- **WHEN** the user opens a file written by hand whose document holds two legends
- **THEN** the file opens with no alert and both legends are drawn with the same rows
