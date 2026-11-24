## ADDED Requirements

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

## MODIFIED Requirements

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
