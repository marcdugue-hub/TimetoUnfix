# Spec Delta

## MODIFIED Requirements

### Requirement: An owner join needs a signed-in owner

The server SHALL give the owner role on a board only to a join that carries a valid session of a whitelisted owner and an `Origin` equal to the server's public address. A join without such a session and without a link (spec `sharing`) SHALL get the error `sign-in-required` and be closed. Without `trust_address_roles`, the server SHALL ignore the `role` and `pages` of a join address: guests and readers join only by a link.

#### Scenario: A join without a session is refused
- **GIVEN** a server with a sign-in provider and `trust_address_roles` left out
- **WHEN** a client joins "a" without a session cookie
- **THEN** it receives the error `sign-in-required`, the connection is closed, and no document "a" is stored

#### Scenario: A join with a session from another origin is refused
- **GIVEN** an owner signed in on the server
- **WHEN** a client joins "a" with the owner's session cookie and the header `Origin: http://evil.example`
- **THEN** it receives the error `sign-in-required` and the connection is closed

#### Scenario: A role in the address is ignored without trust
- **GIVEN** an owner signed in and joined to "a", and a server with `trust_address_roles` left out
- **WHEN** a client without a session joins "a" with `role=guest`, then another with `role=reader`
- **THEN** both receive the error `sign-in-required` and are closed

#### Scenario: A server that trusts addresses gives the owner role without a session
- **GIVEN** a server configured with `trust_address_roles = true`
- **WHEN** a client joins "a" without a session cookie
- **THEN** its welcome gives it the role owner, and the logs of the start hold a line of level `warn` and event `address-roles-trusted`

#### Scenario: A guest still joins by the address
- **GIVEN** a server configured with `trust_address_roles = true`, and an owner joined to "a"
- **WHEN** a client without a session joins "a" with `role=guest`
- **THEN** its welcome gives it the role guest
