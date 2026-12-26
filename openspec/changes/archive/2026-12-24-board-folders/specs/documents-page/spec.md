## ADDED Requirements

### Requirement: A board belongs to one folder of its creator

Each owner SHALL have folders one level deep, each with an id of 22 characters drawn by the server and a name; folders with the same name SHALL stay distinct. Each board SHALL belong to exactly one folder of its creator: the first owner of its list (the admin for a board stored before owner accounts). The list of a board SHALL always have a first owner: when it leaves the list, by its removal (spec `sharing`, "An owner removes an owner") or its account's deletion, the remaining owner placed first SHALL take its place and the board SHALL go to that owner's default folder. `GET /documents` SHALL give the caller's folders and, for each listed board outside the trash, its folder.

#### Scenario: The listing gives the folders and the folder of each board
- **GIVEN** owners A and B signed in, A's default folder, a folder "Clients" of A holding A's board "a", A's board "b" in A's default folder, and a board "c" of A in "Clients" with B added as co-owner
- **WHEN** A, then B, asks `GET /documents`
- **THEN** A's answer gives its two folders, each with its id, its name and whether it is the default folder, "a" and "c" under `mine` with the id of "Clients" and "b" with the id of the default folder; B's answer gives "c" under `shared` with the id and the name "Clients" of its folder and the display name of A, and names no folder of A under B's own folders

#### Scenario: Two folders with the same name stay two folders
- **GIVEN** a signed-in owner A with two folders both named "Clients", the board "a" in the first and "b" in the second
- **WHEN** A asks `GET /documents`
- **THEN** the answer gives two folders named "Clients" with different ids, "a" with the id of the first and "b" with the id of the second

### Requirement: Each owner has a default folder that cannot be deleted

Each owner SHALL have exactly one default folder. A sign-in whose provider gives the `given_name` claim SHALL name it with that claim, trimmed and cut to `max_title_chars` characters (a blank claim is no claim); a default folder never named SHALL be shown with the label "Default folder". The server SHALL refuse its rename and its deletion with 400 `default-folder`, and the page SHALL offer neither.

#### Scenario: The default folder takes the given name of the sign-in
- **GIVEN** a whitelisted address that never signed in
- **WHEN** it signs in with the name "Ada Lovelace" and the given name "Ada", and asks `GET /documents`
- **THEN** the answer gives one folder, the default folder, named "Ada"

#### Scenario: A default folder without a given name shows the label Default folder
- **GIVEN** an owner A who signed in without a given name and holds a board "Plan"
- **WHEN** A opens the documents page
- **THEN** "My boards" shows the folder "Default folder" holding "Plan"

#### Scenario: A later sign-in names a default folder still without a name
- **GIVEN** an owner A who signed in once without a given name, and signed out
- **WHEN** A signs in again with the given name "Ada", signs out, then signs in without a given name
- **THEN** `GET /documents` gives its default folder named "Ada" after each of the two sign-ins

#### Scenario: The default folder is neither renamed nor deleted
- **GIVEN** a signed-in owner A with a board "a" in its default folder "Ada"
- **WHEN** A renames its default folder "Workshops", then deletes it, through the server with its session, token and the server's origin
- **THEN** both answers are 400 `default-folder`, the folder is still listed as "Ada" and "a" is still in it

### Requirement: New, imported and duplicated boards start in the caller's default folder

A board created by New board, by joining an unknown board, by an import (New board from template included) or by a duplicate SHALL start in the default folder of the caller, whatever the folder of the board it was duplicated from.

#### Scenario: Every new board of the caller starts in its default folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding its board "a", and an owner B with a board "b" in a folder "Kept" of B, with A added as co-owner
- **WHEN** A creates a board through the server, joins the unknown board "fresh", imports a `.ttufx`, duplicates "a" and duplicates "b"
- **THEN** `GET /documents` of A gives the five new boards under `mine` with the id of A's default folder, and "a" still in "Clients"

#### Scenario: New board lists the board in the default folder
- **GIVEN** a signed-in owner A with a default folder named "Ada" and a folder "Clients", on the documents page
- **WHEN** A presses New board, then goes back with My boards of the account menu
- **THEN** the folder "Ada" holds "Untitled board" and the folder "Clients" holds no board

### Requirement: Existing boards are in their creator's default folder after the migration

A server started on a database of a schema before folders SHALL give every existing owner a default folder without a name and keep every board, placing each in the default folder of its creator, with its links, title, date and contents unchanged. A board whose list has no first owner (its creator removed before this change) SHALL get as first owner the remaining owner placed first, in the same migration.

#### Scenario: The boards of an older database land in the default folders
- **GIVEN** a data directory whose database is at schema version 9, holding a board "a" of A, a board "s" created by A with B as co-owner, a board "r" created by A with B then C as co-owners from whose list A was removed, a board "t" of A in the trash, and a board "old" stored before owner accounts, with A the admin entry of the whitelist
- **WHEN** the server starts on it and A, then B, asks `GET /documents`
- **THEN** A's answer gives "a", "s" and "old" under `mine` with the id of A's default folder and "t" in the trash, B's answer gives "s" under `shared` in A's default folder and "r" under `mine` in B's default folder, and the titles, dates and the order of the owner lists are those of the older database

### Requirement: An owner creates, renames and deletes its folders

The server SHALL create a folder of the caller with a name of 1 to `max_title_chars` characters once trimmed (else 400 `bad-folder-name`, a body that is not the expected JSON included) and answer its id; rename a custom folder of the caller with the same check; and delete a custom folder of the caller. Folder names SHALL NOT be unique.

#### Scenario: The server creates, renames and deletes a folder of the caller
- **GIVEN** a signed-in owner A
- **WHEN** A creates the folder "  Clients  " through the server with its session, token and the server's origin, renames it "Customers", then deletes it
- **THEN** the creation answers 200 with an id of 22 characters and `GET /documents` then gives a folder "Clients"; the rename answers 204 and the folder is then "Customers"; the deletion answers 204 and the folder is then no longer listed

#### Scenario: A blank or too long folder name is refused
- **GIVEN** a server configured with `max_title_chars = 10`, and a signed-in owner A with a folder "Clients"
- **WHEN** A creates a folder named "   ", then one named "Workshops 2027", then renames "Clients" to ""
- **THEN** the three answers are 400 `bad-folder-name`, A has no new folder and "Clients" keeps its name

### Requirement: The folders of an owner are capped by the configuration

The configuration file SHALL hold `max_folders_per_owner` (default 100), counting the default folder; a value of 0 SHALL stop the server at start with an error naming the field. A creation beyond the cap SHALL be answered 400 `too-many-folders` and store nothing.

#### Scenario: The folder cap takes its default
- **WHEN** the server reads an empty configuration file
- **THEN** `max_folders_per_owner` is 100

#### Scenario: A folder cap of zero is refused
- **WHEN** the server reads a configuration file with `max_folders_per_owner = 0`
- **THEN** it refuses the file with an error naming `max_folders_per_owner`

#### Scenario: A folder beyond the cap is refused
- **GIVEN** a server configured with `max_folders_per_owner = 2`, and a signed-in owner A with its default folder and a folder "Clients"
- **WHEN** A creates the folder "More"
- **THEN** the answer is 400 `too-many-folders` and A has two folders

### Requirement: Only the creator manages its folders and moves its boards

Every folder route and the move of a board SHALL answer 403 `forbidden` to a request without a valid session and its `X-CSRF-Token`, or whose `Origin` is not the server's public address, before reading its body or looking anything up. A folder of another owner SHALL be answered exactly as an unknown folder, 404 `not-found` (as a personal template of another owner, `/templates`). Only the creator of a board SHALL move it (else 403 `forbidden`, as the other board routes), and only into one of its own folders; a board in the trash SHALL be answered 400 `in-trash`.

#### Scenario: The folder routes need the session, its token and the server's origin
- **GIVEN** a signed-in owner A with a folder "Clients" and a board "a" in its default folder, and the guest token of a link of "a"
- **WHEN** a client creates a folder, renames "Clients", deletes "Clients" and moves "a" into "Clients", each once without a session, once without a session and with a body that is not JSON, once with only the guest token, once with A's session and without its `X-CSRF-Token` and once with the header `Origin: http://evil.example`
- **THEN** every answer is 403 `forbidden`, A has its two folders with their names, and "a" is in the default folder

#### Scenario: Another owner's folder is not reached
- **GIVEN** owners A and C signed in, a folder "Clients" of A holding A's board "a", and a board "c" of C
- **WHEN** C renames "Clients", deletes "Clients", moves "c" into "Clients", then renames, deletes and moves "c" into a folder id that does not exist
- **THEN** every answer is 404 `not-found`, the answers for "Clients" and for the unknown id are the same, "Clients" keeps its name and still holds "a", and "c" is in C's default folder

#### Scenario: A co-owner does not move the creator's board
- **GIVEN** owners A and B signed in, a board "s" created by A in A's default folder with B added as co-owner, and a folder "Mine" of B
- **WHEN** B moves "s" into "Mine", then into A's default folder
- **THEN** both answers are 403 `forbidden` and "s" is still in A's default folder

#### Scenario: A board in the trash is not moved
- **GIVEN** a signed-in owner A with a folder "Clients" and a board "t" in the trash
- **WHEN** A moves "t" into "Clients"
- **THEN** the answer is 400 `in-trash` and "t", once restored, is in A's default folder

#### Scenario: The logs of folders hold no folder name
- **GIVEN** a signed-in owner A with a board "a"
- **WHEN** A creates the folder "Secret clients", renames it "Hidden clients", moves "a" into it and deletes it
- **THEN** the logs hold the events `folder-created`, `folder-renamed`, `board-moved` and `folder-deleted`, and no line holds "Secret clients", "Hidden clients", A's name nor A's id

### Requirement: Moving a board changes only its folder

The server SHALL move a board of the caller into a folder of the caller; the board SHALL keep its title, its date of last change, its contents, its owners, its links and its versions, and its open participants SHALL stay connected without receiving any change.

#### Scenario: The server moves a board of the caller
- **GIVEN** owners A and B, a board "s" of A titled "Plan" holding a Post-it, with B as co-owner, a guest link and a version, B joined to "s", and a folder "Clients" of A
- **WHEN** A moves "s" into "Clients" through the server with its session, token and the server's origin
- **THEN** the answer is 204, `GET /documents` of A gives "s" in "Clients" with its title and date unchanged, B stays connected and receives no change, and the owners, the guest link and the version of "s" are unchanged

### Requirement: My boards groups the boards by folder

The card "My boards" SHALL show each folder of the owner as a group, the default folder first and the others by name (ignoring case and accents), each headed by its name and holding its boards as rows, the most recently changed first; a folder without a board SHALL read "No boards in this folder.". While the search field is not blank, a folder SHALL show only its matching boards and a folder without one SHALL be hidden.

#### Scenario: My boards shows the folders in order
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan", a folder "Zebra" holding "Old" and "Fresh", "Fresh" changed last, and an empty folder "clients"
- **WHEN** A opens the documents page
- **THEN** "My boards" shows the folders "Ada", "clients" and "Zebra" in this order, "Ada" holding "Plan", "clients" reading "No boards in this folder." and "Zebra" holding "Fresh" then "Old"

#### Scenario: Search hides the folders without a matching board
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and "Target", and a folder "Clients" holding "Planning crew"
- **WHEN** A types "plan" in the search field, then empties it
- **THEN** "Ada" lists "Plan" alone and "Clients" lists "Planning crew" while the field holds "plan"; once it is empty, "Ada" lists "Plan" and "Target" again

#### Scenario: A board row in a folder keeps its actions
- **GIVEN** a signed-in owner A with a board "Plan" in a folder "Clients"
- **WHEN** A chooses Rename in the More menu of "Plan", types "Target" and confirms, then presses "Target"
- **THEN** the folder "Clients" lists "Target", and the page shows the board "Target", joined as owner

### Requirement: New folder creates a folder from the documents page

The card "My boards" SHALL hold a secondary button "New folder" after New board from template. It SHALL open a dialog "New folder" with a field "Folder name", focused, and the buttons Cancel and Create, Create disabled while the field is blank. Create or Enter SHALL create the folder and show it in "My boards"; Cancel or Escape SHALL close the dialog and change nothing; a refusal SHALL be shown in the dialog as "The folder could not be created: <reason>.".

#### Scenario: New folder adds a folder
- **GIVEN** a signed-in owner A on the documents page with a default folder "Ada"
- **WHEN** A presses New folder, types "Clients" and presses Create
- **THEN** the dialog is closed and "My boards" shows the folders "Ada" and "Clients", "Clients" reading "No boards in this folder.", also after a reload

#### Scenario: Cancel creates no folder
- **GIVEN** a signed-in owner A on the documents page with only its default folder
- **WHEN** A presses New folder, types "Clients", presses Escape, then presses New folder again and Cancel
- **THEN** the dialog is closed each time, the focus is on New folder, and "My boards" shows one folder

#### Scenario: A folder beyond the cap is explained
- **GIVEN** a server configured with `max_folders_per_owner = 1`, and a signed-in owner A on the documents page
- **WHEN** A presses New folder, types "Clients" and presses Create
- **THEN** the dialog shows "The folder could not be created: you have reached the number of folders this server allows." and "My boards" shows one folder

### Requirement: Each folder has a More menu

Each custom folder of "My boards" SHALL have a More button named "More actions for folder <name>", operated as the More menu of a board row (requirement "The More menu is operated from the keyboard"), holding Rename, a separator and Delete; the default folder SHALL have no More button. Rename SHALL open the dialog of New folder titled "Rename folder", its field "Folder name" holding the name and focused, with the buttons Cancel and Rename: Rename or Enter renames, Cancel or Escape changes nothing, Rename is disabled while the field is blank, and the focus goes back to the More button of the folder.

#### Scenario: The menus of the folders list their actions
- **GIVEN** a signed-in owner A with a default folder "Ada" and a folder "Clients"
- **WHEN** A presses More of the folder "Clients"
- **THEN** the menu, named "More actions for folder Clients", holds Rename, a separator and Delete in this order, and the folder "Ada" has no More button

#### Scenario: The owner renames a folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Plan"
- **WHEN** A chooses Rename in the menu of "Clients", sees the dialog "Rename folder" with "Clients" in its field, types "Customers" in place of it and presses Enter
- **THEN** the dialog is closed, the focus is on the More button of "Customers", and "My boards" shows the folder "Customers" holding "Plan", also after a reload

#### Scenario: Escape cancels a folder rename
- **GIVEN** a signed-in owner A with a folder "Clients"
- **WHEN** A chooses Rename in the menu of "Clients", types "Customers" and presses Escape
- **THEN** the dialog is closed and "My boards" shows the folder "Clients"

### Requirement: Deleting a folder returns its boards to the default folder

Delete of a folder SHALL open a dialog "Delete this folder?" reading "“<name>” will be deleted. Its boards move to “<default folder name>”.", with Cancel, focused first, and Delete. Cancel SHALL close it and change nothing, with the focus back on the More button of the folder. Delete SHALL delete the folder and the server SHALL put every board of it, in the trash or not, in the same creator's default folder, in one step.

#### Scenario: Deleting a folder moves its boards to the default folder
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan", and a folder "Clients" holding "Target" and "Crew", and a board "Old" of "Clients" in the trash
- **WHEN** A chooses Delete in the menu of "Clients", presses Delete in the dialog, then restores "Old"
- **THEN** the dialog read "“Clients” will be deleted. Its boards move to “Ada”.", "Clients" is no longer shown, and "Ada" holds "Plan", "Target", "Crew" and "Old"

#### Scenario: Cancel keeps the folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Target"
- **WHEN** A chooses Delete in the menu of "Clients" and presses Cancel
- **THEN** the dialog closes, "Clients" still holds "Target", and the focus is on the More button of "Clients"

#### Scenario: The server returns the boards of a deleted folder to the default folder
- **GIVEN** owners A and B, a folder "Clients" of A holding A's board "a" and A's board "s" with B as co-owner, and A's board "t" of "Clients" in the trash
- **WHEN** A deletes "Clients" through the server
- **THEN** the answer is 204, `GET /documents` of A gives "a", "s" and, once restored, "t" in A's default folder, and B's gives "s" in A's default folder

### Requirement: Move to moves a board to another folder

The More menu of a board under "My boards" SHALL hold the item "Move to" after Download. It SHALL open a dialog titled "Move <title> to" listing the creator's folders in the order of "My boards" as radio buttons, the board's folder checked and focused, with the buttons Cancel and Move. Move, or Enter in the list, SHALL move the board into the checked folder, close the dialog and put the focus on the More button of the moved row; Move with the board's own folder checked, Cancel and Escape SHALL close the dialog, change nothing and put the focus on the More button of the row.

#### Scenario: Move to lists the folders of the creator
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens the More menu of "Plan" and chooses Move to
- **THEN** a dialog titled "Move Plan to" lists "Ada", checked and focused, then "Clients", unchecked

#### Scenario: Choosing a folder moves the board
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens the More menu of "Plan", chooses Move to, checks "Clients" and presses Move
- **THEN** the dialog is closed, "Clients" holds "Plan", "Ada" reads "No boards in this folder.", the focus is on More of "Plan", and after a reload "Clients" still holds "Plan"

#### Scenario: Cancel and the current folder change nothing
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and a folder "Clients"
- **WHEN** A opens Move to of "Plan", checks "Clients" and presses Escape, then opens Move to again and presses Move with "Ada" checked
- **THEN** the dialog is closed each time with the focus on More of "Plan", and "Ada" still holds "Plan"

### Requirement: The Move to dialog is operated from the keyboard

The folders of the Move to dialog SHALL be one radio group: Down Arrow and Up Arrow SHALL check the next or previous folder, wrapping at the ends, and Enter SHALL move the board.

#### Scenario: The dialog opens and moves from the keyboard
- **GIVEN** a signed-in owner A with a default folder "Ada" holding "Plan" and the folders "Clients" and "Zebra"
- **WHEN** A focuses More of "Plan", presses Enter, presses Up Arrow until Move to has the focus, presses Enter, then Down Arrow twice, then Enter
- **THEN** the focus was on "Ada" when the dialog opened and "Plan" is then in "Zebra"

### Requirement: Shared with me groups the boards by their creator's folder

The card "Shared with me" SHALL stay apart from "My boards" and group its boards by the folder they belong to, each group headed by the folder name ("Default folder" for a default folder without a name) followed by the creator's display name, the groups ordered by folder name then creator name; groups of different folders SHALL stay apart even with the same name. A co-owner SHALL read this classification only: no folder menu, no New folder and no Move to.

#### Scenario: A co-owner sees a board under its creator's folder
- **GIVEN** owners A named "Ada Lovelace" and B, a folder "Clients" of A holding the board "Target" with B added as co-owner
- **WHEN** B opens the documents page
- **THEN** "Shared with me" shows a group headed "Clients" and "Ada Lovelace" holding "Target", with no folder menu, and "My boards" of B does not show "Clients"

#### Scenario: Several co-owners see the creator's folder
- **GIVEN** owners A, B and C, a board "Target" of A in A's folder "Clients" with B then C added as co-owners
- **WHEN** A moves "Target" to its default folder "Ada", and B and C then open the documents page
- **THEN** B and C both show "Target" in a group headed "Ada" under "Shared with me"

#### Scenario: Folders of two creators with the same name stay apart
- **GIVEN** owners A named "Ada" and C named "Cleo", each with a folder "Clients" holding a board, "Alpha" of A and "Gamma" of C, both shared with B
- **WHEN** B opens the documents page
- **THEN** "Shared with me" shows two groups headed "Clients", one with "Ada" holding "Alpha" and one with "Cleo" holding "Gamma"

#### Scenario: A shared board has no Move to
- **GIVEN** owners A and B signed in, and a board of A titled "Target" with B added as co-owner
- **WHEN** B opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, and no Move to

### Requirement: The trash keeps the folder of a board

The Trash SHALL list the deleted boards of the owner as one flat list, without folders. A restored board SHALL come back to its folder, or to its creator's default folder when that folder was deleted meanwhile; Delete forever SHALL remove the board from its folder for good.

#### Scenario: Restore brings a board back to its folder
- **GIVEN** a signed-in owner A with a folder "Clients" holding "Plan"
- **WHEN** A deletes "Plan", checks the Trash, then restores "Plan"
- **THEN** the Trash showed "Plan" with no folder heading, and "Clients" then holds "Plan"

#### Scenario: The server forgets the folder of a board deleted for good
- **GIVEN** a signed-in owner A with a folder "Clients" holding the boards "a" and "b", both put in the trash, and a server configured with `trash_seconds = 1` and `media_gc_seconds = 1`
- **WHEN** A deletes "a" forever through the server, and 3 seconds pass
- **THEN** the database holds no row naming "a" nor "b" among the placements of boards in folders, and "Clients" is still listed

### Requirement: The folders speak the language of the browser and wear the theme

The texts of the folders, their menus and dialogs and Move to SHALL follow the language of the browser: in French "Nouveau dossier", "Renommer le dossier", "Nom du dossier", "Créer", "Annuler", "Dossier par défaut", "Aucun tableau dans ce dossier.", "Plus d'actions pour le dossier <name>", "Déplacer vers", "Déplacer <title> vers", "Déplacer", "Supprimer ce dossier ?" reading "« <name> » sera supprimé. Ses tableaux iront dans « <default folder name> ».", and "Le dossier n'a pas pu être créé : <raison>.". The folder headings SHALL use the heading token colour, and the menus and dialogs the tokens of the More menu and dialogs of the page (spec `server-theme`).

#### Scenario: The folders speak French
- **GIVEN** a signed-in owner A in a browser in French, without a given name, with a folder "Clients" holding "Plan"
- **WHEN** A opens the documents page, opens the More menu of "Plan" and chooses "Déplacer vers", presses Escape, then chooses Supprimer in the menu of "Clients"
- **THEN** the page shows the folder "Dossier par défaut" reading "Aucun tableau dans ce dossier." and the button "Nouveau dossier", the dialog of Déplacer vers was titled "Déplacer Plan vers" with the button "Déplacer", and the dialog is titled "Supprimer ce dossier ?" and reads "« Clients » sera supprimé. Ses tableaux iront dans « Dossier par défaut »."

#### Scenario: The folder dialog and menu wear the theme of their server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, and a signed-in owner A with a folder "Clients"
- **WHEN** A presses New folder, presses Cancel, then presses More of the folder "Clients"
- **THEN** the dialog "New folder" had the background `#102030` and the menu of "Clients" has the background `#102030`

## MODIFIED Requirements

### Requirement: The documents page lists the owner's boards and the boards shared with it

The documents page SHALL list under "My boards" the boards whose first owner is the signed-in owner (and, for the admin entry, the boards stored before owner accounts), grouped by folder (requirement "My boards groups the boards by folder"), and under "Shared with me" the boards in whose owner list it holds another place, grouped by their creator's folder. Each board SHALL show its title ("Untitled board" for a board without a title) and the date of its last change, the most recently changed first within its folder; a board in the trash SHALL NOT be listed there. Pressing a board SHALL open it at `/?board=<name>`. The server SHALL list only boards whose owner list holds the caller, and SHALL list the boards stored before this change without a title (the server never stored one).

#### Scenario: The server lists the boards of the caller only
- **GIVEN** owners A, B and C signed in, a board "a" created by A, a board "b" created by B with A added as co-owner, and a board "c" created by C
- **WHEN** A asks `GET /documents`
- **THEN** the answer gives "a" under `mine` and "b" under `shared`, and does not name "c"

#### Scenario: A board stored before the title column is listed
- **GIVEN** a data directory whose database is at schema version 4 and holds a board "a" of the admin (its title was never stored: the document JSON leaves out the title, which lives in the manifest of a file)
- **WHEN** the server starts on it and the admin asks `GET /documents`
- **THEN** the answer gives "a" under `mine` with the title "" (shown "Untitled board")

#### Scenario: The owner sees its boards and the boards shared with it
- **GIVEN** owners A and B signed in, a board of A titled "Plan", and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the documents page
- **THEN** "My boards" holds "Plan" with the date of today and "Shared with me" holds "Target"

#### Scenario: A board without a title is named Untitled board
- **GIVEN** a signed-in owner A who joined the unknown board "fresh"
- **WHEN** A opens the documents page
- **THEN** "My boards" holds "Untitled board"

#### Scenario: Pressing a board opens it
- **GIVEN** a signed-in owner A with a board titled "Plan" holding a Post-it
- **WHEN** A presses "Plan" on the documents page
- **THEN** the page shows the board with the Post-it, joined as owner

### Requirement: Managing documents is not an undo step

Creating, renaming, duplicating, deleting, restoring, deleting forever and moving a board, and creating, renaming and deleting a folder, SHALL NOT be undo steps of any board: a rename received by an open board is a remote change, outside its history, and a move or a folder change sends nothing to an open board.

#### Scenario: Undo after a rename undoes the gesture before
- **GIVEN** a signed-in owner A on its board "a" who placed a Post-it, and the title of "a" then set to "Target" from the documents page in another tab
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the title stays "Target" throughout

#### Scenario: Undo after a move undoes the gesture before
- **GIVEN** a signed-in owner A on its board "Plan" who placed a Post-it, then, from the documents page in another tab, created the folder "Clients", moved "Plan" into it and renamed "Clients" to "Customers"
- **WHEN** A presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the documents page still shows "Plan" in "Customers"

### Requirement: An owner deletes its account from the documents page

The documents page SHALL end with an "Account" section holding the button "Delete my account". The button SHALL open a confirmation dialog titled "Delete your account?" saying "Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone. You may be asked to sign in again to confirm.", with the buttons Cancel, focused first, and "Delete my account". Cancel SHALL close the dialog and change nothing. Confirming SHALL delete the account (spec `owner-auth`) and then show the sign-in screen with the message "Your account has been deleted."; a refused deletion SHALL show "Your account could not be deleted. Try again." in the dialog. When the server answers `reauth-required`, the page SHALL send the owner to the sign-in of the provider of its session as a re-authentication (spec `owner-auth`) whose return is the documents page; back on the documents page, the page SHALL open the dialog again, and the owner confirms once more; the page SHALL never delete the account without that press. A re-authentication that comes back refused or failed SHALL open the dialog with "Your sign-in could not be confirmed. Your account was not deleted."

#### Scenario: The dialog names the templates
- **GIVEN** a signed-in owner A in a browser in English
- **WHEN** A presses Delete my account
- **THEN** the dialog reads "Your account, your folders, your templates and every board you own alone, with its versions and images, will be deleted for good."

#### Scenario: Cancel keeps the account
- **GIVEN** a signed-in owner A with a board "Plan"
- **WHEN** A presses Delete my account, then Cancel
- **THEN** the dialog closes, "Plan" is still listed under "My boards", and after a reload the documents page still lists it

#### Scenario: Confirming deletes the account
- **GIVEN** a signed-in owner A with a board "Plan" of its own, a board "Shared" it created with B as co-owner, a folder "Clients" and a template "Crews"
- **WHEN** A presses Delete my account, then Delete my account in the dialog
- **THEN** the page shows the sign-in screen with "Your account has been deleted.", the browser holds no session cookie, and after a new sign-in of A the documents page lists no board under "My boards" nor "Shared with me", no folder but its default folder and no template under "Templates"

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

### Requirement: A board of a deleted co-owner stays in the documents page of the others

When the account that created a board is deleted, the remaining owner of the board placed first after it SHALL become its first owner: the board SHALL move to its "My boards", in its default folder; the other owners keep it under "Shared with me", in that owner's default folder. The board SHALL keep its owners but the deleted account, its links and its contents.

#### Scenario: The next owner finds the board in My boards
- **GIVEN** owners A, B and C, a board "Shared" created by A with B then C added as co-owners
- **WHEN** A deletes its account and B and C open the documents page
- **THEN** B lists "Shared" under "My boards" and C under "Shared with me"

#### Scenario: The board goes to the default folder of the next owner
- **GIVEN** owners A, B and C, a board "s" created by A in a folder "Clients" of A, holding a Post-it, with B then C added as co-owners and a guest link, and a folder "Mine" of B
- **WHEN** A deletes its account, then B and C ask `GET /documents`
- **THEN** B's answer gives "s" under `mine` with the id of B's default folder, C's gives "s" under `shared` in B's default folder, the owner list of "s" is B then C, its guest link still opens it, and B joining it receives the Post-it

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens), and Import a board, then New board from template, then New folder secondary buttons (the `--ttufx-button-*` tokens), all four inside the card "My boards", after its heading and before its first folder; no button SHALL stand between the header of the page and that card. New template SHALL be a primary button inside the card "Templates", after its heading. The More button of a board row, of a custom folder and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete SHALL also be the last item of the More menu of a template row and of a custom folder, set apart by a separator and in the danger colour. Delete forever, Delete my account, the button Delete my account of its confirmation dialog, the button Delete of the confirmation of a template's deletion and the button Delete of the confirmation of a folder's deletion SHALL wear the danger colour, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board, New board from template and New folder have the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, New board from template comes right after Import a board and New folder right after New board from template, and the four are inside the card "My boards", below its heading and above the row of "Plan"

#### Scenario: New template leads the Templates card
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the documents page
- **THEN** New template has the background `#0b57d0` and the text `#ffffff` and is inside the card "Templates", below its heading and above the row of "Crews"

#### Scenario: The deletion of a template wears the danger colour
- **GIVEN** a signed-in owner A with a template titled "Crews"
- **WHEN** A opens the More menu of "Crews" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: The deletion of a folder wears the danger colour
- **GIVEN** a signed-in owner A with a folder "Clients"
- **WHEN** A opens the More menu of the folder "Clients" and chooses Delete
- **THEN** Delete in the menu had the text `#b3261e` after a separator, Rename the text `#1a1a1a`, and in the confirmation Delete has the text or background `#b3261e` and Cancel the text `#1a1a1a`

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page and opens the More menu of "Plan"
- **THEN** Delete is the last item of the menu, a separator sits between Move to and Delete and nowhere else, and the items Rename, Duplicate, Share, Versions, Download and Move to follow one another without a separator

#### Scenario: The destructive actions wear the danger colour
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A opens the documents page and opens the More menu of "Plan", then closes it and presses Delete my account
- **THEN** Delete in the menu has the text `#b3261e`, Delete forever of "Old", Delete my account of the Account section and Delete my account of the dialog have the text or background `#b3261e` and a border `#b3261e`, while More of "Plan", Rename in the menu, Restore of "Old" and Cancel of the dialog have the text `#1a1a1a`

### Requirement: Each board row groups its secondary actions in a More menu

Each board of "My boards" and "Shared with me" SHALL have one More button, named "More actions for <title>" ("Untitled board" for a board without a title), with `aria-haspopup="menu"` and `aria-expanded` telling whether its menu is open. Pressing it SHALL open a menu below it, right-aligned to it, holding in this order the items Rename, Duplicate, Share, Versions and Download, for a board of "My boards" then Move to, a separator and Delete. Choosing an item SHALL close the menu and run its action as before: Rename opens the title field, Duplicate makes the copy, Share and Versions open their dialogs, Download saves the file, Delete asks for confirmation; Move to opens its dialog (requirement "Move to moves a board to another folder"). A board of "Shared with me" SHALL hold the same items but Move to (every owner has the same rights on the board, spec `sharing`, and only its creator classifies it); the Trash rows SHALL keep their buttons Restore and Delete forever and have no More button. The title SHALL stay the link that opens the board.

#### Scenario: The More menu lists the actions of the row in two groups
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses More of "Plan"
- **THEN** a menu named "More actions for Plan" opens with the items Rename, Duplicate, Share, Versions, Download, Move to, a separator and Delete, in this order, and More has `aria-expanded` true

#### Scenario: Choosing an item runs its action and closes the menu
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" and chooses Rename, types "Target" and confirms
- **THEN** the menu is closed and the list shows "Target" in place of "Plan"

#### Scenario: A board shared with the owner offers the same menu
- **GIVEN** owners A and B signed in, and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, as under "My boards" without Move to

#### Scenario: The title still opens the board and the Trash keeps its buttons
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A looks at the row of "Old", then presses "Plan"
- **THEN** the row of "Old" holds the buttons Restore and Delete forever and no More button, and the page shows the board "Plan", joined as owner

#### Scenario: Delete keeps its confirmation
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A chooses Delete in the More menu of "Plan" and cancels the confirmation, then chooses Delete again and confirms
- **THEN** "Plan" stays in "My boards" after the cancellation, the focus is on More of "Plan", and "Plan" is then listed in the Trash

### Requirement: The More menu is written in the language of the browser

The text of the More button and its accessible name SHALL follow the language of the browser like the rest of the page: "More" and "More actions for <title>" in English, "Plus" and "Plus d'actions pour <title>" in French. The items keep the words of the actions Rename, Duplicate, Share, Versions, Download, Move to and Delete in each language ("Déplacer vers" for Move to in French).

#### Scenario: The menu speaks French in a French browser
- **GIVEN** a signed-in owner A with a board titled "Plan" in a browser in French
- **WHEN** A presses More of "Plan"
- **THEN** the button reads "Plus" and is named "Plus d'actions pour Plan", and the menu holds Renommer, Dupliquer, Partager, Versions, Télécharger, Déplacer vers, a separator and Supprimer

### Requirement: The actions of a board row are named as before

The actions Rename, Duplicate, Share, Versions, Download and Delete SHALL keep their texts, their accessible names and their results; each is an item (`role="menuitem"`) of the More menu of its row, as is Move to on a row of "My boards". In this spec and in the specs `sharing` and `document-versions`, "presses X on a board" for X one of these seven means opening the More menu of the row of that board and choosing X.

#### Scenario: The six actions are menu items with their names
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan"
- **THEN** the row of "Plan" holds seven menu items named Rename, Duplicate, Share, Versions, Download, Move to and Delete, and no button with one of these names
