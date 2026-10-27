# Spec Delta

## MODIFIED Requirements

### Requirement: The Base toolbar names are translated

The system SHALL show the accessible name and the tooltip of the Base toolbar, the names of its four
type buttons, the accessible name and the tooltip of its fill button, the names of the seven fill
swatches of its fill palette and the name of its icon color button in French or in English,
following the language of the interface, with the same rules as the rest of the interface: no
visible word on a button, and a name that never falls back to a key. Each type button SHALL be named
after the Base type it sets, with the name of that kind; the three Base kinds that the palette does
not show SHALL have their name in both languages like the one it shows. The fill button SHALL be
named "Fill" in English and "Remplissage" in French. "No fill", "White" and the five greys SHALL
each have a name of their own in both languages, and no two of the seven swatches SHALL share a
name. The icon color button SHALL be named "Icon color" in English and "Couleur de l'icône" in
French, like the one of the shape toolbar (see "The shape toolbar and the disc colors are named in
both languages"). A fill is a color stored in the document and SHALL NOT depend on the language.
Switching the language while a Base is selected SHALL change those names at once, without a reload,
and SHALL keep the Base selected, its type, its fill, its disc color, the pressed buttons of the
toolbar and the document unchanged, and SHALL keep a palette that is open.

#### Scenario: The Base toolbar follows the language

- **WHEN** the interface is in French and the user selects a Strongly Aligned Base, then switches to
  English
- **THEN** the buttons of the toolbar are named in French, then in English, and the Base is still
  selected with the same type, fill and disc color

#### Scenario: The type buttons are named after their type

- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its four type buttons carry, in each language, the four names of the Base kinds, with no
  two alike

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

### Requirement: The fill button and the secondary palettes are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the
same rules as the rest of the interface (no visible word on a button, a name that never falls back to
a key): the accessible name and the tooltip of the fill button of the Base toolbar, and the
accessible name of each secondary palette — the icon color palette, the font palette, the text color
palette, the fill palette and the face palette. The fill button SHALL be named "Fill" in English and
"Remplissage" in French. The palettes SHALL be named "Icon colors" and "Couleurs de l'icône",
"Fonts" and "Polices", "Text colors" and "Couleurs du texte", "Fill" and "Remplissage", "Faces" and
"Visages", in that order. The buttons that open a palette SHALL keep the names that their own
capability gives them, each in both languages. Switching the language while a palette is open SHALL
change the names at once, without a reload, and SHALL keep the shape selected, the palette open and
the document unchanged. A fill, a font, a text color, a disc color and a face are values stored in
the document and SHALL NOT depend on the language.

#### Scenario: The fill button is named in both languages

- **WHEN** a Base is selected in English and then in French
- **THEN** its fill button is named "Fill" then "Remplissage", with the same tooltip

#### Scenario: The palettes are named in both languages

- **WHEN** the interface is in English and the user opens the icon color palette, the font palette,
  the text color palette, the fill palette and the face palette in turn, then switches to French
  and opens each of them again
- **THEN** the five palettes are named "Icon colors", "Fonts", "Text colors", "Fill" and "Faces",
  then "Couleurs de l'icône", "Polices", "Couleurs du texte", "Remplissage" and "Visages"

#### Scenario: Switching the language keeps a palette open

- **WHEN** the interface is in French, a Base is selected, its fill palette is open, and the user
  switches to English
- **THEN** the palette is still open and named "Fill", the Base is still selected with the same
  fill, and the document is unchanged
