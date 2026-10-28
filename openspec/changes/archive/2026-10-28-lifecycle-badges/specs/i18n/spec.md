# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages, except the four Investment Horizon stars and the lifecycle badge, which are annotations and not shapes of those families and whose names carry the name of their horizon or of their stage (see "The Investment Horizon stars and the Annotations group are named in both languages" and "The lifecycle badge and its stages are named in both languages"); the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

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
- **THEN** the 27 palette tiles have 27 different names, and the 37 kinds have 37 different names

## ADDED Requirements

### Requirement: The lifecycle badge and its stages are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the badge tile, the accessible name and the tooltip of the badge toolbar, the names of its buttons, and the name of a badge on the board. The kind SHALL be named "Lifecycle badge" in English and "Badge de cycle de vie" in French, from a key of its own, and its tile and its tooltip SHALL carry that name. The ten stages SHALL be named by the cards, in English Initiation, Expedition, Formation, Validation, Stabilization, Acceleration, Crystallization, Expansion, Conservation and Termination (section 2 of `unfix/07-annotations-du-schema.md`), and in French Initiation, Exploration, Constitution, Validation, Stabilisation, Accélération, Cristallisation, Expansion, Conservation and Fin de vie (the French library, `unfix/11-complements-librairie-patterns-fr.md`), each from a key of its own. The name of a badge, which is its tooltip and its accessible name on the board, SHALL be "Lifecycle stage N: <name>" in English and "Étape du cycle de vie N : <nom>" in French for a number from 1 to 10, with N the number and the name of the stage, and "Stage N" in English and "Étape N" in French above 10. The badge toolbar SHALL be named "Lifecycle stage" in English and "Étape du cycle de vie" in French; its minus button SHALL be named "Previous stage" and "Étape précédente", its plus button "Next stage" and "Étape suivante", and its number field "Stage number" and "Numéro d'étape". The stage names, the tooltip and the accessible names are interface texts: the document stores the number only and SHALL NOT depend on the language. Switching the language while a badge is selected SHALL change those names at once, without a reload, and SHALL keep the badge selected, its number, its size, its parent and the document unchanged.

#### Scenario: The badge tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the second tile of the Annotations group is named "Lifecycle badge" then "Badge de cycle de vie", with a tooltip of the same name

#### Scenario: The ten stages are named in both languages
- **WHEN** the user selects a badge of each number from 1 to 10, in English and then in French
- **THEN** the name of each badge is "Lifecycle stage N: <name>" with the ten English names above, then "Étape du cycle de vie N : <nom>" with the ten French names above

#### Scenario: A number above 10 is named by its number
- **WHEN** the user selects a badge of the number 12, in English and then in French
- **THEN** its name is "Stage 12" then "Étape 12"

#### Scenario: The badge toolbar is named in both languages
- **WHEN** the badge toolbar is shown in English and then in French
- **THEN** the toolbar, its minus button, its plus button and its number field are named "Lifecycle stage", "Previous stage", "Next stage" and "Stage number", then "Étape du cycle de vie", "Étape précédente", "Étape suivante" and "Numéro d'étape"

#### Scenario: The stage names never repeat
- **WHEN** the ten stage names are read in French and then in English
- **THEN** none is empty and no two of them are the same in the same language

#### Scenario: The badge follows the language
- **WHEN** the interface is in French and the user selects a badge of the number 3, then switches to English
- **THEN** the name of the badge becomes "Lifecycle stage 3: Formation", the badge is still selected and still holds the number 3

#### Scenario: The stored number does not depend on the language
- **WHEN** the user sets a badge to 5 in French in one document and in English in another, and reads each `document.json`
- **THEN** both badges hold the same number
