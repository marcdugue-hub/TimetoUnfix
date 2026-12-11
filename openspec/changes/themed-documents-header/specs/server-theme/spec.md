# Spec Delta

## MODIFIED Requirements

### Requirement: The online screens wear the theme of their server

In the online mode, the page SHALL ask the server for its theme description once and, when it names a stylesheet, link it after the page's own stylesheets, so that the tokens it sets restyle the screens outside the board. A missing theme, a description that cannot be read, or a stylesheet that fails to load SHALL leave the default theme and a working page. The page's content security policy SHALL stay as it is. The desktop app SHALL never ask for a theme.

#### Scenario: A theme stylesheet restyles the sign-in screen
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030`
- **WHEN** an owner without a session opens a board of that server
- **THEN** the card of the sign-in screen has the background `#102030`

#### Scenario: A theme font reaches the documents page and not the board font
- **GIVEN** a server whose theme holds `brand.woff2` and a `theme.css` with an `@font-face` named `Brand` from `brand.woff2` and `--ttufx-font-body: Brand, monospace`
- **WHEN** a signed-in owner opens the documents page, then a board
- **THEN** the documents page is written in `Brand, monospace`, the font loaded from `/theme/brand.woff2` without a security policy violation, and the top bar of the board keeps `system-ui, sans-serif`

#### Scenario: Without a theme the screens keep the default look
- **GIVEN** a server without `theme_dir`
- **WHEN** an owner without a session opens a board of that server
- **THEN** no stylesheet under `/theme/` is linked and the card of the sign-in screen is white with text `#1a1a1a`

#### Scenario: A broken theme leaves a working page
- **GIVEN** a server whose `theme.css` holds `:root { --ttufx-color-surface: #102030` followed by text that is not CSS, and whose `theme.json` is not JSON
- **WHEN** a signed-in owner opens the documents page and creates a board
- **THEN** the Documents page shows its neutral placeholder instead of a server logo, the new board opens, and no uncaught error is raised in the page

### Requirement: The online screens show the logo of the theme

When the theme description names a logo, the page SHALL show it with its alt text on the sign-in screen, above the title of each other screen shown in place of a board (the owner screen of a board of another owner, the trash screen, the guest link screen and the name screen), at the start of the documents page header and above the title of the privacy page; with a link, the logo SHALL be a link to that address opening in a new tab, whose accessible name is the alt text. Without a logo, or when the logo fails to load, the Documents page SHALL show its neutral placeholder. The other screens SHALL leave the logo area empty.

#### Scenario: The logo shows on the sign-in screen
- **GIVEN** a server whose theme describes `logo.svg` with alt text `Example organisation` and link `https://example.org`
- **WHEN** an owner without a session opens a board of that server
- **THEN** the sign-in screen shows a link named `Example organisation` to `https://example.org` that opens in a new tab, holding an image of `/theme/logo.svg` with that alt text

#### Scenario: The logo shows in the documents page header
- **GIVEN** the same server
- **WHEN** a signed-in owner opens the documents page
- **THEN** the header of the page starts with the image of `/theme/logo.svg` with alt text `Example organisation`

#### Scenario: The logo shows on the privacy page
- **GIVEN** the same server
- **WHEN** a visitor opens `/privacy`
- **THEN** the image of `/theme/logo.svg` with alt text `Example organisation` is shown above the title of the page

#### Scenario: A logo without a link is an image only
- **GIVEN** a server whose theme describes `logo.png` with alt text `Example` and no link
- **WHEN** an owner without a session opens a board of that server
- **THEN** the sign-in screen shows the image with alt text `Example` and no link around it

#### Scenario: A logo that fails to load leaves nothing
- **GIVEN** a server whose theme describes `logo.svg`, a file whose content is not an image
- **WHEN** an owner without a session opens a board of that server
- **THEN** the sign-in screen shows no image of the logo and no link to it

#### Scenario: The logo shows on the owner and trash screens
- **GIVEN** a server whose theme describes `logo.svg` with alt text `Example organisation` and link `https://example.org`, and two signed-in owners, the second owning a board and having moved another board to the trash
- **WHEN** the first owner opens the board of the second, and the second opens the board in the trash
- **THEN** the owner screen and the trash screen each show the image of `/theme/logo.svg` with alt text `Example organisation` inside a link to `https://example.org`, above the title of the screen

#### Scenario: The logo shows on the guest link and name screens
- **GIVEN** the same server, a board with a guest link made by its owner, and a guest link that was never made
- **WHEN** a visitor opens the board by the guest link, and another visitor opens it by the unknown link
- **THEN** the name screen and the guest link screen each show the image of `/theme/logo.svg` with alt text `Example organisation` above the title of the screen, and joining under the name `Ada` from the name screen then opens the board
