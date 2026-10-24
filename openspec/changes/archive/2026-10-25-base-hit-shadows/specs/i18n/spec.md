# Spec Delta

## MODIFIED Requirements

### Requirement: The interface speaks French or English

The system SHALL show every tooltip, accessible name and message of the interface in French or in English. At start the language SHALL be French when the locale reported by the host is French, whatever the region, and English otherwise. The user SHALL be able to switch the language at any time with the language control of the toolbar (see `icon-toolbar`); the switch SHALL take effect at once, without reloading the page and without touching the document, the selection, the armed tool or the camera. The language is not remembered between sessions in this change. A text that has no translation SHALL fall back to English rather than show a key. The toolbar shows no visible text (see `icon-toolbar`), so the language of the commands is the language of their tooltips and accessible names.

#### Scenario: A French locale starts in French
- **WHEN** the board is opened with a French locale (for example `fr-CA`)
- **THEN** the accessible names of the Open and Save buttons, of the switches, of the language control and of the palette tiles are in French

#### Scenario: Any other locale starts in English
- **WHEN** the board is opened with a German locale
- **THEN** the same accessible names are in English

#### Scenario: Switching changes every label at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the labels (the accessible names and tooltips) of Open, Save, the switches, the language control and every palette tile change to French without a reload

#### Scenario: Switching leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user switches the language
- **THEN** the shape is still selected, the tool is still armed and the document is unchanged

#### Scenario: Messages follow the language
- **WHEN** the interface is in French and the user opens a refused file
- **THEN** the alert is written in French, and it is written in English after the user switches to English

### Requirement: The Base toolbar names are translated

The system SHALL show the accessible name and the tooltip of the Base toolbar, the names of its four type buttons and the names of its seven fill buttons in French or in English, following the language of the interface, with the same rules as the rest of the interface: no visible word on a button, and a name that never falls back to a key. Each type button SHALL be named after the Base type it sets, with the name that the palette gives that kind. "No fill", "White" and the five greys SHALL each have a name of their own in both languages, and no two of the seven SHALL share a name. A fill is a color stored in the document and SHALL NOT depend on the language. Switching the language while a Base is selected SHALL change those names at once, without a reload, and SHALL keep the Base selected, its type, its fill, the pressed buttons of the toolbar and the document unchanged.

#### Scenario: The Base toolbar follows the language
- **WHEN** the interface is in French and the user selects a Strongly Aligned Base, then switches to English
- **THEN** the buttons of the toolbar are named in French, then in English, and the Base is still selected with the same type and fill

#### Scenario: The type buttons are named after their type
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** its four type buttons carry, in each language, the four names of the Base kinds of the palette, with no two alike

#### Scenario: Every fill button has a name in both languages
- **WHEN** the Base toolbar is shown in French and in English
- **THEN** none of its seven fill buttons has an empty name, and no two of them share a name

#### Scenario: White is named in both languages
- **WHEN** the Base toolbar is shown in English and in French
- **THEN** the button of the white fill is named "White" and "Blanc"

#### Scenario: The stored fill does not depend on the language
- **WHEN** the user chooses the middle grey in French in one document and in English in another
- **THEN** both documents hold the same fill value
