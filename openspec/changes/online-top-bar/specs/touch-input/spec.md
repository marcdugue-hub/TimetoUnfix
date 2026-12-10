## ADDED Requirements

### Requirement: A phone keeps the Lead button and the account menu

The bar of a phone page joined as a signed-in owner SHALL show the Lead the workshop icon button (see `facilitation`) before the list of participants, and the owner's own avatar SHALL open the account menu as on a desktop (see `owner-auth`, "The account menu opens from the owner's own avatar"). The phone bar SHALL show no account button besides the avatar, no Share button, and SHALL stay no wider than the screen.

#### Scenario: A phone owner opens the account menu from its avatar
- **GIVEN** a signed-in owner named "Ada" on its online board on a phone (a coarse pointer, a window of 390 by 844)
- **WHEN** it taps its own avatar "AD"
- **THEN** the account menu opens with the field "Display name" and the button "Sign out", the bar of the phone holds no other button named "Account: Ada", and the page is no wider than the screen

#### Scenario: A phone owner sees the Lead button as an icon
- **GIVEN** a signed-in owner on its online board on a phone
- **WHEN** the board has joined
- **THEN** the bar of the phone holds a button named "Lead the workshop" that shows no visible text, before the list of participants, and no button named "Share"
