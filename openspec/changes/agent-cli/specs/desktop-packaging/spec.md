# Spec Delta

## ADDED Requirements

### Requirement: The package carries the command-line tool

The system SHALL ship the command-line tool of `agent-cli` in the package of every system, as the executable resource `bin/ttufx` (`bin/ttufx.exe` on Windows), built natively for the system and the architecture of the package, and printing the version of `package.json`. Packaging SHALL fail, naming `npm run build:cli` (which builds the binary for the local machine), rather than produce a package without it.

#### Scenario: The package holds the command-line tool
- **WHEN** the resources of the packaged app are listed
- **THEN** they hold `bin/ttufx` (`bin/ttufx.exe` on Windows), a file that the system can execute

#### Scenario: The packaged command-line tool prints the package version
- **WHEN** the packaged smoke runs the `bin/ttufx` of the package with `version`
- **THEN** it exits with 0 and prints the version written in `package.json`

#### Scenario: Packaging refuses a package without its command-line tool
- **WHEN** the packaging step is given an unpacked application whose resources hold no `bin/ttufx` for its system and architecture
- **THEN** it fails with a message naming the missing file and `npm run build:cli`
