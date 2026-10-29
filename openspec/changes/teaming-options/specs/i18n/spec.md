# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages, except the four Investment Horizon stars, the lifecycle badge and the four teaming options, which are annotations and not shapes of those families and whose names carry the name of their horizon, of their stage or of their option (see "The Investment Horizon stars and the Annotations group are named in both languages", "The lifecycle badge and its stages are named in both languages" and "The teaming options are named in both languages"); the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

#### Scenario: Base and Turf keep their names
- **WHEN** the interface is in French
- **THEN** the name of the Strongly Aligned Base tile contains "Base", and the name of the Turf tile contains "Turf"

#### Scenario: Crew keeps its name inside a translated phrase
- **WHEN** the interface is in French
- **THEN** the name of the Governance Crew tile contains the word "Crew"

#### Scenario: Forum keeps its name
- **WHEN** the interface is in French
- **THEN** the name of the Regional Forum tile contains the word "Forum"

#### Scenario: The Turf type names keep the term
- **WHEN** the interface is in French and then in English
- **THEN** each of the four Turf type names contains the word "Turf", and the type words Team of Teams, House, Product Area and Business Unit are kept in English

#### Scenario: Every kind has a different name
- **WHEN** the interface is in English or in French
- **THEN** the 28 palette tiles have 28 different names, and the 41 kinds have 41 different names

## ADDED Requirements

### Requirement: The teaming options are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the Steady Team tile, the accessible name and the tooltip of the team toolbar, the names of its four type buttons, and the name of a team stamp on the board. The four kinds SHALL be named, each from a key of its own, "Steady Team", "Dynamic Team", "Mission Team" and "Liquid Team" in English, the titles of the cards 111 to 114 (`unfix/cartes/README.md`, section Teaming Options), and "Équipe stable", "Équipe dynamique", "Équipe à mission" and "Équipe fluide" in French, built from the French titles of the cards (Stable, Dynamique, À mission, Fluide) with the noun that the English titles carry so that a tooltip says what the stamp is; no two SHALL share a name in a language. The Steady Team tile SHALL be named after the kind it creates and its tooltip SHALL have the same name. The name of a stamp on the board, which is its tooltip and its accessible name, SHALL be the name of its kind. The team toolbar SHALL be named "Teaming option" in English and "Composition d'équipe" in French, the header of the cards and the name of the French set, and its type buttons SHALL carry the names of the four kinds. The drawing of a stamp has no text. Switching the language while a stamp is selected SHALL change those names at once, without a reload, and SHALL keep the stamp selected, its kind, its size, its parent and the document unchanged. The kind of a stamp is stored in the document as a key and SHALL NOT depend on the language.

#### Scenario: The Steady Team tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the third tile of the Annotations group is named "Steady Team" then "Équipe stable", with a tooltip of the same name

#### Scenario: The four team kinds are named in both languages
- **WHEN** the team toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Steady Team", "Dynamic Team", "Mission Team" and "Liquid Team", then "Équipe stable", "Équipe dynamique", "Équipe à mission" and "Équipe fluide", in that order

#### Scenario: The team toolbar follows the language
- **WHEN** the interface is in French and the user selects a Liquid Team, then switches to English
- **THEN** the toolbar is named "Composition d'équipe" then "Teaming option", the buttons are named in the new language, and the stamp is still selected, still a Liquid Team, with the Liquid button pressed

#### Scenario: The team names never repeat
- **WHEN** the team toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: A team stamp is named on the board
- **WHEN** a document holds a Mission Team and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the stamp are "Mission Team" then "Équipe à mission"

#### Scenario: The stored team kind does not depend on the language
- **WHEN** the user changes a stamp to the Dynamic type in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key
