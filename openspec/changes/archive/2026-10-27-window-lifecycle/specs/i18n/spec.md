# Spec Delta

## ADDED Requirements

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
with the language control SHALL show its next dialog in that language, without a reload; the dialogs
of two windows SHALL follow the language of each in turn; and a change of language SHALL change
nothing in the document, the file or the history. These dialogs belong to the shell: they SHALL put
no word of the interface and no name of a language into the document or into the `.ttufx` file.

#### Scenario: A French host asks in French

- **WHEN** the desktop app starts on a host whose locale is French, the user drags a Base in a window
  and closes it
- **THEN** the question is asked in French, its three answers are "Enregistrer", "Ne pas enregistrer"
  and "Annuler", and the question names that window with the title it shows

#### Scenario: The question follows the language of the document

- **WHEN** the desktop app runs on a host whose locale is French, the user chooses English with the
  language control of a window, drags a Base in it, and closes it
- **THEN** the question is asked in English, with the answers "Save", "Don't Save" and "Cancel"

#### Scenario: The refusal of a file in use follows the language of the window

- **WHEN** a window whose document records French chooses Save As with the path of the file another
  window holds
- **THEN** the message says "Ce fichier est ouvert dans une autre fenêtre." in French and is
  acknowledged with "OK"

#### Scenario: Two windows ask in their own language as the quit goes

- **WHEN** two windows hold modified documents, the first records French and the second English, and
  the user quits the application
- **THEN** the first question is asked in French and the second in English, and the document, the
  file and the history of neither window change with the language of its dialog
