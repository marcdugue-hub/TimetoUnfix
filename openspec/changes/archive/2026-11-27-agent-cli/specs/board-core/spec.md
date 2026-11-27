# Spec Delta

## ADDED Requirements

### Requirement: The editor never reaches the file codec

The system SHALL keep the document model, the codec of `.ttufx` files, the editor and the shells in separate crates, and a test SHALL enforce which crate may depend on which library: the editor SHALL reach neither the codec nor a file library, and the codec SHALL not reach the editor. Only the shells, the binding of the page and the command line of `agent-cli`, and the glue they share, SHALL reach both the editor and the codec.

#### Scenario: The command line may use the editor and the codec
- **WHEN** the layering test reads the manifests of the crates
- **THEN** the crate of the command line may depend on the editor, the codec, the model and the shared glue, and the test passes with the command line depending on them

#### Scenario: The editor still cannot reach the codec
- **WHEN** the editor names the codec in its manifest or its sources
- **THEN** the layering test fails and names the editor and the codec

#### Scenario: A crate the test does not know is refused
- **WHEN** the workspace holds a crate that the layering test does not list
- **THEN** the test fails and names that crate
