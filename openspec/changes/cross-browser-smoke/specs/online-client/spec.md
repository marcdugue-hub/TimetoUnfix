## ADDED Requirements

### Requirement: The online board works the same in Firefox and Safari

The page of an online board SHALL give a guest the same board in Firefox and in Safari (WebKit) as in Chromium, the main target, on the main path of a live workshop: join by a guest link, create, move and edit a Post-it, undo and redo its own gestures, paste a text, follow the page the facilitator leads to and the presentation of an owner, and show the reconnection banner. The text of a Post-it SHALL fit and wrap as in Chromium, within the tolerance its scenario states. Every scenario of this requirement SHALL hold with every participant of the scenario in the same browser, for each of Chromium, Firefox and WebKit. The scenarios of `touch-input` that use only taps of one finger, and the scenarios of "A participant follows an online board from a phone", SHALL also hold in WebKit with the iPhone and iPad device profiles.

#### Scenario: A guest joins by its link in every browser
- **GIVEN** a signed-in owner "Ada" on its board holding a Post-it, and a guest link of the board
- **WHEN** a visitor opens the guest link and joins under the name "Bob"
- **THEN** Bob's page shows the Post-it at the same position as Ada's, and Bob's top bar lists "Bob (you)" and "Ada"

#### Scenario: A guest creates a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board
- **WHEN** Bob creates a Post-it from the toolbar
- **THEN** Ada's page shows the Post-it with the same id, position and size

#### Scenario: A guest moves a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board holding a Post-it
- **WHEN** Bob drags the Post-it 200 pixels to the right
- **THEN** Ada's page shows the Post-it 200 pixels further right, at the same position as on Bob's page

#### Scenario: Undo and Redo of a guest work in every browser
- **GIVEN** Ada and the guest Bob on the same online board, Bob has dragged a Post-it 200 pixels to the right
- **WHEN** Bob presses the Undo shortcut, then the Redo shortcut
- **THEN** after Undo both pages show the Post-it at its former position, and after Redo both show it 200 pixels further right

#### Scenario: A guest edits the text of a Post-it in every browser
- **GIVEN** Ada and the guest Bob on the same online board holding an empty Post-it
- **WHEN** Bob double-clicks the Post-it, types "Customer journey" and clicks the background
- **THEN** both pages show the Post-it with the text "Customer journey"

#### Scenario: The text of a Post-it fits and wraps as in Chromium
- **GIVEN** a Post-it of the default size holding a text of about twenty words, in the default font and then in the font "Inter", shown in the browser under test and in Chromium
- **WHEN** both pages have fitted the text
- **THEN** for each font the browser under test fits the text at a font size within 10% of Chromium's, on the same number of lines as Chromium when the two sizes are equal and at most one line apart otherwise, and no line runs outside the Post-it

#### Scenario: A guest pastes a text in every browser
- **GIVEN** Ada and the guest Bob on the same online board, nothing selected
- **WHEN** Bob pastes the plain text "Team of teams" with the paste shortcut, the pointer over the board
- **THEN** both pages show one new free Text holding "Team of teams", at the same position

#### Scenario: A guest follows the facilitator's page change in every browser
- **GIVEN** Ada leads a board of the pages "Today" and "Target", both shared with the guest link, and Bob on "Today"
- **WHEN** Ada switches to "Target" in the page list
- **THEN** within one second Bob's page shows "Target" and Bob's top bar shows "Following Ada"

#### Scenario: A guest follows the presentation in every browser
- **GIVEN** Ada and the guest Bob on the same board, the board holding a sequence of the slides "A" and "B"
- **WHEN** Ada presents from the first slide, then goes to "B"
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 2"

#### Scenario: The reconnection banner shows and goes in every browser
- **GIVEN** Ada and the guest Bob on the same online board
- **WHEN** Bob's connection is lost, Ada creates a Post-it, then Bob's connection comes back
- **THEN** within one second of the loss Bob's page shows the banner "Reconnecting…", and once the connection is back the banner is gone and Bob's page shows Ada's Post-it at the same position
