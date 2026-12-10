## MODIFIED Requirements

### Requirement: A participant sees who is present

The top bar of an online board SHALL list the participants of the board as round avatars holding their initials, on the background of their colour: the participant itself first, then the others in the order they joined. Each avatar SHALL be named by the participant's name, followed by " (you)" for the participant itself. The initials are the first letters of the first two words of the name, else the first two letters of a one-word name, in capitals. A participant without a name SHALL be listed under the name of its role: "Owner", "Guest" or "Reader". Beyond eight participants, the list SHALL show the first seven and an avatar "+N" naming the number of the others. A participant SHALL join the list when it joins and leave it when it leaves. A page that is not online SHALL show no list. The list SHALL end the top bar at its right edge, directly right of the Display group (see `icon-toolbar`). The own avatar of a signed-in owner SHALL be a button named "Account: <display name>" (spec `i18n`, "The account menu is named in both languages") that opens the account menu (see `owner-auth`, "The account menu opens from the owner's own avatar"); every other avatar, and the own avatar of a guest or a reader, SHALL do nothing on a press, as before.

#### Scenario: The top bar lists the present participants
- **GIVEN** a signed-in owner named "Ada Lovelace" on her online board
- **WHEN** a guest named "Bob" joins by the guest link
- **THEN** Ada's top bar shows the avatars "AL" named "Ada Lovelace (you)" and "BO" named "Bob", in that order, and Bob's top bar shows "BO" named "Bob (you)" then "AL" named "Ada Lovelace"

#### Scenario: A participant who leaves leaves the list
- **GIVEN** Ada and Bob listed on both pages
- **WHEN** Bob closes his page
- **THEN** within two seconds Ada's top bar shows her own avatar only

#### Scenario: A reader is listed under its role
- **GIVEN** a signed-in owner on her online board
- **WHEN** a visitor opens the reader link
- **THEN** the owner's top bar shows an avatar named "Reader"

#### Scenario: Beyond eight participants the list counts the others
- **GIVEN** a signed-in owner on her online board
- **WHEN** eight guests named "G1" to "G8" join by the guest link
- **THEN** the owner's top bar shows seven avatars, her own first, then an avatar "+2" named "2 more participants"

#### Scenario: A local document shows no list
- **WHEN** the page is opened without an online board address
- **THEN** the top bar shows no list of participants

#### Scenario: Another participant's avatar does nothing on a press
- **GIVEN** a signed-in owner "Ada" and a guest "Bob" on the same online board
- **WHEN** Ada presses Bob's avatar, and Bob presses each avatar of his list
- **THEN** no menu opens on either page, Bob's avatar in Ada's list holds no button, and Bob's list holds no button
