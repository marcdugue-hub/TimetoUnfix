## MODIFIED Requirements

### Requirement: The provider buttons follow the provider's guidelines

On the sign-in screen, each provider button SHALL be a white button holding the provider's mark followed by its label, as the provider's sign-in button guidelines ask: for Google a background `#FFFFFF`, a 1px border `#747775`, a text `#1F1F1F` in Roboto Medium and Google's current gradient "G"; for Microsoft a background `#FFFFFF`, a 1px border `#8C8C8C`, a text `#5E5E5E` in Selawik Semibold (Microsoft's open, metric-compatible stand-in of Segoe UI, which cannot be redistributed) and the four-square Microsoft mark. The mark SHALL be decorative (hidden from assistive technology), so that the accessible name stays the label "Sign in with Google" or "Sign in with Microsoft" in the language of the page. These colours SHALL NOT change with the theme of the server, while the card, its title, its message and the page around it keep the tokens of the theme. The labels, the order of the buttons, their addresses and their keyboard behaviour SHALL stay as they are, and a provider button focused from the keyboard SHALL show the focus ring of the tokens.

#### Scenario: The Google button follows Google's guidelines
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the link "Sign in with Google" has the background `#FFFFFF`, a 1px solid border `#747775` and the text colour `#1F1F1F`, and holds the Google mark, hidden from assistive technology, to the left of its label

#### Scenario: The Microsoft button follows Microsoft's guidelines
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the link "Sign in with Microsoft" has the background `#FFFFFF`, a 1px solid border `#8C8C8C` and the text colour `#5E5E5E`, and holds the Microsoft mark, hidden from assistive technology, to the left of its label

#### Scenario: A theme leaves the provider buttons as their guidelines ask
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`, `--ttufx-color-text: #ffffff`, `--ttufx-button-background: #ff0000` and `--ttufx-button-text: #00ff00`
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the card of the sign-in screen has the background `#102030` and its title the colour `#ffffff`, while the Google and Microsoft buttons keep the background, border and text colours of their guidelines

#### Scenario: A provider button focused from the keyboard shows the focus ring
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board and presses Tab until "Sign in with Google" has the focus, then Tab again
- **THEN** the Google button, then the Microsoft button, has the focus with an outline of 2px in the colour `#0b57d0`, and Enter on the focused button starts the sign-in at that provider

## ADDED Requirements

### Requirement: The provider marks are the providers' official files

The mark of each provider button SHALL be the provider's official file, unmodified, kept in `assets/brands/` with its source, date read, SHA-256 and terms of use: for Google the icon of the light square "Show text=No" button of Google's sign-in asset pack, for Microsoft `ms-symbollockup_mssymbol_19.svg` of Microsoft's sign-in branding guidelines. The page SHALL draw these files and no other drawing of either mark.

#### Scenario: The brand files are the providers' files unmodified
- **WHEN** the files `assets/brands/google-g.svg` and `assets/brands/microsoft.svg` are read
- **THEN** their SHA-256 are `6587b180203a99da15c0a041018e15c94ffd9556c4b9855bdc69806081a93791` and `929f48f88c8ca7f3f5d294be47ec4caf51acc28ac25340c19a903125d7ecd84a`, the values written in `assets/brands/README.md`; the Google file holds the colours of the gradient "G" (`#3186FF`, `#FF4641`) and none of the old four-colour "G" (`#EA4335`, `#4285F4`, `#FBBC05`, `#34A853`); the Microsoft file holds `#f25022`, `#7fba00`, `#00a4ef` and `#ffb900`

#### Scenario: The Google button draws Google's official file
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the Google mark of the link "Sign in with Google" is an image, hidden from assistive technology, whose bytes are those of `assets/brands/google-g.svg`, and it shows 20 by 20 pixels

#### Scenario: The Microsoft button draws Microsoft's official file
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** the Microsoft mark of the link "Sign in with Microsoft" is an image, hidden from assistive technology, whose bytes are those of `assets/brands/microsoft.svg`, and it shows 21 by 21 pixels

### Requirement: The provider buttons render in a bundled font

The label of the Google button SHALL render in Roboto of weight 500 and the label of the Microsoft button in Selawik of weight 600, each loaded as a woff2 file from the origin of the page. The page SHALL load no font from another origin, and its content security policy SHALL keep `font-src 'self' data:`. The licence notices that the build ships (`THIRD_PARTY_NOTICES`) SHALL carry the licence of both fonts, as the SIL Open Font License asks.

#### Scenario: The Google button renders in the bundled Roboto
- **GIVEN** a server with the providers Google and Microsoft and no theme
- **WHEN** a visitor without a session opens the address of a board
- **THEN** a Roboto font file is fetched from the origin of the page and answers `200` with the type `font/woff2`, the font set of the page holds a loaded face of the family "Roboto" and weight 500, `document.fonts.check('500 14px Roboto')` is true, and the font family of the link "Sign in with Google" starts with Roboto

#### Scenario: The Microsoft button renders in the bundled Selawik
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board
- **THEN** a Selawik font file is fetched from the origin of the page and answers `200` with the type `font/woff2`, the font set of the page holds a loaded face of the family "Selawik" and weight 600, `document.fonts.check('600 15px Selawik')` is true, and the font family of the link "Sign in with Microsoft" starts with Selawik

#### Scenario: The sign-in screen loads no font from another origin
- **GIVEN** the same server
- **WHEN** a visitor without a session opens the address of a board and the sign-in screen has finished loading its fonts
- **THEN** every font request of the page went to the origin of the page, and the response of the page carries a content security policy with `font-src 'self' data:`

#### Scenario: The licence notices carry both fonts
- **GIVEN** the same server
- **WHEN** a visitor reads `THIRD_PARTY_NOTICES` from the origin of the page
- **THEN** it holds a block for Roboto with the copyright line of the Roboto Project Authors and a block for Selawik with the copyright line of Microsoft, each followed by the SIL Open Font License, Version 1.1
