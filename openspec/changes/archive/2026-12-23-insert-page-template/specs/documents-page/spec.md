## MODIFIED Requirements

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens), and Import a board and then New board from template secondary buttons (the `--ttufx-button-*` tokens), all three inside the card "My boards", after its heading and before its first board; no button SHALL stand between the header of the page and that card. New template SHALL be a primary button inside the card "Templates", after its heading. The More button of a board row and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete SHALL also be the last item of the More menu of a template row, set apart by a separator and in the danger colour. Delete forever, Delete my account, the button Delete my account of its confirmation dialog and the button Delete of the confirmation of a template's deletion SHALL wear the danger colour, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board and New board from template have the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, New board from template comes right after Import a board, and the three are inside the card "My boards", below its heading and above the row of "Plan"

#### Scenario: New template leads the Templates card
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the documents page
- **THEN** New template has the background `#0b57d0` and the text `#ffffff` and is inside the card "Templates", below its heading and above the row of "Crews"

#### Scenario: The deletion of a template wears the danger colour
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the More menu of "Crews" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page and opens the More menu of "Plan"
- **THEN** Delete is the last item of the menu, a separator sits between Download and Delete and nowhere else, and the items Rename, Duplicate, Share, Versions and Download follow one another without a separator

#### Scenario: The destructive actions wear the danger colour
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A opens the documents page and opens the More menu of "Plan", then closes it and presses Delete my account
- **THEN** Delete in the menu has the text `#b3261e`, Delete forever of "Old", Delete my account of the Account section and Delete my account of the dialog have the text or background `#b3261e` and a border `#b3261e`, while More of "Plan", Rename in the menu, Restore of "Old" and Cancel of the dialog have the text `#1a1a1a`

## ADDED Requirements

### Requirement: New board from template creates a board from a template

New board from template SHALL open a dialog "New board from template" listing "Server templates" and "My templates" as the Templates menu does (spec `page-template-use`), with a Close button; Escape and Close SHALL close it and change nothing. Choosing an entry SHALL create a new board of the caller from a board file made of that template (spec `document-file`, "A board file made from a template holds the template's page alone") with an empty title, through the import of a board, and open it joined as owner with an empty history. The template SHALL NOT change. A refusal SHALL be shown in the dialog as "The board could not be created from the template: <reason>." and create nothing.

#### Scenario: A server template makes a new board
- **GIVEN** a server whose catalogue holds `team-start` titled "Team start", one page "Teams" holding a frame "Intro" around a Post-it and a Base outside it, and a signed-in owner A on the documents page
- **WHEN** A presses New board from template and chooses "Team start"
- **THEN** the page shows a board joined as owner whose only page is "Teams" with the Post-it and the Base and no frame, the Presentation panel lists no slide, the documents page of A then lists one more board "Untitled board" under "My boards", and `/catalogue` gives the version it gave before

#### Scenario: A personal template makes a new board
- **GIVEN** a signed-in owner A with a personal template "Crews" whose page holds a Post-it and a PNG image, on the documents page
- **WHEN** A presses New board from template and chooses "Crews"
- **THEN** the page shows a board joined as owner whose only page is "Crews" with the Post-it and the image drawn, and `/templates/<id>` gives the bytes it gave before

#### Scenario: A board made from a template starts with an empty history
- **GIVEN** a signed-in owner A who made a new board from the server template "Team start"
- **WHEN** A presses Cmd/Ctrl+Z on the board
- **THEN** the board still holds the Post-it and the Base of the template

#### Scenario: Close leaves the documents page as it was
- **GIVEN** a signed-in owner A on the documents page with one board
- **WHEN** A presses New board from template, then Escape, then New board from template and Close
- **THEN** the dialog is closed each time, the focus is on New board from template, and "My boards" lists one board

### Requirement: A server template is copied to the owner's templates

Each entry of "Server templates" in the dialog New board from template SHALL have a button "Copy to my templates" that stores the catalogue file of that template, unchanged, through the import of a personal template (so every check of that import applies and the copy takes the title of the file), then shows "“<title>” was copied to your templates." and lists it in the card "Templates". The catalogue SHALL NOT change. A refusal SHALL show "The template could not be copied: <reason>." and store nothing.

#### Scenario: A server template is copied to my templates
- **GIVEN** a server whose catalogue holds `team-start` titled "Team start", one page holding a Base and a Post-it, and a signed-in owner A without a personal template
- **WHEN** A presses New board from template, then Copy to my templates on the row of "Team start", then closes the dialog
- **THEN** the dialog showed "“Team start” was copied to your templates.", the card "Templates" lists "Team start", which opens in the template editor with the Base and the Post-it, and `/catalogue` gives the version it gave before

#### Scenario: A copy beyond the template cap is explained
- **GIVEN** a server configured with `max_personal_templates = 1` whose catalogue holds `team-start`, and a signed-in owner A with one template
- **WHEN** A presses New board from template, then Copy to my templates on the row of "Team start"
- **THEN** the dialog shows "The template could not be copied: you have reached the number of templates this server allows." and the card "Templates" lists one template

### Requirement: The New board from template dialog speaks the language of the browser and wears the theme

The button, the dialog, its sections and messages SHALL follow the language of the browser: in French "Nouveau tableau depuis un modèle", "Modèles du serveur", "Mes modèles", "Aucun modèle", "Copier dans mes modèles", "Fermer", "« <title> » a été copié dans vos modèles.", "Le tableau n'a pas pu être créé depuis le modèle : <raison>." and "Le modèle n'a pas pu être copié : <raison>.". The dialog SHALL wear the tokens of the other dialogs of the page (spec `server-theme`).

#### Scenario: The dialog speaks French
- **GIVEN** a signed-in owner A in a browser in French, without a personal template, on a server whose catalogue holds `team-start`
- **WHEN** A presses "Nouveau tableau depuis un modèle"
- **THEN** the dialog is titled "Nouveau tableau depuis un modèle" with the headings "Modèles du serveur" and "Mes modèles", "Mes modèles" reads "Aucun modèle", the row of the server template has "Copier dans mes modèles", and the dialog has a button "Fermer"

#### Scenario: The dialog wears the theme of its server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, and a signed-in owner A on the documents page
- **WHEN** A presses New board from template
- **THEN** the dialog has the background `#102030`
