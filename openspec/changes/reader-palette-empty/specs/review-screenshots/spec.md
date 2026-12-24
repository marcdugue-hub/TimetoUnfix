## ADDED Requirements

### Requirement: The reader board screens are declared

The declared screens SHALL include, both online so that each is also captured with the example theme: `reader-board` (a reader who joined with the reader link on a board holding a few shapes, a legend and a card, its page list closed, no palette drawn, in English) and `reader-board-fr` (the same screen in French).

#### Scenario: The reader board screens are declared
- **GIVEN** the branch `change/reader-palette-empty` and a built page
- **WHEN** `npm run screenshots -- reader-board reader-board-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `reader-board.png` and `reader-board-fr.png`, and the same two names ending in `--themed.png`
