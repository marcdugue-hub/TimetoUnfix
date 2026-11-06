## MODIFIED Requirements

### Requirement: The package carries the official cards

The system SHALL ship the 161 official card pictures of `assets/cards/` (82 English and 79 French, see `unfix-cards`) inside the package of every system, next to the page, and SHALL read them only from the application protocol: every card file requested by the packaged app SHALL come from the application protocol, with nothing loaded from the network, and the content security policy of the packaged app SHALL NOT be widened for them. A card SHALL be shown in the dialog, added to the board and drawn in the packaged app exactly as in the unpackaged one. The cards SHALL NOT be loaded when the app starts: the packaged app SHALL request no card file before the cards dialog is opened. The growth of the package by the cards SHALL be written in the change that adds them and in `assets/README.md`.

#### Scenario: A card is added in the packaged app
- **WHEN** the packaged app is started, the user presses the Cards button and then the thumbnail of the first card of the Crew Types deck
- **THEN** one card is on the board with its picture loaded without an error and its banner under it, and the dialog is still open

#### Scenario: The card files come from the application protocol
- **WHEN** the packaged app has shown the Crew Types tab and added a card
- **THEN** every request of the page for a card file was for the application protocol, and the page reports no loading error

#### Scenario: A French document adds a French card in the packaged app
- **WHEN** the packaged app is started, the user chooses Français in the Language selector of the Properties dialog, and adds the first card of the Crew Types deck
- **THEN** the card shows the French picture and a French banner

#### Scenario: The cards are not loaded at start
- **WHEN** the packaged app has started and drawn a shape without the cards dialog being opened
- **THEN** the page has requested no card file

#### Scenario: The policy is unchanged
- **WHEN** the content security policy of the packaged app is read
- **THEN** it is the same string as before the cards: no source was added for them
