# 0137 - The screens before a board wear the theme; provider buttons after their guidelines

**Status**: Proposed (coordinator's decisions of issue #308, 2026-12-10; change `themed-sign-in-screens`).

## Context

The owner found the sign-in screens "not at all in the style of the site" (issue #308, epic #316). Decision 0132 moved their rules onto the `--ttufx-` tokens and decision 0135 lets a server supply the token values and a logo, but the logo showed on the sign-in screen only, and the provider links were token buttons with text alone, which neither Google's nor Microsoft's sign-in button guidelines accept.

## Decision

- **Logo on the five screens.** The owner screen (board of another owner), the trash screen, the guest link screen and the name screen take the same optional `logo` prop as the sign-in screen and render `ServerLogo` above their title; `BoardPage.tsx` passes the promise it already holds. Same rules as decision 0135: alt text, optional link in a new tab, nothing when absent or broken. With a logo link, that link comes first in the tab order of the card; the order of the existing controls is unchanged. No shared wrapper component (five small components; not worth a refactor yet).
- **Provider buttons fixed to the guidelines.** Each sign-in link is a white button holding the provider's mark then its unchanged label. Google: `#FFFFFF`, 1px `#747775`, text `#1F1F1F`, `500 14px/20px Roboto, Arial, sans-serif`, height 40px, radius 4px, hover `#F2F2F2`. Microsoft: `#FFFFFF`, 1px `#8C8C8C`, text `#5E5E5E`, `600 15px "Segoe UI", system-ui, sans-serif`, height 41px, radius 0, hover `#F3F3F3`. These raw values live in `src/app/theme/providers.css`, imported after `screens.css`, **outside the token contract of decision 0132** on purpose: a theme must not restyle a provider's button. Its only tokens are the focus ring (`--ttufx-focus-ring-width`, `--ttufx-focus-ring-color`, offset 2px), so keyboard focus follows the theme. The card, title, message, field and layout keep reading the tokens; the name screen's Join button is not a provider button and keeps them too.
- **Marks.** The Google "G" and the four-square Microsoft logo are drawn inline (`src/app/account/ProviderMark.tsx`), `aria-hidden` and not focusable, so the accessible name stays the label; their files and terms of use are in `assets/brands/` (trademarks used unmodified on their own sign-in button only, never elsewhere; not an open licence).
- **Fonts named, not bundled.** Segoe UI cannot be redistributed; bundling Roboto would add a dependency and a notice for one button. Where the font is missing the stack falls back.
- No change of text, i18n key, route, focus order of the existing controls, accessible name, server, core, document or `HostAdapter`.

## Consequences

- A theme cannot reach the provider buttons' colours (proved by `e2e/server-theme.spec.ts`, "A theme leaves the provider buttons as their guidelines ask").
- White provider buttons on a dark themed card are what the guidelines ask; dark variants are out of scope.
- Open for the owner: bundling Roboto; dark variants under a dark theme; a check of the two marks against the providers' downloadable asset packs (the paths are the standard ones, written from them, not downloaded in this change).
