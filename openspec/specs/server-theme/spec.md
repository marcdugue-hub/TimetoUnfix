# server-theme Specification

## Purpose

An online server may wear a theme of its own: the operator's `theme_dir` supplies the values of the public `--ttufx-` tokens of the online screens, their fonts and a logo, served by `board-server` at `/theme/<file>` under strict checks and described at `GET /theme`, while the board, its font and the desktop app keep the product's look and a missing or refused theme leaves the neutral default.

## Requirements

### Requirement: The theme comes from the configuration

The configuration file SHALL accept an optional `theme_dir`, the directory of the server's theme, and two caps, `max_theme_file_bytes` (default 1 048 576) and `max_theme_bytes` (default 5 242 880). Without `theme_dir` the server SHALL serve no theme. The server SHALL refuse to start when a cap is 0 or when `theme_dir` is its data directory or a directory that holds it. A `theme_dir` that does not exist SHALL NOT stop the server: it logs a warning and serves no theme until the directory exists. The example configuration SHALL document the three fields with their defaults.

#### Scenario: The theme fields take their defaults
- **GIVEN** a configuration file without any theme field
- **WHEN** the server reads it
- **THEN** it has no theme directory, a file cap of 1 048 576 bytes and a theme cap of 5 242 880 bytes

#### Scenario: The theme fields are read
- **GIVEN** a configuration file with `theme_dir = "/data/theme"`, `max_theme_file_bytes = 2000` and `max_theme_bytes = 9000`
- **WHEN** the server reads it
- **THEN** it has those three values

#### Scenario: A theme directory over the data directory stops the server
- **GIVEN** a configuration whose `theme_dir` is its `data_dir`, then another whose `theme_dir` is the parent of its `data_dir`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming `theme_dir` each time

#### Scenario: A theme cap of zero stops the server
- **GIVEN** a configuration with `max_theme_file_bytes = 0`, then another with `max_theme_bytes = 0`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming that field each time

#### Scenario: A missing theme directory leaves the neutral default
- **GIVEN** a server whose `theme_dir` names a directory that does not exist
- **WHEN** it starts and a client requests `/theme/theme.css`
- **THEN** the server runs, its log holds a `theme-missing` warning, and the client receives the status 404

### Requirement: The server serves the files of its theme

The server SHALL answer `GET` and `HEAD` on `/theme/<name>` with the file `<name>` at the top level of its theme directory when the name is one segment of letters, digits, dots, hyphens and underscores that does not start with a dot, its extension is one of `.css`, `.json`, `.woff2`, `.svg`, `.png`, `.webp` and `.ico`, the file is a regular file and not a symbolic link, and its size is within `max_theme_file_bytes`. The answer SHALL carry the content type of its extension, `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff` and the restrictive `Content-Security-Policy` of the images (`default-src 'none'`, no script, `sandbox`). Every other address under `/theme/`, a missing file included, SHALL answer 404 with an empty body, never `index.html` and never a listing of the directory.

#### Scenario: A theme stylesheet is served
- **GIVEN** a server whose theme directory holds `theme.css`
- **WHEN** a client requests `/theme/theme.css`
- **THEN** it receives the status 200, the content of the file, `Content-Type: text/css; charset=utf-8`, `Cache-Control: no-cache` and `X-Content-Type-Options: nosniff`

#### Scenario: Each allowed extension has its content type
- **GIVEN** a server whose theme directory holds `a.json`, `a.woff2`, `a.svg`, `a.png`, `a.webp` and `a.ico`
- **WHEN** a client requests each of them
- **THEN** it receives the status 200 and, in order, `application/json`, `font/woff2`, `image/svg+xml`, `image/png`, `image/webp` and `image/x-icon`

#### Scenario: A theme SVG carries a restrictive policy
- **GIVEN** a server whose theme directory holds `logo.svg` containing a `<script>` element
- **WHEN** a client requests `/theme/logo.svg`
- **THEN** the response carries `Content-Type: image/svg+xml` and a `Content-Security-Policy` that holds `default-src 'none'` and `sandbox` and allows no script

#### Scenario: A disallowed extension is not found
- **GIVEN** a server whose theme directory holds `page.html`, `run.js`, `notes.txt`, `font.ttf` and a file `noextension`
- **WHEN** a client requests each of them under `/theme/`
- **THEN** it receives the status 404 with an empty body each time

#### Scenario: A path traversal is not found
- **GIVEN** a server whose web page folder holds `index.html`, whose data directory holds its database, and whose theme directory is a sibling of the data directory
- **WHEN** a client sends raw requests for `/theme/../data/board-server.sqlite`, `/theme/..%2Fdata%2Fboard-server.sqlite`, `/theme/%2e%2e/index.html`, `/theme/..%5Cconfig.css` and `/theme/sub/theme.css` (with a `sub` directory holding `theme.css`)
- **THEN** it receives the status 404 with an empty body each time, never a byte of the database nor the content of `index.html`

#### Scenario: A hidden file and a symbolic link are not found
- **GIVEN** a server whose theme directory holds `.secret.css` and `link.css`, a symbolic link to a `.css` file outside the theme directory
- **WHEN** a client requests `/theme/.secret.css` and `/theme/link.css`
- **THEN** it receives the status 404 each time

#### Scenario: The theme directory is not listed
- **GIVEN** a server whose web page folder holds `index.html` and whose theme directory holds `theme.css`
- **WHEN** a client requests `/theme/`
- **THEN** it receives the status 404 with an empty body, neither a listing nor `index.html`

#### Scenario: A file over the file cap is not found
- **GIVEN** a server with `max_theme_file_bytes = 1000` whose theme directory holds `big.woff2` of 1001 bytes and `small.woff2` of 1000 bytes
- **WHEN** a client requests both
- **THEN** `big.woff2` answers 404, `small.woff2` answers 200, and the log holds a `theme-refused` warning naming `big.woff2`

#### Scenario: A theme over the theme cap is not served
- **GIVEN** a server with `max_theme_file_bytes = 1000` and `max_theme_bytes = 2500` whose theme directory holds `theme.css` and two font files, each of 900 bytes
- **WHEN** a client requests `/theme/theme.css`
- **THEN** it receives the status 404 and the log holds a `theme-refused` warning with the reason `theme-too-large`

#### Scenario: No theme serves nothing
- **GIVEN** a server whose web page folder holds `index.html` and whose configuration has no `theme_dir`
- **WHEN** a client requests `/theme/theme.css`
- **THEN** it receives the status 404 with an empty body

#### Scenario: A changed theme file is served at the next request
- **GIVEN** a server whose theme directory holds `theme.css` with one content
- **WHEN** the file is replaced by another content and a client requests `/theme/theme.css` again
- **THEN** it receives the new content, without a restart of the server

### Requirement: The server describes its theme

The server SHALL answer `GET /theme` with `Cache-Control: no-cache` and a JSON object with `stylesheet`, the address of `theme.css` when that file is served, else null, and `logo`, the address, alt text and link of the logo named by `theme.json` when that file is served and valid, else null. A valid `theme.json` SHALL hold only the fields `logo`, the name of a served `.svg`, `.png` or `.webp` file, `logoAlt`, a non-empty text of at most 200 characters, and optionally `logoLink`, an absolute `https` address. A `theme.json` that is not valid SHALL drop the logo only and be logged as refused. A `theme.css` that names `--ttufx-font-base` SHALL be refused, logged and not served, so that the board keeps the product's font.

#### Scenario: Without a theme the description is empty
- **GIVEN** a server whose configuration has no `theme_dir`
- **WHEN** a client requests `/theme`
- **THEN** it receives the status 200, `Cache-Control: no-cache` and `{"stylesheet": null, "logo": null}`

#### Scenario: The description names the stylesheet and the logo
- **GIVEN** a server whose theme directory holds `theme.css`, `logo.svg` and a `theme.json` with `logo` `logo.svg`, `logoAlt` `Example organisation` and `logoLink` `https://example.org`
- **WHEN** a client requests `/theme`
- **THEN** it receives `stylesheet` `/theme/theme.css` and `logo` with `src` `/theme/logo.svg`, `alt` `Example organisation` and `link` `https://example.org`

#### Scenario: A logo without a link is described without one
- **GIVEN** a server whose theme directory holds `logo.png` and a `theme.json` with `logo` `logo.png` and `logoAlt` `Example`, without `theme.css`
- **WHEN** a client requests `/theme`
- **THEN** it receives `stylesheet` null and `logo` with `src` `/theme/logo.png`, `alt` `Example` and `link` null

#### Scenario: An invalid theme description drops the logo only
- **GIVEN** a server whose theme directory holds `theme.css` and `logo.svg`, and in turn a `theme.json` that is not JSON, one without `logoAlt`, one with a `logoLink` `http://example.org`, one with a `logoLink` `javascript:alert(1)`, one whose `logo` is `theme.css`, one whose `logo` is `../logo.svg`, one whose `logo` names a missing file, and one with an unknown field
- **WHEN** a client requests `/theme` after each
- **THEN** it receives `stylesheet` `/theme/theme.css` and `logo` null each time, and the log holds a `theme-refused` warning naming `theme.json` each time

#### Scenario: A theme stylesheet cannot set the base font
- **GIVEN** a server whose theme directory holds a `theme.css` that sets `--ttufx-font-base: monospace`
- **WHEN** a client requests `/theme`, then `/theme/theme.css`
- **THEN** `stylesheet` is null, `/theme/theme.css` answers 404, and the log holds a `theme-refused` warning with the reason `font-base`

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

### Requirement: The deployment example holds a placeholder theme

The `deploy/` folder SHALL hold a placeholder theme without any brand (a stylesheet setting public tokens, a description and a plain logo), which the server serves whole, and its example configuration SHALL document `theme_dir` and the two caps. The README SHALL explain where the theme goes, what it may hold, its caps, that it styles the online screens through the public tokens only and never `--ttufx-font-base`, and that a change shows at the next load of the page.

#### Scenario: The example theme is served whole
- **GIVEN** a server whose `theme_dir` is `deploy/theme`
- **WHEN** a client requests `/theme`, then every address it names
- **THEN** the description names a stylesheet and a logo with an alt text, and each address answers 200

#### Scenario: The example theme sets only public tokens
- **GIVEN** the stylesheet of `deploy/theme`
- **WHEN** its custom properties are read
- **THEN** each one is a token of decision 0132 and none is `--ttufx-font-base`
