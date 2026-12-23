# page-template-use Specification

## Purpose

How a signed-in owner of an online board uses the page templates of its server, the catalogue (`page-templates`) and its personal templates (`personal-templates`): the Templates menu of the board's File group and the insertion of a template as a new page.

## Requirements

### Requirement: The Templates menu lists the server and personal templates

The Templates button of the File group SHALL open a menu with two sections: "Server templates", the catalogue in its order, each entry named with its title or, without one, its page name; and "My templates", the owner's personal templates, the last changed first, each named with its title or "Untitled template". A section without an entry SHALL read "No templates". Escape and a press outside SHALL close the menu.

#### Scenario: The Templates menu lists both sections
- **GIVEN** a server whose catalogue holds `team-start` titled "Team start", and a signed-in owner A with a personal template "Crews", on its online board
- **WHEN** A presses Templates in the File group
- **THEN** a menu opens with the heading "Server templates" above the item "Team start" and the heading "My templates" above the item "Crews"

#### Scenario: An empty section says so
- **GIVEN** a server whose catalogue holds `team-start`, and a signed-in owner A without a personal template, on its online board
- **WHEN** A presses Templates
- **THEN** the section "Server templates" holds "Team start" and the section "My templates" reads "No templates"

#### Scenario: Escape closes the Templates menu
- **GIVEN** a signed-in owner A on its online board with the Templates menu open
- **WHEN** A presses Escape
- **THEN** the menu is closed, the focus is on the Templates button, and the board is unchanged

### Requirement: Only a signed-in owner of an online board is offered the Templates menu

The Templates button SHALL be shown only on a page joined to an online board as a signed-in owner (a session of the server, a co-owner included). It SHALL be absent on a local or desktop document, for a guest, a reader, or an owner of a trusted address without a session, and in the template editor. The server keeps refusing the catalogue and template routes and every page operation to those who are not offered it.

#### Scenario: A guest and a reader have no Templates button
- **GIVEN** a signed-in owner's online board, a guest link and a reader link
- **WHEN** a browser that never signed in opens the board by the guest link, then by the reader link
- **THEN** neither page holds a button named "Templates"

#### Scenario: A local document has no Templates button
- **WHEN** the user opens a local document
- **THEN** the File group holds no button named "Templates"

#### Scenario: The template editor has no Templates button
- **GIVEN** a signed-in owner A with a personal template "Crews"
- **WHEN** A opens "Crews" in the template editor
- **THEN** the page holds no button named "Templates"

### Requirement: Choosing a template appends it as a new page

Choosing an entry of the Templates menu SHALL close the menu and insert the page of that template at the end of the board's page list (spec `pages`, "Inserting a template page"), current, with its look, contents and images; every participant of the board then has the page in its list. The template SHALL NOT change: the catalogue keeps its version and the personal template its bytes.

#### Scenario: A server template is appended as the current page
- **GIVEN** a server whose catalogue holds `team-start`, one page "Teams" holding a Base and a Post-it, and a signed-in owner A on its online board of one page "Today" holding a Post-it, with a co-owner B on the same board
- **WHEN** A chooses "Team start" in the Templates menu
- **THEN** A's page list holds "Today" then "Teams", "Teams" is current and draws a Base and a Post-it at the places they have in the template, "Today" still holds its Post-it, B's page list holds "Teams" with B's current page unchanged, and `/catalogue` gives the version it gave before

#### Scenario: A personal template is appended with its image
- **GIVEN** a signed-in owner A with a personal template "Crews" whose page holds a Post-it and a PNG image, on its online board of one page "Today"
- **WHEN** A chooses "Crews" in the Templates menu and reloads the page
- **THEN** the board holds a second page "Crews" with the Post-it and the image drawn, and `/templates/<id>` gives the bytes it gave before

### Requirement: A refused insertion changes nothing and is explained

When the template cannot be read, its file is refused, or an image of it cannot be sent to the board, the board SHALL NOT change, its history SHALL hold no new step, and the page SHALL show "The template could not be inserted: <reason>." in the board's alert.

#### Scenario: A template beyond the image quota is not inserted
- **GIVEN** a server whose catalogue holds `pictured` titled "Pictured", one page holding an image of 2 000 bytes, and a signed-in owner A whose storage quota is 1 000 bytes, on its online board of one page "Today"
- **WHEN** A chooses "Pictured" in the Templates menu
- **THEN** the page shows "The template could not be inserted: your storage quota is full.", the page list holds "Today" alone, and Cmd/Ctrl+Z leaves the board as it is

### Requirement: The Templates menu speaks the language of the browser and wears the server theme

The Templates button, the menu and its messages SHALL follow the language of the interface: in French "Modèles", "Modèles du serveur", "Mes modèles", "Modèle sans titre", "Aucun modèle" and "Le modèle n'a pas pu être inséré : <raison>.". The menu SHALL wear the surface, border, radius and shadow tokens of the More menu of the documents page, so that it follows the theme of the server (spec `server-theme`). The language of the interface of a board is the language of its document (Properties), which a new document takes from the browser: the requirement title keeps the words "language of the browser" because its tests carry that name, but a board of a French document shows the French menu whatever the language of the browser, and an English document the English one.

#### Scenario: The Templates menu speaks French
- **GIVEN** a signed-in owner A in a browser in French, without a personal template, on a server whose catalogue holds `team-start`
- **WHEN** A presses the button "Modèles" of the File group
- **THEN** the menu holds the headings "Modèles du serveur" and "Mes modèles", and "Mes modèles" reads "Aucun modèle"

#### Scenario: The Templates menu wears the theme of its server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, and a signed-in owner A on its online board
- **WHEN** A presses Templates
- **THEN** the menu has the background `#102030`
