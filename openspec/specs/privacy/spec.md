# privacy Specification

## Purpose

The privacy page of the online mode: the server gives its facts (contact, country, retention times) from its configuration, and the page tells what the server keeps and is reachable from the sign-in, documents and guest screens.

## Requirements

### Requirement: The server gives the facts of the privacy page from its configuration

The configuration file of the server SHALL hold two optional fields: `privacy_contact`, the contact of the data controller, shown as written, and `privacy_country`, the country of the server as an ISO 3166-1 alpha-2 code; a `privacy_country` that is not two letters SHALL stop the server at start with an error naming the field. The server SHALL answer `GET /privacy/facts` to anyone, without a session, with the contact, the country, and the time a board stays in the trash, a version is kept and an unused image waits before it is removed, in days rounded up (`trash_seconds`, `version_retention_seconds`, `media_grace_seconds`), and nothing else of the configuration (no secret, no address of the whitelist, no provider setting); it SHALL read no session, set no cookie, read nothing from the database and write no log line, so that answering it costs no more than `/health`.

#### Scenario: The privacy fields take their defaults
- **WHEN** the server reads an empty configuration file
- **THEN** `privacy_contact` and `privacy_country` are left out

#### Scenario: A country that is not two letters is refused
- **WHEN** the server reads a configuration file with `privacy_country = "Canada"`
- **THEN** it refuses the file with an error naming `privacy_country`

#### Scenario: The facts come from the configuration
- **GIVEN** a server configured with `privacy_contact = "privacy@example.test"`, `privacy_country = "ca"`, `trash_seconds = 2592000`, `version_retention_seconds = 604800` and `media_grace_seconds = 86400`
- **WHEN** a client without a cookie asks `GET /privacy/facts`
- **THEN** the answer is 200 with exactly the members contact `privacy@example.test`, country `CA`, 30 trash days, 7 version days and 1 image day, it holds no `Set-Cookie` header, and the logs hold no line for it

#### Scenario: A server without a contact gives none
- **GIVEN** a server whose configuration leaves out `privacy_contact` and `privacy_country`
- **WHEN** a client asks `GET /privacy/facts`
- **THEN** the contact and the country are null

### Requirement: The privacy page tells what the server keeps

The online page SHALL show at the address `/privacy`, to anyone and without a session, a privacy page in the language of the browser, titled "Privacy", with these sections and facts:
- "What is stored": for an owner, the sign-in provider and the provider's id of the account, a hash of its e-mail address salted with a secret of the server (never the address), and its display name; the boards of the owners with their images and versions; the name a guest types, kept in the guest's browser and shown to the participants of the board while the guest is there, neither stored nor logged by the server. The server's log lines hold no e-mail address and no name.
- "Where": on a rented virtual private server in the country of `privacy_country`, named in the language of the page.
- "How long": a deleted board stays in the trash for the trash days of the server, a version is kept for its version days, an image no board nor version names any more is removed after the image days of the server.
- "Backups": the server keeps no backup; owners export their important boards.
- "Cookies": no tracking or advertising cookie; a signed-in owner gets one session cookie, and a sign-in in progress one short cookie, both needed to sign in.
- "Deleting your data": an owner deletes its account and the boards it owns alone with Delete my account on the documents page; a guest clears its name by clearing the site data of its browser.
- "Contact": the contact of `privacy_contact`, or "This server states no contact." when it is left out.

#### Scenario: The privacy page tells what is stored
- **GIVEN** a browser whose language is `en-US`, and a server configured with `privacy_contact = "privacy@example.test"`, `privacy_country = "CA"`, a trash of 30 days and versions of 7 days
- **WHEN** a visitor without a session opens `/privacy`
- **THEN** the page shows the title "Privacy", the sections "What is stored", "Where", "How long", "Backups", "Cookies", "Deleting your data" and "Contact", the words "salted hash", "Canada", "30 days", "7 days", "no backup", "Delete my account" and the contact "privacy@example.test", and no board

#### Scenario: A page without a contact says so
- **GIVEN** a server whose configuration leaves out `privacy_contact`
- **WHEN** a visitor opens `/privacy`
- **THEN** the Contact section reads "This server states no contact."

#### Scenario: The privacy page sets no cookie
- **GIVEN** a browser without cookies
- **WHEN** it opens `/privacy`, then the guest name screen of a guest link
- **THEN** the browser holds no cookie of the server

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
