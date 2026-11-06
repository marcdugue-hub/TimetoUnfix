## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: The behavior settings button and its panel are named in both languages

The system SHALL write, in the language of the interface (see "The interface speaks English unless the document records French") and with the same rules as the rest of the interface (no visible word on the button, no name that falls back to a key, no empty label): the accessible name and the tooltip of the settings button of the Display group, "Behavior settings" in English and "Réglages du comportement" in French, and the accessible name of the settings panel, which SHALL be the same. The seven switches of the panel keep the names that the interface gives them. The names SHALL follow a change of language at once, without a reload, and the two dictionaries SHALL hold the same keys.

#### Scenario: The settings button is named in both languages
- **WHEN** the interface is in French and the user switches to English
- **THEN** the settings button of the Display group is named "Réglages du comportement" then "Behavior settings", and its tooltip carries the same name

#### Scenario: The panel is named in both languages
- **WHEN** the settings panel is unfolded in French, the user switches to English (the dialog of the language takes the focus, which folds the panel) and unfolds the panel again
- **THEN** the panel is named "Réglages du comportement" then "Behavior settings", and no switch of it has an empty name

## REMOVED Requirements

### Requirement: The interface speaks French or English
**Reason**: The host locale no longer picks the language of a new document: English is the default, so the scenarios that named a French start or a host-locale fallback are replaced.
**Migration**: Read "The interface speaks English unless the document records French"; the language is chosen with the View menu and the Properties dialog as before.

### Requirement: The dialogs of the shell speak the language of the window
**Reason**: A document that records no language is asked about in English whatever the host locale, so the scenario of a French host asking in French is replaced.
**Migration**: Read "The dialogs of the shell speak the language of the window, English by default".
