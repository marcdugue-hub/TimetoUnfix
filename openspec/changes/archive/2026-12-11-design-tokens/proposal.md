## Why

The screens outside the board (sign-in and its states, owner, trash, guest link and name screens, documents page and its dialogs, privacy page, Share dialog, account menu) are styled with hard-coded values in `src/app/ui.css`, so a server cannot give them its own look (epic #313, issue #312). A set of named design tokens with a neutral default theme is the contract that the next change, a server theme (#307), overrides.

## What Changes

- Design tokens as CSS custom properties on `:root`, prefixed `--ttufx-`, in a new stylesheet `src/app/theme/tokens.css`: colours (semantic), font families (heading, body, mono), font sizes, weights and line heights, a spacing scale, radii, shadows, motion, and button, field and focus-ring styles. Their names are listed in a new decision record (0132) and in `src/app/theme/tokens.ts`; they become a public interface.
- A neutral default theme that keeps today's look (system font, current colours). Near-identical values are merged into one token, and the one text pair below WCAG AA (disabled text, 3.45:1) is darkened just enough (`#8a8a8a` to `#767676`, 4.54:1).
- The rules of the screens of the epic move from `src/app/ui.css` to a new stylesheet `src/app/theme/screens.css` and read only tokens for colours, fonts, sizes, spacing, radii and shadows; their layout is unchanged.
- The base font of the page (decision 0131, `html { font-family: system-ui, sans-serif }`) reads a token, `--ttufx-font-base`, which stays outside the theme contract so that the board keeps its font; the screens wear `--ttufx-font-body`.
- The board, its toolbars, the Help dialog and the desktop app keep their CSS and their look, under any value of the tokens.
- Vitest checks: no raw colour or font family in the screens stylesheet, every token of the contract defined, every text pair of the default theme at AA.

## Capabilities

### New Capabilities

- `screen-theme`: the design tokens of the screens outside the board, their default theme, the base font of the page, and the boundary between those screens and the board.

### Modified Capabilities

(none)

## Impact

- CSS: `src/app/ui.css` (rules of the screens removed, base font on a token), new `src/app/theme/tokens.css`, `src/app/theme/screens.css`, `src/app/theme/tokens.ts`; `src/app/main.tsx` imports the two stylesheets. No markup change.
- The bundle is shared with the desktop page, so the tokens load there too (no visible change); `npm run test:desktop` is run.
- Tests: Vitest `src/app/theme/*.test.ts`, Playwright `e2e/screen-theme.spec.ts`.
- Docs: decision 0132 and its line in `docs/decisions/README.md`.
- No server, core, document, history, HostAdapter or CSP change.
