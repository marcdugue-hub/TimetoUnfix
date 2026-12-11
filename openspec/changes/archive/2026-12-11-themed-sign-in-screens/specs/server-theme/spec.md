## MODIFIED Requirements

### Requirement: The online screens show the logo of the theme

When the theme description names a logo, the page SHALL show it with its alt text on the sign-in screen, above the title of each other screen shown in place of a board (the owner screen of a board of another owner, the trash screen, the guest link screen and the name screen), at the start of the documents page header and above the title of the privacy page; with a link, the logo SHALL be a link to that address opening in a new tab, whose accessible name is the alt text. Without a logo, or when the logo fails to load, nothing SHALL show in its place.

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
