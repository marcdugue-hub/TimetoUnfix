# 0132 - Design tokens for the screens outside the board

**Status**: Proposed (coordinator's decisions of issue #312, 2026-12-10; change `design-tokens`). First change of epic #313; the token list below is the public contract of the server theme (#307). Follows the base font of 0131.

## Context

The online screens outside the board (sign-in and its states, owner, trash, guest link and name screens, documents page and its dialogs, privacy page, Share dialog, account menu) were styled with raw values in `src/app/ui.css`. The owner wants every server to give them its own theme (#313); the public repository keeps a neutral default.

## Decision

- **Tokens**: CSS custom properties on `:root`, prefixed `--ttufx-`, defaults in `src/app/theme/tokens.css`, names exported by `src/app/theme/tokens.ts` (`THEME_TOKENS`). The rules of those screens live in `src/app/theme/screens.css` and use only these tokens for colours, fonts, sizes, spacing, radii and shadows (Vitest check). The board, its toolbars, the Help dialog and the desktop app keep their raw CSS: a theme never reaches them.
- **Base font**: `html { font-family: var(--ttufx-font-base) }`, default `system-ui, sans-serif`, outside the contract; the screens wear `--ttufx-font-body`.
- **Public tokens (75)**, default in brackets:
  - Colours, `--ttufx-color-`: `background` (#ffffff), `background-alt` (#f4f4f4), `surface` (#ffffff), `border` (#d0d0d0), `border-strong` (#8a8a8a), `divider` (#e0e0e0), `text` (#1a1a1a), `text-muted` (#6b6b70), `text-disabled` (#767676), `link` (#0b57d0), `accent` (#0b57d0), `accent-text` (#ffffff), `accent-soft` (#f0f4ff), `hover` (#eef2f8), `success` (#1b5e20), `danger` (#b3261e), `danger-text` (#ffffff), `danger-soft` (#fdecea), `danger-soft-text` (#611a15), `danger-soft-border` (#f5c6c2), `notice` (#fff4ce), `notice-text` (#3d2f00), `notice-border` (#e6d48a), `backdrop` (rgba(0, 0, 0, 0.28)).
  - Typography: `--ttufx-font-heading` (var(--ttufx-font-body)), `--ttufx-font-body` (system-ui, sans-serif), `--ttufx-font-mono` (ui-monospace, SFMono-Regular, Menlo, Consolas, monospace), `--ttufx-font-weight-strong` (600), `--ttufx-font-weight-heading` (700), `--ttufx-line-height-body` (1.4), `--ttufx-line-height-reading` (1.5), `--ttufx-font-size-small` (13px), `-body` (14px), `-reading` (15px), `-title` (16px), `-section` (17px), `-dialog-heading` (18px), `-screen-heading` (20px), `-page-heading` (24px).
  - Spacing: `--ttufx-space-1` to `--ttufx-space-12` (4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 48 px).
  - Radii: `--ttufx-radius-control` (6px), `-card` (8px), `-pill` (16px), `-round` (50%).
  - Shadows: `--ttufx-shadow-card`, `-dialog`, `-menu` (none).
  - Motion: `--ttufx-motion-duration` (0s), `--ttufx-motion-easing` (ease); forced to 0s under `prefers-reduced-motion: reduce`.
  - Buttons: `--ttufx-button-background` (surface), `-text` (text), `-border` (border-strong), `-radius` (radius-control), `-padding` (6px 12px), `-primary-background` (accent), `-primary-text` (accent-text), `-primary-border` (accent).
  - Fields: `--ttufx-field-background` (surface), `-text` (text), `-border` (border-strong), `-radius` (radius-control), `-padding` (8px 10px).
  - Focus ring: `--ttufx-focus-ring-color` (accent), `--ttufx-focus-ring-width` (2px).
- **Default look kept**, with these merges: text greys `#1f1f1f`, `#1d1d1f` and the inherited browser black of the sign-in screens and account menu into `#1a1a1a`; the documents row divider into `#e0e0e0`; the Share confirmation box into the notice colours; the dialogs' font stack into `system-ui, sans-serif`; the field and button borders darker (WCAG 1.4.11, below), the account pill of another owner's board on the button border; the close button of the three dialogs on the focus ring tokens.
- **WCAG AA**: every text pair of the default theme is at least 4.5:1 (Vitest check over `TEXT_PAIRS`); disabled text darkened from `#8a8a8a` (3.45:1) to `#767676` (4.54:1). Every control boundary (field and button borders, focus ring) is at least 3:1 against its background (WCAG 1.4.11, coordinator's decision in #312; Vitest check over `BOUNDARY_PAIRS`): `border-strong`, the default of the field and button borders, darkened from `#b0b0b0` (2.1:1) to `#8a8a8a` (3.45:1 on white).

## Consequences

- Renaming or removing a token is a breaking change for server themes; adding one is not.
- A theme that sets only the colour tokens restyles every screen of the epic; the component tokens follow them.
- The desktop page loads the same stylesheets with no visible change. No server, core, document, history, HostAdapter or CSP change.
