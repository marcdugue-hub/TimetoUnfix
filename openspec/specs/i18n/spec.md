# i18n Specification

## Purpose
Defines the language of the interface: French and English, the language a document records or the locale of the host when it records none, how the user switches, and what stays untranslated. It keeps the document free of interface text so that a document does not depend on the language of the person who made it, while the language itself travels as a code.

## Requirements

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated. The name of a kind (the tooltip and accessible name of its tile, and the accessible name of its button in a toolbar) SHALL contain the unFIX term of its family, Base, Crew, Forum or Turf, in both languages, except the four Investment Horizon stars, the lifecycle badge, the four teaming options and the legend, which are annotations and not shapes of those families and whose names carry the name of their horizon, of their stage, of their option or of the legend (see "The Investment Horizon stars and the Annotations group are named in both languages", "The lifecycle badge and its stages are named in both languages", "The teaming options are named in both languages" and "The legend is named in both languages"); the words that qualify the type (Governance, Regional, Strongly Aligned, Team of Teams, House, Product Area, Business Unit...) are translated only where `unfix/` gives an established French term, and are otherwise kept in English. The four Turf types SHALL therefore be named with the type words of `unfix/05-base-turf-gouvernance.md` in both languages, and only the place of the word Turf SHALL follow the grammar of the language.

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
- **THEN** the 28 palette tiles have 28 different names, and the 42 kinds have 42 different names

### Requirement: The document holds no interface text

The system SHALL NOT write into the document or into the file any text that belongs to the
interface or depends on the interface language. A kind is identified in the document by a key and is
named for the user only by the interface. The language of the interface SHALL be the one exception,
as an identifier and not as a text: the document records one of the two codes `fr` and `en` (see
`document-file`), the application never puts the name of a language, a label or a message of the
interface into a shape, a group or a setting, and drawing shapes in one language rather than another
SHALL write nothing. The default name of a frame (see `frames`) SHALL be the one text that the
application writes in the language of the document: "Frame N" in English and "Cadre N" in French,
written once, when the frame is created, as the name of the frame, which then belongs to the user like
a text typed in a shape and SHALL NOT follow a later change of language.

#### Scenario: A document does not know its language
- **WHEN** the same shapes, none of them a frame, are drawn in French and in English
- **THEN** the two documents are identical

#### Scenario: The default name of a frame is written in the language of the document
- **WHEN** the user creates a frame in a document in English and another in a document in French, and reads each `document.json`
- **THEN** the first frame holds the name "Frame 1" and the second the name "Cadre 1", both with the kind `frame`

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

### Requirement: The fill button and the secondary palettes are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the accessible name and the tooltip of the fill button of the Base toolbar, and the accessible name of each secondary palette — the icon color palette, the font palette, the text color palette, the fill palette and the face palette. The fill button SHALL be named "Fill" in English and "Remplissage" in French. The palettes SHALL be named "Icon colors" and "Couleurs de l'icône", "Fonts" and "Polices", "Text colors" and "Couleurs du texte", "Fill" and "Remplissage", "Faces" and "Visages", in that order. The buttons that open a palette SHALL keep the names that their own capability gives them, each in both languages. Switching the language while a palette is open SHALL change the names at once, without a reload, and SHALL keep the shape selected, the palette open and the document unchanged. A fill, a font, a text color, a disc color and a face are values stored in the document and SHALL NOT depend on the language.

#### Scenario: The fill button is named in both languages
- **WHEN** a Base is selected in English and then in French
- **THEN** its fill button is named "Fill" then "Remplissage", with the same tooltip

#### Scenario: The palettes are named in both languages
- **WHEN** the interface is in English and the user opens the icon color palette, the font palette, the text color palette, the fill palette and the face palette in turn, then switches to French and opens each of them again
- **THEN** the five palettes are named "Icon colors", "Fonts", "Text colors", "Fill" and "Faces", then "Couleurs de l'icône", "Polices", "Couleurs du texte", "Remplissage" and "Visages"

#### Scenario: Switching the language keeps a palette open
- **WHEN** the interface is in French, a Base is selected, its fill palette is open, and the user switches to English
- **THEN** the palette is still open and named "Fill", the Base is still selected with the same fill, and the document is unchanged

### Requirement: The free text is named in both languages

The system SHALL name the free text "Text" in English and "Texte" in French, in the accessible name and the tooltip of its tile, and SHALL name the family that holds the Post-it, the free text, the Legend button, the Cards button and the Import image button "Facilitation tools" in English and "Outils de facilitation" in French. The free text is not an unFIX symbol, so its name carries no unFIX term and is translated like any other word of the interface. The document SHALL hold no name: a kind is the key `text`. Switching the language SHALL change the name of the tile and of the family at once, SHALL keep a free text open for editing, and SHALL NOT change its text.

#### Scenario: The Text tile follows the language
- **WHEN** the board is opened in French and then in English
- **THEN** the tile is named "Texte" and its tooltip is "Texte" in French, and both are "Text" in English

#### Scenario: The family of the free text is named Notes
- **WHEN** the board is opened in French and then in English
- **THEN** the group that holds the Post-it and the Text tiles is named "Outils de facilitation" and then "Facilitation tools"

#### Scenario: Switching the language keeps a free text open
- **WHEN** a free text holds "Plan", is open for editing, and the user switches the language
- **THEN** the free text is still open, its text is still "Plan", and the tooltip of its tile is in the new language

#### Scenario: The text of a free text is not translated
- **WHEN** a free text holds "Bonjour" and the user switches the language to English
- **THEN** the free text still holds "Bonjour"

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

### Requirement: The Help dialog is translated

The system SHALL show every word of the Help dialog and of its Help button in French or in English,
following the language of the interface and with the same rules as the rest of the interface: no
name that falls back to a key, no empty label, and a switch of language that needs no reload. The
Help button SHALL be named "Help" in English and "Aide" in French, in its accessible name and in its
tooltip; the dialog SHALL be named the same way. The two tabs SHALL be named "Shortcuts" and
"Licenses and credits" in English and "Raccourcis" and "Licences et crédits" in French; the close
button SHALL be named "Close" and "Fermer"; the eight groups of the Shortcuts tab SHALL be named
"Selection", "Camera", "Pages", "History", "Clipboard", "Move", "Text" and "Files" in English and
"Sélection", "Caméra", "Pages", "Historique", "Presse-papiers", "Déplacement", "Texte" and
"Fichiers" in French; the rows of the Shortcuts tab SHALL each have a label of their own in both
languages, the two rows of the Pages group being "Previous page" and "Next page" in English and
"Page précédente" and "Page suivante" in French; and the words around the credits ("Source",
"License", "Version") SHALL be translated. The names of the keys (Page Up, Page Down and the others)
are not translated. The unFIX terms stay in English (`unfix/10-sources-et-limites.md`), and the
names of the licenses, the authors, the sources and the links are not translated. The dialog is
modal, so the language is switched with the dialog closed: the dialog SHALL then open in the new
language, and the dialog of each window follows the language of that window.

#### Scenario: The dialog follows the language

- **WHEN** the interface is in French, the user opens the Help dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Aide" and then "Help", its tabs are named "Raccourcis" and "Licences et crédits" and then "Shortcuts" and "Licenses and credits", and its close button is named "Fermer" and then "Close"

#### Scenario: The group headings follow the language

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the eight group headings are "Sélection", "Caméra", "Pages", "Historique", "Presse-papiers", "Déplacement", "Texte" and "Fichiers", then "Selection", "Camera", "Pages", "History", "Clipboard", "Move", "Text" and "Files", in that order

#### Scenario: The Help button is named in both languages

- **WHEN** the interface is in French and the user switches to English
- **THEN** the Help button of the File group is named "Aide" then "Help", and its tooltip carries the same name in the language of the interface

#### Scenario: Every shortcut has a label in both languages

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** no row of the tab has an empty label, and no two rows of the tab share a label in the same language

#### Scenario: The words around the credits follow the language

- **WHEN** the Help dialog is open on the Licenses and credits tab in French and then in English
- **THEN** the labels of the source, of the license and of the version are in French, then in English, and the ten credits are written the same way in both languages

#### Scenario: The page rows of the Help dialog follow the language

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the rows of the Pages group are labelled "Page précédente" and "Page suivante", then "Previous page" and "Next page", and their keys are "Page Up" and "Page Down" both times

### Requirement: The Properties command and its dialog are translated

The system SHALL show every word of the Properties command and of its dialog in French or in English,
following the language of the interface and with the same rules as the rest of the interface: no
name that falls back to a key, no empty label, and a switch of language that needs no reload. The
Properties button SHALL be named "Properties" in English and "Propriétés" in French, in its
accessible name and in its tooltip; the dialog SHALL be named the same way. The three fields SHALL
be named "Title", "Author" and "Description" in English and "Titre", "Auteur" and "Description" in
French, each from a key of its own; the two buttons of the dialog SHALL be named "Apply" and "Cancel"
in English and "Appliquer" and "Annuler" in French. The toolbar of the Description SHALL carry the
names of the text toolbar of `rich-text` in the language of the interface. The dialog is modal, so
the language is switched with the dialog closed: the dialog SHALL then open in the new language, and
the dialog of each window follows the language of that window. The title, the author and the
description are content: they SHALL NOT be translated.

#### Scenario: The Properties dialog follows the language
- **WHEN** the interface is in French, the user opens the Properties dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Propriétés" and its fields "Titre", "Auteur" and "Description" with the buttons "Appliquer" and "Annuler", then it is named "Properties" with "Title", "Author", "Description", "Apply" and "Cancel"

#### Scenario: The Properties button is named in both languages
- **WHEN** the interface is in French and the user switches to English
- **THEN** the Properties button of the File group is named "Propriétés" then "Properties", and its tooltip carries the same name in the language of the interface

#### Scenario: The description toolbar follows the language
- **WHEN** the Properties dialog is open in French and then in English
- **THEN** the buttons of the Description toolbar are named in French, then in English, and no button of it has an empty name

#### Scenario: A property is not translated
- **WHEN** the document holds the title "Réunion", the author "Alice" and the description "Bonjour", the interface is switched to English and the dialog is opened
- **THEN** the three fields still hold "Réunion", "Alice" and "Bonjour"

### Requirement: The Open Recent menu speaks the language of the window

The system SHALL write the **Open Recent** submenu of the File menu and the messages that the shell
shows about a file it cannot read in the language of the focused window, with the rule of the
interface: the language that the document of that window records, and English when it records none
(the locale of the host chooses nothing). The submenu
SHALL be written "Open Recent" in English and "Ouvrir un fichier récent" in French, and its clear
entry "Clear menu" in English and "Effacer le menu" in French, each from a key of its own. The
message about a file that no longer exists SHALL say "This file no longer exists." in English and
"Ce fichier n'existe plus." in French; the message about a file that cannot be read SHALL say "This
file could not be opened." in English and "Ce fichier n'a pas pu être ouvert." in French; both SHALL
name the file as content, which SHALL NOT be translated, and SHALL be acknowledged with "OK" in both
languages. A window whose document records a language chosen in the View menu or in the Properties dialog SHALL show the
submenu in that language without a reload and without opening a window, and two windows SHALL show
the submenu in their own words in turn as the focus moves between them. When the application has no
window (macOS, see `desktop-shell`), the submenu SHALL be written in English. These words
belong to the shell: they SHALL put no word of the interface and no name of a language into the
document or into the `.ttufx` file.

#### Scenario: The recent menu follows the language of the window

- **WHEN** the desktop app runs on a host whose locale is French, the user opens `plan.ttufx`, which records no language, and then chooses Français in the Language submenu of the View menu of the window
- **THEN** the submenu is written "Open Recent" with the clear entry "Clear menu", then "Ouvrir un fichier récent" with "Effacer le menu", without a reload, and no window is opened

#### Scenario: A missing file is reported in the language of the window

- **WHEN** the recent files hold a file that was deleted, the focused window records French, and the user chooses that entry
- **THEN** the message says "Ce fichier n'existe plus." and is acknowledged with "OK"

#### Scenario: A file that cannot be opened is reported in the language of the window

- **WHEN** the recent files hold a file that was replaced by a folder of the same name, the focused window records English, and the user chooses that entry
- **THEN** the message says "This file could not be opened." and is acknowledged with "OK"

#### Scenario: Two windows show their own recent words in turn

- **WHEN** a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the Open Recent submenu is written in French while the first has the focus and in English while the second has it, and neither document changes

### Requirement: The Investment Horizon stars and the Annotations group are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the Annotations palette group, the name of the Annotations tile, the accessible name and the tooltip of the star toolbar, and the names of its four type buttons. The group SHALL be named "Annotations" in both languages. The four kinds SHALL be named, each from a key of its own, "Maintenance star", "Improvement star", "Extension star" and "Disruption star" in English, and "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption" in French. The names are those of the horizons of the cards (`unfix/07-annotations-du-schema.md`, section 1; the French library writes Amélioration and the card of the third horizon Extension); no two SHALL share a name in a language. The Annotations tile SHALL be named after the kind it creates, "Maintenance star" and "Étoile Maintenance", and its tooltip SHALL have the same name. The star toolbar SHALL be named "Star type" in English and "Type d'étoile" in French, and the type buttons SHALL carry the names of the four kinds. The letter M, I, E or D drawn on a star is not an interface text: it is fixed whatever the language and SHALL NOT be translated (see `investment-stars`). Switching the language while a star is selected SHALL change those names at once, without a reload, and SHALL keep the star selected, its kind, its size, its parent and the document unchanged. The kind of a star is stored in the document as a key and SHALL NOT depend on the language.

#### Scenario: The Annotations group and tile are named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the fifth palette group is named "Annotations" both times, and its tile is named "Maintenance star" then "Étoile Maintenance", with a tooltip of the same name

#### Scenario: The four star kinds are named in both languages
- **WHEN** the star toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Maintenance star", "Improvement star", "Extension star" and "Disruption star", then "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension" and "Étoile Disruption", in that order

#### Scenario: The star toolbar follows the language
- **WHEN** the interface is in French and the user selects a Disruption star, then switches to English
- **THEN** the toolbar is named "Type d'étoile" then "Star type", the buttons are named in the new language, and the star is still selected, still a Disruption star, with the Disruption button pressed

#### Scenario: The star names never repeat
- **WHEN** the star toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: The stored star kind does not depend on the language
- **WHEN** the user changes a star to the Extension type in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key

### Requirement: The lifecycle badge and its stages are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the badge tile, the accessible name and the tooltip of the badge toolbar, the names of its buttons, and the name of a badge on the board. The kind SHALL be named "Lifecycle badge" in English and "Badge de cycle de vie" in French, from a key of its own, and its tile and its tooltip SHALL carry that name. The ten stages SHALL be named by the cards, in English Initiation, Expedition, Formation, Validation, Stabilization, Acceleration, Crystallization, Expansion, Conservation and Termination (section 2 of `unfix/07-annotations-du-schema.md`), and in French Initiation, Exploration, Constitution, Validation, Stabilisation, Accélération, Cristallisation, Expansion, Conservation and Fin de vie (the French library, `unfix/11-complements-librairie-patterns-fr.md`), each from a key of its own. The name of a badge, which is its tooltip and its accessible name on the board, SHALL be "Lifecycle stage N: <name>" in English and "Étape du cycle de vie N : <nom>" in French for a number from 1 to 10, with N the number and the name of the stage, and "Stage N" in English and "Étape N" in French above 10. The badge toolbar SHALL be named "Lifecycle stage" in English and "Étape du cycle de vie" in French; its minus button SHALL be named "Previous stage" and "Étape précédente", its plus button "Next stage" and "Étape suivante", and its number field "Stage number" and "Numéro d'étape". The stage names, the tooltip and the accessible names are interface texts: the document stores the number only and SHALL NOT depend on the language. Switching the language while a badge is selected SHALL change those names at once, without a reload, and SHALL keep the badge selected, its number, its size, its parent and the document unchanged.

#### Scenario: The badge tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the second tile of the Annotations group is named "Lifecycle badge" then "Badge de cycle de vie", with a tooltip of the same name

#### Scenario: The ten stages are named in both languages
- **WHEN** the user selects a badge of each number from 1 to 10, in English and then in French
- **THEN** the name of each badge is "Lifecycle stage N: <name>" with the ten English names above, then "Étape du cycle de vie N : <nom>" with the ten French names above

#### Scenario: A number above 10 is named by its number
- **WHEN** the user selects a badge of the number 12, in English and then in French
- **THEN** its name is "Stage 12" then "Étape 12"

#### Scenario: The badge toolbar is named in both languages
- **WHEN** the badge toolbar is shown in English and then in French
- **THEN** the toolbar, its minus button, its plus button and its number field are named "Lifecycle stage", "Previous stage", "Next stage" and "Stage number", then "Étape du cycle de vie", "Étape précédente", "Étape suivante" and "Numéro d'étape"

#### Scenario: The stage names never repeat
- **WHEN** the ten stage names are read in French and then in English
- **THEN** none is empty and no two of them are the same in the same language

#### Scenario: The badge follows the language
- **WHEN** the interface is in French and the user selects a badge of the number 3, then switches to English
- **THEN** the name of the badge becomes "Lifecycle stage 3: Formation", the badge is still selected and still holds the number 3

#### Scenario: The stored number does not depend on the language
- **WHEN** the user sets a badge to 5 in French in one document and in English in another, and reads each `document.json`
- **THEN** both badges hold the same number

### Requirement: The Save As button is named in both languages

The system SHALL write the accessible name and the tooltip of the Save As button of the File group (see `icon-toolbar`) in the language of the interface: "Save As" in English and "Enregistrer sous" in French, the words of the Save As entry of the File menu of the desktop app, without its ellipsis. The name SHALL follow a change of language at once, without a reload, like the names of the other buttons of the top bar. The two dictionaries SHALL hold the same key for it, so that no key is left without a French or an English text.

#### Scenario: The Save As button is named in French
- **WHEN** the board is opened on a new document and the user chooses "Français" in the Language selector of the Properties dialog and applies it
- **THEN** the accessible name of the Save As button is "Enregistrer sous"

#### Scenario: The Save As button is named in English
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Save As button is "Save As"

#### Scenario: Switching changes the name of the Save As button at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the accessible name and the tooltip of the Save As button change to "Enregistrer sous" without a reload

### Requirement: The teaming options are named in both languages

The system SHALL show, in French or in English following the language of the interface and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the name of the Steady Team tile, the accessible name and the tooltip of the team toolbar, the names of its four type buttons, and the name of a team stamp on the board. The four kinds SHALL be named, each from a key of its own, "Steady Team", "Dynamic Team", "Mission Team" and "Liquid Team" in English, the titles of the cards 111 to 114 (`unfix/cartes/README.md`, section Teaming Options), and "Équipe stable", "Équipe dynamique", "Équipe à mission" and "Équipe fluide" in French, built from the French titles of the cards (Stable, Dynamique, À mission, Fluide) with the noun that the English titles carry so that a tooltip says what the stamp is; no two SHALL share a name in a language. The Steady Team tile SHALL be named after the kind it creates and its tooltip SHALL have the same name. The name of a stamp on the board, which is its tooltip and its accessible name, SHALL be the name of its kind. The team toolbar SHALL be named "Teaming option" in English and "Composition d'équipe" in French, the header of the cards and the name of the French set, and its type buttons SHALL carry the names of the four kinds. The drawing of a stamp has no text. Switching the language while a stamp is selected SHALL change those names at once, without a reload, and SHALL keep the stamp selected, its kind, its size, its parent and the document unchanged. The kind of a stamp is stored in the document as a key and SHALL NOT depend on the language.

#### Scenario: The Steady Team tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the third tile of the Annotations group is named "Steady Team" then "Équipe stable", with a tooltip of the same name

#### Scenario: The four team kinds are named in both languages
- **WHEN** the team toolbar is shown in English and then in French
- **THEN** its four type buttons are named "Steady Team", "Dynamic Team", "Mission Team" and "Liquid Team", then "Équipe stable", "Équipe dynamique", "Équipe à mission" and "Équipe fluide", in that order

#### Scenario: The team toolbar follows the language
- **WHEN** the interface is in French and the user selects a Liquid Team, then switches to English
- **THEN** the toolbar is named "Composition d'équipe" then "Teaming option", the buttons are named in the new language, and the stamp is still selected, still a Liquid Team, with the Liquid button pressed

#### Scenario: The team names never repeat
- **WHEN** the team toolbar is shown in French and then in English
- **THEN** none of its four type buttons has an empty name, and no two of them share a name in the same language

#### Scenario: A team stamp is named on the board
- **WHEN** a document holds a Mission Team and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the stamp are "Mission Team" then "Équipe à mission"

#### Scenario: The stored team kind does not depend on the language
- **WHEN** the user changes a stamp to the Dynamic type in French in one document and in English in another, and reads each `document.json`
- **THEN** both shapes hold the same kind key

### Requirement: The legend is named in both languages

The system SHALL show, in French or in English following the language of the interface, which is the language of the document (see "The interface speaks English unless the document records French"), and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key): the accessible name and the tooltip of the Legend button, the header of the legend, the line of an empty legend, the name of the Base marker row and the name of the Lead row. The legend SHALL be named "Legend" in English and "Légende" in French, in its button, in its header and as the accessible name and the tooltip of the shape on the board, from the one key of its kind. The empty line SHALL read "No symbol yet" in English and "Aucun symbole" in French, the Base marker row "Base marker" and "Marqueur de Base", and the Lead row "Lead" in both. The name of every other row SHALL be the name that the interface gives to its kind in the same language, so that the legend, the tiles and the toolbars never name one symbol two ways: the French names of the Crews, the Forums, the Bases and the stars are those of the French cards, as the dictionaries hold them, and the unFIX terms stay in English (see "unFIX terms are not translated"). The row of a lifecycle number from 1 to 10 SHALL read "Stage 3: Formation" in English and "Étape 3 : Constitution" in French, the number followed by the stage name of the dictionaries, and the row of a number above 10 SHALL read "Stage 12" and "Étape 12". Switching the language SHALL relabel the legend at once and SHALL change nothing else in the document. The names are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Legend button is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Legend button is named "Legend" then "Légende", with a tooltip of the same name, and its name differs from the name of every other button of the palette

#### Scenario: The header and the empty line are named in both languages
- **WHEN** the user inserts a legend on an empty board in English and then switches to French
- **THEN** the header reads "Legend" and the line reads "No symbol yet", then the header reads "Légende" and the line reads "Aucun symbole"

#### Scenario: The rows are named like the tiles
- **WHEN** a document holds a Governance Crew and a Market Forum with a legend, in English and then in French
- **THEN** the two rows are named "Governance Crew" and "Market Forum", then "Crew gouvernance" and "Forum marché", the same names as their tiles

#### Scenario: The marker rows are named in both languages
- **WHEN** a document holds a marker, a Lead avatar and a legend, in English and then in French
- **THEN** the two rows are named "Lead" and "Base marker", then "Lead" and "Marqueur de Base"

#### Scenario: A stage row carries its number and its name
- **WHEN** a document holds lifecycle badges 3 and 12 and a legend, in English and then in French
- **THEN** the two rows are named "Stage 3: Formation" and "Stage 12", then "Étape 3 : Constitution" and "Étape 12"

#### Scenario: Switching the language relabels the legend
- **WHEN** a document holds a Strongly Aligned Base and a legend in English and the user switches to French
- **THEN** the header and the row are relabeled at once, the legend is still on the board with the same place and the same size, and the document holds no row text

#### Scenario: The legend is named on the board
- **WHEN** a document holds a legend and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the legend shape are "Legend" then "Légende"

### Requirement: The image import is named in both languages

The system SHALL write the accessible name and the tooltip of the Import image button of the Facilitation tools group of the palette (see `icon-toolbar`) in the language of the interface: "Import image" in English and "Importer une image" in French. It SHALL name the kind `image` with a text of its own, "Image" in English and "Image" in French, from a key of its own, so that no two kinds share a key (the table holds 44 kinds, with 44 different keys, the card included, see "The cards are named in both languages"). It SHALL write the three messages of the alert of a refused image in both languages, each preceded by the name of the file, which is content and SHALL NOT be translated: the file is larger than 20 MiB ("The file is too large (over 20 MB)." and "Le fichier est trop volumineux (plus de 20 Mo)."), the file is not a JPEG, PNG or SVG image that can be read ("This file is not a supported image." and "Ce fichier n'est pas une image prise en charge."), and the SVG cannot be made safe ("This SVG cannot be made safe." and "Ce SVG ne peut pas être rendu sûr."). The names and the messages SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, so that no key is left without a French or an English text. The dialog of the shell takes its title from the language of the window (see `desktop-shell`): "Import image" and "Importer une image".

#### Scenario: The button is named in French
- **WHEN** the board is opened on a new document and the user chooses "Français" in the Language selector of the Properties dialog and applies it
- **THEN** the accessible name of the Import image button is "Importer une image"

#### Scenario: The button is named in English
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Import image button is "Import image"

#### Scenario: Switching changes the name of the button at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the accessible name and the tooltip of the Import image button change to "Importer une image" without a reload

#### Scenario: The too large message is written in both languages
- **WHEN** the user chooses a PNG of 20 MiB plus one byte named `big.png`, in English and then in French
- **THEN** the alert reads "big.png: The file is too large (over 20 MB)." and then "big.png: Le fichier est trop volumineux (plus de 20 Mo)."

#### Scenario: The unsupported message is written in both languages
- **WHEN** the user chooses a text file named `notes.png`, in English and then in French
- **THEN** the alert reads "notes.png: This file is not a supported image." and then "notes.png: Ce fichier n'est pas une image prise en charge."

#### Scenario: The unsafe message is written in both languages
- **WHEN** the user chooses an SVG whose style imports an outside resource, named `bad.svg`, in English and then in French
- **THEN** the alert reads "bad.svg: This SVG cannot be made safe." and then "bad.svg: Ce SVG ne peut pas être rendu sûr."

#### Scenario: Switching the language rewrites a shown alert
- **WHEN** the alert of a refused image is shown in English and the user switches to French
- **THEN** the alert is written in French and still names the file

#### Scenario: Every kind still has a different name
- **WHEN** the names of the 44 kinds are read in English and in French
- **THEN** no two kinds share a name within a language, the image is named "Image" and the card is named "Card" and "Carte"

#### Scenario: The two dictionaries hold the same keys
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and each new key has a text in both

### Requirement: The export is named in both languages

The system SHALL write, in the language of the interface (see "The interface speaks English unless the document records French") and with the same rules as the rest of the interface (no visible word on a button of the top bar, no key shown instead of a text): the accessible name and the tooltip of the Export button ("Export" in English, "Exporter" in French), the tooltip of the button while the document is empty ("Nothing to export" and "Rien à exporter"), the title of the Export dialog ("Export" and "Exporter"), the names of its controls (Format "Format" and "Format", Scale "Scale" and "Échelle", Background "Background" and "Fond", Grid "Grid" and "Grille"), the names of the formats ("SVG" and "PNG" in both languages), the scales ("x1", "x2" and "x4" in both languages), its Export and Cancel buttons ("Export" and "Cancel" in English, "Exporter" and "Annuler" in French), the line that shows the size of a PNG ("Size: 800 × 400 px" and "Taille : 800 × 400 px"), the message of a PNG that is too large ("This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG." and "Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG."), the message of an export that could not be written ("The export could not be written." and "L'export n'a pas pu être écrit.", preceded by the name of the file, which is content and is not translated), the label of the Export row of the Shortcuts tab (see `help-dialog`) and the group "Files" it belongs to. The entry of the File menu and the title and the two filter names of the native save dialog ("SVG image" and "PNG image", "Image SVG" and "Image PNG") SHALL follow the language of the window (see `desktop-shell`). The names and the messages SHALL follow a change of language at once, without a reload, an open Export dialog included, and the two dictionaries SHALL hold the same keys. The document and the file SHALL hold none of these texts (see "The document holds no interface text"): the choices of the export hold codes (`svg`, `png`, a number, two booleans) and no label. The exported file SHALL hold the texts of the shapes and, for the legend, the names of the rows in the language of the document, and no other text of the interface.

#### Scenario: The Export button is named in French
- **WHEN** the board is opened on a new document and the user chooses "Français" in the Language selector of the Properties dialog and applies it
- **THEN** the accessible name of the Export button is "Exporter"

#### Scenario: The Export button is named in English
- **WHEN** the board is opened on a new document with a French locale
- **THEN** the accessible name of the Export button is "Export"

#### Scenario: The empty tooltip is written in both languages
- **WHEN** the board is empty and the interface is in English and then in French
- **THEN** the tooltip of the disabled Export button reads "Nothing to export" and then "Rien à exporter"

#### Scenario: The dialog is written in both languages
- **WHEN** the Export dialog is open in English and the user switches to French
- **THEN** its title, its controls, its toggles and its buttons are written in French at once, and the dialog is still open with the same choices

#### Scenario: The too large message is written in both languages
- **WHEN** a PNG is too large for its scale, in English and then in French
- **THEN** the message reads "This size is too large for a PNG (over 16,384 pixels on a side or 100 megapixels). Choose a smaller scale or SVG." and then "Cette taille est trop grande pour un PNG (plus de 16 384 pixels de côté ou 100 mégapixels). Choisissez une échelle plus petite ou le SVG."

#### Scenario: The write failure message is written in both languages
- **WHEN** the host fails to write an export named `Plan 2027.png`, in English and then in French
- **THEN** the alert reads "Plan 2027.png: The export could not be written." and then "Plan 2027.png: L'export n'a pas pu être écrit."

#### Scenario: The desktop menu entry and the native dialog follow the window
- **WHEN** in the desktop app a window whose document records French is focused and the user chooses the Export entry
- **THEN** the entry is written "Exporter", and the native save dialog is titled "Exporter" with the filter names "Image SVG" or "Image PNG"

#### Scenario: The document holds no export text
- **WHEN** the same export choices are confirmed in French and in English and each `document.json` is read
- **THEN** the two `export` fields are identical and hold no label

#### Scenario: The export keys exist in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the export has a text in both

### Requirement: The cards are named in both languages

The system SHALL write in French or in English, following the language of the interface, which is the language of the document, and with the same rules as the rest of the interface (no visible word on a button, a name that never falls back to a key, a switch of language that needs no reload): the accessible name and the tooltip of the Cards button ("Cards" in English and "Cartes" in French), the name of the cards dialog ("unFIX cards" and "Cartes unFIX"), its close button ("Close" and "Fermer"), the "Add the whole deck" button ("Add the whole deck" and "Ajouter tout le jeu"), the accessible name of its list of tabs, the message of a card that could not be loaded ("This card could not be loaded." and "Cette carte n'a pas pu être chargée."), the name of the kind `card` ("Card" and "Carte") and the banner text of every card ("Official unFIX card · © M3K · CC BY-NC-SA" and "Carte officielle unFIX · © M3K · CC BY-NC-SA"). The name of each of the eight decks and the title of each card SHALL be the ones the cards print in that language, taken from the catalog (see "The catalog lists the decks and the cards" in `unfix-cards`), and the unFIX terms of those names stay as the cards write them (see "unFIX terms are not translated"). The dialog is modal, so the language is switched with the dialog closed and the dialog then opens in the new language; a card already on the board has its banner rewritten at once. The two dictionaries SHALL hold the same keys. The name of the card kind, the banner and the interface texts are interface text: the document and the file SHALL hold none of them (see "The document holds no interface text").

#### Scenario: The Cards button is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Cards button is named "Cards" then "Cartes", with a tooltip of the same name, and its name differs from the name of every other button of the palette

#### Scenario: The dialog is named in both languages
- **WHEN** the user opens the cards dialog in English, closes it, switches to French and opens it again
- **THEN** the dialog is named "unFIX cards" and then "Cartes unFIX", its close button is named "Close" and then "Fermer", and its deck button is named "Add the whole deck" and then "Ajouter tout le jeu"

#### Scenario: The deck names follow the language
- **WHEN** the cards dialog is open in French
- **THEN** the eight tabs are named "Types d'équipes", "Types de Forums", "Types de Base", "Brises-dépendances", "Attributs de rôle", "Niveaux de participation", "Compositions d'équipe" and "Engagements temporels", in that order

#### Scenario: A card title follows the language
- **WHEN** the cards dialog is open on the Crew Types tab in English and then in French
- **THEN** the second thumbnail is named "Value Stream Crew" and then "Chaîne de valeur"

#### Scenario: The unavailable message is written in both languages
- **WHEN** the request for a card fails in English and then in French
- **THEN** the dialog says "This card could not be loaded." and then "Cette carte n'a pas pu être chargée."

#### Scenario: The card kind is named on the board
- **WHEN** the board holds a card and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the card shape are "Card" and then "Carte"

#### Scenario: The document holds no card text
- **WHEN** the user adds a card in English, saves, and reads `document.json`
- **THEN** the document holds no banner text, no deck name and no card title

#### Scenario: The two dictionaries hold the same keys
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and each new key has a text in both

### Requirement: The product name is not translated

The system SHALL write the name of the product, **TimeToUnfix**, the same way in French and in
English, wherever the interface or the shell shows it: the title of the page, the line of the
version and the credits of the Help dialog, the menu of the application, the title of a window,
and the name of the document type in the file chooser. The name SHALL NOT be a key of a
dictionary that differs between the two languages, and a switch of language SHALL NOT change it.
The accessible name of the board SHALL NOT carry the old product name: it SHALL read `unFIX diagram`
in English and `Tableau unFIX` in French (the word "unFIX" names the organization model and stays,
see "unFIX terms are not translated").

#### Scenario: The name is the same in both languages
- **WHEN** the interface is in French and the user opens the Help dialog on the Licenses and credits tab, closes it, switches to English and opens it again
- **THEN** the first credit and the line of the version name `TimeToUnfix` both times, and the title of the page is `TimeToUnfix` both times

#### Scenario: The board is named without the old product name
- **WHEN** the interface is in English and then in French
- **THEN** the accessible name of the board is `unFIX diagram` and then `Tableau unFIX`

### Requirement: The language entries are named in both languages

The system SHALL write the words of the two entries that change the language in the language of the
window, with the same rules as the rest of the interface: no name that falls back to a key, no empty
label, and a switch of language that needs no reload. In the application menu of the desktop app
the View menu SHALL be named "View" in English and "Affichage" in French, and its Language submenu
"Language" in English and "Langue" in French (see `desktop-shell`), each from a key of its own. In
the Properties dialog the selector SHALL be named "Language" in English and "Langue" in French, in
its accessible name and in its visible label, from a key of its own (see `document-properties`). The
two languages themselves SHALL be named by their own names, "English" and "Français", in the menu
and in the selector, in both languages of the interface: a language is never translated, so that a
user who cannot read the interface still finds their language. Those two names belong to the
interface, SHALL NOT be written into the document, and SHALL NOT depend on the language of the
document. The pictogram and the key of the removed language control are gone with it, and no word
of the interface names the control that no longer exists.

#### Scenario: The View menu and its submenu are named in both languages
- **WHEN** in the desktop app the menu is read on a window in French and then on a window in English
- **THEN** the View menu is named "Affichage" and then "View", and its Language submenu is named "Langue" and then "Language"

#### Scenario: The items carry their own names in both languages
- **WHEN** the Language submenu and the Language selector of the Properties dialog are read in French and then in English
- **THEN** both hold the choices "English" and "Français" each time, in that order

#### Scenario: The selector is named in both languages
- **WHEN** the interface is in French, the user opens the Properties dialog, closes it, switches to English and opens it again
- **THEN** the selector is named "Langue" and then "Language", and no name of the dialog is empty

#### Scenario: The selector's label is visible
- **WHEN** the Properties dialog is open in English
- **THEN** a visible label "Language" is tied to the selector, as the labels "Title" and "Author" are tied to their fields

#### Scenario: The names do not enter the document
- **WHEN** the user applies each language in the Properties dialog, saves, and reads `document.json` and `manifest.json` of the file
- **THEN** the only trace of the language is the `language` field of `document.json` with the code `fr` or `en`, and no file holds "English", "Français" or "Langue"

### Requirement: The behavior settings button and its panel are named in both languages

The system SHALL write, in the language of the interface (see "The interface speaks English unless the document records French") and with the same rules as the rest of the interface (no visible word on the button, no name that falls back to a key, no empty label): the accessible name and the tooltip of the settings button of the Display group, "Behavior settings" in English and "Réglages du comportement" in French, and the accessible name of the settings panel, which SHALL be the same. The seven switches of the panel keep the names that the interface gives them. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys.

#### Scenario: The settings button is named in both languages
- **WHEN** the interface is in French and the user switches to English
- **THEN** the settings button of the Display group is named "Réglages du comportement" then "Behavior settings", and its tooltip carries the same name

#### Scenario: The panel is named in both languages
- **WHEN** the settings panel is unfolded in French, the user switches to English (the dialog of the language takes the focus, which folds the panel) and unfolds the panel again
- **THEN** the panel is named "Réglages du comportement" then "Behavior settings", and no switch of it has an empty name

### Requirement: The interface speaks English unless the document records French

The system SHALL show every tooltip, accessible name and message of the interface in French or in
English. The language of a window SHALL be the language that its document records when the document
records one, and English otherwise. The locale of the host (the language of the operating system)
SHALL NOT choose the language of a window: a new or blank document SHALL start in English, on a
French host as on any other, and SHALL record no language of its own, so that it is the absence of
a language that reads as English. Opening a file SHALL apply the language of its
document to the interface of the window that shows it, at once and without a reload, and SHALL leave
the window where the user asked as it was, so that two windows SHALL be able to show two languages at
the same time and a change of language in one SHALL NOT reach the other. The user SHALL be able to
change the language at any time with the Language submenu of the View menu of the desktop app (see
`desktop-shell`) and with the Language selector of the Properties dialog, in every build (see
`document-properties`), and with nothing else: the toolbar holds no language control (see
`icon-toolbar`). The change SHALL take effect at once, without reloading the page, SHALL write the chosen language into
the document of that window (see `document-file`), and SHALL leave the shapes, the settings, the
selection, the armed tool, the camera and an open text exactly as they were. A document that never
had a language chosen SHALL be in English wherever it is opened, whatever the locale of the host, and
a file that records a language SHALL keep it wherever it is opened. A text that
has no translation SHALL fall back to English rather than show a key. The toolbar shows no visible
text (see `icon-toolbar`), so the language of the commands is the language of their tooltips and
accessible names.

#### Scenario: A French locale starts in English
- **WHEN** the board is opened on a new document with a French locale (for example `fr-CA`)
- **THEN** the accessible names of the Open and Save buttons, of the switches and of the palette tiles are in English, and the document records no language

#### Scenario: Any other locale starts in English
- **WHEN** the board is opened on a new document with a German locale
- **THEN** the same accessible names are in English, and the document records no language

#### Scenario: A French locale does not hide the choice of French
- **WHEN** the board is opened on a new document with a French locale and the user chooses "Français" in the Language selector of the Properties dialog and applies it
- **THEN** the accessible names of the Open and Save buttons, of the switches and of the palette tiles are in French and the document records `fr`

#### Scenario: Switching changes every label at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the labels (the accessible names and tooltips) of Open, Save, the switches and every palette tile change to French without a reload

#### Scenario: Switching leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user switches the language
- **THEN** the shape is still selected, the tool is still armed, the shapes and the settings of the document are unchanged, and the document records the language the user chose

#### Scenario: Messages follow the language
- **WHEN** the interface is in French and the user opens a refused file
- **THEN** the alert is written in French, and it is written in English after the user switches to English

#### Scenario: A file brings its language to its window
- **WHEN** a window whose interface is in English opens a file whose document records French
- **THEN** the interface of the new window is in French, the window where the user asked is still in English, the Language selector of the Properties dialog of the new window shows "Français", and the document of the new window still records French

#### Scenario: A French file keeps French
- **WHEN** a window whose host locale is French opens a file whose document records French
- **THEN** the interface of the new window is in French, and the document of the new window still records French

#### Scenario: A file without a language opens in English
- **WHEN** a window whose host locale is French opens a file whose document records no language
- **THEN** the interface of the new window is in English, and the document of the new window still records no language

#### Scenario: The language of a document is remembered by its file
- **WHEN** the interface is in English, the user switches to French, saves, and a fresh window whose host locale is English opens the saved file
- **THEN** the interface of the new window is in French and the Language selector of its Properties dialog shows "Français"

### Requirement: The dialogs of the shell speak the language of the window, English by default

The system SHALL write the native dialogs that the desktop shell shows about the unsaved work of a
document in the language that the document of the window records, and in English when that document
records none, with the rule of the interface (the locale of the host chooses nothing). The question asked when a modified window closes, and
when the application quits with modified windows (see `desktop-shell`), SHALL say "Do you want to
save the changes?" in English and "Voulez-vous enregistrer les modifications ?" in French, SHALL
name the window it is about with the title that window shows, which is content and SHALL NOT be
translated, and SHALL offer the three answers "Save", "Don't Save" and "Cancel" in English and
"Enregistrer", "Ne pas enregistrer" and "Annuler" in French, each from a key of its own. The message
that refuses a file another window holds SHALL say "This file is open in another window." in English
and "Ce fichier est ouvert dans une autre fenêtre." in French, SHALL name the file as content, and
SHALL be acknowledged with "OK" in both languages. A window whose document records a language chosen
in the View menu or in the Properties dialog SHALL show its next dialog in that language, without a reload; the dialogs
of two windows SHALL follow the language of each in turn; and a change of language SHALL change
nothing in the document, the file or the history. These dialogs belong to the shell: they SHALL put
no word of the interface and no name of a language into the document or into the `.ttufx` file.

#### Scenario: A French host asks in English
- **WHEN** the desktop app starts on a host whose locale is French, the user drags a Base in a window that records no language and closes it
- **THEN** the question is asked in English, its three answers are "Save", "Don't Save" and "Cancel", and the question names that window with the title it shows

#### Scenario: A document that records French asks in French
- **WHEN** the desktop app runs on a host whose locale is English, the user chooses Français in the Language submenu of the View menu of a window, drags a Base in it, and closes it
- **THEN** the question is asked in French, its three answers are "Enregistrer", "Ne pas enregistrer" and "Annuler", and the question names that window with the title it shows

#### Scenario: The question follows the language of the document
- **WHEN** the desktop app runs on a host whose locale is French, the user chooses Français and then English in the Language submenu of the View menu of a window, drags a Base in it, and closes it
- **THEN** the question is asked in English, with the answers "Save", "Don't Save" and "Cancel"

#### Scenario: The refusal of a file in use follows the language of the window
- **WHEN** a window whose document records French chooses Save As with the path of the file another window holds
- **THEN** the message says "Ce fichier est ouvert dans une autre fenêtre." in French and is acknowledged with "OK"

#### Scenario: Two windows ask in their own language as the quit goes
- **WHEN** two windows hold modified documents, the first records French and the second English, and the user quits the application
- **THEN** the first question is asked in French and the second in English, and the document, the file and the history of neither window change with the language of its dialog

### Requirement: The vertical alignment control is named in both languages

The system SHALL show the group and the three buttons of the vertical alignment (see `rich-text`) in French or in English, following the language of the interface, with the same rules as the rest of the interface: the group is named "Vertical alignment" in English and "Alignement vertical" in French, and the buttons have a tooltip and an accessible name — "Align text to the top", "Align text to the middle" and "Align text to the bottom" in English, "Aligner le texte en haut", "Aligner le texte au milieu" and "Aligner le texte en bas" in French. The names SHALL come from the dictionaries of both languages, which SHALL hold the same keys, and no word SHALL be drawn on the buttons. Switching the language while a label is open for editing SHALL change the names at once, SHALL keep the label open, and SHALL NOT change the text, the selection, the alignment or the document. The test ids and the stored words (`top`, `middle`, `bottom`) are not translated.

#### Scenario: The buttons follow the language
- **WHEN** the interface is in French and the user opens a Turf for editing and reads the tooltips of the three vertical alignment buttons, then switches to English
- **THEN** the tooltips are "Aligner le texte en haut", "Aligner le texte au milieu" and "Aligner le texte en bas", then "Align text to the top", "Align text to the middle" and "Align text to the bottom"

#### Scenario: The group is named in both languages
- **WHEN** the interface is in French and the user opens a Crew for editing, then switches to English
- **THEN** the group is named "Alignement vertical" then "Vertical alignment"

#### Scenario: Switching while editing keeps the edit
- **WHEN** the user types "Plan" in a Turf, gives it the bottom alignment, and switches the language
- **THEN** the Turf is still open, its text is still "Plan", the bottom button is still pressed, and the document is unchanged

#### Scenario: The dictionaries hold the same keys
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the vertical alignment control exists in both, with a non-empty value

### Requirement: The page control and its menus are named in both languages

The system SHALL write every word of the page control, of the page list, of the menus of actions, of the rename field and of the confirmation of a deletion (see `pages`) in French or in English, following the language of the interface, with the same rules as the rest of the interface: no name that falls back to a key, no empty label, and a switch of language that needs no reload. The words SHALL be, in English and then in French: the accessible name of the control "Page: <name>" and "Page : <name>"; the name of the list "Pages" and "Pages"; the create row "Create a new page" and "Créer une nouvelle page"; the name of a "..." button "Actions for <name>" and "Actions de <name>"; the actions "Rename" and "Renommer", "Duplicate" and "Dupliquer", "Background color…" and "Couleur de fond…", "Delete" and "Supprimer", "Move up" and "Monter", "Move down" and "Descendre"; the tooltip of a disabled Delete "A document keeps at least one page" and "Un document garde au moins une page"; the tooltip of a disabled Move up "Already the first page" and "Déjà la première page", and of a disabled Move down "Already the last page" and "Déjà la dernière page"; the rename field "Page name" and "Nom de la page"; the confirmation dialog "Delete page" and "Supprimer la page", its text "Delete the page “<name>” and everything on it?" and "Supprimer la page « <name> » et tout son contenu ?", and its buttons "Delete" and "Supprimer", "Cancel" and "Annuler"; the name of a copy "<name> copy" and "<name> (copie)". The words of the background dialog are in "The background dialog of a page is named in both languages". The names of the pages are data of the document and SHALL NOT be translated: a name the user gave stays as it is, and the default name "Page N" given by the core is the same in both languages. The two dictionaries SHALL hold the same keys. The entries of the View menu that change the page are named by the shell (see `desktop-shell`, "The View menu changes the page").

#### Scenario: The control and the list follow the language
- **WHEN** the interface is in French, the user opens the page list and closes it, switches to English and opens it again
- **THEN** the list is named "Pages" both times, the create row reads "Créer une nouvelle page" and then "Create a new page", and the accessible name of the control is "Page : Page 1" and then "Page: Page 1"

#### Scenario: The menu of actions follows the language
- **WHEN** the interface is in French and the user opens the menu of actions of a row, closes it, switches to English and opens it again
- **THEN** the actions read "Renommer", "Dupliquer", "Couleur de fond…", "Supprimer", "Monter" and "Descendre", and then "Rename", "Duplicate", "Background color…", "Delete", "Move up" and "Move down"

#### Scenario: The confirmation is written in both languages
- **WHEN** the interface is in French and the user asks to delete the page "Cible", which holds a Base, cancels, switches to English and asks again
- **THEN** the dialog is named "Supprimer la page", its text names « Cible » and its buttons read "Supprimer" and "Annuler", and then it is named "Delete page" with the buttons "Delete" and "Cancel"

#### Scenario: A page name is not translated
- **WHEN** a document holds the pages "Page 1" and "Target" and the user switches the interface from English to French
- **THEN** the list still shows "Page 1" and "Target", and the document is unchanged

#### Scenario: The page words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the page control, of its menus, of the rename field, of the confirmation and of the copy name exists in both, with a non-empty value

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

### Requirement: The shape style bar is named in both languages

The system SHALL name the shape style bar of `shapes` and every control and entry of it, in its accessible name and its tooltip, in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys: the bar "Shape style" and "Style de la forme"; the stroke color button "Stroke color" and "Couleur du contour", and its palette "Stroke colors" and "Couleurs du contour"; the fill color button "Fill color" and "Couleur de remplissage", and its palette "Fill colors" and "Couleurs de remplissage"; the switch "No fill" and "Sans remplissage"; the thickness button "Thickness" and "Épaisseur", its palette "Thicknesses" and "Épaisseurs", and its entries "Thin", "Medium" and "Thick", and "Fine", "Moyenne" and "Épaisse"; the stroke style button "Line style" and "Style de trait", its palette "Line styles" and "Styles de trait", and its entries "Solid", "Dashed" and "Dotted", and "Continu", "Tirets" and "Pointillés"; the slider "Corner radius" and "Arrondi des angles". The swatches keep the names of the shared palette (see "The shape toolbar and the palette colors are named in both languages"), and the reset button keeps its name (see `text-box`). No name SHALL fall back to a key, and no word SHALL be drawn on a button of the bar; the only text the bar draws is the number of the radius, which is not translated. Switching the language SHALL rename the bar at once, SHALL keep it shown with the same selection and SHALL NOT change the document. The stored words (`solid`, `dashed`, `dotted`) and the test ids are not translated.

#### Scenario: The style bar follows the language
- **WHEN** the interface is in English, a rectangle is selected and the user reads the accessible names of the controls of its shape style bar, then switches to French and reads them again
- **THEN** they are "Stroke color", "Fill color", "No fill", "Thickness", "Line style" and "Corner radius", then "Couleur du contour", "Couleur de remplissage", "Sans remplissage", "Épaisseur", "Style de trait" and "Arrondi des angles", and the rectangle is still the only selected shape

#### Scenario: The entries of the thickness and the stroke style are named in both languages
- **WHEN** the interface is in French and the user opens the thickness palette and then the stroke style palette of a selected oval
- **THEN** the entries are named "Fine", "Moyenne" and "Épaisse", then "Continu", "Tirets" and "Pointillés", each with a tooltip of the same name

#### Scenario: The style bar words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the shape style bar, of its palettes and of their entries exists in both, with a non-empty value

### Requirement: The connector is named in both languages

The system SHALL name the connector kind (see `connectors`) in the language of the interface, from the dictionaries of `src/i18n/`: "Connector" in English and "Connecteur" in French, as the tooltip and the accessible name of a connector on the board, as for every kind. The kind written in the document SHALL stay `connector` in every language.

#### Scenario: A connector on the board is named in the language
- **WHEN** a document holds a connector and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the connector are "Connector" then "Connecteur"

#### Scenario: The stored kind of a connector does not depend on the language
- **WHEN** the interface is in French and the user saves a document that holds a connector
- **THEN** the shape of the connector holds the kind `connector` in `document.json`

### Requirement: The connector style bar is named in both languages

The system SHALL name the connector style bar of `connectors` and every control and entry of it, in its accessible name and its tooltip, in the language of the interface, each from a key of the dictionaries of both languages, which SHALL hold the same keys: the bar "Connector style" and "Style du connecteur"; the line color button "Line color" and "Couleur du trait", and its palette "Line colors" and "Couleurs du trait"; the start arrowhead button "Start arrowhead" and "Pointe de départ", and its palette "Start arrowheads" and "Pointes de départ"; the end arrowhead button "End arrowhead" and "Pointe d'arrivée", and its palette "End arrowheads" and "Pointes d'arrivée"; the head entries "None", "Open arrow", "Filled triangle", "Filled circle" and "Filled diamond", and "Aucune", "Flèche ouverte", "Triangle plein", "Rond plein" and "Losange plein"; the path button "Path" and "Tracé", its palette "Paths" and "Tracés", and its entries "Right angle", "Straight" and "Curve", and "Angle droit", "Ligne droite" and "Courbe". The dash style button, its palette and its entries SHALL keep the names of the stroke style of the shape style bar (see "The shape style bar is named in both languages"): "Line style", "Line styles", "Solid", "Dashed" and "Dotted", and "Style de trait", "Styles de trait", "Continu", "Tirets" and "Pointillés". The swatches keep the names of the shared palette (see "The shape toolbar and the palette colors are named in both languages"). No name SHALL fall back to a key, and no word SHALL be drawn on a button of the bar. Switching the language SHALL rename the bar at once, SHALL keep it shown with the same selection and SHALL NOT change the document. The stored words (`none`, `arrow`, `triangle`, `circle`, `diamond`, `elbow`, `straight`, `curve`, `solid`, `dashed`, `dotted`) and the test ids are not translated.

#### Scenario: The connector style bar follows the language
- **WHEN** the interface is in English, a connector is selected and the user reads the accessible names of the controls of its connector style bar, then switches to French and reads them again
- **THEN** they are "Line color", "Line style", "Start arrowhead", "End arrowhead" and "Path", then "Couleur du trait", "Style de trait", "Pointe de départ", "Pointe d'arrivée" and "Tracé", and the connector is still the only selected shape

#### Scenario: The heads and the paths are named in both languages
- **WHEN** the interface is in French and the user opens the end arrowhead palette and then the path palette of a selected connector
- **THEN** the entries are named "Aucune", "Flèche ouverte", "Triangle plein", "Rond plein" and "Losange plein", then "Angle droit", "Ligne droite" and "Courbe", each with a tooltip of the same name

#### Scenario: The connector style bar words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the connector style bar, of its palettes and of their entries exists in both, with a non-empty value

### Requirement: The frames and the export scope are named in both languages

The system SHALL write, in the language of the interface, from keys of the dictionaries of `src/i18n/` that exist in both languages: the frame kind, as the accessible name and the tooltip of the Frame tile and of a frame on the board ("Frame" and "Cadre"); the word of the default name of a frame ("Frame" and "Cadre", followed by a space and the number); the accessible name of the field that renames a frame ("Frame name" and "Nom du cadre"); the selection bar of a frame ("Frame" and "Cadre") and its button ("Export frame" and "Exporter le cadre"); the Presentation section of the Properties dialog ("Presentation" and "Présentation") and its selector ("Frame ratio" and "Format des cadres"), whose two choices "16:9" and "4:3" are written the same in both languages; and the Scope of the Export dialog ("Scope" and "Étendue") with its three choices ("Whole drawing" and "Tout le dessin", "Selection" and "Sélection", "Frame" and "Cadre") and its list of frames ("Frame to export" and "Cadre à exporter"). The names of the frames in the list of the Export dialog are content and SHALL NOT be translated. No name SHALL fall back to a key, and no word SHALL be drawn on a button of a bar or of the palette. Switching the language SHALL rename these at once, an open dialog included, SHALL keep the selection and SHALL NOT change the document: the kind of a frame is stored as its key `frame`, the ratio as `4:3` or not at all, and the scope is not stored.

#### Scenario: The Frame tile is named in both languages
- **WHEN** the board is opened in English and then in French
- **THEN** the Frame tile is named "Frame" then "Cadre", each with a tooltip of the same name

#### Scenario: The Export frame button is named in both languages
- **WHEN** a frame is selected and the interface is in English and then in French
- **THEN** the button of its bar is named "Export frame" then "Exporter le cadre"

#### Scenario: The Presentation section is named in both languages
- **WHEN** the Properties dialog is open in French
- **THEN** its section reads "Présentation" and its selector is named "Format des cadres", with the choices "16:9" and "4:3"

#### Scenario: The scope is named in both languages
- **WHEN** the Export dialog is open in English and the user switches to French
- **THEN** the Scope reads "Étendue" with the choices "Tout le dessin", "Sélection" and "Cadre", and the dialog is still open with the same choices

#### Scenario: The frame keys exist in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the frames and of the scope has a non-empty text in both

### Requirement: The Presentation panel is named in both languages

The system SHALL write every word of the Presentation button and of the Presentation panel (see `presentation`) in the language of the interface, from keys of the dictionaries of `src/i18n/` that exist in both languages, with the same rules as the rest of the interface: no name that falls back to a key, no empty label, and a switch of language that needs no reload. The words SHALL be, in English and then in French: the Presentation button, the panel and its heading "Presentation" and "Présentation"; the close button "Close" and "Fermer"; the Present button "Present" and "Présenter", and its tooltip while it is disabled "Add a frame to present" and "Ajoutez un cadre pour présenter"; the Transition group "Transition" and "Transition", and its choices "Animated" and "Animée", "Cut" and "Coupe franche"; the list "Slides" and "Diapositives"; the name of a row "Slide <number>: <name>, <page>" and "Diapositive <number> : <name>, <page>"; the buttons of a row "Rename <name>" and "Renommer <name>", "Move up <name>" and "Monter <name>", "Move down <name>" and "Descendre <name>", whose tooltips are "Rename" and "Renommer", "Move up" and "Monter", "Move down" and "Descendre"; the tooltip of a disabled Move up "Already the first slide" and "Déjà la première diapositive", and of a disabled Move down "Already the last slide" and "Déjà la dernière diapositive"; the rename field "Slide name" and "Nom de la diapositive"; the message of an empty presentation "No slide yet. Add a frame with the Frame tile of the palette." and "Aucune diapositive pour l'instant. Ajoutez un cadre avec la tuile Cadre de la palette."; the announcement of a reorder "“<name>” is now at position <position> of <count>" and "« <name> » est maintenant en position <position> sur <count>". The names of the frames and of the pages are content of the document and SHALL NOT be translated. Switching the language SHALL rename the button and the panel at once, the panel staying open with the same list, and SHALL NOT change the document: the transition is stored as `cut` or not at all, whatever the language.

#### Scenario: The panel follows the language
- **WHEN** the interface is in English, the panel is open on the slide "Intro" of the page "Today", and the user switches to French
- **THEN** the panel is still open, it is named "Présentation", the list is named "Diapositives", the row is named "Diapositive 1 : Intro, Today", the Present button reads "Présenter" and the choices read "Animée" and "Coupe franche"

#### Scenario: The empty presentation is written in both languages
- **WHEN** the document holds no frame and the panel is open in English and then in French
- **THEN** the message reads "No slide yet. Add a frame with the Frame tile of the palette." and then "Aucune diapositive pour l'instant. Ajoutez un cadre avec la tuile Cadre de la palette.", and the tooltip of the disabled Present button reads "Add a frame to present" and then "Ajoutez un cadre pour présenter"

#### Scenario: A reorder is announced in French
- **WHEN** the interface is in French, the sequence is "A", "B", "C" and the user presses Move up on the row "C"
- **THEN** the live region of the panel reads "« C » est maintenant en position 2 sur 3"

#### Scenario: The presentation words are in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the Presentation button and of the panel has a non-empty text in both

### Requirement: The document colors are named in both languages

The system SHALL name every word of the Document colors section of the Properties dialog (see `document-properties`) and of the Document colors row of the pickers (see `shape-toolbar`) in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys, with no name that falls back to a key and no empty label: the section heading and the group of the row "Document colors" and "Couleurs du document"; the swatch of a slot "Choose color N" and "Choisir la couleur N"; its hex field "Hex code of color N" and "Code hexadécimal de la couleur N"; its name field "Name of color N" and "Nom de la couleur N"; its clear button "Clear color N" and "Effacer la couleur N", N being the number of the slot; and the message of an invalid hex "Enter a color as #rrggbb." and "Saisissez une couleur au format #rrggbb.". The name of a slot is content: it SHALL NOT be translated, and a swatch of the row that has no name SHALL be named by its hex in both languages. The dialog being modal, it SHALL open in the language that the window has; a picker open while the language changes SHALL rename its row at once, keep the selection and leave the document unchanged. No word of the interface SHALL be written into the document colors of the document.

#### Scenario: The Document colors section follows the language
- **WHEN** the interface is in French, the user opens the Properties dialog, closes it, switches to English and opens it again
- **THEN** the section is named "Couleurs du document" with the controls of slot 1 named "Choisir la couleur 1", "Code hexadécimal de la couleur 1", "Nom de la couleur 1" and "Effacer la couleur 1", then "Document colors" with "Choose color 1", "Hex code of color 1", "Name of color 1" and "Clear color 1"

#### Scenario: The swatch tooltips are the names in both languages
- **WHEN** slot 1 holds `#0a7f5c` named "Marque" and slot 4 holds `#c0392b` with no name, a Crew bar is selected and the icon color palette is opened in French, then the language is switched to English
- **THEN** the row is named "Couleurs du document" then "Document colors", and its swatches are named and described "Marque" and "#c0392b" in both languages, the palette staying open and the Crew bar selected

#### Scenario: The invalid hex message follows the language
- **WHEN** the interface is in French and the user types `#zzz` in the hex field of slot 1 and presses Tab
- **THEN** the message "Saisissez une couleur au format #rrggbb." is shown beside slot 1

#### Scenario: The document color words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the Document colors section, of the row and of the message exists in both, with a non-empty value

### Requirement: The background dialog of a page is named in both languages

The system SHALL write every word of the background dialog of a page (see "Setting the background color of a page from its menu" in `pages`) in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys, with no name that falls back to a key and no empty label. The words SHALL be, in English and then in French: the name of the dialog "Background color of the page “<name>”" and "Couleur de fond de la page « <name> »"; the Default swatch "Default" and "Par défaut"; the swatch of the free color "Custom color" and "Couleur personnalisée"; the hex field "Hex code" and "Code hexadécimal"; the message of an invalid hex "Enter a color as #rrggbb." and "Saisissez une couleur au format #rrggbb."; the Close button "Close" and "Fermer". The neutrals and the light tones SHALL be named by the names they have in the pickers of the palette (see "The shape toolbar and the palette colors are named in both languages"), and the Document colors row by "Document colors" and "Couleurs du document" (see "The document colors are named in both languages"). The name of a page and the name of a slot are content: they SHALL NOT be translated. The dialog being modal, it SHALL open in the language that the window has. No word of the interface SHALL be written into the document by the dialog: the background of a page holds a color only.

#### Scenario: The background dialog follows the language
- **WHEN** the interface is in French, the user opens the background dialog of the page "Cible", closes it, switches to English and opens it again
- **THEN** the dialog is named "Couleur de fond de la page « Cible »" with the swatches "Par défaut", "Rouge clair" and "Couleur personnalisée", the field "Code hexadécimal" and the button "Fermer", then "Background color of the page “Cible”" with "Default", "Light red", "Custom color", "Hex code" and "Close"

#### Scenario: The invalid hex message of the background follows the language
- **WHEN** the interface is in French, the user opens the background dialog of the current page, types `#zzz` in the hex field and presses Enter
- **THEN** the message "Saisissez une couleur au format #rrggbb." is shown beside the field

#### Scenario: The background words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the background action and of the background dialog exists in both, with a non-empty value

### Requirement: The text size control is named in both languages

The system SHALL name the text size control in the language of the interface, in every toolbar that holds it: the field "Text size" in English and "Taille du texte" in French, the minus button "Decrease text size" and "Réduire la taille du texte", the plus button "Increase text size" and "Augmenter la taille du texte", and the Auto button "Automatic size" and "Taille automatique", as accessible names and tooltips. The placeholder "—" of a mixed selection and the numbers of the field SHALL be the same in both languages. Switching the language SHALL rename the control at once, SHALL keep the value shown and the typing in progress, and SHALL NOT change the document.

#### Scenario: The size control is named in French
- **WHEN** the interface is in French and a Post-it is selected
- **THEN** the field of its toolbar is named "Taille du texte" and the minus, plus and Auto buttons are named "Réduire la taille du texte", "Augmenter la taille du texte" and "Taille automatique", with the same tooltips

#### Scenario: The size control follows the language
- **WHEN** a Governance Crew is selected with the interface in French, and the user switches to English
- **THEN** the field is named "Text size" and the buttons "Decrease text size", "Increase text size" and "Automatic size", and the document is unchanged

### Requirement: The Text sizes section is named in both languages

The system SHALL name the Text sizes section of the Properties dialog (see `document-properties`) in the language of the interface: its heading "Text sizes" in English and "Tailles de texte" in French, and its eleven rows, in English and in French: "Avatar names" / "Noms des avatars", "Base marker names" / "Noms des marqueurs de Base", "Base and Turf titles" / "Titres des Bases et des Turfs", "Crew titles" / "Titres des Crews", "Forum titles" / "Titres des Forums", "Post-its" / "Post-its", "Free texts" / "Textes libres", "Free shapes" / "Formes libres", "Connector labels" / "Étiquettes des connecteurs", "Frame names (on screen)" / "Noms des cadres (à l'écran)" and "Legend" / "Légende". The unFIX terms Base, Turf, Crew and Forum SHALL stay in English (see "unFIX terms are not translated"). The field of each row SHALL be named by its row, and the minus, plus and Auto buttons of each row SHALL carry the names and tooltips of the text size control (see "The text size control is named in both languages"). The numbers and the placeholders of the fields SHALL be the same in both languages. The document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The Text sizes section is named in French
- **WHEN** the interface is in French and the user opens the Properties dialog
- **THEN** the section is named "Tailles de texte", its rows are named "Noms des avatars", "Noms des marqueurs de Base", "Titres des Bases et des Turfs", "Titres des Crews", "Titres des Forums", "Post-its", "Textes libres", "Formes libres", "Étiquettes des connecteurs", "Noms des cadres (à l'écran)" and "Légende", in that order, and the plus button of a row is named "Augmenter la taille du texte"

#### Scenario: The Text sizes section is named in English
- **WHEN** the interface is in English and the user opens the Properties dialog
- **THEN** the section is named "Text sizes" and its rows are named "Avatar names", "Base marker names", "Base and Turf titles", "Crew titles", "Forum titles", "Post-its", "Free texts", "Free shapes", "Connector labels", "Frame names (on screen)" and "Legend", in that order

### Requirement: The agent skill is named in both languages

The system SHALL write every word of the Agent skill button, of its dialog and of the folder chooser and the question of its install in the language of the interface, from keys of their own, with no key shown and no empty label: "Agent skill" and "Skill pour agent" for the button and the dialog. The paths shown and the name `timetounfix` are content and SHALL NOT be translated; "Claude Code" and `ttufx` are names and stay as they are.

#### Scenario: The button is named in both languages
- **WHEN** the board is opened in French and the user switches to English
- **THEN** the Agent skill button is named "Skill pour agent" then "Agent skill", and its tooltip carries the same name

#### Scenario: The disabled button says why in both languages
- **WHEN** the board of the web build is opened in French and then in English, and the pointer rests on the Agent skill button
- **THEN** its tooltip says "Le skill pour agent nécessite l'application de bureau." then "The agent skill needs the desktop app."

#### Scenario: Desktop: the dialog follows the language
- **WHEN** in the desktop app the interface is in French, the user opens the Agent skill dialog, closes it, switches to English and opens it again
- **THEN** the dialog is named "Skill pour agent" with the buttons "Installer pour Claude Code", "Copier dans un dossier…" and "Fermer", then "Agent skill" with "Install for Claude Code", "Copy to a folder…" and "Close", and its two sentences are in French, then in English

#### Scenario: Desktop: the messages of the install follow the language
- **WHEN** in the desktop app the interface is in French and the user copies the skill to a folder, then to a folder that cannot be written (Linux and macOS)
- **THEN** the dialog says "Le skill est installé dans" followed by the path, then "Le skill n'a pas pu être installé."

#### Scenario: Desktop: the replacement question follows the language
- **WHEN** in the desktop app the document of the window records French and the user installs the skill where a folder `timetounfix` already exists
- **THEN** the question says "Remplacer le skill pour agent ?" and offers "Remplacer" and "Annuler"

### Requirement: The live mode is named in both languages

The system SHALL write every word of the section "Live mode" of the Agent skill dialog and of the agent badge in the language of the interface, from keys of their own, with no key shown and no empty label: "Live mode" and "Mode en direct" for the section; "Allow agents to control TimeToUnfix" and "Autoriser les agents à piloter TimeToUnfix" for the switch; "Token" and "Jeton", "Configuration" and "Configuration", "Copy" and "Copier", "Regenerate" and "Régénérer", "Disconnect" and "Déconnecter" for the fields and the buttons; "Agent connected" and "Agent connecté" for the badge. The token, the configuration and the client name of an agent are content and SHALL NOT be translated; "TimeToUnfix", "MCP" and `ttufx` are names and stay as they are. The messages that `ttufx mcp` gives an agent are in English, as the errors of `agent-commands` are.

#### Scenario: Desktop: the live mode section follows the language
- **WHEN** in the desktop app the interface is in French, the user opens the Agent skill dialog and turns the live mode on, closes it, switches to English and opens it again
- **THEN** the section is named "Mode en direct" with the switch "Autoriser les agents à piloter TimeToUnfix" and the buttons "Copier", "Régénérer" and "Copier", then "Live mode" with "Allow agents to control TimeToUnfix" and "Copy", "Regenerate" and "Copy", and the token is the same in both

#### Scenario: Desktop: the badge follows the language
- **WHEN** in the desktop app an agent named "test-agent" is connected, the interface is in French and the user switches to English
- **THEN** the badge says "Agent connecté · test-agent" then "Agent connected · test-agent"

### Requirement: The lock is named in both languages

The system SHALL name the lock in the language of the interface: the button of the shape toolbar and the item of the context menu "Lock" and "Unlock" in English, "Verrouiller" and "Déverrouiller" in French, as accessible names, tooltips and labels; the padlock drawn on a locked element "Locked" and "Verrouillé"; and the row of the Help dialog "Lock or unlock" and "Verrouiller ou déverrouiller". The keys of the shortcut SHALL be written the same in both languages. Switching the language SHALL rename them at once and SHALL NOT change the document; the document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The lock is named in French
- **WHEN** the interface is in French, a Post-it is locked, and the user right clicks it
- **THEN** the ninth item of the menu, the one after Mettre à l'arrière-plan, reads "Déverrouiller" and the padlock of the Post-it is named "Verrouillé"

#### Scenario: The lock is named in English
- **WHEN** the interface is in English and the user selects a Platform Crew
- **THEN** the lock button of its toolbar is named "Lock", and after a press it is named "Unlock"

### Requirement: The reconnection banner is named in both languages

The system SHALL write the banner of an online page whose connection is lost (spec `online-client`) in the language of the interface: "Reconnecting…" in English and "Reconnexion…" in French. Switching the language SHALL rename it at once; the document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The banner is named in French
- **GIVEN** a participant on an online board whose interface is in French
- **WHEN** its connection to the server is lost
- **THEN** its page shows the banner "Reconnexion…"

### Requirement: The online image refusals are named in both languages

The system SHALL write the four messages of an image refused online (quota full, server disk full, not allowed, not sent) in the language of the interface, each preceded by the name of the file, which is content and SHALL NOT be translated; the texts are those of the scenarios below. They SHALL follow a change of language at once, and both dictionaries SHALL hold their keys.

#### Scenario: The quota message is written in both languages
- **GIVEN** an owner on an online board of a server whose admin quota is smaller than a PNG named `big.png`
- **WHEN** the owner imports `big.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "big.png: The storage space of this board is full." and then "big.png: L'espace de stockage de ce tableau est plein."

#### Scenario: The disk message is written in both languages
- **GIVEN** an owner on an online board of a server whose minimum free disk is larger than its free space
- **WHEN** the owner imports a PNG named `a.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "a.png: The server has no space left for images." and then "a.png: Le serveur n'a plus de place pour les images."

#### Scenario: The reader message is written in both languages
- **GIVEN** an owner and a reader on an online board
- **WHEN** the reader imports a PNG named `a.png` in English, then the owner switches the document to French and the reader imports it again
- **THEN** the reader's alert reads "a.png: You cannot add images to this board." and then "a.png: Vous ne pouvez pas ajouter d'images à ce tableau."

#### Scenario: The sending message is written in both languages
- **GIVEN** an owner on an online board whose upload address is unreachable
- **WHEN** the owner imports a PNG named `a.png` in English, then switches the document to French and imports it again
- **THEN** the alert reads "a.png: The image could not be sent to the server." and then "a.png: L'image n'a pas pu être envoyée au serveur."

#### Scenario: A shown online refusal follows a change of language
- **WHEN** the alert of an image refused for the quota is shown in English and the owner switches the document to French
- **THEN** the alert is written in French and still names the file

### Requirement: The sign-in screens are named in both languages

The sign-in screen, the refusal screen and the screen of a board of another owner (spec `owner-auth`) come before any document, so they SHALL speak the language of the browser: French when its first language starts with `fr`, English otherwise. Their texts are those of the scenarios below; both dictionaries SHALL hold their keys. Provider names (Google, Microsoft) SHALL NOT be translated.

#### Scenario: The sign-in screen is written in English
- **GIVEN** a browser whose language is `en-US`
- **WHEN** a visitor without a session opens an online board as owner
- **THEN** the screen reads "Sign in to open this board" with the buttons "Sign in with Google" and "Sign in with Microsoft"

#### Scenario: The sign-in screen is written in French
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor without a session opens an online board as owner
- **THEN** the screen reads "Connectez-vous pour ouvrir ce tableau" with the buttons "Se connecter avec Google" and "Se connecter avec Microsoft"

#### Scenario: The refusal screen is written in both languages
- **WHEN** an address outside the whitelist signs in, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This account is not an owner of this server. Ask its administrator, or sign in with another account." and then "Ce compte n'est pas propriétaire sur ce serveur. Demandez à son administrateur, ou connectez-vous avec un autre compte."

#### Scenario: The screen of another owner's board is written in both languages
- **WHEN** a signed-in owner opens the board of another owner, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This board belongs to another owner." and then "Ce tableau appartient à un autre propriétaire."

#### Scenario: The sign-in words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the sign-in screens and of the account menu is in both

### Requirement: The account menu is named in both languages

The account button and its menu on an online board (spec `owner-auth`) SHALL follow the language of the interface like the other controls of the top bar: the button is named "Account: <name>" / "Compte : <name>", the field "Display name" / "Nom affiché" and the button "Sign out" / "Se déconnecter". The display name is content and SHALL NOT be translated.

#### Scenario: The account menu follows the language
- **GIVEN** a signed-in owner named "Ada" on its online board in English
- **WHEN** it switches the document to French and opens the account menu
- **THEN** the button is named "Compte : Ada", the field "Nom affiché" and the button "Se déconnecter"

### Requirement: The Share dialog is named in both languages

The Share button and the Share dialog (spec `sharing`) SHALL follow the language of the interface like the other controls of the top bar. Page names are content and SHALL NOT be translated. Both dictionaries SHALL hold their keys.

#### Scenario: The Share dialog is written in English
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** it presses the Share button
- **THEN** the button is named "Share", the dialog "Share", the choices "Guest (can edit)" and "Reader (view only)", the group of checkboxes "Pages shared", and the buttons "Copy link" and "New link"; after Copy link it shows "Link copied"

#### Scenario: The Share dialog is written in French
- **GIVEN** a signed-in owner on its online board in French
- **WHEN** it presses the Share button
- **THEN** the button is named "Partager", the dialog "Partager", the choices "Invité (peut modifier)" and "Lecteur (lecture seule)", the group of checkboxes "Pages partagées", and the buttons "Copier le lien" and "Nouveau lien"; after Copier le lien it shows "Lien copié"

#### Scenario: The confirmation of a new link is written in both languages
- **WHEN** a signed-in owner presses New link, once on a board in English and once on a board in French
- **THEN** the confirmation reads "The current link will stop working. Make a new link?" and then "Le lien actuel cessera de fonctionner. Créer un nouveau lien ?"

### Requirement: The screens of a link are named in both languages

The name screen of a guest link and the screen of a link that no longer works (spec `sharing`) come before any document, so they SHALL speak the language of the browser: French when its first language starts with `fr`, English otherwise. Both dictionaries SHALL hold their keys.

#### Scenario: The name screen is written in both languages
- **WHEN** a visitor opens a guest link, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "Join the board" with the field "Your name" and the button "Join", and then "Rejoindre le tableau" with the field "Votre nom" and the button "Rejoindre"

#### Scenario: The screen of a link that no longer works is written in both languages
- **WHEN** a visitor opens a link with an invented token, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This link no longer works. Ask the owner of the board for a new one." and then "Ce lien ne fonctionne plus. Demandez-en un nouveau au propriétaire du tableau."

#### Scenario: The sharing words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Share dialog, the name screen and the link screen is in both

### Requirement: The owners section of the Share dialog is named in both languages

The owners section of the Share dialog (spec `sharing`) SHALL follow the language of the interface like the rest of the dialog. Display names are content and SHALL NOT be translated. Both dictionaries SHALL hold its keys.

#### Scenario: The owners section is written in English
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** it opens the Share dialog and adds an address that is not on the whitelist
- **THEN** the section is named "Owners", its field "Owner's e-mail address", its buttons "Add" and "Remove", the owner is followed by "(you)", and the refusal reads "This address is not on the list of owners of this server."

#### Scenario: The owners section is written in French
- **GIVEN** a signed-in owner on its online board in French
- **WHEN** it opens the Share dialog and adds an address that is not on the whitelist
- **THEN** the section is named "Propriétaires", its field "Adresse e-mail du propriétaire", its buttons "Ajouter" and "Retirer", the owner is followed by "(vous)", and the refusal reads "Cette adresse ne figure pas dans la liste des propriétaires de ce serveur."

#### Scenario: The confirmation of a removal and an owner not signed in yet are written in both languages
- **WHEN** a signed-in owner adds a whitelisted address that never signed in and presses Remove on it, once on a board in English and once on a board in French
- **THEN** the list shows "Not signed in yet" and the confirmation reads "Remove this owner from the board?", and then "Pas encore connecté" and "Retirer ce propriétaire du tableau ?"

#### Scenario: The owner words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the owners section is in both

### Requirement: The documents page is named in both languages

The documents page and the screen of a board in the trash (spec `documents-page`) come before any document, so they SHALL speak the language of the browser: French when its first language starts with `fr`, English otherwise. The title of a copy is made in that language. The "My boards" entry of the account menu SHALL follow the language of the interface like the rest of the menu. Board titles are content and SHALL NOT be translated. Both dictionaries SHALL hold their keys.

#### Scenario: The documents page is written in English
- **GIVEN** a browser whose language is `en-US` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and presses Delete on "Plan"
- **THEN** the page reads the banner "This server has no backup policy. Remember to export your important boards locally.", the sections "My boards", "Shared with me" and "Trash", the field "Search boards", the buttons "New board", "Rename", "Duplicate", "Share" and "Delete", and the confirmation "Move this board to the trash?"; in the trash the buttons "Restore" and "Delete forever" and the confirmation "Delete this board forever? This cannot be undone."

#### Scenario: The documents page is written in French
- **GIVEN** a browser whose language is `fr-FR` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and presses Supprimer on "Plan"
- **THEN** the page reads the banner "Ce serveur ne fait pas l'objet d'une politique de sauvegarde. Pensez à exporter vos boards importants en local.", the sections "Mes tableaux", "Partagés avec moi" and "Corbeille", the field "Rechercher un tableau", the buttons "Nouveau tableau", "Renommer", "Dupliquer", "Partager" and "Supprimer", and the confirmation "Mettre ce tableau à la corbeille ?"; in the trash the buttons "Restaurer" and "Supprimer définitivement" and the confirmation "Supprimer définitivement ce tableau ? Cette action est irréversible."

#### Scenario: An untitled board and a copy are named in both languages
- **WHEN** a signed-in owner duplicates a board without a title, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the list shows "Untitled board" and "Copy of Untitled board", and then "Tableau sans titre" and "Copie de Tableau sans titre"

#### Scenario: The screen of a board in the trash is written in both languages
- **WHEN** a signed-in owner opens a board of its trash, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This board is in the trash. Restore it from My boards." and then "Ce tableau est dans la corbeille. Restaurez-le depuis Mes tableaux."

#### Scenario: The My boards entry follows the language
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** it switches the document to French and opens the account menu
- **THEN** the menu holds "Mes tableaux"

#### Scenario: The documents words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the documents page, of the screen of a board in the trash and of the My boards entry is in both

### Requirement: Import and download are named in both languages

The Import a board and Download buttons and the import refusals of the documents page (spec `documents-page`) SHALL speak the language of the browser, like the rest of the page; the alert of a save waiting for images (spec `document-file`) SHALL follow the language of the interface. The name of a file is content and SHALL NOT be translated. Both dictionaries SHALL hold their keys.

#### Scenario: Import and download are written in English
- **GIVEN** a browser whose language is `en-US` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and imports a file `notes.ttufx` that is not an archive
- **THEN** the page reads the buttons "Import a board" and "Download", and the message "notes.ttufx could not be imported: it is not a valid TimeToUnfix file."

#### Scenario: Import and download are written in French
- **GIVEN** a browser whose language is `fr-FR` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and imports a file `notes.ttufx` that is not an archive
- **THEN** the page reads the buttons "Importer un tableau" and "Télécharger", and the message "notes.ttufx n'a pas pu être importé : ce n'est pas un fichier TimeToUnfix valide."

#### Scenario: Every import refusal is named in both languages
- **WHEN** a signed-in owner imports, in an `en-US` browser and in an `fr-FR` browser, a file of a newer format, a file beyond the quota, a file with a refused image and a file the server refuses as too large (`too-large` or `too-large-unpacked`)
- **THEN** the page reads "<file> could not be imported: it was made by a newer version of TimeToUnfix.", "<file> could not be imported: your storage quota is full." and "<file> could not be imported: one of its images is not accepted." and "<file> could not be imported: it is too large.", and then "<file> n'a pas pu être importé : il a été créé par une version plus récente de TimeToUnfix.", "<file> n'a pas pu être importé : votre quota de stockage est plein." and "<file> n'a pas pu être importé : une de ses images n'est pas acceptée." et "<file> n'a pas pu être importé : il est trop volumineux."

#### Scenario: The import and download words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the import, the download and the save waiting for images is in both

### Requirement: The presence is named in both languages

The list of participants, the label of a pointer and the lock of a held element (spec `presence`) SHALL follow the language of the interface like the other controls of the top bar: the marker of the participant itself " (you)" / " (vous)", the fallback names "Owner" / "Propriétaire", "Guest" / "Invité" and "Reader" / "Lecteur", the lock "Selected by <name>" / "Sélectionné par <name>", the avatar of the others "<n> more participants" / "<n> autres participants", and the list itself "Participants" / "Participants". A name a participant gave or the display name of an owner is content and SHALL NOT be translated. Switching the language SHALL rename them at once, the document SHALL hold none of these words, and both dictionaries SHALL hold their keys.

#### Scenario: The presence is written in English
- **GIVEN** a signed-in owner named "Ada" and a reader on the same online board in English, holding one Post-it
- **WHEN** Ada selects the Post-it
- **THEN** Ada's top bar holds a list named "Participants" with the avatars "Ada (you)" and "Reader", and the reader's page shows over the Post-it a lock named "Selected by Ada"

#### Scenario: The presence is written in French
- **GIVEN** a signed-in owner named "Ada" and a reader on the same online board in French, holding one Post-it
- **WHEN** Ada selects the Post-it
- **THEN** Ada's top bar holds a list named "Participants" with the avatars "Ada (vous)" and "Lecteur", and the reader's page shows over the Post-it a lock named "Sélectionné par Ada"

#### Scenario: The presence words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the list of participants, of the pointer and of the lock is in both

### Requirement: The facilitation is named in both languages

The words of the facilitation (spec `facilitation`) SHALL follow the language of the interface: the toggle "Lead the workshop" / "Animer l'atelier" and the status "Following <name>" / "Vous suivez <name>". A name is content and SHALL NOT be translated. Switching the language SHALL rename them at once, and both dictionaries SHALL hold their keys.

#### Scenario: The facilitation is written in English
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board in English
- **WHEN** Ada presses the button named "Lead the workshop"
- **THEN** Bob's top bar shows "Following Ada"

#### Scenario: The facilitation is written in French
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board in French
- **WHEN** Ada presses the button named "Animer l'atelier"
- **THEN** Bob's top bar shows "Vous suivez Ada"

#### Scenario: The facilitation words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Lead button and of the follow status is in both

### Requirement: Versions are named in both languages

The Versions button and dialog of the documents page (spec `document-versions`) SHALL speak the language of the browser, like the rest of the page: their words, their messages, their confirmation, and the date and time of each version, written in the format of that language. Both dictionaries SHALL hold their keys.

#### Scenario: The versions are written in English
- **GIVEN** a browser whose language is `en-US`, a signed-in owner with a board "Plan" holding one version made by a restore
- **WHEN** it opens the documents page and presses Versions on "Plan"
- **THEN** the page reads the button "Versions", the dialog title "Versions of Plan", the mark "Before restore" and the button "Restore", and the date of the version is written in English

#### Scenario: The versions are written in French
- **GIVEN** a browser whose language is `fr-FR`, a signed-in owner with a board "Plan" holding one version made by a restore
- **WHEN** it opens the documents page and presses Versions on "Plan"
- **THEN** the page reads the button "Versions", the dialog title "Versions de Plan", the mark "Avant restauration" and the button "Restaurer", and the date of the version is written in French

#### Scenario: The version words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Versions button and dialog ("No version yet.", "Version restored.", the confirmation and the refusals included) is in both

### Requirement: The privacy page is written in both languages

The privacy page (spec `privacy`) and its "Privacy" links SHALL speak the language of the browser, French for a French browser and English otherwise, like the documents page: its title, its sections and their texts (the retention of each kind of data and what the data is used for included), the number of days, and the country of the server, named in that language. Both dictionaries SHALL hold their keys.

#### Scenario: The privacy page is written in English
- **GIVEN** a browser whose language is `en-US`, and a server configured with `privacy_country = "DE"`, a trash of 30 days and versions of 7 days
- **WHEN** a visitor opens `/privacy`
- **THEN** the page reads the title "Privacy", the sections "What is stored", "What it is used for", "Where", "How long", "Backups", "Cookies", "Deleting your data" and "Contact", the country "Germany", "30 days" and "7 days"

#### Scenario: The privacy page is written in French
- **GIVEN** a browser whose language is `fr-FR`, and a server configured with `privacy_country = "DE"`, a trash of 30 days and versions of 7 days, and neither `privacy_contact` nor `log_retention_days`
- **WHEN** a visitor opens `/privacy`
- **THEN** the page reads the title "Confidentialité", the sections "Ce qui est conservé", "À quoi elles servent", "Où", "Combien de temps", "Sauvegardes", "Cookies", "Supprimer vos données" and "Contact", the country "Allemagne", "30 jours", "7 jours", "Ce serveur n'indique aucun contact." and "L'hébergeur de ce serveur décide combien de temps il les garde."

#### Scenario: The privacy link follows the language
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor without a session opens the sign-in screen of a board
- **THEN** the screen shows the link "Confidentialité"

#### Scenario: The privacy words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the privacy page and its link is in both, non-empty

#### Scenario: The purpose of the data is written in French
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor opens `/privacy`
- **THEN** the section "À quoi elles servent" reads "Les données servent uniquement à faire fonctionner l'application : la connexion, la conservation et le partage des tableaux, et la collaboration en direct." and "Aucun usage commercial, aucune publicité, aucune vente ni transmission à des tiers, aucun pistage ni mesure d'audience."

### Requirement: The account deletion is written in both languages

The Account section of the documents page, the confirmation dialog of the deletion (its note on signing in again and the message of a refused re-authentication included) and the message after it (spec `documents-page`) SHALL speak the language of the browser. Both dictionaries SHALL hold their keys.

#### Scenario: The account deletion is written in English
- **GIVEN** a browser whose language is `en-US` and a signed-in owner on the documents page
- **WHEN** it presses "Delete my account"
- **THEN** the page reads the section "Account", the dialog title "Delete your account?", the buttons "Cancel" and "Delete my account"

#### Scenario: The account deletion is written in French
- **GIVEN** a browser whose language is `fr-FR` and a signed-in owner on the documents page
- **WHEN** it presses "Supprimer mon compte", then "Supprimer mon compte" in the dialog
- **THEN** the page read the section "Compte", the dialog title "Supprimer votre compte ?" and the button "Annuler", and then shows the sign-in screen with "Votre compte a été supprimé."

#### Scenario: The account deletion words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Account section, the dialog, its refusal, its note on signing in again, the message of a refused re-authentication and the message after the deletion is in both, non-empty

#### Scenario: The re-authentication messages are written in French
- **WHEN** the French dictionary is read
- **THEN** the note of the dialog reads "Vous devrez peut-être vous reconnecter pour confirmer." and the message of a refused re-authentication "Votre connexion n'a pas pu être confirmée. Votre compte n'a pas été supprimé."

### Requirement: The refusal of an import while another runs is named in both languages

The reason of an import refused because another import of the same owner runs (spec `documents-page`, "An owner runs one import at a time") SHALL speak the language of the browser, like the other import refusals: "an import is already running; wait for it to finish." in English and "un import est déjà en cours ; attendez qu'il se termine." in French, after the name of the file, which is content and SHALL NOT be translated. Both dictionaries SHALL hold its key.

#### Scenario: The refusal of an import while another runs is written in French
- **GIVEN** a browser whose language is `fr-FR`, a signed-in owner A on the documents page, and an import of A whose body is only half sent
- **WHEN** A presses Importer un tableau and chooses a valid `plan.ttufx`
- **THEN** the page shows "plan.ttufx n'a pas pu être importé : un import est déjà en cours ; attendez qu'il se termine."

#### Scenario: The words of the refusal of an import while another runs are in both dictionaries
- **WHEN** the English and French dictionaries are read
- **THEN** both hold the key of this reason, "an import is already running; wait for it to finish." in English and "un import est déjà en cours ; attendez qu'il se termine." in French

### Requirement: Creating a version is named in both languages

The "Create a version" button of the Versions dialog (spec `document-versions`), its message, its refusal and the "Created by hand" mark SHALL speak the language of the browser, like the rest of the dialog. Both dictionaries SHALL hold their keys.

#### Scenario: Creating a version is written in English
- **GIVEN** a browser whose language is `en-US`, and a signed-in owner with a board "Plan"
- **WHEN** it opens the documents page, presses Versions on "Plan", then the button "Create a version"
- **THEN** the dialog reads "Version created." and the version listed first is marked "Created by hand"

#### Scenario: Creating a version is written in French
- **GIVEN** a browser whose language is `fr-FR`, and a signed-in owner with a board "Plan"
- **WHEN** it opens the documents page, presses Versions on "Plan", then the button "Créer une version"
- **THEN** the dialog reads "Version créée." and the version listed first is marked "Créée à la main"

#### Scenario: The words of creating a version are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** the button "Create a version", the message "Version created.", the refusal "The version could not be created." and the mark "Created by hand" are in both, the French ones reading "Créer une version", "Version créée.", "La version n'a pas pu être créée." and "Créée à la main"

### Requirement: The touch input is named in both languages

The buttons of the touch toolbar, the name of that toolbar and the notice of a phone (spec `touch-input`) SHALL speak the language of the browser, like the rest of the page. Both dictionaries SHALL hold their keys.

#### Scenario: The touch toolbar is written in English
- **GIVEN** a browser emulating a tablet whose language is `en-US`
- **WHEN** it opens the board page
- **THEN** the toolbar "Touch tools" holds the buttons "Post-it", "Edit text", "Undo" and "Redo"

#### Scenario: The touch toolbar is written in French
- **GIVEN** a browser emulating a tablet whose language is `fr-FR`
- **WHEN** it opens the board page
- **THEN** the toolbar "Outils tactiles" holds the buttons "Post-it", "Modifier le texte", "Annuler" and "Rétablir"

#### Scenario: The phone notice is written in French
- **GIVEN** a browser emulating a phone whose language is `fr-FR`
- **WHEN** it opens the board page
- **THEN** the page shows the notice "Lecture seule sur un téléphone"

#### Scenario: The words of the touch input are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** "Touch tools", "Post-it", "Edit text", "Undo", "Redo" and "View only on a phone" are in both, the French ones reading "Outils tactiles", "Post-it", "Modifier le texte", "Annuler", "Rétablir" and "Lecture seule sur un téléphone"

### Requirement: The navigation choice is named in both languages

The system SHALL write the names of the navigation choice of the zoom cluster (see "The cluster opens with the navigation choice" in `zoom-controls`) in the language of the interface, with the same rules as the rest of the interface (no visible word on the buttons, no name that falls back to a key, no empty label): the group SHALL be named "Navigation" in both languages; the Trackpad button SHALL be named "Trackpad navigation" in English and "Navigation au pavé tactile" in French, and the Mouse button "Mouse navigation" and "Navigation à la souris"; the tooltip of the pressed button SHALL be its name, and the tooltip of the button that is not pressed SHALL be "Switch to trackpad navigation" or "Switch to mouse navigation" in English and "Passer à la navigation au pavé tactile" or "Passer à la navigation à la souris" in French. The rows of the Camera group of the Help dialog (see "The Shortcuts tab lists the commands in groups" in `help-dialog`) SHALL be labelled "Pan (trackpad)", "Zoom (trackpad)", "Zoom (mouse)", "Choose trackpad or mouse navigation (buttons at the bottom right)", "Pan with the hand" and "Pan with the middle button" in English, and "Déplacer la vue (pavé tactile)", "Zoom (pavé tactile)", "Zoom (souris)", "Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)", "Déplacer la vue avec la main" and "Déplacer la vue avec le bouton du milieu" in French; the names of their keys and gestures are not translated, as for the other rows. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys.

#### Scenario: The navigation buttons are named in both languages
- **WHEN** the interface is in French with Trackpad as the mode and the user switches to English
- **THEN** the Trackpad button is named "Navigation au pavé tactile" then "Trackpad navigation", the Mouse button "Navigation à la souris" then "Mouse navigation", and their group "Navigation" both times

#### Scenario: The navigation tooltips are written in both languages
- **WHEN** the interface is in French with Trackpad as the mode, the pointer rests on the Mouse button and then on the Trackpad button, and the same is done in English
- **THEN** the tooltips read "Passer à la navigation à la souris" and "Navigation au pavé tactile" in French, then "Switch to mouse navigation" and "Trackpad navigation" in English

#### Scenario: The Camera rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the six rows of the Camera group are labelled "Déplacer la vue (pavé tactile)", "Zoom (pavé tactile)", "Zoom (souris)", "Choisir la navigation au pavé tactile ou à la souris (boutons en bas à droite)", "Déplacer la vue avec la main" and "Déplacer la vue avec le bouton du milieu", then "Pan (trackpad)", "Zoom (trackpad)", "Zoom (mouse)", "Choose trackpad or mouse navigation (buttons at the bottom right)", "Pan with the hand" and "Pan with the middle button"

#### Scenario: The words of the navigation are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the navigation group, of its two buttons, of their two switch tooltips and of the six Camera rows, with no empty value

### Requirement: The Hand tool is named in both languages

The system SHALL name the Hand toggle of the zoom cluster (see "The cluster holds the Hand toggle" in `zoom-controls`) "Hand (H)" in English and "Main (H)" in French, as its accessible name and its tooltip, and SHALL label the two rows it adds to the Camera group of the Help dialog "Hand tool" and "Back to the selection tool" in English, "Outil main" and "Revenir à l'outil de sélection" in French; the names of their keys are not translated. The names SHALL follow a change of language at once, and both dictionaries SHALL hold the same keys, with no empty value.

#### Scenario: The Hand toggle is named in both languages
- **WHEN** the interface is in French, the pointer rests on the Hand toggle, and the user switches to English and rests the pointer on it again
- **THEN** the toggle is named "Main (H)" with the tooltip "Main (H)" in French, then "Hand (H)" with the tooltip "Hand (H)" in English

#### Scenario: The Hand rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the last two rows of the Camera group are labelled "Outil main" and "Revenir à l'outil de sélection", then "Hand tool" and "Back to the selection tool"

#### Scenario: The words of the Hand tool are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the Hand toggle and of the two Help rows, with no empty value

### Requirement: The fit and the zoom shortcuts are named in both languages

The system SHALL name the fit entry of the zoom menu (see "The number opens a menu of four levels" in `zoom-controls`) "Fit to content" in English and "Ajuster au contenu" in French, as its accessible name and its visible text, and SHALL write its key "Shift+1" the same way in both languages, with no translation of the key. The five rows that the Camera group of the Help dialog gains (see "The Shortcuts tab lists the commands in groups" in `help-dialog`) SHALL be labelled "Zoom in", "Zoom out", "Zoom to 100 %", "Fit to content" and "Fit to the selection" in English, and "Zoom avant", "Zoom arrière", "Zoom à 100 %", "Ajuster au contenu" and "Ajuster à la sélection" in French; the names of their keys are not translated. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys, with no empty value.

#### Scenario: The fit entry is named in both languages
- **WHEN** the interface is in French, the user opens the zoom menu, closes it, switches to English and opens it again
- **THEN** the last entry of the menu is "Ajuster au contenu" and then "Fit to content", and it shows "Shift+1" both times

#### Scenario: The zoom and fit rows of the Help dialog follow the language
- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the five rows between the middle-button row and the Hand row are labelled "Zoom avant", "Zoom arrière", "Zoom à 100 %", "Ajuster au contenu" and "Ajuster à la sélection", then "Zoom in", "Zoom out", "Zoom to 100 %", "Fit to content" and "Fit to the selection", and their keys are the same both times

#### Scenario: The words of the fit are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** both hold the keys of the fit entry and of the five Help rows, with no empty value

### Requirement: The items of the context menus are named in both languages

The system SHALL write the items the menus of `stacking-order` gain in the language of the document, as the rest of the menu: Cut, Copy, Paste, Duplicate, Delete, Select all, Fit to content and Zoom to 100 % in English; Couper, Copier, Coller, Dupliquer, Supprimer, Tout sélectionner, Ajuster au contenu and Zoom à 100 % in French, the words of the Help table and of the zoom menu. The shortcuts SHALL be written the same in both languages.

#### Scenario: The menu of the selection is labelled in French
- **WHEN** the language of the document is French and the user right clicks a selected Post-it
- **THEN** the menu reads Couper, Copier, Coller, Dupliquer, then the four stacking items, Verrouiller and Supprimer, in that order

#### Scenario: The board menu is labelled in French
- **WHEN** the language of the document is French and the user right clicks an empty place of the board
- **THEN** the menu reads Coller, Tout sélectionner, Ajuster au contenu and Zoom à 100 %, in that order

#### Scenario: The board menu is labelled in English
- **WHEN** the language of the document is English and the user right clicks an empty place of the board
- **THEN** the menu reads Paste, Select all, Fit to content and Zoom to 100 %, in that order

### Requirement: The notice of a refused clipboard is translated

The system SHALL write the notice of a refused read of the clipboard (see `clipboard`, "A refused read of the clipboard shows a notice") in the language of the interface: "The browser does not let the page read the clipboard: paste with Ctrl+V." in English and "Le navigateur ne laisse pas la page lire le presse-papiers : collez avec Ctrl+V." in French, with Cmd+V in place of Ctrl+V on macOS.

#### Scenario: The notice of a refused clipboard is in French
- **WHEN** the language of the interface is French, the browser refuses the page the reading of the clipboard on a system other than macOS, and the user chooses Paste in the board menu
- **THEN** the alert reads "Le navigateur ne laisse pas la page lire le presse-papiers : collez avec Ctrl+V."

### Requirement: The Tools dialog of a page is named in both languages

The system SHALL write the Tools… action of the menu of actions of a page row and every word of the Tools dialog of a page (see "Setting the tool set of a page from its menu" in `pages`) in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys, with no name that falls back to a key and no empty label. The words SHALL be, in English and then in French: the action "Tools…" and "Outils…"; the name of the dialog "Tools of the page “<name>”" and "Outils de la page « <name> »"; the families "unFIX" and "unFIX", "Common" and "Commun", "Diagram" and "Diagramme", "Presentation" and "Présentation"; the columns "Owner" and "Propriétaire", "Participants" and "Participants"; the accessible name of a switch "<family> for <column>" and "<family> pour <column>" (for example "Diagram for Participants" and "Diagramme pour Participants"); the Close button "Close" and "Fermer". The name of a page is content: it SHALL NOT be translated. The dialog being modal, it SHALL open in the language that the window has. No word of the interface SHALL be written into the document by the dialog: the tool set of a page holds the names of the families of the file format only (see `document-file`, "The tool set of a page travels in the file").

#### Scenario: The Tools dialog follows the language
- **WHEN** the interface is in French, the user opens the Tools dialog of the page "Cible", closes it, switches to English and opens it again
- **THEN** the first time the dialog is named "Outils de la page « Cible »", its rows read unFIX, Commun, Diagramme and Présentation, its columns Propriétaire and Participants, and its button Fermer; the second time it is named "Tools of the page “Cible”", its rows read unFIX, Common, Diagram and Presentation, its columns Owner and Participants, and its button Close

#### Scenario: The Tools action is named in French
- **WHEN** the interface is in French and the user opens the menu of actions of a page row
- **THEN** the fourth action reads "Outils…"
