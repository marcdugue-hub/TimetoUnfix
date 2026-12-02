# 0099 - Version 1.0, a public repository and a test-only release

**Status**: Accepted (owner, 2026-12-02). Amends 0004 and 0027.

## Context

The batch of 2026-11-22 completed the agent block; the owner asked to call the result version 1.0, to package it for the three systems for people who want to try it, and to make the repository public. Decisions 0004 and 0027 kept the repository private until the status of the unFIX material (`unfix/`, the official images, the official cards) was checked again, because going public exposes the files and the whole history.

## Decision

- The repository goes public **as it is, with its whole history** (owner's choice, among: as it is; the official images removed from the history by a rewrite; staying private). No secret was found in the history (a pattern search over every commit; the only password is the placeholder of `ops/telemetry/.env.example`), and the personal folders (`_Marc/`, `export_miro/`) were never committed.
- The unFIX material stays under CC BY-NC-SA, credited to unFIX / M3K, separate from the code license (`MIT OR Apache-2.0`): the README says so in its License section; `assets/README.md` and `THIRD_PARTY_NOTICES` keep the card notice, and the app keeps the banner under every card. The residual risk the owner accepts: the pictograms printed on the cards appear to come from the Microsoft Office icon library (0027).
- The open-license placeholder pictograms (Lucide ISC, Tabler MIT) stay; 0004 wished in-house drawings before the first public release, which the licenses do not require.
- Version 1.0.0 is published **for testing only**, with a disclaimer of warranty and a limitation of liability in English and in French at the top of the README and in the release notes. It repeats the clauses of the code licenses (Apache-2.0 sections 7 and 8, the MIT warranty paragraph) and names the risks of this application (data loss, agents driving the app).
- The packaged smoke tests of the three systems must pass before the tag `v1.0.0`.

## Consequences

- A public repository runs GitHub-hosted runners without billing, so the macOS and Windows packaging no longer weighs on the minutes of the account.
- The disclaimer is not legal advice: it cannot exclude a liability that the applicable law forbids to exclude (for example, under French law, gross negligence or wilful misconduct).
