## ADDED Requirements

### Requirement: Sharing a board neither copies nor moves it

Adding or removing a co-owner SHALL keep the board one board in the folder of its creator (spec `documents-page`, "A board belongs to one folder of its creator"): no copy is made, and the co-owner lists it under "Shared with me" in its creator's folder. A guest or reader link opened by a signed-in owner SHALL NOT add the board to that owner's documents page.

#### Scenario: Adding a co-owner keeps the board in the creator's folder
- **GIVEN** owners A and B signed in, and a board "s" of A in A's folder "Clients"
- **WHEN** A adds the address of B to "s", then A and B ask `GET /documents`
- **THEN** the database holds one board "s", A's answer gives "s" under `mine` in "Clients", and B's gives "s" under `shared` in "Clients" and no new board under `mine`

#### Scenario: A link does not list the board for a signed-in owner
- **GIVEN** owners A and B signed in, a board "Plan" of A with a guest link and a reader link
- **WHEN** B, in its signed-in browser, opens the guest link of "Plan", gives a name and joins, then opens the reader link, then opens the documents page
- **THEN** B's documents page lists "Plan" neither under "My boards" nor under "Shared with me"
