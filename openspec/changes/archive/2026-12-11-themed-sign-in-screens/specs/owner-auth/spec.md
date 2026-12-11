## ADDED Requirements

### Requirement: The provider buttons follow the provider's guidelines

On the sign-in screen, each provider button SHALL be a white button holding the provider's mark followed by its label, as the provider's sign-in button guidelines ask: for Google a background `#FFFFFF`, a 1px border `#747775`, a text `#1F1F1F` in Roboto Medium and the standard multicolour "G"; for Microsoft a background `#FFFFFF`, a 1px border `#8C8C8C`, a text `#5E5E5E` in Segoe UI Semibold and the four-square Microsoft mark. The mark SHALL be decorative (hidden from assistive technology), so that the accessible name stays the label "Sign in with Google" or "Sign in with Microsoft" in the language of the page. These colours SHALL NOT change with the theme of the server, while the card, its title, its message and the page around it keep the tokens of the theme. The labels, the order of the buttons, their addresses and their keyboard behaviour SHALL stay as they are, and a provider button focused from the keyboard SHALL show the focus ring of the tokens.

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
