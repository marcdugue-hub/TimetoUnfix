## ADDED Requirements

### Requirement: The documents page lists the owner's personal templates

The documents page SHALL hold a card "Templates", after "Shared with me" and before "Trash", listing the owner's personal templates (spec `personal-templates`), the most recently changed first, each as a row: its title ("Untitled template" without one) as the link that opens it in the template editor (`/?template=<id>`), the date of its last change, and its More button. Without a template the card SHALL read "No templates yet.". The templates of the server catalogue SHALL NOT be listed there.

#### Scenario: The Templates card lists the personal templates
- **GIVEN** a signed-in owner A with the templates "Crews" and "Flow", "Flow" changed last, and a template without a title
- **WHEN** A opens the documents page
- **THEN** the card "Templates", between "Shared with me" and "Trash", lists "Untitled template", "Flow" and "Crews" in the order of their last change, each with the date of today and a More button

#### Scenario: Pressing a template opens it in the template editor
- **GIVEN** a signed-in owner A with a template "Crews" holding a Post-it
- **WHEN** A presses "Crews" in the card "Templates"
- **THEN** the address is `/?template=<id>` and the template editor shows the Post-it and "Crews"

#### Scenario: The Templates card holds no catalogue template
- **GIVEN** a server whose catalogue holds `team-start`, and a signed-in owner A without a template
- **WHEN** A opens the documents page
- **THEN** the card "Templates" reads "No templates yet." and names no template of the catalogue

### Requirement: New template creates and opens a personal template

New template SHALL ask the server to create an empty personal template and open it in the template editor. A refusal SHALL be shown in the card with its reason and open nothing.

#### Scenario: New template opens an empty template and lists it
- **GIVEN** a signed-in owner A without a template on the documents page
- **WHEN** A presses New template, then goes back with My boards of the account menu
- **THEN** the template editor showed an empty board titled "Untitled template", and the card "Templates" lists "Untitled template"

#### Scenario: A template beyond the cap is explained
- **GIVEN** a server configured with `max_personal_templates = 1`, and a signed-in owner A with one template, on the documents page
- **WHEN** A presses New template
- **THEN** the card shows "The template could not be created: you have reached the number of templates this server allows." and lists one template

### Requirement: Each template row groups its actions in a More menu

Each template row SHALL have a More button named "More actions for <title>", operated as the More menu of a board row (spec `documents-page`, "The More menu is operated from the keyboard"), holding Rename, Duplicate, a separator and Delete. Rename SHALL open a title field on the row (Enter confirms, Escape cancels); Duplicate SHALL make "Copy of <title>"; Delete SHALL ask for confirmation.

#### Scenario: The More menu of a template lists its actions
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A presses More of "Crews"
- **THEN** a menu named "More actions for Crews" opens with Rename, Duplicate, a separator and Delete, in this order

#### Scenario: The owner renames a template
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Rename in the More menu of "Crews", types "Teams" and presses Enter
- **THEN** the card lists "Teams" in place of "Crews", and the template editor of it shows "Teams"

#### Scenario: The owner duplicates a template
- **GIVEN** a signed-in owner A with a template "Crews" holding a Post-it
- **WHEN** A chooses Duplicate in the More menu of "Crews"
- **THEN** the card lists "Copy of Crews" and "Crews", and "Copy of Crews" opens with the Post-it

#### Scenario: The template More menu works from the keyboard
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A focuses More of "Crews", presses Enter, then End, then Escape
- **THEN** the focus was on Rename after Enter and on Delete after End, and after Escape the menu is closed with the focus on More of "Crews"

### Requirement: Deleting a template asks for confirmation and is final

Delete of a template row SHALL open a dialog "Delete this template?" reading "“<title>” will be deleted for good. This cannot be undone.", with Cancel, focused first, and Delete. Cancel SHALL close it and change nothing, with the focus back on More of the row; Delete SHALL remove the template for good: it leaves the card and goes to no Trash.

#### Scenario: Cancel keeps the template
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Delete in the More menu of "Crews" and presses Cancel
- **THEN** the dialog closes, "Crews" is still listed, and the focus is on More of "Crews"

#### Scenario: Confirming deletes the template for good
- **GIVEN** a signed-in owner A with a template "Crews"
- **WHEN** A chooses Delete in the More menu of "Crews", presses Delete in the dialog, and reloads the page
- **THEN** "Crews" is listed neither in "Templates" nor in "Trash"

### Requirement: Managing templates is not an undo step

Creating, renaming, duplicating and deleting a template from the documents page SHALL NOT be undo steps of any board or template.

#### Scenario: Undo in a board after renaming a template
- **GIVEN** a signed-in owner A on its board "a" in one tab, who placed a Post-it, and the documents page in another tab
- **WHEN** A renames a template in the second tab, then presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the template keeps its new title

### Requirement: The Templates card speaks the language of the browser

The texts of the card "Templates", its menu and its dialog SHALL follow the language of the browser: in French "Modèles", "Nouveau modèle", "Modèle sans titre", "Aucun modèle pour l'instant.", "Renommer", "Dupliquer", "Supprimer", "Copie de <title>", and the dialog "Supprimer ce modèle ?" reading "« <title> » sera supprimé définitivement. Cette action est irréversible."

#### Scenario: The Templates card speaks French
- **GIVEN** a signed-in owner A in a browser in French, with a template "Crews"
- **WHEN** A opens the documents page, opens the More menu of "Crews" and chooses Supprimer
- **THEN** the card is titled "Modèles" with the button "Nouveau modèle", the menu held Renommer, Dupliquer and Supprimer, and the dialog is titled "Supprimer ce modèle ?" and reads "« Crews » sera supprimé définitivement. Cette action est irréversible."

## MODIFIED Requirements

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens) and Import a board a secondary button (the `--ttufx-button-*` tokens), both inside the card "My boards", after its heading and before its first board; no button SHALL stand between the header of the page and that card. New template SHALL be a primary button inside the card "Templates", after its heading. The More button of a board row and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete SHALL also be the last item of the More menu of a template row, set apart by a separator and in the danger colour. Delete forever, Delete my account, the button Delete my account of its confirmation dialog and the button Delete of the confirmation of a template's deletion SHALL wear the danger colour, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board has the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, and both are inside the card "My boards", below its heading and above the row of "Plan"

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

### Requirement: The documents page and its dialogs wear the tokens

The sections My boards, Shared with me, Templates, Trash and Account SHALL be cards with the surface colour, the border colour and the card radius of the tokens, on the alternate background colour of the page (`--ttufx-color-background-alt`, as the sign-in screen). In the Versions dialog, Create a version SHALL be a primary button and each Restore a secondary button; in the dialog of Delete my account and in the confirmation of a template's deletion, Cancel SHALL be a secondary button. The More menu of a template row SHALL wear the tokens of the More menu of a board row. The More menu of a board row SHALL be a surface with the surface colour, the border colour, the control radius and the menu shadow (`--ttufx-shadow-menu`) of the tokens, its items on the text colour and hovered on the hover colour, its separator on the divider colour. Every button of the page and of these two dialogs and every item of the More menu SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The backup banner and its Privacy link SHALL keep their notice colours in the sticky area below the header.

#### Scenario: The board sections are cards on the page background
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page with the default theme
- **THEN** the page has the background `#f4f4f4`, and the sections "My boards", "Templates" and "Account" each have the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 8 pixels

#### Scenario: The dialogs of the documents page use the buttons of the page
- **GIVEN** a signed-in owner A with a board titled "Plan" that has a version made by hand
- **WHEN** A opens the Versions dialog of "Plan", closes it, then presses Delete my account
- **THEN** Create a version has the background `#0b57d0` and the text `#ffffff`, Restore of the version has the background `#ffffff` and a 1px solid border `#8a8a8a`, and Cancel of the dialog of Delete my account has the background `#ffffff` and a 1px solid border `#8a8a8a`

#### Scenario: A button of the documents page focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses Tab until New board has the focus, then until More of "Plan" has the focus
- **THEN** New board, then More, has an outline of 2px, solid, in the colour `#0b57d0`

#### Scenario: The More menu wears the tokens
- **GIVEN** a signed-in owner A with a board titled "Plan", with the default theme
- **WHEN** A presses More of "Plan"
- **THEN** the menu has the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 6 pixels, its separator has the colour `#e0e0e0`, and Rename has the text `#1a1a1a`

#### Scenario: An item of the More menu focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A with a board titled "Plan", with the default theme
- **WHEN** A focuses More of "Plan", presses Enter, then Down Arrow
- **THEN** Duplicate has an outline of 2px, solid, in the colour `#0b57d0`

### Requirement: An owner deletes its account from the documents page

The documents page SHALL end with an "Account" section holding the button "Delete my account". The button SHALL open a confirmation dialog titled "Delete your account?" saying "Your account, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone. You may be asked to sign in again to confirm.", with the buttons Cancel, focused first, and "Delete my account". Cancel SHALL close the dialog and change nothing. Confirming SHALL delete the account (spec `owner-auth`) and then show the sign-in screen with the message "Your account has been deleted."; a refused deletion SHALL show "Your account could not be deleted. Try again." in the dialog. When the server answers `reauth-required`, the page SHALL send the owner to the sign-in of the provider of its session as a re-authentication (spec `owner-auth`) whose return is the documents page; back on the documents page, the page SHALL open the dialog again, and the owner confirms once more; the page SHALL never delete the account without that press. A re-authentication that comes back refused or failed SHALL open the dialog with "Your sign-in could not be confirmed. Your account was not deleted."

#### Scenario: The dialog names the templates
- **GIVEN** a signed-in owner A in a browser in English
- **WHEN** A presses Delete my account
- **THEN** the dialog reads "Your account, your templates and every board you own alone, with its versions and images, will be deleted for good."

#### Scenario: Cancel keeps the account
- **GIVEN** a signed-in owner A with a board "Plan"
- **WHEN** A presses Delete my account, then Cancel
- **THEN** the dialog closes, "Plan" is still listed under "My boards", and after a reload the documents page still lists it

#### Scenario: Confirming deletes the account
- **GIVEN** a signed-in owner A with a board "Plan" of its own, a board "Shared" it created with B as co-owner, and a template "Crews"
- **WHEN** A presses Delete my account, then Delete my account in the dialog
- **THEN** the page shows the sign-in screen with "Your account has been deleted.", the browser holds no session cookie, and after a new sign-in of A the documents page lists no board under "My boards" nor "Shared with me" and no template under "Templates"

#### Scenario: Another tab of the deleted owner shows the sign-in screen
- **GIVEN** a signed-in owner A with its board "Plan" open in a second tab
- **WHEN** A deletes its account from the documents page
- **THEN** the second tab shows the sign-in screen in place of the board

#### Scenario: Deleting the account is not an undo step
- **GIVEN** owners A and B, a board "Shared" created by A with B as co-owner, open in a tab of B where B placed a Post-it
- **WHEN** A deletes its account, then B presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes B's Post-it and the redo puts it back, and B's tab stays on the board throughout

#### Scenario: An old sign-in is confirmed at the provider before the deletion
- **GIVEN** a server configured with `reauth_seconds = 2`, a signed-in owner A with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, confirms its address at the provider, and presses Delete my account in the dialog shown again
- **THEN** the provider's form is shown after the first confirmation, the documents page comes back with the dialog "Delete your account?" open and "Plan" still listed, and after the second confirmation the page shows the sign-in screen with "Your account has been deleted."

#### Scenario: A re-authentication as another account deletes nothing
- **GIVEN** a server configured with `reauth_seconds = 2`, whitelisted owners A and B, A signed in with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, and confirms B's address at the provider
- **THEN** the documents page comes back with the dialog open reading "Your sign-in could not be confirmed. Your account was not deleted.", and after Cancel "Plan" is still listed under "My boards" with A's name in the account menu
