## MODIFIED Requirements

### Requirement: Each page row has a menu of seven actions

The system SHALL give every page row of the page list a "..." button, always visible, that opens a menu of the actions of that page next to the row, holding in this order: **Rename**, **Duplicate**, **Background color…**, **Tools…**, **Delete**, **Move up** and **Move down**. On a page joined to an online board as a signed-in owner (a session of the server, a co-owner included), the menu SHALL hold an eighth action, **Export as template**, between **Tools…** and **Delete**, which makes a personal template of that page (see `personal-templates`, "Export as template makes a personal template of a page"); it SHALL be absent on a local document, on the desktop, for an owner of a trusted address without a session, and in the template editor. Pressing an action SHALL apply it to the page of the row, whether or not that page is current, and SHALL close the menu of actions, leaving the page list open; Background color… applies by opening the background dialog of that page (see "Setting the background color of a page from its menu"), and Tools… by opening the Tools dialog of that page (see "Setting the tool set of a page from its menu"). The menu of actions SHALL close on Escape, which puts the focus back on its "..." button, and on a press outside it. Opening the menu of actions SHALL NOT switch page. An action that cannot apply SHALL be disabled (`aria-disabled="true"`), SHALL do nothing when pressed, and SHALL say why in its tooltip. The "..." button and its menu are shown only where page management is a confirmed capability (see "Page management is offered only for a confirmed capability").

#### Scenario: The menu of actions lists seven actions
- **WHEN** a document holds three pages and the user presses the "..." button of the second row
- **THEN** a menu of actions opens next to that row with Rename, Duplicate, Background color…, Tools…, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: Escape closes the menu of actions only
- **WHEN** the menu of actions of a row is open and the user presses Escape
- **THEN** the menu of actions is closed, the page list is still open, and the focus is on the "..." button of that row

#### Scenario: The menu of a signed-in owner's online page holds Export as template
- **GIVEN** a signed-in owner A on its online board of the pages "Today" and "Target"
- **WHEN** A opens the page list and presses the "..." button of "Target"
- **THEN** the menu of actions holds Rename, Duplicate, Background color…, Tools…, Export as template, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: A local document offers no Export as template
- **WHEN** the user opens the page list of a local document and presses the "..." button of the first row
- **THEN** the menu of actions holds the seven actions and no Export as template

#### Scenario: Export as template speaks French
- **GIVEN** a signed-in owner A on its online board in French, with the page "Crews"
- **WHEN** A opens the menu of actions of the page row "Crews" and chooses "Exporter comme modèle"
- **THEN** the menu held "Exporter comme modèle" between "Outils…" and "Supprimer", and the page shows "« Crews » a été exporté dans vos modèles."
