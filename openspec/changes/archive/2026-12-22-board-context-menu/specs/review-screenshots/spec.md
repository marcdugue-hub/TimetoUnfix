## ADDED Requirements

### Requirement: The context menu screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme, `context-menu-selection` (the context menu open over a selected Post-it on a board that holds a few shapes, with its three sections, in English), `context-menu-selection-fr` (the same screen in French), `context-menu-board` (the board menu open on an empty place of the same board, in English) and `context-menu-board-fr` (the same screen in French).

#### Scenario: The context menu screens are declared
- **GIVEN** the branch `change/board-context-menu` and a built page
- **WHEN** `npm run screenshots -- context-menu-selection context-menu-selection-fr context-menu-board context-menu-board-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `context-menu-selection.png`, `context-menu-selection-fr.png`, `context-menu-board.png` and `context-menu-board-fr.png`, and the same four names ending in `--themed.png`
