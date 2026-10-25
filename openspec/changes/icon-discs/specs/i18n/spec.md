# Spec Delta

## ADDED Requirements

### Requirement: The shape toolbar and the disc colors are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the accessible name and the tooltip of the shape toolbar, the name of its icon color button, the name of the grid of disc colors and the name of each of the twelve swatches. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in French. The twelve swatches SHALL be named, in the order of `shape-toolbar`, "White", "Light grey", "Grey", "Black", "Brick", "Ochre", "Olive", "Forest", "Teal", "Steel", "Indigo" and "Plum" in English, and "Blanc", "Gris clair", "Gris", "Noir", "Brique", "Ocre", "Olive", "Forêt", "Sarcelle", "Acier", "Indigo" and "Prune" in French, each from a key of its own, and no two of the twelve SHALL share a name in a language. Switching the language while a shape is selected and the grid of disc colors is open SHALL change those names at once, without a reload, and SHALL keep the shape selected, the grid open and the document unchanged. A disc color is a color stored in the document and SHALL NOT depend on the language.

#### Scenario: The icon color button follows the language
- **WHEN** the interface is in French and the user selects a Crew bar, then switches to English
- **THEN** the icon color button is named "Couleur de l'icône" then "Icon color", and the Crew bar is still selected

#### Scenario: The swatches are named in both languages
- **WHEN** the grid of disc colors is open in English and then in French
- **THEN** its twelve swatches are named "White", "Light grey", "Grey", "Black", "Brick", "Ochre", "Olive", "Forest", "Teal", "Steel", "Indigo" and "Plum", then "Blanc", "Gris clair", "Gris", "Noir", "Brique", "Ocre", "Olive", "Forêt", "Sarcelle", "Acier", "Indigo" and "Prune", in that order

#### Scenario: The twelve swatch names are different
- **WHEN** the grid of disc colors is open in French and then in English
- **THEN** none of the twelve swatches has an empty name, and no two of them share a name in the same language

#### Scenario: Switching the language keeps the palette open
- **WHEN** a Turf is selected, the grid of disc colors is open, and the user switches the language
- **THEN** the Turf is still selected, the grid is still open, its swatches are named in the new language, and the disc color is unchanged

#### Scenario: The stored disc color does not depend on the language
- **WHEN** the user chooses the Plum swatch in French in one document and in English in another
- **THEN** both documents hold the same disc color `#7a487c`

## MODIFIED Requirements

### Requirement: The Base toolbar names are translated

The system SHALL show the accessible name and the tooltip of the Base toolbar, the names of its four type buttons, the names of its seven fill buttons and the name of its icon color button in French or in English, following the language of the interface, with the same rules as the rest of the interface: no visible word on a button, and a name that never falls back to a key. Each type button SHALL be named after the Base type it sets, with the name that the palette gives that kind. "No fill", "White" and the five greys SHALL each have a name of their own in both languages, and no two of the seven SHALL share a name. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in French, like the one of the shape toolbar (see "The shape toolbar and the disc colors are named in both languages"). A fill is a color stored in the document and SHALL NOT depend on the language. Switching the language while a Base is selected SHALL change those names at once, without a reload, and SHALL keep the Base selected, its type, its fill, its disc color, the pressed buttons of the toolbar and the document unchanged.

#### Scenario: The Base toolbar follows the language
- **WHEN** the interface is in French and the user selects a Strongly Aligned Base, then switches to English
- **THEN** the buttons of the toolbar are named in French, then in English, and the Base is still selected with the same type, fill and disc color

#### Scenario: The type buttons are named after their type
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its four type buttons carry, in each language, the four names of the Base kinds of the palette, with no two alike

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
