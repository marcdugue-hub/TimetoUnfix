# Spec Delta

## ADDED Requirements

### Requirement: The presence comes back after a reconnection

A page whose connection is lost SHALL hide the pointers and the locks of the other participants and keep its list of participants until it has joined again; once joined, it SHALL show the participants, pointers and locks as the server holds them. The server SHALL release the holds of a participant whose connection is lost (spec `presence`), so a page joined again SHALL drop its selection on the board it receives and hold nothing until its user selects again.

#### Scenario: The participants come back after a reconnection
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board, and the connection of Bob lost
- **WHEN** Bob's connection comes back
- **THEN** Bob's top bar lists "Bob (you)" and "Ada" again, and Bob's page shows the pointer of Ada once she moves it over the board

#### Scenario: A lost connection hides the pointers of the others
- **GIVEN** Bob's page shows the pointer of Ada
- **WHEN** Bob's connection is lost
- **THEN** within one second Bob's page shows no pointer labelled "Ada" and still lists "Ada"

#### Scenario: A lost connection releases the holds of its page
- **GIVEN** Ada and Bob on the same online board holding one Post-it, Bob has selected the Post-it and Ada's page shows the lock "Selected by Bob"
- **WHEN** Bob's connection is lost
- **THEN** within two seconds the lock is gone from Ada's page and Ada can drag the Post-it
