# Design

## Context

See proposal.md (Why). Facts that shape the approach, observed on 2026-11-22 while writing this proposal:

- **How a language chosen in the menu reaches the page.** `chooseMenuItem` (`e2e-desktop/helpers/menu.ts`) runs the item's `click` in the main process and returns. The click of a Language item calls `chooseLanguage` (`electron/menu.ts`), which sends `{ name: 'setLanguage' }` to the window through `webContents.send` (the typed command channel) and rebuilds the menu from what the shell already knows. The page applies the command when the message arrives, then tells the shell the language of its document (`setDocumentLanguage`), and only then is the menu rebuilt in the new language. So when `chooseMenuItem` returns, the page may not have received the command yet: a single `readDocument` right after it races the message.
- `chooseMenuLanguage` (same helper file) already waits until the menu is written in the chosen language, which the shell can only do after the page has reported its document language. It cannot wait for English on a window whose document records no language (the menu is English already), which is why the two flaky tests call `chooseMenuItem` directly.
- `e2e-desktop/view-menu.spec.ts` already uses the pattern the owner asked for: `await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')` after `chooseMenuItem(s.app, 'language-fr')`.
- `playwright.desktop.config.ts` runs one worker, with no retry: a flaky test shows as a failure, never as a retried pass.
- **`lsappinfo` in the agent shell** (macOS 27.2, build 26B123, Electron 45, shell spawned by Orca): `launchctl managername` prints `Aqua` (a graphical login session; the screen was locked, `loginwindow` in front). `lsappinfo list` lists the running applications, among them a development launch of TimeToUnfix (bundle `node_modules/electron/dist/Electron.app`). `lsappinfo find pid=<pid>` prints `ASN:0x0-0x5e4ae45-"TimeToUnfix":`. But `lsappinfo info -only name <asn>` prints:

  ```
  "TimeToUnfix" ASN:0x0-0x5e4ae45:
      bundleID=[ NULL ]
      bundle path=[ NULL ]
      executable path=[ NULL ]
   !cgsConnection !signalled type=[ NULL ]  flavor=[ NULL ]  Version=[ NULL ]  Arch=!!none
  ```

  with no `"LSDisplayName"="…"` line. `systemName` in `e2e-desktop/product-name.spec.ts` matches `/"LSDisplayName"="([^"]*)"/`, so it returns `''` for an application the system does name `TimeToUnfix` (checked with the same calls from Node on that running process). With `-only bundlename` the header reads `[ NULL ]`: the leading quoted value is the value of the requested key, not an echo of the argument.

No part of this change goes through the `HostAdapter`: it changes tests of the desktop shell only, and no shell-dependent product code.

## Goals / Non-Goals

**Goals:**
- The two locale tests, and every desktop test with the same race, wait on an observable state instead of reading once.
- The system-name test reads the name correctly on the macOS of the owner's machine and on the macOS for which it was written, runs and checks the name in a graphical session, and skips with an explicit reason where the system registers no application.
- Prove the locale fix with `--repeat-each 20` on the two tests, all green, and write the command and the result in the final report of the apply step.

**Non-Goals:**
- The Dock label and any other name of the application (change `dock-name`, #168).
- Any product change, unless D1's check finds a product race.
- The web suite (`e2e/`): the race is in the desktop menu helper path only.

## Decisions

### D1. The locale race is in the tests, not in the product

The product promises that a language chosen in the menu changes the window at once, without a reload (spec `desktop-shell`, "The View menu holds a Language submenu"; spec `i18n`, "The Open Recent menu speaks the language of the window"). An Electron menu click delivers its command to the page by an asynchronous message by nature; nothing the user can see or do lies between the click and the arrival of the message. So reading the document once, right after the click, tests the timing of the test, not the product. Fix: wait on the observable state, with `await expect.poll(async () => (await readDocument(s.page)).language).toBe('fr')` (owner's form).

Check made by the apply step: if a poll ever times out in the 20 repeats (the command never arrives, or arrives and is lost), that is a real product race (a lost command). Then the apply step stops treating it as a test fix, writes the failing test of the product behavior first, fixes the product under the strict TDD protocol, and says so in the decision record and the report.

*Alternatives*: make `chooseMenuItem` wait for every command's effect (rejected: it has no generic observable effect; `copy`, `export`, `recent-0` each have a different one, and a helper that guesses would hide real failures); a fixed `waitForTimeout` (rejected: slower and still racy).

### D2. The audit of `e2e-desktop/`: one rule, every occurrence

Rule: a test that, after a menu command, reads a state that this command changes, with no wait in between on an observable effect of that same command, reads it through `expect.poll` (or another wait on an observable state). Searched in every file of `e2e-desktop/` (all calls of `chooseMenuItem` and `chooseMenuLanguage`, and every read that follows them). Occurrences to fix:

1. `locale.spec.ts`, "A missing file is reported in the language of the window": `chooseMenuItem(s.app, 'language-fr')` then a single `readDocument(...).language` read. One of the two flaky tests.
2. `locale.spec.ts`, "A file that cannot be opened is reported in the language of the window": the same with `language-en`. The other flaky test.
3. `export.spec.ts`, "Desktop: the French folder chooser": `chooseMenuItem(s.app, 'language-fr')`, then the export of all pages reads the French title of the native folder chooser with no wait on the language. Same race, not yet seen failing. Fix: poll the language of the document before the export.
4. `locale.spec.ts`, "Desktop: the menu follows the language of the document" and "Desktop: the menu of a window without a language is English": a single read of the language right after `chooseMenuLanguage`. Safe today only through the indirect order (the menu goes French after the page has reported its language). They are reads of the document right after a menu command, which the owner asked to poll: they become polls too, so that no test depends on that indirect order.
5. `locale.spec.ts`, "The recent menu follows the language of the window": the single read of the language after the poll on the French recent words; same reason as 4, it becomes a poll.

Not this pattern, left as they are (they assert that nothing changed, after an explicit `settle` or wait, or they already poll): `view-menu.spec.ts` (polls already; its negative reads follow `settle`), `help.spec.ts`, `export.spec.ts` (reads after the export dialog is visible), `edit-menu.spec.ts`, `undo-menu.spec.ts`, `pages.spec.ts`, `presentation.spec.ts`, `groups-menu.spec.ts`, `select-all-menu.spec.ts`, `cards.spec.ts`, `recent-files.spec.ts`, and the reads of `locale.spec.ts` that follow a dialog already shown (the window keeps its language) or a window opened through `openThrough` (which waits for the page to be ready). If the apply step finds another occurrence, it fixes it under the same rule and lists it in the report.

Turning a single read into a poll keeps the same expected value and only bounds the wait: it does not weaken the test.

### D3. The system name is read in both output formats

`systemName(pid)` keeps the same calls (`lsappinfo find pid=<pid>`, then `lsappinfo info -only name <asn>`) and reads the name from:

1. the `"LSDisplayName"="X"` line when there is one (the format of the macOS on which decision 0056 checked the test), otherwise
2. the leading quoted value of the header, `"X" ASN:…` (macOS 27.2). A header `[ NULL ]` is no name (`''`).

The test still polls (10 s) until the name is `TimeToUnfix`, since the application registers a moment after it starts. A wrong bundle name (`Electron`) still fails, and so does a process that never registers in a graphical session: neither case can pass silently.

*Alternatives*: AppleScript through System Events (rejected: needs the Automation permission, another source of environment failures); `ps -o comm=` (rejected: gives the executable, `Electron`, not the name the system shows); reading `Info.plist` (rejected: checks the file, which the scenario "The naming step changes only the name and can be repeated" already covers, not what the system reports).

### D4. Skip with a reason outside a graphical login session

The owner asked to find out whether `lsappinfo` sees the app from a shell with no GUI session, and to skip with an explicit reason if it cannot. Finding: the agent shell of this batch is a graphical (`Aqua`) session, and there `lsappinfo` sees the app; the empty name came from D3, not from the session. A shell with no graphical login session (an `ssh` login, a `launchd` background job) was not available to check: the system registers applications with LaunchServices per graphical login session, so there is nothing to read there. The test therefore detects that case before starting the app and calls

```ts
test.skip(!graphicalSession(), 'The system registers applications only in a graphical login session (launchctl managername is not Aqua, or lsappinfo reaches no application): there is no system name to read from this shell')
```

where `graphicalSession()` is true when `launchctl managername` prints `Aqua` and `lsappinfo front` prints an application (`ASN:`). The detection depends on the session only, never on the app under test: in a graphical session the test always runs and checks the name, so a product regression cannot turn into a skip. The skip reason is written here and summed up in the scenario text of the delta spec. The helper goes in `e2e-desktop/helpers/os.ts`, next to the other macOS helpers.

### D5. Commits

All the fixes are test-only. Each is a `test(e2e-desktop): …` commit holding only test files, with the reason in its body. No product line is written, so there is no `Green:` commit; the owner decided that a fix to a flaky test needs no real `Red:` line. Because the coordinator's `tdd-check.sh` requires a `Red:` line on every `test` commit, each one carries `Red: n/a (fix of a flaky test, no product line: <failure seen before the fix, with the command>)`, which the checker lists for review instead of replaying. If D1's check finds a product race, the product fix follows the strict protocol (a real `Red:` test commit, then a `fix:` commit with its `Green:` line).

### D6. Choices made without the owner (nobody could be asked during the run)

- The delta spec changes only the text of one scenario (graphical session, any output format of the system tool); its name stays, so the test name stays.
- Occurrences 4 and 5 of D2 are polled although they are safe today, on the literal reading of "wherever a test reads the document right after a menu command".
- No Vitest for the parser of D3: the Vitest include list (`vite.config.ts`) does not cover `e2e-desktop/`, and widening it for one test helper is out of proportion; the desktop test itself, run on the owner's macOS, is the proof.

## Risks / Trade-offs

- [The 20 repeats may pass on the unchanged tests too, so the reproduction "before" is not guaranteed] → the race is shown by the code path (D1 Context); the apply step runs the repeats before the fix and writes what it saw, whatever it was, and the 20 green repeats after the fix are the proof the owner asked for.
- [Between the page applying the language and the shell learning it, the shell side of a later dialog could still lag] → in tests 1 and 2 an `openThrough` and a window close (several round trips) lie between the poll and the chosen recent entry; the 20 repeats cover it. If one ever fails there, also wait on the menu's knowledge (`checkedLanguage` or the French menu) where it is observable.
- [`launchctl managername` or `lsappinfo` output may change again in a later macOS] → the parser accepts both known formats, and the detection only skips when the session is not `Aqua`; in a graphical session a new format makes the test fail loudly (empty name), not skip.
- [The non-graphical case was not observed directly] → the skip depends only on the session kind, documented here; a graphical session keeps the full check.

## Apply notes (2026-11-22)

- 1.1 reproduction on the unchanged code: `npx playwright test -c playwright.desktop.config.ts e2e-desktop/locale.spec.ts -g "reported in the language of the window" --repeat-each 20` -> 3 failed, 37 passed, each at the read after `chooseMenuItem(s.app, 'language-en')` (`Expected: "en"`, `Received: undefined`). After the fix: 40 passed. No poll timed out: no product race (D1), no product line written.
- 2.1: the French folder chooser was not seen failing (20 passed before, 20 after); 2.3: `locale.spec.ts` 16 passed before. The final audit found no occurrence beyond D2's list.
- 3.1: `launchctl managername` -> `Aqua`, `lsappinfo front` -> `ASN:0x0-0x1001:`; `lsappinfo info -only name` on the launched app prints the `"TimeToUnfix" ASN:…` header and no `LSDisplayName` line, as in Context. The test failed (`Received: ""`) before D3 and passed 5 times in 5 after.
- D4's skip was exercised with a fake `launchctl` printing `Background` first in `PATH` (not committed): the test is reported skipped with the reason. A real non-graphical shell was not available.
- 4.2 gate: lint, lint:rust, typecheck, test:core, test:unit and build pass; `npm run test:desktop` -> 273 passed, 6 skipped (the opt-in native keys and the Windows/Linux-only test), the system-name test run and passed. `npm run test:e2e` -> 4007 passed, 1 failed, 14 did not run: `e2e/text-style.spec.ts` "A font that fails to load leaves the board usable" fails on this machine every time because Caveat is installed in `~/Library/Fonts`, so `document.fonts.check('16px "Caveat"')` is true even with the woff2 blocked. That cause lies in the machine, not in this change (no file of `e2e/` or `src/` changed); it is out of scope here and left for the owner.
