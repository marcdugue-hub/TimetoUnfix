# Spec Delta

## MODIFIED Requirements

### Requirement: The legend is named in the language of the document

The system SHALL write the header, the line of an empty legend and the names of the rows in the language of the document, which is the language of the window that shows it (see "The interface speaks French or English" in `i18n`): French when the document records French or, when it records none, when the host locale is French, and English otherwise. Switching the language SHALL relabel the legend at once and SHALL change nothing else. The unFIX terms stay in English in both languages, and the French names of the types are those of the French cards that the dictionaries already hold (see `unfix/cartes/README.md` and "unFIX terms are not translated" in `i18n`). The legend SHALL hold no text of its own: it has no text field, no text box and cannot be opened for editing, so that the names cannot go out of step with the dictionaries.

#### Scenario: A French locale gives a French legend
- **WHEN** the board is opened on a new document with a French locale and the user inserts a legend after creating a Governance Crew
- **THEN** the header reads "Légende" and the row reads "Crew gouvernance"

#### Scenario: Switching the document language relabels the legend
- **WHEN** a legend with a Strongly Aligned Base is shown in English and the user switches to French in the Properties dialog or in the View menu
- **THEN** the header reads "Légende" and the row reads "Base fortement alignée", and the legend has not moved and is still selected if it was

#### Scenario: A document that records French opens a French legend
- **WHEN** the user saves a document whose language is French, with a legend, and a fresh window whose host locale is English opens the file
- **THEN** the legend of the new window is written in French

#### Scenario: The legend cannot be opened for editing
- **WHEN** the user double clicks the legend, then selects it and presses Enter
- **THEN** no text is open for editing and the legend holds no text
