# Spec Delta

## ADDED Requirements

### Requirement: The package carries the four fonts

The system SHALL ship the four fonts of `text-style` — Inter, Lora, Caveat and JetBrains Mono, latin subset, weights 400 and 700 and the italics that exist — inside the package, next to the page, and SHALL draw them with nothing loaded from the network: every font file SHALL come from the application protocol, and the content security policy of the packaged app SHALL allow the font files of the application and no other source. A font of a shape SHALL be drawn in the packaged app exactly as in the unpackaged one, at every zoom.

#### Scenario: Each font is drawn in the packaged app
- **WHEN** a Post-it is given each of the four fonts in turn in the packaged app
- **THEN** the drawn text takes the family Inter, Lora, Caveat and JetBrains Mono in turn and the page reports no loading error

#### Scenario: The fonts are loaded from the application protocol
- **WHEN** the packaged app has drawn a text in each of the four fonts
- **THEN** the four families are reported as loaded by the page, and every request of the page is for the application protocol

## MODIFIED Requirements

### Requirement: The package carries the license notices

The system SHALL ship, with every package, the license of Electron and the notices of Chromium (`LICENSE.electron.txt` and `LICENSES.chromium.html`), the notices of the bundled third-party artwork and fonts (`THIRD_PARTY_NOTICES`, which holds the notice of the Fluent Emoji faces and the SIL Open Font License notice of each of the four bundled fonts, Inter, Lora, Caveat and JetBrains Mono) and the project's own licenses (`LICENSE-MIT` and `LICENSE-APACHE`).

#### Scenario: Electron and Chromium notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE.electron.txt` and `LICENSES.chromium.html` are in it, next to the application (inside the application bundle on macOS)

#### Scenario: Project and artwork notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE-MIT`, `LICENSE-APACHE` and `THIRD_PARTY_NOTICES` are in it, and the app serves `THIRD_PARTY_NOTICES` as plain text

#### Scenario: The font notices are in the package
- **WHEN** the packaged app serves `THIRD_PARTY_NOTICES`
- **THEN** the text names Inter, Lora, Caveat and JetBrains Mono and holds the SIL Open Font License notice of each of the four
