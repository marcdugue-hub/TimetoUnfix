## Context

Issue #305 (owner's request after the first use of the live site, coordinator's decisions of 2026-12-10). Observed in the code on `main` (d7df82b5):

- `index.html` sets only margins on `html, body, #root`; no stylesheet sets a base font. `LeadButton` (`src/app/facilitation/LeadButton.tsx`, inline styles, `font: 'inherit'`) and `.account-menu-button` (`src/app/ui.css`, `font: inherit`) therefore inherit the browser default (Times). The icon buttons show no text, so nobody noticed.
- `.top-bar` (`src/app/ui.css`) is `display: flex; justify-content: space-between; flex-wrap: wrap`. `Toolbar.tsx` renders `.top-bar-left`, the Display group, `{agentBadge}` and `{account}`; `BoardPage.tsx` passes `account` as a fragment of the Lead button, the presence list, the follow status and the account menu, which become four more flex items: `space-between` spreads the Display group to the middle.
- Share is an `IconButton` inserted after Export in the File group (`Toolbar.tsx`, `flatMap`, `SHARE_COMMAND` of `src/app/topBar.ts`), shown when `canShare` (`BoardPage.tsx`); `closeShare` already puts the focus back on `shareButtonRef`.
- `PresenceList` (`src/app/presence/PresenceList.tsx`) renders `<li aria-label="<name> (you)">AL</li>` items; a press does nothing.
- `AccountMenu` (`src/app/account/AccountMenu.tsx`) is a pill button named `Account: <name>` showing the name, with a panel (name field, My boards, Sign out) inside the same root; it is also used by `OwnerScreen` (board of another owner).
- The phone bar (`.phone-bar`, decision 0125) holds the view-only notice and `.phone-bar-account` (Lead, presence list, follow status, account menu).

## Goals / Non-Goals

**Goals:**
- Lead the workshop and Share are icon buttons of the Display group, in the order Agent skill, Presentation, Share, Lead, settings.
- The Display group sits at the right end of the bar, directly left of the avatars.
- The own avatar of a signed-in owner opens the account menu; no account pill in the top bar.
- A base font for the page.
- Every existing e2e locator keeps working.

**Non-Goals:**
- A design token for the font (issue #312 does it later).
- Any change to the server, the core, the document, the messages or the history.
- A menu on the avatars of the other participants.
- Moving Share or Lead into the phone bar beyond what it holds today (no Share on a phone).

## Decisions

### D1. The right cluster of the bar

`Toolbar` renders two children of `.top-bar`: `.top-bar-left` (unchanged) and a new `.top-bar-right` (`display: flex; align-items: center; gap: 8px; pointer-events: none`, its children take the pointer back) holding, from left to right, the follow status, the Display group, the agent badge and the list of participants. `.top-bar` keeps `justify-content: space-between`: with two flex items the right cluster ends at the right edge, and on a local document (no status, no list) the cluster is the Display group alone, so the corner position, the one-row widths of 440 and 400 pixels and the wrapping under the File group stay exactly as today. The agent badge (desktop only) keeps its place right after the Display group; the desktop app joins no online board, so it never sits between the group and the list. `Toolbar` gets two slots instead of `account`: `status` (before the group) and `participants` (after the badge). The keyboard path follows the DOM: File group, Display group, badge, list.

Alternative rejected: `margin-left: auto` on the Display group while keeping a flat row. It would also fix the centre, but leaves the status and the avatars as loose flex items that wrap one by one in a narrow window.

### D2. The Lead the workshop button

`LeadButton` becomes a thin wrapper of `IconButton` (`label` = `facilitation.lead`, `pressed` gives `aria-pressed` and the pressed look of the switches, `UiIcon name="ui-lead"`), so the facilitation view still takes only types from `src/app/collab/` and makes no network call (`src/layering.test.ts`). `BoardPage` passes it to `Toolbar` through a new `lead?: ReactNode` slot, rendered inside the Display group after Share and before the settings button, and puts the same element in the phone bar.

Icon: Lucide `megaphone` (ISC, Lucide 1.55.0 like the other recent UI pictograms), copied to `assets/pictos/ui-lead.svg`, recorded in `assets/pictos/README.md` and in `UI_ICON_KEYS` (`src/app/icons/keys.ts`). A facilitator calls the room to follow; the crown (`ui-role-lead`) stays the avatar role button. Alternatives considered: `radio-tower` (reads as a network status), `flag` (close to the Termination badge's flag), `navigation` (reads as a location).

### D3. Share in the Display group

The `flatMap` that inserts Share after Export is removed; the Display group renders `SHARE_COMMAND` (same `testId` `share-button`, same `shareButtonRef`, `aria-haspopup="dialog"`) right after the Presentation button when `onShare` is given. `SHARE_COMMAND` stays in `topBar.ts`; a `LEAD_BUTTON` entry (id `lead-button`, label `facilitation.lead`, icon `ui-lead`) joins it so the group is described from one place. `closeShare` already restores the focus; a scenario now guards it.

### D4. The account menu on the own avatar

`PresenceList` gets an optional `self?: ReactNode`: when given, the own `<li>` (still `aria-label="<name> (you)"`, `title`, colour) holds that node instead of the bare initials. The presence view imports nothing from `src/app/account/`; `BoardPage` composes the two.

`AccountMenu` gets an optional `avatar?: { initials: string; color: string }`. With it, the trigger is a round 28-pixel button filling the avatar (initials as text, same colour, `aria-label` still `Account: <name>`, `aria-expanded`, `aria-controls`, `aria-haspopup="true"`); without it, the pill stays (used by `OwnerScreen` only, D6). The panel is rendered through a React portal into `document.body`, `position: fixed`, under the trigger and right-aligned with it (from the trigger's bounding box when it opens, clamped inside the window), so that:

- the `<li>` keeps the text `AL` only: `e2e/presence.spec.ts` reads the `textContent` of each item, and `e2e/cross-browser.spec.ts` and `e2e/facilitation.spec.ts` count the items;
- the panel is not cut by the bar and never widens the phone page.

The press-outside handler checks both the trigger and the panel. Escape in the field (and on the trigger while open) closes the menu and focuses the trigger. The menu holds no Share entry.

### D5. The base font

`src/app/ui.css` (loaded by `main.tsx` in the web build and in Electron) sets `html { font-family: system-ui, sans-serif; }`, the stack of `.tooltip`. Controls that set `font: inherit` now get it. Shape text is unaffected: the drawing, the editor overlay and the measure always set their own stack (`fontStack` of `src/app/text/fonts.ts`). The rule is written so #312 can turn it into a token. Found at apply: Chromium writes `button`, `input`, `select` and `textarea` in a font of its own (Arial), which ignores the base font; `font-family: inherit` on those four elements makes them take it (scenario "No control of the top bar is written in a serif font").

### D6. Phone, tablet and the screen of another owner

- Phone: `.phone-bar-account` holds `LeadButton` (now an icon), the presence list with the own avatar menu, and the follow status; the pill is removed. No Share button on a phone, as today.
- Tablet: uses the desktop `Toolbar`, so it gets D1 to D4 unchanged.
- `OwnerScreen` (`not-owner`) has no list of participants: it keeps the pill `AccountMenu`, which is its only way to sign out. Recorded in `owner-auth` ("The screen of another owner's board keeps its account button").

### D7. Shell and history

No shell-dependent part: nothing goes through the `HostAdapter`. No new undoable gesture: opening the menu, pressing Lead and pressing Share record no history step, as today (covered by "Facilitation is not an undo step" and "The name change is not an undo step", which keep passing).

### D8. Existing e2e locators

Every locator named in the brief keeps working, so no existing test moves:

- `getByRole('button', { name: 'Lead the workshop' })` (`e2e/facilitation.spec.ts`, `e2e/cross-browser.spec.ts:328`, `e2e/phone-follow.spec.ts:124`): the icon button keeps that accessible name.
- `getByRole('button', { name: 'Account: <name>' })` and `'Compte : <name>'` (`e2e/owner-auth.spec.ts`, `e2e/documents-page.spec.ts`): the own avatar's button keeps that name. It appears once presence has arrived; Playwright waits for it.
- `getByRole('button', { name: 'Share', exact: true })` (`e2e/helpers/links.ts`) and the test id `share-button`: unchanged.
- `display-group` and the local Display group tests of `e2e/icon-toolbar.spec.ts` (three buttons, corners, narrow widths, keyboard path): unchanged on a local board (D1).
- `presence-list` items: name and text unchanged (D4).

### D9. A guest's Display group (found at apply)

The proposed scenario "A guest's Display group holds neither Share nor Lead" expected three buttons for a guest, but the archived spec `sharing` ("A guest or a reader has no access to the document settings") hides the Presentation and settings buttons from a guest: its Display group holds the Agent skill button alone. The scenario and the requirement text were corrected to that (the simplest reading: this change does not touch the rights of a guest).

## Risks / Trade-offs

- [The account button appears only once the participants' list is shown] → presence arrives with the join, before the board is usable; tests already wait for `ready` and auto-wait on the role. If the session is known and presence is not, the menu is unreachable for a moment; acceptable.
- [A portal outside the bar] → the panel must follow the avatar if the window resizes while open: it closes on `resize` (simplest), recorded in the implementation.
- [The base font changes the width of text controls (follow status, alert, screens)] → icon groups are unaffected; the one-row width scenarios of `icon-toolbar` are rerun by the full e2e suite and the desktop smoke.
- [Decision number] → 0131 is the next free number on `main`; another change of the same batch may take it before the merge, the coordinator renumbers if needed.

## Migration Plan

UI only, no data: shipped with the next web deployment and desktop release; nothing to migrate or roll back beyond reverting the change.

## Open Questions

None blocking. For the owner: the megaphone pictogram (D2) can be swapped for another Lucide icon without touching the specs.
