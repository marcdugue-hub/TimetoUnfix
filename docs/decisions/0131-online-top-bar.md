# 0131 - The online top bar: Lead and Share in the Display group, the account menu on the own avatar

**Status**: Proposed (coordinator's decisions of issue #305, 2026-12-10; change `online-top-bar`). Follows the top bar of `top-bar-split`, the facilitation of 0117 and the phone bar of 0125.

## Context

On the first use of the live site, the top bar of an owner's online board looked broken: "Lead the workshop" and the account button were white pills in Times (no base font on the page), the Display group sat in the middle of the screen (`justify-content: space-between` over the loose items of the online fragment), the account button repeated the owner's red avatar next to it, and Share sat in the File group after Export, where the owner did not look for it.

## Decision

- **Display group** (left to right): Agent skill, Presentation, Share, Lead the workshop, settings; Share and Lead only for a signed-in owner online, the settings button last. The File group goes back to its seven commands.
- **Place**: the bar has two items, the File group on the left and a right cluster (follow status, Display group, agent badge, list of participants); online, the avatars end the row at the right edge with the Display group directly left of them. A local document keeps today's layout.
- **Lead icon**: Lucide `megaphone` (ISC), `assets/pictos/ui-lead.svg`, not the crown of the avatar role button; name, tooltip and `aria-pressed` unchanged.
- **Account menu**: no account button in the top bar; the signed-in owner's own avatar is the button `Account: <name>` that opens the same menu (display name, My boards, Sign out, no Share). Escape closes it and focuses the avatar. The panel is rendered outside the list (a portal), so the avatar item keeps only its initials. Other avatars do nothing. The screen of another owner's board, which has no list, keeps its pill.
- **Base font**: `html { font-family: system-ui, sans-serif }` in `src/app/ui.css`, and `font-family: inherit` on `button`, `input`, `select` and `textarea`, which the browser otherwise writes in a font of its own (Arial in Chromium; found at apply) (a token later, #312).
- **A guest's Display group** holds the Agent skill button alone: the Presentation and settings buttons are document settings, which a guest does not have (spec `sharing`); the proposed scenario expecting three buttons was corrected at apply.
- **Phone and tablet**: the phone bar shows the Lead icon, the avatars and the follow status, and the own avatar opens the menu; no Share on a phone. A tablet uses the desktop bar.

## Consequences

- Every existing e2e locator keeps working (`Lead the workshop`, `Account: <name>`, `Share` by role; `display-group`, `presence-list`).
- The account menu is reachable only once the participants' list is shown.
- No server, core, document, history or HostAdapter change.
