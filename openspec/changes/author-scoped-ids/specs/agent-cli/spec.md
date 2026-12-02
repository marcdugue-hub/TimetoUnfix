## ADDED Requirements

### Requirement: The command line issues ids under an author seed

`ttufx apply` SHALL give the editor of its run an author seed (see "New ids carry the author seed of the session" in `board-core`): the one given with the option `--seed <seed>`, or else one it draws for the run, 4 lowercase ASCII letters or digits starting with a letter. A `--seed` that does not follow the rule of a seed SHALL be refused with the exit code of a usage error before the file is read. The seed SHALL NOT be written in the file.

#### Scenario: Apply with a seed prints ids of that seed
- **WHEN** a file written by `ttufx new` receives, by `ttufx apply --seed ab --json`, a command that creates a Base
- **THEN** it exits with 0 and the created id is `base-ab-<n>`

#### Scenario: Two runs without a seed issue ids of their own seeds
- **WHEN** two runs of `ttufx apply` without `--seed` each create a Base in the same file
- **THEN** the file holds two Bases whose ids both have the form `base-<seed>-<n>`, and they differ

#### Scenario: A seed that breaks the rule is refused
- **WHEN** `ttufx apply --seed A-1` is run on a file
- **THEN** it exits with the code of a usage error and the file is byte-identical
