# Spec Delta

## MODIFIED Requirements

### Requirement: The free shapes and the Shapes group are named in both languages

The system SHALL name the free shapes of `shapes`, in the accessible name and the tooltip of their tiles and as the accessible name and the tooltip of the shape on the board, in the language of the interface: "Oval", "Rectangle", "Diamond", "Triangle", "Start" and "Subprocess" in English, and "Ovale", "Rectangle", "Losange", "Triangle", "Début" and "Sous-processus" in French, each from a key of its own, so that no two kinds share a key and no name falls back to a key. It SHALL name the palette group that holds their tiles "Shapes" in English and "Formes" in French. The free shapes are not unFIX symbols, so their names carry no unFIX term. Switching the language SHALL rename the tiles, the group and the shapes at once and SHALL change nothing in the document: the kind of a free shape is stored as its key, whatever the language. The names are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Shapes tiles are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the six tiles of the Shapes group are named "Oval", "Rectangle", "Diamond", "Triangle", "Start" and "Subprocess", then "Ovale", "Rectangle", "Losange", "Triangle", "Début" and "Sous-processus", each with a tooltip of the same name

#### Scenario: The Shapes group is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the last group of the palette is named "Shapes" then "Formes"

#### Scenario: A free shape on the board is named in the language
- **WHEN** a document holds a diamond and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the diamond are "Diamond" then "Losange"

#### Scenario: The stored kind of a free shape does not depend on the language
- **WHEN** the user draws a diamond in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the kind `shapeDiamond` and no name
