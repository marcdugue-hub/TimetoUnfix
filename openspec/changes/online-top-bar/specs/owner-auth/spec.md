## MODIFIED Requirements

### Requirement: An owner signs out

The account menu, opened from the owner's own avatar in the top bar (see "The account menu opens from the owner's own avatar"), SHALL offer Sign out to a signed-in owner of an online board. Signing out SHALL end the session on the server, clear the cookie and show the sign-in screen; the token of an ended session SHALL never open a board again.

#### Scenario: Signing out shows the sign-in screen
- **GIVEN** a signed-in owner on its board "a"
- **WHEN** it opens the account menu from its own avatar and presses Sign out
- **THEN** the page shows the sign-in screen, and opening "a" again shows the sign-in screen

#### Scenario: The cookie of an ended session no longer works
- **GIVEN** an owner who kept the value of its session cookie and signed out
- **WHEN** a client joins its board with that cookie
- **THEN** it receives the error `sign-in-required`

### Requirement: An owner has a display name it can change

The display name of an owner SHALL be taken from the provider's `name` claim at its first sign-in (`Owner` when the claim is missing), and SHALL be kept at later sign-ins. The account menu SHALL show it in a field: a new name, trimmed, of 1 to 80 characters, SHALL be stored when the owner confirms it; an empty name SHALL be refused and the previous one kept. Changing the name SHALL NOT be an undo step of the board.

#### Scenario: The display name comes from the provider
- **WHEN** an address signs in for the first time with the name "Ada Lovelace"
- **THEN** the own avatar of the top bar is the button "Account: Ada Lovelace"

#### Scenario: The owner changes the display name
- **GIVEN** a signed-in owner on its board
- **WHEN** it opens the account menu from its own avatar, writes "Ada" in the name field and presses Enter
- **THEN** the own avatar is the button "Account: Ada", also after the page is reloaded

#### Scenario: A later sign-in keeps the changed name
- **GIVEN** an owner who changed its name to "Ada" and signed out
- **WHEN** it signs in again and the provider gives the name "Ada Lovelace"
- **THEN** the own avatar is the button "Account: Ada"

#### Scenario: An empty name is refused
- **GIVEN** a signed-in owner named "Ada"
- **WHEN** it empties the name field and presses Enter
- **THEN** the name stays "Ada"

#### Scenario: The name change is not an undo step
- **GIVEN** a signed-in owner who placed a Post-it, then changed its name to "Ada"
- **WHEN** it presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the name stays "Ada" throughout

## ADDED Requirements

### Requirement: The account menu opens from the owner's own avatar

On an online board, the top bar SHALL hold no account button besides the list of participants: the signed-in owner's own avatar (see `presence`) SHALL open the account menu (display name field, My boards, Sign out, and no Share entry) on a press, Enter or Space. Escape, a second press or a press outside SHALL close it; Escape SHALL put the focus back on the avatar. The screen of a board of another owner keeps its account button.

#### Scenario: A press on the own avatar opens the account menu
- **GIVEN** a signed-in owner named "Ada" on its online board in English
- **WHEN** it presses its own avatar "AD" in the list of participants
- **THEN** the account menu opens with the field "Display name" holding "Ada", the link "My boards" and the button "Sign out", and the avatar carries `aria-expanded="true"`

#### Scenario: The top bar has no separate account button
- **GIVEN** a signed-in owner named "Ada" on its online board
- **WHEN** the board has joined
- **THEN** exactly one button of the page is named "Account: Ada", it is inside the own avatar of the list of participants, and no button of the top bar shows the text "Ada"

#### Scenario: The keyboard opens and Escape closes the account menu
- **GIVEN** a signed-in owner on its online board, the focus on its own avatar
- **WHEN** it presses Enter, then Escape, then Space
- **THEN** the menu opens with the focus in the name field, then closes with the focus back on the own avatar, then opens again

#### Scenario: Escape from a menu entry closes the account menu
- **GIVEN** a signed-in owner with the account menu open from its own avatar
- **WHEN** it moves the focus with Tab to "My boards", presses Escape, opens the menu again, moves the focus to "Sign out" and presses Escape
- **THEN** each time the menu closes and the focus is back on the own avatar

#### Scenario: Shift+Tab from the name field returns to the avatar
- **GIVEN** a signed-in owner with the account menu open from its own avatar, the focus in the name field
- **WHEN** it presses Shift+Tab
- **THEN** the focus is on the own avatar

#### Scenario: A press outside closes the account menu
- **GIVEN** a signed-in owner with the account menu open
- **WHEN** it presses the empty board
- **THEN** the menu is closed

#### Scenario: The account menu holds no Share entry
- **GIVEN** a signed-in owner with the account menu open
- **WHEN** it reads the menu
- **THEN** the menu holds no control named "Share"

#### Scenario: The screen of another owner's board keeps its account button
- **GIVEN** a signed-in owner "Ada" who opens the board of another owner
- **WHEN** the page shows the screen that explains it
- **THEN** the screen shows the button "Account: Ada", which opens the account menu with Sign out
