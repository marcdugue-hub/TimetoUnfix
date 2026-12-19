## ADDED Requirements

### Requirement: The navigation screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme: `navigation-trackpad` (a board in Trackpad mode, the pointer resting on the Mouse button so that its switch tooltip shows, in English), `navigation-mouse` (the same board in Mouse mode, the pointer resting on the Trackpad button, in English), `navigation-mouse-fr` (the board of `navigation-mouse` in French) and `navigation-hand` (Space held with the pointer over the board, the open hand cursor drawn by the capture).

#### Scenario: The navigation screens are declared
- **GIVEN** the branch `change/mouse-wheel-zoom` and a built page
- **WHEN** `npm run screenshots -- navigation-trackpad navigation-mouse navigation-mouse-fr navigation-hand` runs
- **THEN** it exits with the status 0, and the folder of the change holds `navigation-trackpad.png`, `navigation-mouse.png`, `navigation-mouse-fr.png` and `navigation-hand.png`, and the same four names ending in `--themed.png`
