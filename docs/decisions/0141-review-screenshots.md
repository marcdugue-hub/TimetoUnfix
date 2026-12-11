# 0141 - Screenshots of the changed screens are looked at before merge

**Status**: Proposed (owner's decisions of issue #336, 2026-12-11; change `provider-assets-and-screenshots`, part B).

## Context

Tests prove what a screen holds, not how it looks: the marks drawn from memory of decision 0137 passed every test. The owner asked that a change touching the interface come with pictures of the screens it changed, made by one command, and that someone actually looks at them before the pull request is merged.

## Decision

- **One command.** `npm run screenshots [-- <screen>...]` (`scripts/screenshots.ts`) runs Playwright with `playwright.screens.config.ts`, which reuses the servers and ports of the e2e suite (`TTUFX_PORT`, `TTUFX_SERVER_PORT`, `TTUFX_SERVED_PORT`) and runs only `e2e/screens/*.screen.ts`, in one Chromium at 1280 by 800, device scale 1, locale `en-US`.
- **A declared list.** `e2e/screens/screens.ts` lists the screens (name, online or not, what it shows); the script and the captures read the same list. The first six, all online: `sign-in`, `owner-screen`, `documents`, `share-dialog`, `account-menu`, `privacy`. A new screen is a row of the list and a test of `e2e/screens/`, which reaches it with the e2e helpers and asserts it is shown before `capture`.
- **Two looks.** Every screen in the default look (`<screen>.png`) and, for an online screen, with the example theme of `deploy/theme/` (`<screen>--themed.png`).
- **A git-ignored folder.** `screenshots/<change>/`, where `<change>` is `TTUFX_SCREENS_CHANGE` or the branch without `change/`; emptied before each run.
- **Self-check.** The command ends with the status 0 only when the folder holds one PNG of 1280 by 800 per selected screen and look; it names every missing or wrong file, and refuses an unknown screen name before capturing anything.
- **Not in CI.** The default Playwright configuration matches `*.spec.ts` only, so `npm run test:e2e` never runs a capture; no workflow calls the command. Vitest checks the selection, the command line, the check of the pictures and these boundaries (`scripts/screenshots.test.ts`).
- **The review rule.** A change that touches the interface declares its screens (or reuses declared ones), runs the command, and attaches or links the pictures in its pull request; someone looks at them before the merge, and a visible defect is fixed test-first like any other.

## Consequences

- A reviewer sees the real fonts, marks and themes, which no assertion reads.
- The pictures are made on the machine of whoever runs the command (fonts of the system included): they serve the review, not a pixel comparison.
- Whether the batch coordinator should check that the pictures were attached is left to the owner.
