# Spec Delta

## MODIFIED Requirements

### Requirement: The command line offers its subcommands and its help

The system SHALL ship a command-line tool `ttufx` with the subcommands `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version` and `mcp`, in English. `ttufx help`, `ttufx --help` and `--help` after a subcommand SHALL print its usage and exit with 0. An unknown subcommand, an unknown option or a missing argument SHALL print the usage on the standard error and exit with 2, touching no file. `ttufx mcp` takes no argument and serves the MCP protocol of `agent-mcp` until its standard input ends.

#### Scenario: The help lists the subcommands and the exit codes
- **WHEN** `ttufx --help` is run
- **THEN** it exits with 0 and prints each of the nine subcommands, the exit codes 0, 1, 2, 3 and 4 with their meaning, and a note saying that a file open in the app may be written and that the app does not see the change until the file is opened again, while `ttufx mcp` drives the open app live

#### Scenario: An unknown subcommand is a usage error
- **WHEN** `ttufx explode plan.ttufx` is run
- **THEN** it exits with 2, the standard error names the subcommands, and no file is created

#### Scenario: A missing file argument is a usage error
- **WHEN** `ttufx describe` is run with no file
- **THEN** it exits with 2 and the standard error shows the usage of `describe`

#### Scenario: The help of mcp names the live mode
- **WHEN** `ttufx mcp --help` is run
- **THEN** it exits with 0, and its usage names the file tools, the live tools, `TTUFX_TOKEN`, `TTUFX_SOCKET` and the preference "Allow agents to control TimeToUnfix"

#### Scenario: Mcp takes no argument
- **WHEN** `ttufx mcp plan.ttufx` is run
- **THEN** it exits with 2 and the standard error shows the usage of `mcp`
