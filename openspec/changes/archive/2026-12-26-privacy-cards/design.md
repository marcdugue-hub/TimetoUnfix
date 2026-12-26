# Design

## Context

`src/app/account/PrivacyPage.tsx` renders `main.privacy-page > div.privacy-content`, holding the server logo, the `h1` and eight `section.privacy-section` (each with `aria-label` and an `h2`). `src/app/theme/screens.css` paints `.privacy-page` on `--ttufx-color-background` (`#ffffff` by default) and gives the sections no box. The documents page paints `.documents-page` on `--ttufx-color-background-alt` and each `.documents-section` as a card (`--ttufx-color-surface`, 1px `--ttufx-color-border`, `--ttufx-radius-card`, `--ttufx-shadow-card`, padding `--ttufx-space-5` / `--ttufx-space-7`, margin-top `--ttufx-space-7`). `src/app/theme/screens.test.ts` already refuses a raw value in any `.privacy-` rule. The example theme of `deploy/theme/theme.css` sets only `--ttufx-color-background`, `--ttufx-color-accent`, `--ttufx-color-accent-text` and `--ttufx-color-link`.

No part of this change is shell-dependent: the privacy page is served by the online server only, nothing goes through the `HostAdapter`.

## Goals / Non-Goals

**Goals:** the same card look as the documents page, from the existing tokens, in the default and the example theme, at desktop and phone widths.

**Non-Goals:** no new token, no change of text, translation, order or facts; no change of the documents page; no floating header for the privacy page (the documents page's header holds an About button and the page title, the privacy page keeps its logo and `h1` as they are); no desktop suite (the page is online only).

## Decisions

### D1. CSS only, on the existing classes

The rules go on `.privacy-page` and `.privacy-section` in `screens.css`; `PrivacyPage.tsx` keeps its markup (one `section` per card already exists). Alternative considered: reuse the class `documents-section` on the privacy sections. Rejected: it couples two pages through a class named after one of them, and `documents-section` carries list and row rules (`ul` with no bullets) that would remove the bullets of How long. The privacy rules restate the same tokens instead (a few lines, checked by `screens.test.ts`).

### D2. The page on the alternate background, like the documents page

`.privacy-page` moves from `--ttufx-color-background` to `--ttufx-color-background-alt`, the background of the documents page and of the sign-in screen, so that a white card stands out in the default theme (`#ffffff` on `#ffffff` would show only the border). Consequence: the example theme's `--ttufx-color-background` (`#f4f6f8`) no longer reaches the privacy page, which shows `#f4f4f4` under it, exactly as the documents page does today; both pages stay alike under any theme. Alternative: keep `--ttufx-color-background`. Rejected: the two pages would differ under the default theme, which is what issue #335 asks to end.

### D3. The card rules

`.privacy-section`: `box-sizing: border-box`, `margin-top: var(--ttufx-space-7)`, `padding: var(--ttufx-space-5) var(--ttufx-space-7)`, `background: var(--ttufx-color-surface)`, `border: 1px solid var(--ttufx-color-border)`, `border-radius: var(--ttufx-radius-card)`, `box-shadow: var(--ttufx-shadow-card)`. The `h2` margin becomes `0 0 var(--ttufx-space-3)` (the space above now comes from the card margin and padding, as in `.documents-section h2`), and the last paragraph or list of a card loses its bottom margin so the card padding stays even. The reading font and size of the page (`--ttufx-font-size-reading`) stay. `.privacy-content` keeps its 720px max width and its padding; at 390px its side padding (`--ttufx-space-7`) leaves the cards inside the window, and `box-sizing: border-box` keeps the border and padding inside the card width.

### D4. Contrast

On a card, the texts are `--ttufx-color-text` (headings, paragraphs, items); the title stays on `--ttufx-color-background-alt`. Both pairs are already in `TEXT_PAIRS` of `src/app/theme/tokens.ts` and checked at 4.5 by `tokens.test.ts` for the default theme, so no Vitest test is added. The example theme sets neither the text nor the surface colour, so its pairs equal the default ones; the e2e scenario "The privacy cards stay readable under the example theme" computes the WCAG 2.1 ratio in the browser from the computed colours, so a future change of the example theme that breaks it fails a test.

### D5. Tests

Three tests in `e2e/privacy.spec.ts`, under a new `test.describe('The privacy page shows its sections as cards')`, reusing the file's fake provider and its server `server` (default theme), plus one more server started in `beforeAll` with `theme_dir` set to `resolve('deploy/theme')` (as `e2e/navigation-online.spec.ts` does) and stopped in `afterAll`. A local `computed(locator, property)` helper as in `e2e/themed-documents-page.spec.ts`; the order of the sections is read from `section[aria-label]` in document order; "the title is inside none of them" is `h1` having no `section` ancestor; "scrolls only vertically" is `scrollWidth <= clientWidth` of `privacy-page` (the scrolling element of the page) and of `document.documentElement`. Every Red fails on an assertion against `main` as it is: the page background is `rgb(255, 255, 255)` instead of `rgb(244, 244, 244)`, and a section background is `rgba(0, 0, 0, 0)` instead of `rgb(255, 255, 255)`.

### D6. Visual check

The screen `privacy` is already declared (`e2e/screens/screens.ts`, online, so `npm run screenshots -- privacy` takes `privacy.png` and `privacy--themed.png` at 1280×800). The screenshot command checks that every picture is 1280×800 (spec `review-screenshots`), so the phone-width pictures are not declared screens: they are captured once for the review by a throwaway Playwright script kept in the scratch folder (never committed), against the e2e servers' pattern (a signed-in server without and with `theme_dir = deploy/theme`), as `privacy-phone.png` and `privacy-phone--themed.png` at 390×844 next to the other pictures in `screenshots/privacy-cards/`. Alternative: add a viewport field to the declared screens. Rejected for this change: it changes the contract of `review-screenshots` for one review.

## Risks / Trade-offs

- [The example theme's background no longer shows on the privacy page] → intended (D2), the documents page already behaves so; recorded in the pull request.
- [A long contact without spaces could widen a card at phone width] → accepted for this change (no rule is added without a failing test of its own); the phone scenario uses the test server's `privacy@example.test`, which fits. A follow-up issue if an operator reports it.
