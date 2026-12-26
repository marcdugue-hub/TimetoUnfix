## ADDED Requirements

### Requirement: The palette drag screens are declared

The declared screens SHALL include, both local (not online): `palette-drag` (a Crew bar tile dragged over a board holding a Base with one Crew bar, the pointer held over the Base so that the ghost of the new Crew bar shows and an alignment guide with the existing bar is drawn) and `palette-drop` (the same board after the drop: the new Crew bar selected in the Base, no ghost, no guide).

#### Scenario: The palette drag screens are declared
- **GIVEN** the branch `change/palette-drag-drop` and a built page
- **WHEN** `npm run screenshots -- palette-drag palette-drop` runs
- **THEN** it exits with the status 0, and the folder of the change holds `palette-drag.png` and `palette-drop.png`, and no `--themed.png` picture of either
