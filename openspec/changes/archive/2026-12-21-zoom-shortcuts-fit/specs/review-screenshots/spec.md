## ADDED Requirements

### Requirement: The zoom menu screens are declared

The declared screens SHALL include, both online so that each is also captured with the example theme, `zoom-menu-fit` (the zoom menu open above the number on a board that holds a few shapes, with its four levels, its separator and its fit entry, in English) and `zoom-menu-fit-fr` (the same screen in French).

#### Scenario: The zoom menu screens are declared
- **GIVEN** the branch `change/zoom-shortcuts-fit` and a built page
- **WHEN** `npm run screenshots -- zoom-menu-fit zoom-menu-fit-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `zoom-menu-fit.png` and `zoom-menu-fit-fr.png`, and the same two names ending in `--themed.png`
