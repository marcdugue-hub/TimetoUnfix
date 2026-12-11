# Spec Delta

## ADDED Requirements

### Requirement: The documents page has a floating themed header

The online Documents page SHALL show a floating header with the title TimeToUnfix, a wide logo at the start and an About button. The header SHALL use the server theme's surface, text and heading tokens, and stay visible with the backup notice while the list scrolls. Without a usable server logo, the header SHALL show a wide neutral placeholder.

#### Scenario: The default header stays visible when scrolling
- **GIVEN** a signed-in owner on the Documents page without a server theme
- **WHEN** the owner scrolls the page
- **THEN** the header with the title and wide neutral placeholder and the backup notice stay visible

#### Scenario: The server logo and CSS style the header
- **GIVEN** a signed-in owner on a server with a linked logo and custom surface and text colours
- **WHEN** the owner opens the Documents page
- **THEN** the header uses those colours and starts with the linked logo, before the product title

### Requirement: About explains the project and its credits

The header's About button SHALL open a dialog in the browser's supported language. It SHALL credit Marc Dugué as creator, link to his website and show the application and unFIX license and attribution entries using the existing credit records. See `unfix/10-sources-et-limites.md` and `unfix/cartes/README.md`.

#### Scenario: The owner reads and closes About
- **GIVEN** a signed-in owner on the Documents page
- **WHEN** the owner opens About and presses Escape after reading it
- **THEN** the dialog shows the creator, website link and both license entries, and closes with focus back on About

#### Scenario: About uses French in a French browser
- **GIVEN** a signed-in owner using a French browser
- **WHEN** the owner opens À propos from the Documents page
- **THEN** the dialog title and creator credit are in French

## MODIFIED Requirements

### Requirement: The documents page and its dialogs wear the tokens

The sections My boards, Shared with me, Trash and Account SHALL be cards with the surface colour, the border colour and the card radius of the tokens, on the alternate background colour of the page (`--ttufx-color-background-alt`, as the sign-in screen). In the Versions dialog, Create a version SHALL be a primary button and each Restore a secondary button; in the dialog of Delete my account, Cancel SHALL be a secondary button. Every button of the page and of these two dialogs SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. The backup banner and its Privacy link SHALL keep their notice colours in the sticky area below the header.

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
