## ADDED Requirements

### Requirement: The Hand tool screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme, in English: `hand-tool-off` (a board with the Hand off, the pointer resting on the Hand toggle so that its tooltip shows), `hand-tool-on` (the Hand on, the pointer over the board, the open hand cursor drawn by the capture) and `hand-tool-drag` (a Hand drag held over the board, the closed hand cursor drawn by the capture).

#### Scenario: The Hand tool screens are declared
- **GIVEN** the branch `change/hand-tool` and a built page
- **WHEN** `npm run screenshots -- hand-tool-off hand-tool-on hand-tool-drag` runs
- **THEN** it exits with the status 0, and the folder of the change holds `hand-tool-off.png`, `hand-tool-on.png` and `hand-tool-drag.png`, and the same three names ending in `--themed.png`
