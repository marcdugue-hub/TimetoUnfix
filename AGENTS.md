# TimeToUnfix

## Project

TimeToUnfix is a free, open-source, non-commercial editor for unFIX diagrams.
The desktop app works with local files. The browser app supports live workshops.
Both use one board engine. Keep the product name and capitalisation everywhere.
Start with the relevant product rules and tests. Load only the parts you need.
See [the engineering guide](docs/development/guide.md) for layers, commands and release checks.

## Collaboration

- Speak French with Marc. Write code, tests, public docs, commits and PRs in English.
- State the user outcome and the observable condition that will demonstrate it.
- Challenge a weak approach early. Explain options, costs and a recommendation.
- Keep small work small. A conversation and a focused test can be enough.
- There is no mandatory specification workflow or change dossier.
- Check current sources before trusting an old report. Flag discrepancies to Marc.

## Autonomy

Mode B is the default across Codex, Claude Code and OpenCode.
Own planning, implementation within agreed conventions, tests, review, Git, PRs and CI fixes.
Ask Marc before new technical decisions, product choices, scope changes or substantial risk.
Group decisions and keep independent work moving. Silence gives no approval.
Use mode C only on explicit request for a bounded objective. Own sequencing and coordination
within it, escalating blockers and choices outside the delegation. Return to B afterwards.
Only Marc can change the default or validate a phase.

Use one agent for routine work. Split a batch by independent outcomes and file ownership.
Give each delegate a scope, acceptance examples, verification commands and the boundaries below.
Require independent focused review for sensitive changes such as permissions, data, packaging
or cross-layer moves. Resolve findings and verify the combined result before integration.

## Development

- For each new or corrected behavior, start with one observable example at a public boundary.
- Name the test “Requirement › Scenario”. Keep existing scenario names stable.
- Run the test and observe the expected assertion failure or missing element.
  Syntax errors, compilation failures and broken setup do not count.
- Commit the test alone with a Red: line giving the command and observed failure.
- Only then write the minimum implementation. Rerun and commit it alone with a Green: line
  giving the command and result. Repeat for additional behavior.
- Refactor only on green. For behavior-preserving work, establish a passing baseline first.
  Add missing characterization in its own commit and rerun unchanged expectations afterwards.
  Never manufacture a failure. Keep moves separate from redesign.
- Diagnose regressions by reproducing the symptom and isolating its cause before fixing it.

## Architecture

- Keep model data, editor behavior and views separate. Enforce dependencies in tests.
- Rust owns the document, gestures, history and file codec. The page moves opaque bytes
  through HostAdapter and accesses the engine through BoardGateway.
- Keep the server independent of the editor. Network access belongs in the collaboration layer.
- One user gesture is one undoable step. Cover undo and redo in E2E for every gesture.
- Use the unfix-model skill and cite the read-only docs/business_needs/unfix/ reference. Never duplicate its content.
- Consult decisions in the checkout. Never retrieve older decisions through Git history
  without Marc's explicit approval. Report missing rationale and ask first.

## Quality

- Start with focused checks. Keep full regression while evaluating test selection.
- Preserve E2E, recorded replays and existing tests. Explain any replacement.
- Inspect UI screenshots and link them in the PR before merge.
- Report coverage scope and gaps separately from test counts. Record flakes and first failures.
- Check affected builds, licenses and shipped resources. Verify from a clean environment.
- Finish with evidence against acceptance examples, review findings, CI status and remaining risk.
- Per issue, record elapsed time, checks, retries and available native usage or cost metrics.
  Mark unavailable data as unknown. Do not retain prompts or enable project telemetry.

## Git

- Manage Git for Marc. Announce every branch creation and switch. Use change/<topic>.
- Use Conventional Commits and focused PRs. Never rewrite history or push directly to main.
- Merge only after green CI and required review. Verify the resulting revision.
- Never commit files over 20 MB. Keep large source material in ignored export_miro/ folders.

## Boundaries

- Keep _Marc/ private, ignored and at the root. Exclude it from recursive analysis,
  build contexts, packages and publications. Never force-add it or publish local information.
- Official unFIX images are documentation only except the licensed EN and FR cards in assets/cards/.
  Use open-licensed assets/pictos/ icons. Never use Microsoft Office icons.
- Every production server operation across all applications belongs to one operator agent.
  No direct access, even read-only. This includes SSH, logs, metrics, backups, diagnostics,
  configuration, data, restarts, deployment scripts and rollback. Repeat this in delegations.
- Only for a production need, consult the owner's local AGENTS.local.md in the original checkout.
  If unavailable, ask Marc. Keep all infrastructure and operator details private.
- For an authorized server release, tag main with server-vX.Y.Z and publish operator notes
  covering configuration, migrations, rollback safety, proxy/network changes and endpoints.
  Request deployment through the operator. Keep public deployment guidance generic.
