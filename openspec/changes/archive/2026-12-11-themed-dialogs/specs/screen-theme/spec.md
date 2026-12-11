## MODIFIED Requirements

### Requirement: The default theme keeps the current look

Without a server theme, the screens outside the board SHALL look as before this change, except for the merges and the contrast adjustment listed in decision 0132, and except for the documents page and its dialogs, restyled by decision 0138 (spec `documents-page`, "The documents page and its dialogs wear the tokens") with the backup banner kept in its colours, and except for the fields, focus rings and link colour added to the Share dialog, the account menu and the Privacy link by decision 0139: the system font, the current colours, sizes, spacing and radii, and no shadow.

#### Scenario: The sign-in card keeps its colours
- **GIVEN** an owner without a session on the sign-in screen of an online board
- **WHEN** the screen is shown with the default theme
- **THEN** the page behind the card is `#f4f4f4`, the card is white with a border `#d0d0d0` and a radius of 8 pixels, its text is `#1a1a1a` and its font family is `system-ui, sans-serif`

#### Scenario: The documents banner keeps its colours
- **GIVEN** a signed-in owner on the documents page
- **WHEN** the page is shown with the default theme
- **THEN** the backup banner has the background `#fff4ce`, the text `#3d2f00` and a bottom border `#e6d48a`
