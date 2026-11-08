## MODIFIED Requirements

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
- **THEN** the labels of the source, of the license and of the version are in French, then in English, and the eight credits are written the same way in both languages

#### Scenario: The page rows of the Help dialog follow the language

- **WHEN** the Help dialog is open on the Shortcuts tab in French and then in English
- **THEN** the rows of the Pages group are labelled "Page précédente" and "Page suivante", then "Previous page" and "Next page", and their keys are "Page Up" and "Page Down" both times

## ADDED Requirements

### Requirement: The page control and its menus are named in both languages

The system SHALL write every word of the page control, of the page list, of the menus of actions, of the rename field and of the confirmation of a deletion (see `pages`) in French or in English, following the language of the interface, with the same rules as the rest of the interface: no name that falls back to a key, no empty label, and a switch of language that needs no reload. The words SHALL be, in English and then in French: the accessible name of the control "Page: <name>" and "Page : <name>"; the name of the list "Pages" and "Pages"; the create row "Create a new page" and "Créer une nouvelle page"; the name of a "..." button "Actions for <name>" and "Actions de <name>"; the actions "Rename" and "Renommer", "Duplicate" and "Dupliquer", "Delete" and "Supprimer", "Move up" and "Monter", "Move down" and "Descendre"; the tooltip of a disabled Delete "A document keeps at least one page" and "Un document garde au moins une page"; the tooltip of a disabled Move up "Already the first page" and "Déjà la première page", and of a disabled Move down "Already the last page" and "Déjà la dernière page"; the rename field "Page name" and "Nom de la page"; the confirmation dialog "Delete page" and "Supprimer la page", its text "Delete the page “<name>” and everything on it?" and "Supprimer la page « <name> » et tout son contenu ?", and its buttons "Delete" and "Supprimer", "Cancel" and "Annuler"; the name of a copy "<name> copy" and "<name> (copie)". The names of the pages are data of the document and SHALL NOT be translated: a name the user gave stays as it is, and the default name "Page N" given by the core is the same in both languages. The two dictionaries SHALL hold the same keys. The entries of the View menu that change the page are named by the shell (see `desktop-shell`, "The View menu changes the page").

#### Scenario: The control and the list follow the language
- **WHEN** the interface is in French, the user opens the page list and closes it, switches to English and opens it again
- **THEN** the list is named "Pages" both times, the create row reads "Créer une nouvelle page" and then "Create a new page", and the accessible name of the control is "Page : Page 1" and then "Page: Page 1"

#### Scenario: The menu of actions follows the language
- **WHEN** the interface is in French and the user opens the menu of actions of a row, closes it, switches to English and opens it again
- **THEN** the actions read "Renommer", "Dupliquer", "Supprimer", "Monter" and "Descendre", and then "Rename", "Duplicate", "Delete", "Move up" and "Move down"

#### Scenario: The confirmation is written in both languages
- **WHEN** the interface is in French and the user asks to delete the page "Cible", which holds a Base, cancels, switches to English and asks again
- **THEN** the dialog is named "Supprimer la page", its text names « Cible » and its buttons read "Supprimer" and "Annuler", and then it is named "Delete page" with the buttons "Delete" and "Cancel"

#### Scenario: A page name is not translated
- **WHEN** a document holds the pages "Page 1" and "Target" and the user switches the interface from English to French
- **THEN** the list still shows "Page 1" and "Target", and the document is unchanged

#### Scenario: The page words are in both dictionaries
- **WHEN** the dictionaries of both languages are compared
- **THEN** each key of the page control, of its menus, of the rename field, of the confirmation and of the copy name exists in both, with a non-empty value
