## Why

On the first use of the live site (issue #305, 2026-12-10), the top bar of an online board looks broken for a signed-in owner: the "Lead the workshop" button and the account button are white pills in the browser's default serif font (no base font is set on the page), the Display group floats in the middle of the screen (`.top-bar` spreads every item of the fragment that `BoardPage.tsx` passes with `justify-content: space-between`), the account button repeats the owner's own avatar next to it, and Share sits in the File group where the owner does not look for it.

## What Changes

- **Lead the workshop** becomes an icon button of the Display group (a Lucide pictogram, not the crown of the avatar role button), with the same accessible name, tooltip and `aria-pressed` state.
- **Share** moves from the File group (after Export) to the Display group, with the same conditions (signed-in owner, online), the same dialog, and focus back on it when the dialog closes.
- The Display group order becomes, from left to right: Agent skill, Presentation, Share, Lead the workshop, settings (the settings button stays last). Share and Lead appear only online for an owner.
- The Display group sits at the right of the bar, directly left of the participants' avatars, which end the row at the right edge; the follow status sits left of the Display group. A local document keeps today's layout (the group 12 pixels from the right edge).
- **BREAKING (UI)**: the account button (a pill with the display name) disappears from the top bar. The signed-in owner's own avatar in the list of participants becomes the button that opens the same account menu (display name, My boards, Sign out); it keeps the name "Account: <name>", Escape closes the menu and puts the focus back on the avatar. Other avatars still do nothing on click. The menu holds no Share entry.
- A base font (`system-ui, sans-serif`) for the whole page, so that no control can fall back to Times.
- Phones and tablets (decision 0125) keep working: the phone bar shows the Lead icon button and the participants' avatars, and the owner's own avatar opens the account menu there too.
- The screen "board of another owner" (`OwnerScreen`), which has no list of participants, keeps its account button.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `icon-toolbar`: the Display group holds Share and Lead the workshop online, its order and its place next to the avatars, the File group no longer holds Share, and the page has a base font.
- `facilitation`: the Lead toggle is an icon button of the Display group.
- `sharing`: the Share button is a button of the Display group, after Presentation, and the focus returns to it when the dialog closes.
- `presence`: the signed-in owner's own avatar opens the account menu; the list sits at the right end of the top bar.
- `owner-auth`: Sign out and the display name are reached from the owner's own avatar; no separate account button in the top bar.
- `touch-input`: a phone keeps its Lead button and its account menu on the own avatar.

## Impact

- Code: `src/app/Toolbar.tsx` (Display group, right cluster), `src/app/topBar.ts` (`SHARE_COMMAND`, a `LEAD_BUTTON`), `src/app/BoardPage.tsx` (wiring of the bar and the phone bar), `src/app/facilitation/LeadButton.tsx` (becomes an `IconButton`), `src/app/presence/PresenceList.tsx` (a slot for the own avatar), `src/app/account/AccountMenu.tsx` (an avatar trigger), `src/app/ui.css` (`.top-bar-right`, base font), `src/app/icons/keys.ts`, `assets/pictos/ui-lead.svg` and `assets/pictos/README.md`.
- Tests: `e2e/icon-toolbar.spec.ts`, `e2e/facilitation.spec.ts`, `e2e/guest-links.spec.ts`, `e2e/presence.spec.ts`, `e2e/owner-auth.spec.ts`, `e2e/phone-follow.spec.ts` gain scenarios; the existing locators (`Lead the workshop` by role, `Account: <name>` by role, `Share` by role, `display-group`, `presence-list`) keep working.
- No change to the server, the core, the document, the HostAdapter or the history. Decision 0131.
