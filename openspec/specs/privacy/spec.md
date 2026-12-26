# privacy Specification

## Purpose

The privacy page of the online mode: the server gives its facts (contact, country, retention times) from its configuration, and the page tells what the server keeps and is reachable from the sign-in, documents and guest screens.

## Requirements

### Requirement: The server gives the facts of the privacy page from its configuration

The configuration file of the server SHALL hold two optional fields: `privacy_contact`, the contact of the data controller, shown as written, and `privacy_country`, the country of the server as an ISO 3166-1 alpha-2 code; a `privacy_country` that is not two letters SHALL stop the server at start with an error naming the field. The server SHALL answer `GET /privacy/facts` to anyone, without a session, with the contact, the country, the time a board stays in the trash, a version is kept, an unused image waits before it is removed and a session lives, in days rounded up (`trash_seconds`, `version_retention_seconds`, `media_grace_seconds`, `session_seconds`), and the days the host keeps the server's log lines as `log_retention_days` states them (null when it is left out, spec `sync-server`), and nothing else of the configuration (no secret, no address of the whitelist, no provider setting); it SHALL read no session, set no cookie, read nothing from the database and write no log line, so that answering it costs no more than `/health`.

#### Scenario: The privacy fields take their defaults
- **WHEN** the server reads an empty configuration file
- **THEN** `privacy_contact` and `privacy_country` are left out

#### Scenario: A country that is not two letters is refused
- **WHEN** the server reads a configuration file with `privacy_country = "Canada"`
- **THEN** it refuses the file with an error naming `privacy_country`

#### Scenario: The facts come from the configuration
- **GIVEN** a server configured with `privacy_contact = "privacy@example.test"`, `privacy_country = "ca"`, `trash_seconds = 2592000`, `version_retention_seconds = 604800`, `media_grace_seconds = 86400`, `session_seconds = 2592000` and `log_retention_days = 14`
- **WHEN** a client without a cookie asks `GET /privacy/facts`
- **THEN** the answer is 200 with exactly the members contact `privacy@example.test`, country `CA`, 30 trash days, 7 version days, 1 image day, 30 session days and 14 log days, it holds no `Set-Cookie` header, and the logs hold no line for it

#### Scenario: A server without a contact gives none
- **GIVEN** a server whose configuration leaves out `privacy_contact`, `privacy_country` and `log_retention_days`
- **WHEN** a client asks `GET /privacy/facts`
- **THEN** the contact, the country and the log days are null

### Requirement: The privacy page tells what the server keeps

The online page SHALL show at the address `/privacy`, to anyone and without a session, a privacy page in the language of the browser, titled "Privacy", with these sections and facts:
- "What is stored": for an owner, the sign-in provider and the provider's id of the account, a hash of its e-mail address salted with a secret of the server (never the address), and its display name; with each session of an owner, the provider of its sign-in and the time it last signed in at the provider, used only to confirm a deletion of the account (spec `owner-auth`); the boards of the owners with their images and versions; the personal templates of the owners, with their images; the folders of the owners with their names, the default folder named from the given name the provider gives at sign-in; the name a guest types, kept in the guest's browser and shown to the participants of the board while the guest is there, neither stored nor logged by the server. The server's log lines hold no e-mail address and no name.
- "What it is used for": the data is used only to run the application (signing in, storing and sharing boards, live collaboration); no commercial use, no advertising, no sale or transfer to third parties, no tracking or analytics.
- "Where": on a rented virtual private server in the country of `privacy_country`, named in the language of the page.
- "How long", one item per kind of data the server keeps: the account, until its owner deletes it; a session, for the session days of the server; a board, until it is deleted, then for the trash days of the server in the trash; a version, for the version days of the server; an image, until no board nor version names it, then for the image days of the server; a guest or reader link, until it is revoked or its board is removed; a personal template, until its owner deletes it or its account; a folder, until its owner deletes it or its account; the server's log lines, for the log days of the server, or "The host of this server decides how long it keeps them." when the server states none.
- "Backups": the server keeps no backup; owners export their important boards.
- "Cookies": no tracking or advertising cookie; a signed-in owner gets one session cookie, and a sign-in in progress one short cookie, both needed to sign in.
- "Deleting your data": an owner deletes a personal template with Delete in its More menu, a folder with Delete in the More menu of the folder, and its account, its folders, its templates and the boards it owns alone with Delete my account on the documents page; a guest clears its name by clearing the site data of its browser.
- "Contact": the contact of `privacy_contact`, or "This server states no contact." when it is left out.

#### Scenario: The privacy page tells what is stored
- **GIVEN** a browser whose language is `en-US`, and a server configured with `privacy_contact = "privacy@example.test"`, `privacy_country = "CA"`, a trash of 30 days and versions of 7 days
- **WHEN** a visitor without a session opens `/privacy`
- **THEN** the page shows the title "Privacy", the sections "What is stored", "What it is used for", "Where", "How long", "Backups", "Cookies", "Deleting your data" and "Contact", the words "salted hash", "last signed in at the provider", "Canada", "30 days", "7 days", "no backup", "Delete my account" and the contact "privacy@example.test", and no board

#### Scenario: A page without a contact says so
- **GIVEN** a server whose configuration leaves out `privacy_contact`
- **WHEN** a visitor opens `/privacy`
- **THEN** the Contact section reads "This server states no contact."

#### Scenario: The privacy page sets no cookie
- **GIVEN** a browser without cookies
- **WHEN** it opens `/privacy`, then the guest name screen of a guest link
- **THEN** the browser holds no cookie of the server

#### Scenario: The privacy page tells how long each kind of data is kept
- **GIVEN** a browser whose language is `en-US`, and a server configured with a trash of 30 days, versions of 7 days, an image grace of 1 day, sessions of 30 days and `log_retention_days = 14`
- **WHEN** a visitor opens `/privacy`
- **THEN** the How long section names, each in its own item, the account "until its owner deletes it", sessions "30 days", boards "until it is deleted" and the trash "30 days", versions "7 days", images "until no board nor version names it" and "1 day", guest and reader links "until it is revoked or its board is removed", and the log lines "14 days"

#### Scenario: A server that states no log retention leaves it to the host
- **GIVEN** a server whose configuration leaves out `log_retention_days`
- **WHEN** a visitor opens `/privacy`
- **THEN** the How long section reads "The host of this server decides how long it keeps them." for the log lines

#### Scenario: The privacy page tells what the data is used for
- **GIVEN** a browser whose language is `en-US`
- **WHEN** a visitor opens `/privacy`
- **THEN** the section "What it is used for", placed after "What is stored", reads "The data is used only to run the application: signing in, storing and sharing boards, and live collaboration." and "No commercial use, no advertising, no sale or transfer to third parties, no tracking or analytics."

#### Scenario: The privacy page names the personal templates
- **GIVEN** a browser whose language is `en-US`
- **WHEN** a visitor opens `/privacy`
- **THEN** "What is stored" names "personal templates", the How long section holds an item for a personal template "until its owner deletes it or its account", and "Deleting your data" names the deletion of a template from its More menu

#### Scenario: The privacy page names the folders
- **GIVEN** a browser whose language is `en-US`
- **WHEN** a visitor opens `/privacy`
- **THEN** "What is stored" names "folders" and "given name", the How long section holds an item for a folder "until its owner deletes it or its account", and "Deleting your data" names the deletion of a folder from its More menu

### Requirement: The privacy page is reachable from the sign-in, documents and guest screens

The sign-in screen (also when it shows a refusal), the documents page and the guest name screen SHALL each show a link "Privacy" that opens the privacy page in a new tab, leaving the screen where it was.

#### Scenario: The sign-in screen links to the privacy page
- **GIVEN** a visitor without a session on the sign-in screen of the board "a"
- **WHEN** it presses "Privacy"
- **THEN** a new tab shows the privacy page, and the first tab still shows the sign-in screen

#### Scenario: The documents page links to the privacy page
- **GIVEN** a signed-in owner on the documents page
- **WHEN** it presses "Privacy"
- **THEN** a new tab shows the privacy page, and the first tab still shows the documents page

#### Scenario: The guest name screen links to the privacy page
- **GIVEN** a visitor opening the guest link of a board
- **WHEN** it presses "Privacy" on the name screen
- **THEN** a new tab shows the privacy page, and the first tab still shows the name screen

#### Scenario: A local document has no privacy link
- **GIVEN** the page of a local document, opened without the address of an online board
- **WHEN** the board is shown
- **THEN** no "Privacy" link is shown

### Requirement: The Privacy link shows the focus ring

The link Privacy of the online screens SHALL show, when focused from the keyboard, an outline of the width and colour of the focus ring tokens. Its text, its colour and its target SHALL stay as they are.

#### Scenario: The Privacy link of the documents page focused from the keyboard shows the focus ring
- **GIVEN** a signed-in owner A on the documents page, with the default theme
- **WHEN** A presses Tab until the link Privacy has the focus
- **THEN** the link Privacy has an outline of 2px, solid, in the colour `#0b57d0`

### Requirement: The privacy page shows its sections as cards

The privacy page SHALL wear the card treatment of the documents page (spec `documents-page`, "The documents page and its dialogs wear the tokens"), from the design tokens only: the page SHALL have the alternate background colour of the tokens (`--ttufx-color-background-alt`), and each of its sections (What is stored, What it is used for, Where, How long, Backups, Cookies, Deleting your data, Contact) SHALL be a card of its own with the surface colour, the border colour, the card radius and the card shadow of the tokens. The logo of the theme and the title "Privacy" SHALL stay above the cards, on the page background. The texts, the links and the order of the sections SHALL stay as they are. Under the default theme and under the example theme of `deploy/theme/`, every text of a card SHALL have a contrast ratio of at least 4.5 to 1 with the background of the card. At a phone width the cards SHALL fit the width of the screen, without horizontal scrolling. The first block of a card, a paragraph or a list, SHALL sit at the same distance below the heading of the card.

#### Scenario: The privacy sections are cards on the page background
- **GIVEN** a browser whose language is `en-US`, a window of 1280 by 800 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** the page has the background `#f4f4f4`, the eight sections, in the order What is stored, What it is used for, Where, How long, Backups, Cookies, Deleting your data, Contact, each have the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 8 pixels, and the title "Privacy" is inside none of them

#### Scenario: The privacy cards stay readable under the example theme
- **GIVEN** a browser whose language is `en-US` and a server whose theme is the example theme of `deploy/theme/`
- **WHEN** a visitor opens `/privacy`
- **THEN** each of the eight sections has the background `#ffffff` and a 1px solid border `#d0d0d0`, and the colour of its heading and of each of its paragraphs and items has a contrast ratio of at least 4.5 to 1 with that background

#### Scenario: The privacy cards fit a phone screen
- **GIVEN** a browser whose language is `en-US`, a window of 390 by 844 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** each of the eight sections has the background `#ffffff`, lies between the left and the right edges of the window, and the page scrolls only vertically

#### Scenario: The first list of a privacy card sits as close to its heading as a first paragraph
- **GIVEN** a browser whose language is `en-US`, a window of 1280 by 800 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** in the section How long, the space between the heading and its list equals the space between the heading and the first paragraph of the section What is stored
