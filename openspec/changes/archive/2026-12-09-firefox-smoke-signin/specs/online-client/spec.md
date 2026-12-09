## ADDED Requirements

### Requirement: A refusal of the server reaches the page at its first connection

When the server refuses a join, its error SHALL reach the page through the connection it refuses, in Chromium, Firefox and WebKit: the server SHALL complete the closing handshake of that connection, so that the page shows the screen of the refusal (the sign-in screen of spec `owner-auth` for `sign-in-required`, the screen of spec `sharing` for a link that does not work) without opening a second connection. A connection that the server closes this way SHALL NOT be taken by the page for a lost connection.

#### Scenario: An owner without a session sees the sign-in screen at once in every browser
- **GIVEN** a server with the providers Google and Microsoft, and a fresh browser context without a session
- **WHEN** it opens, twenty times one after the other, the address of a new board without a role
- **THEN** each time the page shows the link "Sign in with Google" after exactly one connection to the board

#### Scenario: A link that does not work is explained at once in every browser
- **GIVEN** a signed-in owner's board, and a fresh browser context
- **WHEN** it opens, twenty times one after the other, a guest link of the board with a token the server never issued and joins under the name "Bob"
- **THEN** each time the page shows the screen "This link no longer works. Ask the owner of the board for a new one." after exactly one connection to the board
