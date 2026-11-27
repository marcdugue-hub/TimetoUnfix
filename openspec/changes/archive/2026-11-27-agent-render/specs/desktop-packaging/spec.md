# Spec Delta

## ADDED Requirements

### Requirement: The packaged command-line tool renders with its app

The `bin/ttufx` of a package SHALL find the app it ships in, with no `--app` and no `TTUFX_APP`, and SHALL render with it while the packaged app is open, writing the output it is asked for and nothing in the package.

#### Scenario: The packaged command-line tool renders a page
- **WHEN** the packaged app is open, and the packaged smoke writes a small file with `bin/ttufx new` and `bin/ttufx apply`, then runs `bin/ttufx render` of it with `--page 1 --out page.png --json` with no `TTUFX_APP` in its environment
- **THEN** it exits with 0, `page.png` begins with the PNG signature and has a width and a height greater than 0, and the packaged app still holds its one window
