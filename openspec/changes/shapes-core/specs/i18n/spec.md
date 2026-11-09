## MODIFIED Requirements

### Requirement: The Turf types, the palette groups and the Turf toolbar are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the names of the four Turf kinds, the name of the palette group that holds the Base and the Turf tiles, the name of the Turf tile and the names of the four type buttons of the Turf toolbar. The four Turf kinds SHALL be named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf" in English, and "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit" in French, each from a key of its own, and no two SHALL share a name in a language. The group that holds the Base and the Turf tiles SHALL be named "Base and Turf" in English and "Base et Turf" in French; the other groups keep the names of `icon-toolbar`, the fifth group is named in "The Investment Horizon stars and the Annotations group are named in both languages" and the seventh in "The free shapes and the Shapes group are named in both languages". The Turf tile SHALL be named after the kind it creates, "Team of Teams Turf" and "Turf Team of Teams". The type buttons of the Turf toolbar SHALL carry the names of the four kinds in the language of the interface. Switching the language while a Turf is selected SHALL change those names at once, without a reload, and SHALL keep the Turf selected, its kind, its style and the document unchanged. The kind of a Turf is stored in the document and SHALL NOT depend on the language.

#### Scenario: The Turf types are named in both languages
- **WHEN** the Turf toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Team of Teams Turf", "House Turf", "Product Area Turf" and "Business Unit Turf", then "Turf Team of Teams", "Turf House", "Turf Product Area" and "Turf Business Unit", in that order

#### Scenario: The Turf tile is named after its type
- **WHEN** the board is opened in English and then in French
- **THEN** the Turf tile is named "Team of Teams Turf" then "Turf Team of Teams", and its tooltip has the same name

#### Scenario: The palette groups are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the seven groups are named "Base and Turf", "Crews", "Forums", "Avatars", "Annotations", "Facilitation tools" and "Shapes", then "Base et Turf", "Crews", "Forums", "Avatars", "Annotations", "Outils de facilitation" and "Formes", in that order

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

### Requirement: The free shapes and the Shapes group are named in both languages

The system SHALL name the four free shapes of `shapes`, in the accessible name and the tooltip of their tiles and as the accessible name and the tooltip of the shape on the board, in the language of the interface: "Oval", "Rectangle", "Diamond" and "Triangle" in English, and "Ovale", "Rectangle", "Losange" and "Triangle" in French, each from a key of its own, so that no two kinds share a key and no name falls back to a key. It SHALL name the palette group that holds their tiles "Shapes" in English and "Formes" in French. The free shapes are not unFIX symbols, so their names carry no unFIX term. Switching the language SHALL rename the tiles, the group and the shapes at once and SHALL change nothing in the document: the kind of a free shape is stored as its key, whatever the language. The names are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Shapes tiles are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the four tiles of the Shapes group are named "Oval", "Rectangle", "Diamond" and "Triangle", then "Ovale", "Rectangle", "Losange" and "Triangle", each with a tooltip of the same name

#### Scenario: The Shapes group is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the last group of the palette is named "Shapes" then "Formes"

#### Scenario: A free shape on the board is named in the language
- **WHEN** a document holds a diamond and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the diamond are "Diamond" then "Losange"

#### Scenario: The stored kind of a free shape does not depend on the language
- **WHEN** the user draws a diamond in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the kind `shapeDiamond` and no name
