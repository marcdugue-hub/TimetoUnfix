## MODIFIED Requirements

### Requirement: The Base toolbar names are translated

The system SHALL show the accessible name and the tooltip of the Base toolbar, the names of its four type buttons, the accessible name and the tooltip of its fill button, the names of the seven fill swatches of its fill palette and the name of its icon color button in French or in English, following the language of the interface, with the same rules as the rest of the interface: no visible word on a button, and a name that never falls back to a key. Each type button SHALL be named after the Base type it sets, with the name of that kind; the three Base kinds that the palette does not show SHALL have their name in both languages like the one it shows. The fill button SHALL be named "Fill" in English and "Remplissage" in French. "No fill", "White" and the five greys SHALL each have a name of their own in both languages, and no two of the seven swatches SHALL share a name. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in French, like the one of the shape toolbar (see "The shape toolbar and the palette colors are named in both languages"). A fill is a color stored in the document and SHALL NOT depend on the language. Switching the language while a Base is selected SHALL change those names at once, without a reload, and SHALL keep the Base selected, its type, its fill, its disc color, the pressed buttons of the toolbar and the document unchanged, and SHALL keep a palette that is open.

#### Scenario: The Base toolbar follows the language
- **WHEN** the interface is in French and the user selects a Strongly Aligned Base, then switches to English
- **THEN** the buttons of the toolbar are named in French, then in English, and the Base is still selected with the same type, fill and disc color

#### Scenario: The type buttons are named after their type
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its four type buttons carry, in each language, the four names of the Base kinds, with no two alike

#### Scenario: Every fill button has a name in both languages
- **WHEN** the Base toolbar is shown in French and in English and the fill palette is opened
- **THEN** none of its seven fill swatches has an empty name, and no two of them share a name

#### Scenario: White is named in both languages
- **WHEN** the Base toolbar is shown in English and in French and the fill palette is opened
- **THEN** the button of the white fill is named "White" and "Blanc"

#### Scenario: The icon color button is named in both languages
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its icon color button is named "Icon color" and "Couleur de l'icône"

#### Scenario: The stored fill does not depend on the language
- **WHEN** the user chooses the middle grey in French in one document and in English in another
- **THEN** both documents hold the same fill value

## ADDED Requirements

### Requirement: The shape toolbar and the palette colors are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the accessible name and the tooltip of the shape toolbar, the name of its icon color button, the name of the grid of disc colors and the name of each swatch of the shared color palette of `shape-toolbar`. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in French. The fifteen swatches SHALL be named, in the order of `shape-toolbar`, "Black", "Grey", "White", "Red", "Orange", "Ochre", "Olive", "Green", "Emerald", "Turquoise", "Blue", "Indigo", "Violet", "Magenta" and "Pink" in English, and "Noir", "Gris", "Blanc", "Rouge", "Orange", "Ocre", "Olive", "Vert", "Émeraude", "Turquoise", "Bleu", "Indigo", "Violet", "Magenta" and "Rose" in French. The twelve light tones SHALL be named after their hue, in the order of the table: "Light red", "Light orange", "Light ochre", "Light olive", "Light green", "Light emerald", "Light turquoise", "Light blue", "Light indigo", "Light violet", "Light magenta" and "Light pink" in English, and "Rouge clair", "Orange clair", "Ocre clair", "Olive clair", "Vert clair", "Émeraude clair", "Turquoise clair", "Bleu clair", "Indigo clair", "Violet clair", "Magenta clair" and "Rose clair" in French. Each of the twenty-seven names SHALL come from a key of its own in both dictionaries, and no two of the twenty-seven SHALL share a name in a language. Switching the language while a shape is selected and the grid of disc colors is open SHALL change those names at once, without a reload, and SHALL keep the shape selected, the grid open and the document unchanged. A disc color is a color stored in the document and SHALL NOT depend on the language.

#### Scenario: The icon color button follows the language
- **WHEN** the interface is in French and the user selects a Crew bar, then switches to English
- **THEN** the icon color button is named "Couleur de l'icône" then "Icon color", and the Crew bar is still selected

#### Scenario: The swatches are named in both languages
- **WHEN** the grid of disc colors is open in English and then in French
- **THEN** its fifteen swatches are named "Black", "Grey", "White", "Red", "Orange", "Ochre", "Olive", "Green", "Emerald", "Turquoise", "Blue", "Indigo", "Violet", "Magenta" and "Pink", then "Noir", "Gris", "Blanc", "Rouge", "Orange", "Ocre", "Olive", "Vert", "Émeraude", "Turquoise", "Bleu", "Indigo", "Violet", "Magenta" and "Rose", in that order

#### Scenario: The fifteen swatch names are different
- **WHEN** the grid of disc colors is open in French and then in English
- **THEN** none of the fifteen swatches has an empty name, and no two of them share a name in the same language

#### Scenario: The light tones are named in both languages
- **WHEN** the unit tests render the shared color palette open and asking for a fill, in English and then in French
- **THEN** its twelve light swatches are named "Light red" to "Light pink", then "Rouge clair" to "Rose clair", in the order of the table, and no two of the twenty-seven swatches share a name in the same language

#### Scenario: Switching the language keeps the palette open
- **WHEN** a Turf is selected, the grid of disc colors is open, and the user switches the language
- **THEN** the Turf is still selected, the grid is still open, its swatches are named in the new language, and the disc color is unchanged

#### Scenario: The stored disc color does not depend on the language
- **WHEN** the user chooses the Violet swatch in French in one document and in English in another
- **THEN** both documents hold the same disc color `#6c3faf`

## REMOVED Requirements

### Requirement: The shape toolbar and the disc colors are named in both languages

**Reason**: Replaced by "The shape toolbar and the palette colors are named in both languages": the twelve swatch names give way to the fifteen names of the shared palette and the twelve names of its light tones (issue #138), so a scenario name changes.

**Migration**: The rules (both languages, no visible word, a key of its own per name, no two names alike, switching keeps the palette open, the stored color does not depend on the language) are kept; the names change. Tests named after the old requirement are renamed after the new one.
