# Spec Delta

## MODIFIED Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages; the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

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
- **THEN** the 25 palette tiles have 25 different names, and the 32 kinds have 32 different names

### Requirement: The avatar controls and the face names are translated

The system SHALL show the names and tooltips of the avatar toolbar (Face, Role, Name, Delete), the names of the four avatar tiles and of their family, and the name of each of the 125 faces of the grid, in French or in English following the language of the interface, with the same rules as the rest of the interface. Switching the language while an avatar is selected or its grid is open SHALL change those names at once, and SHALL keep the avatar selected, the grid open and the document unchanged. The face name stored in the document ("grinning-face") is an identifier and SHALL NOT change with the language. The name that the user writes under an avatar is content and SHALL NOT be translated.

#### Scenario: The toolbar follows the language
- **WHEN** the interface is in French and the user selects an avatar
- **THEN** the buttons of the avatar toolbar are named in French, and in English after the user switches to English

#### Scenario: The four avatar tiles are named in both languages
- **WHEN** the board is opened in French and then in English
- **THEN** the four avatar tiles are named "Avatar", "Avatar légèrement souriant", "Avatar souriant" and "Avatar Lead", then "Avatar", "Slightly smiling avatar", "Smiling avatar" and "Lead avatar", and no two share a name

#### Scenario: The face names follow the language
- **WHEN** the user opens the grid of faces in English, then switches to French
- **THEN** the face buttons are named in French, and the grid is still open

#### Scenario: Every face has a name in both languages
- **WHEN** the grid of faces is open in French and then in English
- **THEN** none of the 125 face buttons has an empty name, and no two face buttons of the grid have the same name

#### Scenario: The stored face does not depend on the language
- **WHEN** the user chooses the face "alien" in French and the same face in English, in two documents, and reads each `document.json`
- **THEN** both avatars hold the same face identifier

#### Scenario: A written name is not translated
- **WHEN** an avatar has the name "Alice" and the user switches the language to English
- **THEN** the avatar still holds "Alice"

### Requirement: The Base toolbar names are translated

The system SHALL show the accessible name and the tooltip of the Base toolbar, the names of its four type buttons, the names of its seven fill buttons and the name of its icon color button in French or in English, following the language of the interface, with the same rules as the rest of the interface: no visible word on a button, and a name that never falls back to a key. Each type button SHALL be named after the Base type it sets, with the name of that kind; the three Base kinds that the palette does not show SHALL have their name in both languages like the one it shows. "No fill", "White" and the five greys SHALL each have a name of their own in both languages, and no two of the seven SHALL share a name. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in French, like the one of the shape toolbar (see "The shape toolbar and the disc colors are named in both languages"). A fill is a color stored in the document and SHALL NOT depend on the language. Switching the language while a Base is selected SHALL change those names at once, without a reload, and SHALL keep the Base selected, its type, its fill, its disc color, the pressed buttons of the toolbar and the document unchanged.

#### Scenario: The Base toolbar follows the language
- **WHEN** the interface is in French and the user selects a Strongly Aligned Base, then switches to English
- **THEN** the buttons of the toolbar are named in French, then in English, and the Base is still selected with the same type, fill and disc color

#### Scenario: The type buttons are named after their type
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its four type buttons carry, in each language, the four names of the Base kinds, with no two alike

#### Scenario: Every fill button has a name in both languages
- **WHEN** the Base toolbar is shown in French and in English
- **THEN** none of its seven fill buttons has an empty name, and no two of them share a name

#### Scenario: White is named in both languages
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** the button of the white fill is named "White" and "Blanc"

#### Scenario: The icon color button is named in both languages
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its icon color button is named "Icon color" and "Couleur de l'icône"

#### Scenario: The stored fill does not depend on the language
- **WHEN** the user chooses the middle grey in French in one document and in English in another
- **THEN** both documents hold the same fill value

## ADDED Requirements

### Requirement: The Turf types, the palette groups and the Turf toolbar are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the names of the four Turf kinds, the name of the palette group that holds the Base and the Turf tiles, the name of the Turf tile and the names of the four type buttons of the Turf toolbar. The four Turf kinds SHALL be named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf" in English, and "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit" in French, each from a key of its own, and no two SHALL share a name in a language. The group that holds the Base and the Turf tiles SHALL be named "Base and Turf" in English and "Base et Turf" in French; the other groups keep the names of `icon-toolbar`. The Turf tile SHALL be named after the kind it creates, "Team of Teams Turf" and "Turf Team of Teams". The type buttons of the Turf toolbar SHALL carry the names of the four kinds in the language of the interface. Switching the language while a Turf is selected SHALL change those names at once, without a reload, and SHALL keep the Turf selected, its kind, its style and the document unchanged. The kind of a Turf is stored in the document and SHALL NOT depend on the language.

#### Scenario: The Turf types are named in both languages
- **WHEN** the Turf toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf", then "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit", in that order

#### Scenario: The Turf tile is named after its type
- **WHEN** the board is opened in English and then in French
- **THEN** the Turf tile is named "Team of Teams Turf" then "Turf Team of Teams", and its tooltip has the same name

#### Scenario: The palette groups are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the five groups are named "Base and Turf", "Forums", "Crews", "Notes" and "Avatars", then "Base et Turf", "Forums", "Crews", "Notes" and "Avatars", in that order

#### Scenario: The Turf toolbar follows the language
- **WHEN** the interface is in French and the user selects a House Turf, then switches to English
- **THEN** the four type buttons are named in French, then in English, and the Turf is still selected, still a House Turf, with the House button pressed

#### Scenario: The Turf names never repeat
- **WHEN** the Turf toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored Turf kind does not depend on the language
- **WHEN** the user chooses the House Turf in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key
