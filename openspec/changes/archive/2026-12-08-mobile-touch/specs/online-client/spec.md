## ADDED Requirements

### Requirement: A participant follows an online board from a phone

A page of the phone class (spec `touch-input`) SHALL join an online board by its address or by a guest or reader link as any page does, fit the width of the phone with no horizontal scroll, show the board, the pointers of the other participants (spec `presence`), the page the facilitator leads to (spec `facilitation`) and the presentation of an owner, its slide fitted to the screen of the phone, while staying view only (see "A phone is view only" in `touch-input`).

#### Scenario: A phone joins a board by its guest link
- **GIVEN** an owner on a desktop on an online board holding a Post-it
- **WHEN** a guest opens the board from a phone
- **THEN** the phone page shows the Post-it and the notice "View only on a phone", and the page is no wider than the screen of the phone

#### Scenario: A phone shows the pointers of the others
- **GIVEN** a signed-in owner "Ada" on a desktop and a guest "Bob" on a phone, on the same online board
- **WHEN** Ada moves her mouse over the board
- **THEN** Bob's page shows the pointer labelled "Ada"

#### Scenario: A phone follows the facilitator's page
- **GIVEN** Ada leads a board of the pages "Today" and "Target", both shared with the guest link, and Bob on a phone on "Today"
- **WHEN** Ada switches to "Target" in the page list
- **THEN** within one second Bob's page shows "Target"

#### Scenario: A phone follows the presentation
- **GIVEN** Ada on a desktop and Bob on a phone on the same board, the board holding a sequence of the slides "A" and "B"
- **WHEN** Ada presents from the first slide, then goes to "B"
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 2", the slide lies within the screen of the phone, and Bob's page is still view only
