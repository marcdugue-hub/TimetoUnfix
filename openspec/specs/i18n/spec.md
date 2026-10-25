# i18n Specification

## Purpose
Defines the language of the interface: French and English, which one is used at start, how the user switches, and what stays untranslated. It keeps the document free of interface text so that a document does not depend on the language of the person who made it.

## Requirements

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

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages; the words that qualify the type (Governance, Regional, Fully Integrated...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English.

#### Scenario: Base and Turf keep their names
- **WHEN** the interface is in French
- **THEN** the name of the Fully Integrated Base tile contains "Base" and the name of the Turf tile is "Turf"

#### Scenario: Crew keeps its name inside a translated phrase
- **WHEN** the interface is in French
- **THEN** the name of the Governance Crew tile contains the word "Crew"

#### Scenario: Forum keeps its name
- **WHEN** the interface is in French
- **THEN** the name of the Regional Forum tile contains the word "Forum"

#### Scenario: Every kind has a different name
- **WHEN** the interface is in English or in French
- **THEN** the 25 palette tiles have 25 different names

### Requirement: The document holds no interface text

The system SHALL NOT write into the document or into the file any text that belongs to the interface or depends on the interface language. A kind is identified in the document by a key and is named for the user only by the interface.

#### Scenario: A document does not know its language
- **WHEN** the same shapes are drawn in French and in English
- **THEN** the two documents are identical

### Requirement: The text controls are translated

The system SHALL show the labels, tooltips and messages of the text controls (the buttons and the field of the formatting toolbar, the names of the formats) in French or in English, following the language of the interface, with the same rules as the rest of the interface. Switching the language while a post-it is open for editing SHALL change those labels at once, SHALL keep the post-it open, and SHALL NOT change the text, the selection in the text or the document. The name of the Post-it in the palette is the same in both languages. The formatted text of a shape is content and SHALL NOT be translated.

#### Scenario: The toolbar follows the language
- **WHEN** the interface is in French and the user selects text in an open post-it
- **THEN** the tooltips of the toolbar buttons are in French, and they are in English after the user switches to English

#### Scenario: Switching while editing keeps the edit
- **WHEN** the user types "Plan" in an open post-it, selects it, and switches the language
- **THEN** the post-it is still open, the text "Plan" is still selected, and the toolbar is labeled in the new language

#### Scenario: The post-it keeps its name
- **WHEN** the interface is in French and in English
- **THEN** the palette button of the post-it is named "Post-it" in both

#### Scenario: The text is not translated
- **WHEN** a post-it holds "Bonjour" and the user switches the language to English
- **THEN** the post-it still holds "Bonjour"

#### Scenario: The link field is translated
- **WHEN** the interface is in French and the user opens the link field
- **THEN** the field is labeled in French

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

### Requirement: The free text is named in both languages

The system SHALL name the free text "Text" in English and "Texte" in French, in the accessible name and the tooltip of its tile, and SHALL name the family that holds the Post-it and the free text "Notes" in both languages. The free text is not an unFIX symbol, so its name carries no unFIX term and is translated like any other word of the interface. The document SHALL hold no name: a kind is the key `text`. Switching the language SHALL change the name of the tile and of the family at once, SHALL keep a free text open for editing, and SHALL NOT change its text.

#### Scenario: The Text tile follows the language
- **WHEN** the board is opened in French and then in English
- **THEN** the tile is named "Texte" and its tooltip is "Texte" in French, and both are "Text" in English

#### Scenario: The family of the free text is named Notes
- **WHEN** the board is opened in French and then in English
- **THEN** the group that holds the Post-it and the Text tiles is named "Notes" in both languages

#### Scenario: Switching the language keeps a free text open
- **WHEN** a free text holds "Plan", is open for editing, and the user switches the language
- **THEN** the free text is still open, its text is still "Plan", and the tooltip of its tile is in the new language

#### Scenario: The text of a free text is not translated
- **WHEN** a free text holds "Bonjour" and the user switches the language to English
- **THEN** the free text still holds "Bonjour"
