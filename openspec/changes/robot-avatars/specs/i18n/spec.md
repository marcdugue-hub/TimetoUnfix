# Spec Delta

## MODIFIED Requirements

### Requirement: The avatar controls and the face names are translated

The system SHALL show the names and tooltips of the avatar toolbar (Face, Role, Name, Delete), the names of the four avatar tiles and of their family, the names of the People and AI tabs of the grid, and the name of each of the faces of the grid (the 124 smileys of the People tab, the 12 robots and the Fluent robot of the AI tab), in French or in English following the language of the interface, with the same rules as the rest of the interface. Switching the language while an avatar is selected or its grid is open SHALL change those names at once, and SHALL keep the avatar selected, the grid open and the document unchanged. The face name stored in the document ("grinning-face") is an identifier and SHALL NOT change with the language. The name that the user writes under an avatar is content and SHALL NOT be translated.

#### Scenario: The toolbar follows the language
- **WHEN** the interface is in French and the user selects an avatar
- **THEN** the buttons of the avatar toolbar are named in French, and in English after the user switches to English

#### Scenario: The four avatar tiles are named in both languages
- **WHEN** the board is opened in French and then in English
- **THEN** the four avatar tiles are named "Avatar", "Avatar légèrement souriant", "Avatar robot" and "Avatar Lead", then "Avatar", "Slightly smiling avatar", "Robot avatar" and "Lead avatar", and no two share a name

#### Scenario: The face names follow the language
- **WHEN** the user opens the grid of faces in English, then switches to French
- **THEN** the face buttons are named in French, and the grid is still open

#### Scenario: Every face has a name in both languages
- **WHEN** the grid of faces is open in French and then in English
- **THEN** none of the face buttons of the People tab (124) and of the AI tab (13) has an empty name, and no two face buttons of the whole grid have the same name in a language

#### Scenario: The stored face does not depend on the language
- **WHEN** the user chooses the face "alien" in French and the same face in English, in two documents, and reads each `document.json`
- **THEN** both avatars hold the same face identifier

#### Scenario: A written name is not translated
- **WHEN** an avatar has the name "Alice" and the user switches the language to English
- **THEN** the avatar still holds "Alice"

#### Scenario: The tabs follow the language
- **WHEN** the user opens the face palette in English, then switches to French
- **THEN** the two tabs are named "People" and "AI", then "Humain" and "IA", and the palette is still open on the same tab

#### Scenario: The robot faces follow the language
- **WHEN** the user opens the AI tab in English, then switches to French
- **THEN** the 13 face buttons are named in French, and the palette is still open
