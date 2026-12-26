## MODIFIED Requirements

### Requirement: The package carries the license notices

The system SHALL ship, with every package, the license of Electron and the notices of Chromium (`LICENSE.electron.txt` and `LICENSES.chromium.html`), the notices of the bundled third-party artwork and fonts (`THIRD_PARTY_NOTICES`, which holds the notice of the Fluent Emoji faces, the SIL Open Font License notice of each of the six bundled fonts, the text fonts Inter, Lora, Caveat and JetBrains Mono and the fonts of the sign-in buttons Roboto and Selawik, and the notice of the official unFIX cards: origin, copyright holder, license and link) and the project's own licenses (`LICENSE-MIT` and `LICENSE-APACHE`). Every font family the packaged page declares SHALL have its notice in `THIRD_PARTY_NOTICES`, and `THIRD_PARTY_NOTICES` SHALL hold no SIL Open Font License notice for a font the package does not ship.

#### Scenario: Electron and Chromium notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE.electron.txt` and `LICENSES.chromium.html` are in it, next to the application (inside the application bundle on macOS)

#### Scenario: Project and artwork notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE-MIT`, `LICENSE-APACHE` and `THIRD_PARTY_NOTICES` are in it, and the app serves `THIRD_PARTY_NOTICES` as plain text

#### Scenario: The font notices are in the package
- **WHEN** the packaged app has started and serves `THIRD_PARTY_NOTICES`
- **THEN** the font families its page declares are exactly Inter, Lora, Caveat, JetBrains Mono, Roboto and Selawik, the text names each of the six, and it holds exactly six SIL Open Font License notices, one per bundled font

#### Scenario: The cards notice is in the package
- **WHEN** the packaged app serves `THIRD_PARTY_NOTICES`
- **THEN** the text names the official unFIX cards, "M3K", the license "CC BY-NC-SA" and a link, and says that the pictures are bundled unchanged
