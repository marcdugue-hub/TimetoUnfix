# Spec Delta

## ADDED Requirements

### Requirement: The avatar controls and the face names are translated

The system SHALL show the names and tooltips of the avatar toolbar (Face, Role, Name, Delete), the name of the avatar tile and of its family, and the name of each of the 125 faces of the grid, in French or in English following the language of the interface, with the same rules as the rest of the interface. Switching the language while an avatar is selected or its grid is open SHALL change those names at once, and SHALL keep the avatar selected, the grid open and the document unchanged. The face name stored in the document ("grinning-face") is an identifier and SHALL NOT change with the language. The name that the user writes under an avatar is content and SHALL NOT be translated.

#### Scenario: The toolbar follows the language
- **WHEN** the interface is in French and the user selects an avatar
- **THEN** the buttons of the avatar toolbar are named in French, and in English after the user switches to English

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
