# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages, except the four Investment Horizon stars, which are annotations and not shapes of those families and whose names carry the name of their horizon (see "The Investment Horizon stars and the Annotations group are named in both languages"); the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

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
- **THEN** the 26 palette tiles have 26 different names, and the 36 kinds have 36 different names

### Requirement: The Turf types, the palette groups and the Turf toolbar are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the names of the four Turf kinds, the name of the palette group that holds the Base and the Turf tiles, the name of the Turf tile and the names of the four type buttons of the Turf toolbar. The four Turf kinds SHALL be named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf" in English, and "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit" in French, each from a key of its own, and no two SHALL share a name in a language. The group that holds the Base and the Turf tiles SHALL be named "Base and Turf" in English and "Base et Turf" in French; the other groups keep the names of `icon-toolbar`, and the sixth group is named in "The Investment Horizon stars and the Annotations group are named in both languages". The Turf tile SHALL be named after the kind it creates, "Team of Teams Turf" and "Turf Team of Teams". The type buttons of the Turf toolbar SHALL carry the names of the four kinds in the language of the interface. Switching the language while a Turf is selected SHALL change those names at once, without a reload, and SHALL keep the Turf selected, its kind, its style and the document unchanged. The kind of a Turf is stored in the document and SHALL NOT depend on the language.

#### Scenario: The Turf types are named in both languages
- **WHEN** the Turf toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf", then "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit", in that order

#### Scenario: The Turf tile is named after its type
- **WHEN** the board is opened in English and then in French
- **THEN** the Turf tile is named "Team of Teams Turf" then "Turf Team of Teams", and its tooltip has the same name

#### Scenario: The palette groups are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the six groups are named "Base and Turf", "Forums", "Crews", "Notes", "Avatars" and "Annotations", then "Base et Turf", "Forums", "Crews", "Notes", "Avatars" and "Annotations", in that order

#### Scenario: The Turf toolbar follows the language
- **WHEN** the interface is in French and the user selects a House Turf, then switches to English
- **THEN** the four type buttons are named in French, then in English, and the Turf is still selected, still a House Turf, with the House button pressed

#### Scenario: The Turf names never repeat
- **WHEN** the Turf toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored Turf kind does not depend on the language
- **WHEN** the user chooses the House Turf in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key

## ADDED Requirements

### Requirement: The Investment Horizon stars and the Annotations group are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the Annotations palette group, the name of the Annotations tile, the accessible name and the tooltip of the star toolbar, and the names of its four type buttons. The group SHALL be named "Annotations" in both languages. The four kinds SHALL be named, each from a key of its own, "Maintenance star", "Improvement star", "Extension star" and "Disruption star" in English, and "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption" in French. The names are those of the horizons of the cards (`unfix/07-annotations-du-schema.md`, section 1; the French library writes Amélioration and the card of the third horizon Extension); no two SHALL share a name in a language. The Annotations tile SHALL be named after the kind it creates, "Maintenance star" and "Étoile Maintenance", and its tooltip SHALL have the same name. The star toolbar SHALL be named "Star type" in English and "Type d'étoile" in French, and the type buttons SHALL carry the names of the four kinds. The letter M, I, E or D drawn on a star is not an interface text: it is fixed whatever the language and SHALL NOT be translated (see `investment-stars`). Switching the language while a star is selected SHALL change those names at once, without a reload, and SHALL keep the star selected, its kind, its size, its parent and the document unchanged. The kind of a star is stored in the document as a key and SHALL NOT depend on the language.

#### Scenario: The Annotations group and tile are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the sixth palette group is named "Annotations" both times, and its tile is named "Maintenance star" then "Étoile Maintenance", with a tooltip of the same name

#### Scenario: The four star kinds are named in both languages
- **WHEN** the star toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Maintenance star", "Improvement star", "Extension star" and "Disruption star", then "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption", in that order

#### Scenario: The star toolbar follows the language
- **WHEN** the interface is in French and the user selects a Disruption star, then switches to English
- **THEN** the toolbar is named "Type d'étoile" then "Star type", the buttons are named in the new language, and the star is still selected, still a Disruption star, with the Disruption button pressed

#### Scenario: The star names never repeat
- **WHEN** the star toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored star kind does not depend on the language
- **WHEN** the user changes a star to the Extension type in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key
