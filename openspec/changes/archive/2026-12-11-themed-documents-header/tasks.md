# Tasks

## 1. Floating header

- [x] 1.1 Write and run the header scenarios in `e2e/server-theme.spec.ts`. Expect the named header to be absent. Check the existing backup notice assertion against its own container.
- [x] 1.2 Implement the themed header, backup notice stack and logo fallback. Rerun the scenarios and the notice regression check.

## 2. About dialog

- [x] 2.1 Write and run the About scenarios in `e2e/server-theme.spec.ts`. Expect the localized action to be absent.
- [x] 2.2 Implement the dialog, localized labels and shared credits. Rerun the scenarios. Opening and closing About is view navigation and does not create an undo step.

## 3. Verification

- [x] 3.1 Run the relevant Documents and server theme suites, lint and type checking. Inspect screenshots in the default and example themes.
