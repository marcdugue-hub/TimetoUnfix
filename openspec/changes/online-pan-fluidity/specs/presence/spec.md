## ADDED Requirements

### Requirement: Presence does not redraw the board page

On an online board, a received pointer position and a camera step that keeps the zoom SHALL NOT render the board page again: the pointers of the others and the locks over held elements SHALL follow the positions and the camera on their own, at most once per frame. The board page SHALL render again only when the participants, their names, colours or holds change. What a participant sees, sends and receives SHALL be unchanged.

#### Scenario: A received pointer does not render the board page
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same page of an online board holding one Post-it, and Bob's page shows the pointer of Ada
- **WHEN** Ada moves her pointer over the board in 20 steps for two seconds and ends over the centre of the Post-it
- **THEN** Bob's page shows the pointer labelled "Ada" over the centre of the Post-it, and Bob's board page was not rendered again between the first step and the pointer reaching the Post-it

#### Scenario: A camera step online does not render the board page
- **GIVEN** Ada has selected the Post-it, her pointer is over the board, and Bob's page shows her pointer and the lock "Selected by Ada"
- **WHEN** Bob pans his board with 20 wheel steps
- **THEN** Bob's board page was not rendered again during the pan, and once the camera rests the pointer of Ada and the lock "Selected by Ada" are at the board positions they had before the pan, moved on the screen by the pan

#### Scenario: A change of the participants still renders the board page
- **GIVEN** Ada and Bob on the same page of an online board
- **WHEN** a guest named "Cleo" joins by the guest link, then Ada selects the Post-it
- **THEN** Bob's top bar lists "Cleo" and Bob's page shows the lock "Selected by Ada", each within one second
