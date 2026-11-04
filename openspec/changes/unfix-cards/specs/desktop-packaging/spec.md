# Spec Delta

## MODIFIED Requirements

### Requirement: The package carries the license notices

The system SHALL ship, with every package, the license of Electron and the notices of Chromium (`LICENSE.electron.txt` and `LICENSES.chromium.html`), the notices of the bundled third-party artwork and fonts (`THIRD_PARTY_NOTICES`, which holds the notice of the Fluent Emoji faces, the SIL Open Font License notice of each of the four bundled fonts, Inter, Lora, Caveat and JetBrains Mono, and the notice of the official unFIX cards: origin, copyright holder, license and link) and the project's own licenses (`LICENSE-MIT` and `LICENSE-APACHE`).

#### Scenario: Electron and Chromium notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE.electron.txt` and `LICENSES.chromium.html` are in it, next to the application (inside the application bundle on macOS)

#### Scenario: Project and artwork notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE-MIT`, `LICENSE-APACHE` and `THIRD_PARTY_NOTICES` are in it, and the app serves `THIRD_PARTY_NOTICES` as plain text

#### Scenario: The font notices are in the package
- **WHEN** the packaged app serves `THIRD_PARTY_NOTICES`
- **THEN** the text names Inter, Lora, Caveat and JetBrains Mono and holds the SIL Open Font License notice of each of the four

#### Scenario: The cards notice is in the package
- **WHEN** the packaged app serves `THIRD_PARTY_NOTICES`
- **THEN** the text names the official unFIX cards, "M3K", the license "CC BY-NC-SA" and a link, and says that the pictures are bundled unchanged

## ADDED Requirements

### Requirement: The package carries the official cards

The system SHALL ship the 161 official card pictures of `assets/cards/` (82 English and 79 French, see `unfix-cards`) inside the package of every system, next to the page, and SHALL read them only from the application protocol: every card file requested by the packaged app SHALL come from the application protocol, with nothing loaded from the network, and the content security policy of the packaged app SHALL NOT be widened for them. A card SHALL be shown in the dialog, added to the board and drawn in the packaged app exactly as in the unpackaged one. The cards SHALL NOT be loaded when the app starts: the packaged app SHALL request no card file before the cards dialog is opened. The growth of the package by the cards SHALL be written in the change that adds them and in `assets/README.md`.

#### Scenario: A card is added in the packaged app
- **WHEN** the packaged app is started, the user presses the Cards button and then the thumbnail of the first card of the Crew Types deck
- **THEN** one card is on the board with its picture loaded without an error and its banner under it, and the dialog is still open

#### Scenario: The card files come from the application protocol
- **WHEN** the packaged app has shown the Crew Types tab and added a card
- **THEN** every request of the page for a card file was for the application protocol, and the page reports no loading error

#### Scenario: A French document adds a French card in the packaged app
- **WHEN** the packaged app is started with a French locale, and the user adds the first card of the Crew Types deck
- **THEN** the card shows the French picture and a French banner

#### Scenario: The cards are not loaded at start
- **WHEN** the packaged app has started and drawn a shape without the cards dialog being opened
- **THEN** the page has requested no card file

#### Scenario: The policy is unchanged
- **WHEN** the content security policy of the packaged app is read
- **THEN** it is the same string as before the cards: no source was added for them
