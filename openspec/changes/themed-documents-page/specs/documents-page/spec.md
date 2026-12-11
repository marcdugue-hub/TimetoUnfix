## ADDED Requirements

### Requirement: The documents page shows each board as a row

At a desktop width (1280 pixels), each board of My boards, Shared with me and the Trash SHALL be one row on one line: its title first, then the date of its last change (or, in the Trash, of its deletion) in the muted text colour, then its actions grouped at the right end of the row, in the order of spec `documents-page` (Rename, Duplicate, Share, Versions, Download, Delete; Restore, Delete forever in the Trash). The texts, the order of the controls and their accessible names SHALL stay as they are; at a narrower width the actions MAY wrap below the title.

#### Scenario: A board row holds its title, its date and its actions on one line
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash, on a window 1280 pixels wide
- **WHEN** A opens the documents page
- **THEN** the row of "Plan" shows "Plan", its date in the colour `#6b6b70`, then Rename, Duplicate, Share, Versions, Download and Delete, from left to right, all centred on the same line, the right edge of Delete at the right end of the row; and the row of "Old" shows "Old", its date, Restore and Delete forever on one line, Delete forever at the right end of the row; every action of both rows has the background `#ffffff`, and Rename and Restore a 1px solid border `#8a8a8a`

### Requirement: The documents page sets its primary and destructive actions apart

New board SHALL be a primary button (the `--ttufx-button-primary-*` tokens) and Import a board a secondary button (the `--ttufx-button-*` tokens), both above the first section of the page. The other actions of a board row SHALL be secondary buttons. Delete in a board row SHALL be its last action, set apart from the action before it by a gap at least twice the gap between the other actions. Delete, Delete forever, Delete my account and the button Delete my account of its confirmation dialog SHALL wear the danger colour (`--ttufx-color-danger`), and no other button of the page SHALL.

#### Scenario: New board and Import a board lead the page
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** New board has the background `#0b57d0` and the text `#ffffff`, Import a board has the background `#ffffff`, a 1px solid border `#8a8a8a` and the text `#1a1a1a`, and both are above the heading "My boards"

#### Scenario: Delete is set apart at the end of a board row
- **GIVEN** a signed-in owner A with a board titled "Plan"
- **WHEN** A opens the documents page
- **THEN** Delete is the last action of the row of "Plan", and the space between Download and Delete is at least twice the space between Rename and Duplicate

#### Scenario: The destructive actions wear the danger colour
- **GIVEN** a signed-in owner A with a board titled "Plan" and a board titled "Old" in the trash
- **WHEN** A opens the documents page, then presses Delete my account
- **THEN** Delete of "Plan", Delete forever of "Old", Delete my account of the Account section and Delete my account of the dialog have the text or background `#b3261e` and a border `#b3261e`, while Rename of "Plan", Restore of "Old" and Cancel of the dialog have the text `#1a1a1a`

### Requirement: The documents page and its dialogs wear the tokens

The sections My boards, Shared with me, Trash and Account SHALL be cards with the surface colour, the border colour and the card radius of the tokens, on the alternate background colour of the page (`--ttufx-color-background-alt`, as the sign-in screen). In the Versions dialog, Create a version SHALL be a primary button and each Restore a secondary button; in the dialog of Delete my account, Cancel SHALL be a secondary button. Every button of the page and of these two dialogs SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The sticky header of the page (the theme's logo, the backup banner and the Privacy link) SHALL keep its notice colours.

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
- **WHEN** A presses Tab until New board has the focus, then until Rename of "Plan" has the focus
- **THEN** New board, then Rename, has an outline of 2px, solid, in the colour `#0b57d0`
