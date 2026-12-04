## ADDED Requirements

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
