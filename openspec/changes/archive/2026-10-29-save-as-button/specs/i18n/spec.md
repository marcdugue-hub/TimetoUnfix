## ADDED Requirements

### Requirement: The Save As button is named in both languages

The system SHALL write the accessible name and the tooltip of the Save As button of the File group (see `icon-toolbar`) in the language of the interface: "Save As" in English and "Enregistrer sous" in French, the words of the Save As entry of the File menu of the desktop app, without its ellipsis. The name SHALL follow a change of language at once, without a reload, like the names of the other buttons of the top bar. The two dictionaries SHALL hold the same key for it, so that no key is left without a French or an English text.

#### Scenario: The Save As button is named in French
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Save As button is "Enregistrer sous"

#### Scenario: The Save As button is named in English
- **WHEN** the board is opened on a new document with an English locale
- **THEN** the accessible name of the Save As button is "Save As"

#### Scenario: Switching changes the name of the Save As button at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the accessible name and the tooltip of the Save As button change to "Enregistrer sous" without a reload
