# Spec Delta

## MODIFIED Requirements

### Requirement: The interface speaks French or English

The system SHALL show every tooltip, accessible name and message of the interface in French or in
English. The language of a window SHALL be the language that its document records when the document
records one, and otherwise the locale reported by the host: French when that locale is French,
whatever the region, and English otherwise. A new or blank document SHALL start with the language of
the host and SHALL record no language of its own. Opening a file SHALL apply the language of its
document to the interface of the window that shows it, at once and without a reload, and SHALL leave
the window where the user asked as it was, so that two windows SHALL be able to show two languages at
the same time and a change of language in one SHALL NOT reach the other. The user SHALL be able to
change the language at any time with the Language submenu of the View menu of the desktop app (see
`desktop-shell`) and with the Language selector of the Properties dialog, in every build (see
`document-properties`), and with nothing else: the toolbar holds no language control (see
`icon-toolbar`). The change SHALL take effect at once, without reloading the page, SHALL write the chosen language into
the document of that window (see `document-file`), and SHALL leave the shapes, the settings, the
selection, the armed tool, the camera and an open text exactly as they were. A document that never
had a language chosen SHALL keep following the locale of the host wherever it is opened. A text that
has no translation SHALL fall back to English rather than show a key. The toolbar shows no visible
text (see `icon-toolbar`), so the language of the commands is the language of their tooltips and
accessible names.

#### Scenario: A French locale starts in French
- **WHEN** the board is opened on a new document with a French locale (for example `fr-CA`)
- **THEN** the accessible names of the Open and Save buttons, of the switches and of the palette tiles are in French, and the document records no language

#### Scenario: Any other locale starts in English
- **WHEN** the board is opened on a new document with a German locale
- **THEN** the same accessible names are in English, and the document records no language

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

#### Scenario: A file without a language follows the host locale
- **WHEN** a window whose host locale is French opens a file whose document records no language
- **THEN** the interface of the new window is in French, and the document of the new window still records no language

#### Scenario: The language of a document is remembered by its file
- **WHEN** the interface is in English, the user switches to French, saves, and a fresh window whose host locale is English opens the saved file
- **THEN** the interface of the new window is in French and the Language selector of its Properties dialog shows "Français"

### Requirement: The dialogs of the shell speak the language of the window

The system SHALL write the native dialogs that the desktop shell shows about the unsaved work of a
document in the language that the document of the window records, and in the language of the host
when that document records none, with the rule of the interface: French for a French locale,
whatever the region, and English otherwise. The question asked when a modified window closes, and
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

#### Scenario: A French host asks in French
- **WHEN** the desktop app starts on a host whose locale is French, the user drags a Base in a window and closes it
- **THEN** the question is asked in French, its three answers are "Enregistrer", "Ne pas enregistrer" and "Annuler", and the question names that window with the title it shows

#### Scenario: The question follows the language of the document
- **WHEN** the desktop app runs on a host whose locale is French, the user chooses English in the Language submenu of the View menu of a window, drags a Base in it, and closes it
- **THEN** the question is asked in English, with the answers "Save", "Don't Save" and "Cancel"

#### Scenario: The refusal of a file in use follows the language of the window
- **WHEN** a window whose document records French chooses Save As with the path of the file another window holds
- **THEN** the message says "Ce fichier est ouvert dans une autre fenêtre." in French and is acknowledged with "OK"

#### Scenario: Two windows ask in their own language as the quit goes
- **WHEN** two windows hold modified documents, the first records French and the second English, and the user quits the application
- **THEN** the first question is asked in French and the second in English, and the document, the file and the history of neither window change with the language of its dialog

### Requirement: The Open Recent menu speaks the language of the window

The system SHALL write the **Open Recent** submenu of the File menu and the messages that the shell
shows about a file it cannot read in the language of the focused window, with the rule of the
interface: the language that the document of that window records, and the locale of the host when it
records none, French for a French locale, whatever the region, and English otherwise. The submenu
SHALL be written "Open Recent" in English and "Ouvrir un fichier récent" in French, and its clear
entry "Clear menu" in English and "Effacer le menu" in French, each from a key of its own. The
message about a file that no longer exists SHALL say "This file no longer exists." in English and
"Ce fichier n'existe plus." in French; the message about a file that cannot be read SHALL say "This
file could not be opened." in English and "Ce fichier n'a pas pu être ouvert." in French; both SHALL
name the file as content, which SHALL NOT be translated, and SHALL be acknowledged with "OK" in both
languages. A window whose document records a language chosen in the View menu or in the Properties dialog SHALL show the
submenu in that language without a reload and without opening a window, and two windows SHALL show
the submenu in their own words in turn as the focus moves between them. When the application has no
window (macOS, see `desktop-shell`), the submenu SHALL follow the language of the host. These words
belong to the shell: they SHALL put no word of the interface and no name of a language into the
document or into the `.ttufx` file.

#### Scenario: The recent menu follows the language of the window

- **WHEN** the desktop app runs on a host whose locale is French, the user opens `plan.ttufx`, and then chooses English in the Language submenu of the View menu of the window
- **THEN** the submenu is written "Ouvrir un fichier récent" with the clear entry "Effacer le menu", then "Open Recent" with "Clear menu", without a reload, and no window is opened

#### Scenario: A missing file is reported in the language of the window

- **WHEN** the recent files hold a file that was deleted, the focused window records French, and the user chooses that entry
- **THEN** the message says "Ce fichier n'existe plus." and is acknowledged with "OK"

#### Scenario: A file that cannot be opened is reported in the language of the window

- **WHEN** the recent files hold a file that was replaced by a folder of the same name, the focused window records English, and the user chooses that entry
- **THEN** the message says "This file could not be opened." and is acknowledged with "OK"

#### Scenario: Two windows show their own recent words in turn

- **WHEN** a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the Open Recent submenu is written in French while the first has the focus and in English while the second has it, and neither document changes

## ADDED Requirements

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
