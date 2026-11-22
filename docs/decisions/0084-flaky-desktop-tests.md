# 0084 — Flaky desktop tests: wait for the menu command, read the system name in both formats

- **Date**: 2026-11-22
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #178)
- **Change**: `flaky-desktop-tests` (issue #178, UI batch 2026-11-22)
- **Builds on** the desktop shell (0017), its typed command channel, and the naming of the
  development launch (0056).

## Context

The desktop gate (`npm run test:desktop`) read red on `main` and in every change of the previous
batch because of tests that did not test the product: two tests of `e2e-desktop/locale.spec.ts`
failed at random, and `e2e-desktop/product-name.spec.ts`, "macOS: the system names the development
launch TimeToUnfix", failed every time in the agent shell.

## Decisions

1. **The locale race is in the tests, not in the product.** `chooseMenuItem` returns once the
   menu click has run in the main process; a Language item sends `setLanguage` to the page by
   `webContents.send`, an asynchronous message. A single `readDocument` right after it could read
   the document before the message arrived (`Expected: "en"`, `Received: undefined`, 3 failures in
   40 runs on the unchanged code). Each such read becomes
   `await expect.poll(async () => (await readDocument(s.page)).language).toBe(…)`, the same
   expected value with a bounded wait. No poll timed out in the 40 runs after the fix: no command
   is lost, there is no product race, and no product line changed.
2. **The audit of `e2e-desktop/`.** Rule: after a menu command, a read of a state that this command
   changes waits on an observable effect of the command. Fixed: the two flaky tests ("A missing
   file is reported in the language of the window", "A file that cannot be opened is reported in
   the language of the window"), `export.spec.ts` "Desktop: the French folder chooser" (same race,
   not seen failing), and three reads of `locale.spec.ts` that were safe only through an indirect
   order ("Desktop: the menu follows the language of the document", "Desktop: the menu of a window
   without a language is English", "The recent menu follows the language of the window"). Every
   other call of `chooseMenuItem` and `chooseMenuLanguage` is followed by a poll, an auto-waiting
   locator, a `settle` before a negative read, or goes through `chooseMenuLanguage`, which waits
   until the menu speaks the chosen language.
3. **The system name is read in both formats of `lsappinfo`.** The agent shell is a graphical
   session (`launchctl managername` prints `Aqua`) and `lsappinfo` sees the development launch;
   but on macOS 27.2 (build 26B123) `lsappinfo info -only name <asn>` no longer prints a
   `"LSDisplayName"="…"` line, it prints the value at the head of the header,
   `"TimeToUnfix" ASN:0x0-…:` (`[ NULL ]` when there is none, as `-only bundlename` shows). The
   test read only the old line, hence an empty name. It now reads the old line when present, else
   the leading quoted value. A wrong name (`Electron`) or a process that never registers still
   fails the 10-second poll.
4. **Skip with a reason outside a graphical login session.** The system registers applications
   with LaunchServices per graphical login session; from a shell with none (an `ssh` login, a
   `launchd` job) there is no name to read. `graphicalSession()` (`e2e-desktop/helpers/os.ts`) is
   true when `launchctl managername` prints `Aqua` and `lsappinfo front` prints an `ASN:`; the test
   calls `test.skip(!graphicalSession(), …)` with the reason "The system registers applications
   only in a graphical login session (launchctl managername is not Aqua, or lsappinfo reaches no
   application): there is no system name to read from this shell". The check depends on the
   session only, never on the app, so a product regression cannot become a skip. The non-graphical
   case was checked with a fake `launchctl` only (no such shell was available). The Dock label is
   not touched (change `dock-name`, #168).
5. **Commits.** All the fixes are test-only `test(e2e-desktop):` commits. As the owner decided, a
   fix to a flaky test needs no real `Red:` line: each carries `Red: n/a (…)` with the failure seen
   before the fix and its command, which `tdd-check.sh` lists for review.

## Consequences

- The desktop gate reads green in a graphical session, with the system-name test run; in a session
  without one it reports that test as skipped, with its reason.
- The scenario "macOS: the system names the development launch TimeToUnfix" of `desktop-shell`
  now says that the check is made in a graphical login session, whatever the format of the system
  tool; the behavior of the product is unchanged.
