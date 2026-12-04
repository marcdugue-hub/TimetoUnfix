# Spec Delta

## MODIFIED Requirements

### Requirement: A board has a list of owners

A board SHALL have a list of owners. A signed-in owner who joins a board that does not exist SHALL create it and be the first owner of its list, with no limit on the number of boards an owner creates. A signed-in owner in the list of a board SHALL join it as owner, and a signed-in owner who is not in the list SHALL be refused with the error `not-owner`. A board stored before owner accounts existed SHALL belong to the admin entry of the whitelist. Its owners edit the list from the Share dialog (spec `sharing`). An account added to a list before its first sign-in SHALL take the provider's name at that sign-in.

#### Scenario: A new board belongs to the owner who opens it
- **GIVEN** two whitelisted owners A and B, both signed in
- **WHEN** A joins the unknown board "a", leaves, and joins it again
- **THEN** both welcomes give A the role owner

#### Scenario: The creator is the first owner of the list
- **GIVEN** a whitelisted owner A, signed in
- **WHEN** A joins the unknown board "a"
- **THEN** the database holds the owner list of "a" with A alone, in first place

#### Scenario: The board of another owner is refused
- **GIVEN** two whitelisted owners A and B, both signed in, and a board "a" created by A
- **WHEN** B joins "a" as owner
- **THEN** B receives the error `not-owner` and the connection is closed

#### Scenario: An owner in the list of a board joins it as owner
- **GIVEN** two whitelisted owners A and B, both signed in, a board "a" created by A, and B added to the owner list of "a" in the database
- **WHEN** B joins "a" as owner
- **THEN** its welcome gives it the role owner

#### Scenario: The admin owns the boards made before sign-in
- **GIVEN** a data directory holding a board "old" stored by a server without owner accounts, and a whitelist whose admin entry is A
- **WHEN** A signs in and joins "old"
- **THEN** its welcome gives it the role owner and holds the shapes of "old"

#### Scenario: An owner added before its first sign-in takes the provider's name
- **GIVEN** an owner A signed in, its board "a", and the whitelisted address of B added to "a" before B ever signed in
- **WHEN** B signs in for the first time with the name "Bea Example"
- **THEN** the session of B's browser gives the name "Bea Example", and A's list of the owners of "a" shows B with that name
