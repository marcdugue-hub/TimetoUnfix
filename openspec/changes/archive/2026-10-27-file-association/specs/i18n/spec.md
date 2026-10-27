# Spec Delta

## ADDED Requirements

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
languages. A window whose document records a language chosen with the language control SHALL show the
submenu in that language without a reload and without opening a window, and two windows SHALL show
the submenu in their own words in turn as the focus moves between them. When the application has no
window (macOS, see `desktop-shell`), the submenu SHALL follow the language of the host. These words
belong to the shell: they SHALL put no word of the interface and no name of a language into the
document or into the `.ttufx` file.

#### Scenario: The recent menu follows the language of the window

- **WHEN** the desktop app runs on a host whose locale is French, the user opens `plan.ttufx`, and then chooses English with the language control of the window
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
