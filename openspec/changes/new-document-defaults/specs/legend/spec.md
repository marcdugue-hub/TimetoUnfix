## ADDED Requirements

### Requirement: The legend is named in the language of the document, English by default

The system SHALL write the header, the line of an empty legend and the names of the rows in the language of the document, which is the language of the window that shows it (see "The interface speaks English unless the document records French" in `i18n`): French when the document records French, and English otherwise, including when it records none, whatever the locale of the host. Switching the language SHALL relabel the legend at once and SHALL change nothing else. The unFIX terms stay in English in both languages, and the French names of the types are those of the French cards that the dictionaries already hold (see `unfix/cartes/README.md` and "unFIX terms are not translated" in `i18n`). The legend SHALL hold no text of its own: it has no text field, no text box and cannot be opened for editing, so that the names cannot go out of step with the dictionaries.

#### Scenario: A French document gives a French legend
- **WHEN** the board is opened on a new document, the user chooses "Français" in the Language selector of the Properties dialog and applies it, and inserts a legend after creating a Governance Crew
- **THEN** the header reads "Légende" and the row reads "Crew gouvernance"

#### Scenario: A French locale gives an English legend
- **WHEN** the board is opened on a new document with a French locale and the user inserts a legend after creating a Governance Crew
- **THEN** the header reads "Legend" and the row reads "Governance Crew"

#### Scenario: Switching the document language relabels the legend
- **WHEN** a legend with a Strongly Aligned Base is shown in English and the user switches to French in the Properties dialog or in the View menu
- **THEN** the header reads "Légende" and the row reads "Base fortement alignée", and the legend has not moved and is still selected if it was

#### Scenario: A document that records French opens a French legend
- **WHEN** the user saves a document whose language is French, with a legend, and a fresh window whose host locale is English opens the file
- **THEN** the legend of the new window is written in French

#### Scenario: The legend cannot be opened for editing
- **WHEN** the user double clicks the legend, then selects it and presses Enter
- **THEN** no text is open for editing and the legend holds no text

## REMOVED Requirements

### Requirement: The legend is named in the language of the document
**Reason**: A document that records no language is English whatever the host locale, so the scenario of a French locale giving a French legend is replaced.
**Migration**: Read "The legend is named in the language of the document, English by default".
