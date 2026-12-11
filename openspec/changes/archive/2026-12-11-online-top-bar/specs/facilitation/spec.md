## MODIFIED Requirements

### Requirement: An owner leads the workshop

The Display group of the top bar of an online board joined as an owner SHALL show a toggle "Lead the workshop" (`aria-pressed`): an icon button like the other buttons of the group, its pictogram from `assets/pictos/` and distinct from the crown of the avatar role button, its name and tooltip "Lead the workshop" in the language of the interface, immediately after the Share button and before the settings button (see `icon-toolbar`, "The top bar is split into a File group and a Display group"); on a phone, which has no Display group, the same icon button sits in the bar of the phone before the list of participants (see `touch-input`). Turning it on makes that owner the facilitator of the board; a board has at most one: an owner who turns it on while another leads takes over, and the other's button turns off. Turning it off, or leaving the board, ends the leading. The other participants SHALL see the status "Following <name>" while someone leads. A guest or a reader SHALL see no Lead button.

#### Scenario: An owner turns leading on
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board
- **WHEN** Ada presses "Lead the workshop"
- **THEN** Ada's button is pressed, and within one second Bob's top bar shows "Following Ada"

#### Scenario: A guest has no Lead button
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the guest's page has joined
- **THEN** the guest's top bar shows no "Lead the workshop" button

#### Scenario: A second owner takes the lead over
- **GIVEN** two signed-in owners "Ada" and "Cleo" and a guest "Bob" on the same online board, Ada leading
- **WHEN** Cleo presses "Lead the workshop"
- **THEN** within one second Ada's button is not pressed, Cleo's is, and Bob's top bar shows "Following Cleo"

#### Scenario: The leading ends when the facilitator leaves
- **GIVEN** Ada leads and Bob's top bar shows "Following Ada"
- **WHEN** Ada closes her page
- **THEN** within two seconds Bob's top bar shows no "Following" status

#### Scenario: The server names the facilitator in the list of participants
- **GIVEN** an owner and a guest on board "a"
- **WHEN** the owner sends `lead` on
- **THEN** the list of participants the guest receives marks the owner as the facilitator, and no other entry

#### Scenario: The Lead button shows its pressed state as an icon
- **GIVEN** a signed-in owner and a guest on the same online board
- **WHEN** the owner presses "Lead the workshop", then presses it again
- **THEN** the button shows no visible text throughout, carries `aria-pressed="true"` and a pressed look after the first press, and `aria-pressed="false"` and the look of the other buttons of the Display group after the second, and the guest's top bar shows "Following <name>" and then no "Following" status
