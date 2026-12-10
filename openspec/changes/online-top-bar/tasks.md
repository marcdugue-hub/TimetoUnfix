# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each test task is committed alone with its `Red:` line after it failed for the right reason (an assertion or a missing element, never a syntax or compile error), each implementation task alone with its `Green:` line. A test that passes at once is a guard: commit it alone, saying so and why, per the protocol. Tests are named `<Requirement> › <Scenario>`. Playwright runs with `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183` (port 5173 may belong to another program). The online scenarios of a signed-in owner use `startSignedIn` and `signIn` of `e2e/helpers/auth.ts`, as `e2e/facilitation.spec.ts` does; a phone page is built as the Chromium phone tests of `e2e/touch.spec.ts` build it (coarse pointer, 390 by 844).

No existing test moves (design D8): the locators `Lead the workshop`, `Account: <name>` / `Compte : <name>` and `Share` by role, the test ids `display-group`, `share-button` and `presence-list`, and the text of each avatar item stay as they are. If an existing test fails during the change, fix the implementation, never the test.

## 1. The base font

- [x] 1.1 Write the failing e2e test `The page has a base font › A local board has the base font` in `e2e/icon-toolbar.spec.ts` (read `getComputedStyle(document.body).fontFamily`). Run `npx playwright test e2e/icon-toolbar.spec.ts --project=chromium -g "The page has a base font"`; expected failure: the family is the browser default (`Times New Roman` or `serif`), not one starting with `system-ui`.
- [x] 1.2 Implement: `html { font-family: system-ui, sans-serif; }` in `src/app/ui.css` (design D5). Verify 1.1 passes.

## 2. The Lead the workshop icon

- [x] 2.1 Copy Lucide `megaphone` (ISC, Lucide 1.55.0) to `assets/pictos/ui-lead.svg` and record it in the table of `assets/pictos/README.md` ("Lead the workshop button of the Display group", design D2). Asset only, no behaviour: commit it with `chore(assets)`, no Red or Green line.
- [x] 2.2 Write the failing e2e test `An owner leads the workshop › The Lead button shows its pressed state as an icon` in `e2e/facilitation.spec.ts`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "The Lead button shows its pressed state as an icon"`; expected failure: the button shows the visible text "Lead the workshop".
- [x] 2.3 Implement: `ui-lead` in `UI_ICON_KEYS` (`src/app/icons/keys.ts`), a `LEAD_BUTTON` entry in `src/app/topBar.ts`, `LeadButton` rendered as an `IconButton` with `pressed` and `UiIcon name="ui-lead"` (design D2). Verify 2.2, the whole of `e2e/facilitation.spec.ts` and `npm run test:unit` (`src/layering.test.ts`, the icon keys) pass.

## 3. The Display group of an online owner

- [x] 3.1 Write the failing e2e tests, in a new `e2e/online-top-bar.spec.ts` (signed-in server, owner and guest), `The toolbar shows icons, not text › The Lead the workshop button is an icon`, `The top bar is split into a File group and a Display group › The Display group of an online owner holds Share and Lead after Presentation` and `The Share button opens the Share dialog › The Share button sits in the Display group after Presentation`. Run `npx playwright test e2e/online-top-bar.spec.ts --project=chromium`; expected failures: the Display group holds three buttons and no "Lead the workshop" (it is outside the group), and the button "Share" is in the File group.
- [x] 3.2 Implement: `Toolbar` renders Share (`SHARE_COMMAND`, `share-button`, `shareButtonRef`) right after Presentation and the `lead` slot right after Share, inside the Display group; the `flatMap` after Export is removed; `BoardPage` passes `lead` (design D2, D3). Verify 3.1 passes and `npx playwright test e2e/guest-links.spec.ts e2e/co-owners.spec.ts --project=chromium` still passes.
- [x] 3.3 Write the e2e test `The top bar is split into a File group and a Display group › A guest's Display group holds neither Share nor Lead` in `e2e/online-top-bar.spec.ts`. Expected: it passes at once (the conditions already hold); commit it as a guard, with that reason.
- [x] 3.4 Write the failing e2e test `The top bar is split into a File group and a Display group › The keyboard path of an online owner crosses Share and Lead`. Run it with `-g "crosses Share and Lead"`; expected failure: Tab from Presentation reaches the settings button (Share and Lead are elsewhere) — if 3.2 already gives the right path, it is a guard and is committed as such.
- [x] 3.5 Implement whatever 3.4 reveals; verify it passes.
- [x] 3.6 Write the e2e test `The Share button opens the Share dialog › The focus returns to the Share button when the dialog closes` in `e2e/guest-links.spec.ts`. Expected: it passes at once (`closeShare` already restores the focus, design D3); commit it as a guard.

## 4. The Display group sits next to the avatars

- [x] 4.1 Write the failing e2e test `The top bar is split into a File group and a Display group › The Display group sits next to the avatars at the right edge` in `e2e/online-top-bar.spec.ts` (window 1280 by 800, bounding boxes of `display-group` and `presence-list`). Run it with `-g "next to the avatars"`; expected failure: the gap between the right edge of the Display group and the list is hundreds of pixels (the group sits in the middle).
- [x] 4.2 Implement: `.top-bar-right` in `src/app/ui.css` and `Toolbar` (follow status, Display group, agent badge, participants), the slots `status` and `participants` replacing `account`, `BoardPage` wiring (design D1). Verify 4.1 passes, and `npx playwright test e2e/icon-toolbar.spec.ts e2e/pages-ui.spec.ts e2e/presence.spec.ts e2e/facilitation.spec.ts --project=chromium` passes unchanged (corners, 440 and 400 pixel windows, keyboard path, palette under the bar).

## 5. The account menu on the own avatar

- [x] 5.1 Write the failing e2e tests `The account menu opens from the owner's own avatar › A press on the own avatar opens the account menu` and `› The top bar has no separate account button` in `e2e/owner-auth.spec.ts`. Run `npx playwright test e2e/owner-auth.spec.ts --project=chromium -g "The account menu opens from the owner's own avatar"`; expected failures: the own avatar holds no button (pressing it opens nothing), and the button "Account: Ada" is the pill showing the text "Ada".
- [x] 5.2 Implement: the `self` slot of `PresenceList`, the `avatar` trigger of `AccountMenu` with its panel in a portal under the avatar, `BoardPage` composing them and dropping the pill from the bar (design D4). Verify 5.1 passes and the whole of `e2e/owner-auth.spec.ts`, `e2e/presence.spec.ts` (the text of each avatar item is still its initials) and `npx playwright test e2e/documents-page.spec.ts --project=chromium -g "leads back to the documents page"` pass unchanged.
- [x] 5.3 Write the failing e2e test `The account menu opens from the owner's own avatar › The keyboard opens and Escape closes the account menu`. Run it with `-g "Escape closes the account menu"`; expected failure: after Escape the focus is not on the own avatar (it is on the body).
- [x] 5.4 Implement: Escape in the field and on the open trigger closes the menu and focuses the trigger (design D4). Verify 5.3 passes.
- [x] 5.4a Write the failing e2e tests `The account menu opens from the owner's own avatar › Escape from a menu entry closes the account menu` and `› Shift+Tab from the name field returns to the avatar` (review defect: the panel lives in a portal at the end of `<body>` and has no Escape handler, and Shift+Tab from the field leaves the page order). Run them with `-g "Escape from a menu entry|Shift\+Tab from the name field"`; expected failures: the menu stays open after Escape on "My boards", and the focus is not on the avatar after Shift+Tab.
- [x] 5.4b Implement: a keydown handler on the panel closes it and focuses the trigger on Escape, and on Shift+Tab from the name field (design D4). Verify 5.4a passes.
- [x] 5.5 Write the e2e tests `› A press outside closes the account menu`, `› The account menu holds no Share entry` and `› The screen of another owner's board keeps its account button`. Expected: they pass at once after 5.2 (the outside handler covers trigger and panel, the menu has no Share, `OwnerScreen` keeps the pill); commit them as guards, with that reason. If the press outside fails because the portal panel is outside the root, it is a real Red: implement the check of both elements (5.6).
- [x] 5.6 Implement whatever 5.5 reveals; verify it passes.
- [x] 5.7 Write the e2e test `A participant sees who is present › Another participant's avatar does nothing on a press` in `e2e/presence.spec.ts`. Expected: it passes at once (no other avatar became a button); commit it as a guard.

## 6. The phone bar

- [x] 6.1 Write the failing e2e tests `A phone keeps the Lead button and the account menu › A phone owner opens the account menu from its avatar` and `› A phone owner sees the Lead button as an icon` in `e2e/online-top-bar.spec.ts` (a signed-in owner on a Chromium phone page; not `@tap-only`, so they run on Chromium in CI). Run them with `-g "A phone keeps the Lead button"`; expected failure: the own avatar holds no button and the phone bar holds the pill "Account: Ada" — if 5.2 already changed the phone bar, the first is a guard; the second fails only if the phone bar still shows text on Lead (otherwise a guard after 2.3).
- [x] 6.2 Implement: `.phone-bar-account` holds `LeadButton`, the presence list with the avatar menu and the follow status, without the pill; the portal panel stays inside the width of the phone (design D6). Verify 6.1 passes and `npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts --project=chromium` passes unchanged.

## 7. No control in a serif font

- [x] 7.1 Write the e2e test `The page has a base font › No control of the top bar is written in a serif font` in `e2e/online-top-bar.spec.ts` (owner leads, guest shows "Following …", owner opens the account menu; read every computed `font-family`). Expected: it passes at once after 1.2; commit it as a guard of the online controls, with that reason.

## 8. Undo, refactor, decision and integration

- [x] 8.1 Undo/redo: no new undoable gesture (design D7). Run `npx playwright test e2e/facilitation.spec.ts e2e/owner-auth.spec.ts --project=chromium -g "not an undo step|Undo after leading"` and verify that "Facilitation is not an undo step" and "The name change is not an undo step" pass unchanged.
- [x] 8.2 Refactor: remove the unused `account` prop of `Toolbar`, the `font: inherit` and pill styles that only the top bar used, and the dead inline styles of `LeadButton`; run `npm run typecheck`, `npm run lint` and `npm run test:unit`; verify all pass.
- [x] 8.3 Update decision `docs/decisions/0131-online-top-bar.md` (written at the propose step) if the implementation departs from it; verify its row in `docs/decisions/README.md` still matches.
- [x] 8.4 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:e2e` (in the background, ports of the brief) and `npm run build && npm run test:desktop` (touchy change: the top bar and the desktop icon-toolbar tests); verify all pass.
