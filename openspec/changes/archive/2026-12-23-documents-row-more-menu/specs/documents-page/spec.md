# Spec Delta

## MODIFIED Requirements

### Requirement: Each board of the documents page has a Share button

Each board under "My boards" and "Shared with me" SHALL have a Share item in its More menu (spec `documents-page`, "Each board row groups its secondary actions in a More menu"), opening the Share dialog of spec `sharing` for that board, with its pages (the first page ticked for a new link), its links and its owners.

#### Scenario: The server gives the pages of a board to its owners
- **GIVEN** a signed-in owner A with a board "a" of the pages "Today" and "Target"
- **WHEN** A asks the pages of "a" through the server with its session and token
- **THEN** the answer gives the ids and names of "Today" and "Target" in their order

#### Scenario: The Share button of a board opens its Share dialog
- **GIVEN** a signed-in owner A with a board "Plan" of the pages "Today" and "Target", and no link yet
- **WHEN** A chooses Share in the More menu of "Plan" and then presses Copy link
- **THEN** the dialog "Share" shows the checkboxes "Today" ticked and "Target" unticked and the owners section, and the clipboard holds an address with `?board=` and `&guest=`

### Requirement: An owner downloads a board as a .ttufx file from the documents page

Each board under "My boards" and "Shared with me" SHALL have a Download item in its More menu that saves the board's current document, with every image it shows, as a `.ttufx` file named after its title (`untitled.ttufx` without a title), built in the browser by the codec. The server SHALL give the document of a board only to an owner of its list, with its session, its `X-CSRF-Token` and, when one is sent, the server's `Origin` (else 403 `forbidden`), and SHALL answer 400 `in-trash` for a board in the trash; the document of an open board is the one its participants hold.

#### Scenario: The server gives the document of a board to its owners
- **GIVEN** owners A and B, a board "a" of A titled "Plan" with B as co-owner, and B joined to "a" and placing a Post-it
- **WHEN** A asks the document of "a" through the server
- **THEN** the answer is 200 with the title "Plan" and a document holding the Post-it

#### Scenario: The document of a board is refused outside its owners
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link and a reader link, and a board "t" of A in the trash
- **WHEN** the document of "a" is asked without a session, with the guest token, with the reader token, with A's session and without its token, and by C with its session and token; then A asks the document of "t"
- **THEN** the first five answers are 403 `forbidden` and the last is 400 `in-trash`

#### Scenario: Download saves the board as a file
- **GIVEN** a signed-in owner A with a board titled "Plan" holding a locked Post-it and an image
- **WHEN** A chooses Download in the More menu of "Plan" on the documents page
- **THEN** the browser receives `Plan.ttufx`, whose `document.json` holds the locked Post-it and whose archive holds the image

### Requirement: The documents page shows each board as a row

At a desktop width (1280 pixels), each board of My boards and Shared with me SHALL be one row on one line: its title first (the link that opens the board), then the date of its last change in the muted text colour, then its More button at the right end of the row, and no other button. Each board of the Trash SHALL be one row on one line: its title, the date of its deletion, then Restore and Delete forever grouped at the right end of the row. The texts and the accessible names of the actions SHALL stay as they are; at a narrower width the actions MAY wrap below the title.

#### Scenario: A board row holds its title, its date and its actions on one line
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash, on a window 1280 pixels wide
- **WHEN** A opens the documents page
- **THEN** the row of "Plan" shows "Plan", its date in the colour `#6b6b70`, then More, from left to right, all centred on the same line, the right edge of More at the right end of the row, and holds no other button; and the row of "Old" shows "Old", its date, Restore and Delete forever on one line, Delete forever at the right end of the row; More and the actions of the row of "Old" have the background `#ffffff`, and More and Restore a 1px solid border `#8a8a8a`

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens) and Import a board a secondary button (the `--ttufx-button-*` tokens), both above the first section of the page. The More button of a board row and the Restore button of a Trash row SHALL be secondary buttons. Delete SHALL be the last item of the More menu, set apart from the items before it by a separator, and wear the danger colour (`--ttufx-color-danger`) as its text. Delete forever, Delete my account and the button Delete my account of its confirmation dialog SHALL wear the danger colour as before, and no other control of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board has the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, and both are above the heading "My boards"

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page and opens the More menu of "Plan"
- **THEN** Delete is the last item of the menu, a separator sits between Download and Delete and nowhere else, and the items Rename, Duplicate, Share, Versions and Download follow one another without a separator

#### Scenario: The destructive actions wear the danger colour
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A opens the documents page and opens the More menu of "Plan", then closes it and presses Delete my account
- **THEN** Delete in the menu has the text `#b3261e`, Delete forever of "Old", Delete my account of the Account section and Delete my account of the dialog have the text or background `#b3261e` and a border `#b3261e`, while More of "Plan", Rename in the menu, Restore of "Old" and Cancel of the dialog have the text `#1a1a1a`

### Requirement: The documents page and its dialogs wear the tokens

The sections My boards, Shared with me, Trash and Account SHALL be cards with the surface colour, the border colour and the card radius of the tokens, on the alternate background colour of the page (`--ttufx-color-background-alt`, as the sign-in screen). In the Versions dialog, Create a version SHALL be a primary button and each Restore a secondary button; in the dialog of Delete my account, Cancel SHALL be a secondary button. The More menu of a board row SHALL be a surface with the surface colour, the border colour, the control radius and the menu shadow (`--ttufx-shadow-menu`) of the tokens, its items on the text colour and hovered on the hover colour, its separator on the divider colour. Every button of the page and of these two dialogs and every item of the More menu SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The backup banner and its Privacy link SHALL keep their notice colours in the sticky area below the header.

#### Scenario: The board sections are cards on the page background
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page with the default theme
- **THEN** the page has the background `#f4f4f4`, and the sections "My boards" and "Account" each have the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 8 pixels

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

## ADDED Requirements

### Requirement: Each board row groups its secondary actions in a More menu

Each board of "My boards" and "Shared with me" SHALL have one More button, named "More actions for <title>" ("Untitled board" for a board without a title), with `aria-haspopup="menu"` and `aria-expanded` telling whether its menu is open. Pressing it SHALL open a menu below it, right-aligned to it, holding in this order the items Rename, Duplicate, Share, Versions and Download, a separator and Delete. Choosing an item SHALL close the menu and run its action as before: Rename opens the title field, Duplicate makes the copy, Share and Versions open their dialogs, Download saves the file, Delete asks for confirmation. A board of "Shared with me" SHALL hold the same items (every owner has the same rights, spec `sharing`); the Trash rows SHALL keep their buttons Restore and Delete forever and have no More button. The title SHALL stay the link that opens the board.

#### Scenario: The More menu lists the actions of the row in two groups
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A presses More of "Plan"
- **THEN** a menu named "More actions for Plan" opens with the items Rename, Duplicate, Share, Versions, Download, a separator and Delete, in this order, and More has `aria-expanded` true

#### Scenario: Choosing an item runs its action and closes the menu
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" and chooses Rename, types "Target" and confirms
- **THEN** the menu is closed and the list shows "Target" in place of "Plan"

#### Scenario: A board shared with the owner offers the same menu
- **GIVEN** owners A and B signed in, and a board of B titled "Target" with A added as co-owner
- **WHEN** A opens the More menu of "Target" under "Shared with me"
- **THEN** the menu holds Rename, Duplicate, Share, Versions, Download, a separator and Delete, as under "My boards"

#### Scenario: The title still opens the board and the Trash keeps its buttons
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A looks at the row of "Old", then presses "Plan"
- **THEN** the row of "Old" holds the buttons Restore and Delete forever and no More button, and the page shows the board "Plan", joined as owner

#### Scenario: Delete keeps its confirmation
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A chooses Delete in the More menu of "Plan" and cancels the confirmation, then chooses Delete again and confirms
- **THEN** "Plan" stays in "My boards" after the cancellation, the focus is on More of "Plan", and "Plan" is then listed in the Trash

### Requirement: The More menu is operated from the keyboard

Enter, Space or Down Arrow on the More button SHALL open its menu with the focus on its first item. In the open menu, Down Arrow and Up Arrow SHALL move the focus to the next or previous item, wrapping at the ends, Home and End to the first and last, and Enter or Space SHALL choose the focused item. Escape SHALL close the menu, give the focus back to its More button and do nothing else. A press outside the menu SHALL close it without running an action, and opening the menu of another row SHALL close the first: at most one menu is open.

#### Scenario: The menu opens from the keyboard and the arrows move in it
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A focuses More of "Plan", presses Enter, then Down Arrow twice, then End, then Down Arrow
- **THEN** the focus is on Rename after Enter, on Share after the two arrows, on Delete after End, and on Rename again after the last arrow

#### Scenario: Escape closes the menu and gives the focus back
- **GIVEN** a signed-in owner A with a board titled "Plan", the More menu of "Plan" open
- **WHEN** A presses Escape
- **THEN** the menu is closed, the focus is on More of "Plan", and no dialog is open and nothing changed

#### Scenario: A press outside closes the menu
- **GIVEN** a signed-in owner A with the boards "Plan" and "Target", the More menu of "Plan" open
- **WHEN** A presses the search field
- **THEN** the menu is closed and no action ran

#### Scenario: Only one menu is open
- **GIVEN** a signed-in owner A with the boards "Plan" and "Target", the More menu of "Plan" open
- **WHEN** A presses More of "Target"
- **THEN** the menu of "Plan" is closed and the menu of "Target" is open

#### Scenario: Enter chooses the focused item
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan" from the keyboard, moves to Download and presses Enter
- **THEN** the menu is closed and the browser receives `Plan.ttufx`

### Requirement: A Versions dialog returns the focus to its More button

When the Versions dialog opened from the More menu of a board row closes, by its close button or by Escape, the focus SHALL return to the More button of that row.

#### Scenario: The focus returns to More when the Versions dialog closes
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A chooses Versions in the More menu of "Plan", then presses Escape
- **THEN** the Versions dialog is closed and the focus is on More of "Plan"

### Requirement: The More menu is written in the language of the browser

The text of the More button and its accessible name SHALL follow the language of the browser like the rest of the page: "More" and "More actions for <title>" in English, "Plus" and "Plus d'actions pour <title>" in French. The items keep the words of the actions Rename, Duplicate, Share, Versions, Download and Delete in each language.

#### Scenario: The menu speaks French in a French browser
- **GIVEN** a signed-in owner A with a board titled "Plan" in a browser in French
- **WHEN** A presses More of "Plan"
- **THEN** the button reads "Plus" and is named "Plus d'actions pour Plan", and the menu holds Renommer, Dupliquer, Partager, Versions, Télécharger, a separator and Supprimer

### Requirement: The actions of a board row are named as before

The actions Rename, Duplicate, Share, Versions, Download and Delete SHALL keep their texts, their accessible names and their results; each is an item (`role="menuitem"`) of the More menu of its row. In this spec and in the specs `sharing` and `document-versions`, "presses X on a board" for X one of these six means opening the More menu of the row of that board and choosing X.

#### Scenario: The six actions are menu items with their names
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the More menu of "Plan"
- **THEN** the row of "Plan" holds six menu items named Rename, Duplicate, Share, Versions, Download and Delete, and no button with one of these names
