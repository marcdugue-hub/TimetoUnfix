# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages; the words that qualify the type (Governance, Regional, Fully Integrated...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English.

#### Scenario: Base and Turf keep their names
- **WHEN** the interface is in French
- **THEN** the name of the Fully Integrated Base tile contains "Base" and the name of the Turf tile is "Turf"

#### Scenario: Crew keeps its name inside a translated phrase
- **WHEN** the interface is in French
- **THEN** the name of the Governance Crew tile contains the word "Crew"

#### Scenario: Forum keeps its name
- **WHEN** the interface is in French
- **THEN** the name of the Regional Forum tile contains the word "Forum"

#### Scenario: Every kind has a different name
- **WHEN** the interface is in English or in French
- **THEN** the 25 palette tiles have 25 different names

## ADDED Requirements

### Requirement: The free text is named in both languages

The system SHALL name the free text "Text" in English and "Texte" in French, in the accessible name and the tooltip of its tile, and SHALL name the family that holds the Post-it and the free text "Notes" in both languages. The free text is not an unFIX symbol, so its name carries no unFIX term and is translated like any other word of the interface. The document SHALL hold no name: a kind is the key `text`. Switching the language SHALL change the name of the tile and of the family at once, SHALL keep a free text open for editing, and SHALL NOT change its text.

#### Scenario: The Text tile follows the language
- **WHEN** the board is opened in French and then in English
- **THEN** the tile is named "Texte" and its tooltip is "Texte" in French, and both are "Text" in English

#### Scenario: The family of the free text is named Notes
- **WHEN** the board is opened in French and then in English
- **THEN** the group that holds the Post-it and the Text tiles is named "Notes" in both languages

#### Scenario: Switching the language keeps a free text open
- **WHEN** a free text holds "Plan", is open for editing, and the user switches the language
- **THEN** the free text is still open, its text is still "Plan", and the tooltip of its tile is in the new language

#### Scenario: The text of a free text is not translated
- **WHEN** a free text holds "Bonjour" and the user switches the language to English
- **THEN** the free text still holds "Bonjour"
