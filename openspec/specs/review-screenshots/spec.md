# review-screenshots Specification

## Purpose

Lets a change that touches the interface come with screenshots of the screens it changed, made by one command, so that someone looks at them before the pull request is merged.

## Requirements

### Requirement: The screenshot command captures the declared screens

`npm run screenshots` SHALL capture every declared screen at 1280 by 800 pixels into `screenshots/<change>/`: `<screen>.png` in the default look and, for an online screen, also `<screen>--themed.png` with the example theme of `deploy/theme/`. `<change>` SHALL be `TTUFX_SCREENS_CHANGE` when set, else the current branch without its `change/` prefix. Screen names given as arguments SHALL restrict the run to those screens.

#### Scenario: One picture per declared screen and look
- **GIVEN** the branch `change/provider-assets-and-screenshots` and a built page
- **WHEN** `npm run screenshots` runs with no argument
- **THEN** it exits with the status 0, and `screenshots/provider-assets-and-screenshots/` holds exactly one PNG per declared screen and look, each 1280 by 800 pixels

#### Scenario: The names given restrict the run
- **GIVEN** the same branch and a built page
- **WHEN** `npm run screenshots -- sign-in` runs
- **THEN** it writes `sign-in.png` and `sign-in--themed.png` only, and exits with the status 0

#### Scenario: The change folder can be named
- **GIVEN** `TTUFX_SCREENS_CHANGE=review-test`
- **WHEN** `npm run screenshots -- sign-in` runs
- **THEN** the pictures are written into `screenshots/review-test/`

#### Scenario: An unknown screen name is refused
- **WHEN** `npm run screenshots -- no-such-screen` runs
- **THEN** it captures nothing, names the unknown screen and the declared ones, and exits with a status other than 0

#### Scenario: A missing or wrong picture fails the command
- **GIVEN** a run after which a declared picture is missing or is not 1280 by 800 pixels
- **WHEN** the command checks the folder of the change
- **THEN** it names each missing or wrong file and exits with a status other than 0

### Requirement: The themed online screens are declared

The declared screens SHALL include, all online: `sign-in` (the sign-in screen with both provider buttons), `owner-screen` (a signed-in owner on the board of another owner), `documents` (the documents page of a signed-in owner), `share-dialog` (the Share dialog open on a board), `account-menu` (the account menu open on a board) and `privacy` (the privacy page).

#### Scenario: The six screens of the themed online pages are declared
- **GIVEN** the branch `change/provider-assets-and-screenshots` and a built page
- **WHEN** `npm run screenshots` runs with no argument
- **THEN** the folder of the change holds `sign-in.png`, `owner-screen.png`, `documents.png`, `share-dialog.png`, `account-menu.png` and `privacy.png`, and the same six names ending in `--themed.png`

### Requirement: The screenshots stay out of git and out of CI

The folder `screenshots/` SHALL be ignored by git, and the screen captures SHALL NOT run in `npm run test:e2e`, in `npm run test:unit` or in any workflow of CI.

#### Scenario: The pictures are not proposed to git
- **WHEN** a run has written pictures into `screenshots/`
- **THEN** `git status --porcelain` lists no path under `screenshots/`

#### Scenario: The e2e suite does not run the captures
- **WHEN** the default Playwright configuration lists its tests
- **THEN** no file of `e2e/screens/` is among them, and no workflow of `.github/workflows/` runs `npm run screenshots`

### Requirement: The navigation screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme: `navigation-trackpad` (a board in Trackpad mode, the pointer resting on the Mouse button so that its switch tooltip shows, in English), `navigation-mouse` (the same board in Mouse mode, the pointer resting on the Trackpad button, in English), `navigation-mouse-fr` (the board of `navigation-mouse` in French) and `navigation-hand` (Space held with the pointer over the board, the open hand cursor drawn by the capture).

#### Scenario: The navigation screens are declared
- **GIVEN** the branch `change/mouse-wheel-zoom` and a built page
- **WHEN** `npm run screenshots -- navigation-trackpad navigation-mouse navigation-mouse-fr navigation-hand` runs
- **THEN** it exits with the status 0, and the folder of the change holds `navigation-trackpad.png`, `navigation-mouse.png`, `navigation-mouse-fr.png` and `navigation-hand.png`, and the same four names ending in `--themed.png`

### Requirement: The Hand tool screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme, in English: `hand-tool-off` (a board with the Hand off, the pointer resting on the Hand toggle so that its tooltip shows), `hand-tool-on` (the Hand on, the pointer over the board, the open hand cursor drawn by the capture) and `hand-tool-drag` (a Hand drag held over the board, the closed hand cursor drawn by the capture).

#### Scenario: The Hand tool screens are declared
- **GIVEN** the branch `change/hand-tool` and a built page
- **WHEN** `npm run screenshots -- hand-tool-off hand-tool-on hand-tool-drag` runs
- **THEN** it exits with the status 0, and the folder of the change holds `hand-tool-off.png`, `hand-tool-on.png` and `hand-tool-drag.png`, and the same three names ending in `--themed.png`

### Requirement: The zoom menu screens are declared

The declared screens SHALL include, both online so that each is also captured with the example theme, `zoom-menu-fit` (the zoom menu open above the number on a board that holds a few shapes, with its four levels, its separator and its fit entry, in English) and `zoom-menu-fit-fr` (the same screen in French).

#### Scenario: The zoom menu screens are declared
- **GIVEN** the branch `change/zoom-shortcuts-fit` and a built page
- **WHEN** `npm run screenshots -- zoom-menu-fit zoom-menu-fit-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `zoom-menu-fit.png` and `zoom-menu-fit-fr.png`, and the same two names ending in `--themed.png`

### Requirement: The context menu screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme, `context-menu-selection` (the context menu open over a selected Post-it on a board that holds a few shapes, with its three sections, in English), `context-menu-selection-fr` (the same screen in French), `context-menu-board` (the board menu open on an empty place of the same board, in English) and `context-menu-board-fr` (the same screen in French).

#### Scenario: The context menu screens are declared
- **GIVEN** the branch `change/board-context-menu` and a built page
- **WHEN** `npm run screenshots -- context-menu-selection context-menu-selection-fr context-menu-board context-menu-board-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `context-menu-selection.png`, `context-menu-selection-fr.png`, `context-menu-board.png` and `context-menu-board-fr.png`, and the same four names ending in `--themed.png`

### Requirement: The Tools dialog screens are declared

The declared screens SHALL include, all online so that each is also captured with the example theme: `page-tools-dialog` (a signed-in owner on its board, the Tools dialog of the current page open over the page list, the Diagram switch of the Owner column and the Common switch of the Participants column off, the palette behind it without the Shapes group, in English), `page-tools-dialog-fr` (the same screen in French), `page-tools-guest` (the page of a guest whose page hides the unFIX family in its Participants column, its page list open with no "..." button and no row "Create a new page", in English) and `page-tools-guest-fr` (the same screen in French).

#### Scenario: The Tools dialog screens are declared
- **GIVEN** the branch `change/page-tool-sets` and a built page
- **WHEN** `npm run screenshots -- page-tools-dialog page-tools-dialog-fr page-tools-guest page-tools-guest-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `page-tools-dialog.png`, `page-tools-dialog-fr.png`, `page-tools-guest.png` and `page-tools-guest-fr.png`, and the same four names ending in `--themed.png`

### Requirement: The reader board screens are declared

The declared screens SHALL include, both online so that each is also captured with the example theme: `reader-board` (a reader who joined with the reader link on a board holding a few shapes, a legend and a card, its page list closed, no palette drawn, in English) and `reader-board-fr` (the same screen in French).

#### Scenario: The reader board screens are declared
- **GIVEN** the branch `change/reader-palette-empty` and a built page
- **WHEN** `npm run screenshots -- reader-board reader-board-fr` runs
- **THEN** it exits with the status 0, and the folder of the change holds `reader-board.png` and `reader-board-fr.png`, and the same two names ending in `--themed.png`

### Requirement: The palette drag screens are declared

The declared screens SHALL include, both local (not online): `palette-drag` (a Crew bar tile dragged over a board holding a Base with one Crew bar, the pointer held over the Base so that the ghost of the new Crew bar shows and an alignment guide with the existing bar is drawn) and `palette-drop` (the same board after the drop: the new Crew bar selected in the Base, no ghost, no guide).

#### Scenario: The palette drag screens are declared
- **GIVEN** the branch `change/palette-drag-drop` and a built page
- **WHEN** `npm run screenshots -- palette-drag palette-drop` runs
- **THEN** it exits with the status 0, and the folder of the change holds `palette-drag.png` and `palette-drop.png`, and no `--themed.png` picture of either
