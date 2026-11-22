# Proposal

## Why

The local gate of every change of the previous batch (#153), and `main` itself, reads red on the desktop suite (`npm run test:desktop`) because of two tests that do not test the product: two tests of `e2e-desktop/locale.spec.ts` fail at random (2 failures in 4 repeats on `main`, 2026-11-09), and `e2e-desktop/product-name.spec.ts` fails every time in the coordinator's shell. A gate that is always red hides real regressions, and every touchy change of the batch of 2026-11-22 depends on that gate (issue #178, owner decisions of 2026-11-22).

## What Changes

- **The language tests wait for the menu command.** A menu item chosen in the shell reaches the page through an asynchronous message (the typed command channel of `desktop-shell`). The tests "A missing file is reported in the language of the window" and "A file that cannot be opened is reported in the language of the window" read the document once, right after choosing the language, and can read it before the command has arrived (an agent saw `undefined` instead of `fr`). They will wait on the observable state instead (`expect.poll` on the language of the document). Every other desktop test that reads a state right after a menu command without waiting on that command's effect gets the same fix (audit in design D2). No product line changes, unless the investigation of the apply step shows a real product race (design D1).
- **The system-name test reads the name the system reports, and says when it cannot.** The investigation of this proposal (design D3) found that, in the agent shell, `lsappinfo` does see the running development launch and names it `TimeToUnfix`, but on macOS 27.2 `lsappinfo info -only name` no longer prints the `"LSDisplayName"="…"` line the test parses: the test reads an empty name although the product is right. The test will read the name in both output formats, and it will skip, with an explicit reason, in a session where the system registers no application (no graphical login session), instead of failing there or passing silently. In a graphical session it still runs and checks the name.
- No new behavior of the product. The Dock label is not touched (it belongs to the next change, `dock-name`, #168).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-shell`: modified "The application is called TimeToUnfix", only the text of its scenario "macOS: the system names the development launch TimeToUnfix": the check is made in a graphical login session, the only one in which the system registers an application and reports its name. The scenario keeps its name. The behavior of the product is unchanged.

## Impact

- Tests only: `e2e-desktop/locale.spec.ts`, `e2e-desktop/export.spec.ts` (one test with the same race), `e2e-desktop/product-name.spec.ts`, and possibly a small helper in `e2e-desktop/helpers/` (`os.ts`) for reading the system name and detecting the session.
- No change to `crates/`, `src/`, `electron/`, the `HostAdapter`, the document format or the specs' behavior.
- Docs: a decision record `docs/decisions/0084-flaky-desktop-tests.md` and its row in `docs/decisions/README.md`.
- The desktop gate (`gate.sh --desktop`) reads green again in a graphical session, and reports the system-name test as skipped, with its reason, in a session without one.
