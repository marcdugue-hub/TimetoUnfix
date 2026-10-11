# Design

## Context

Greenfield: the repository has no code. Decisions 0001 (web UI, shell later), 0002 (tldraw, amended: footprint, non-overlap, spike scope) and 0003 (three test levels) apply. The motivation is in `proposal.md`; the behaviors are in `specs/`.

This is a spike. Its code is a means of answering four risks, so the design describes how to get reliable answers cheaply, not a final architecture. Two kinds of artifacts survive it: the harness (build, lint, Playwright projects, test helpers) and the findings record `docs/decisions/0008`. The spike shapes are deleted.

Shell-dependent parts and the HostAdapter (decision 0001): the spike builds no `HostAdapter`. It touches two shell-dependent concerns only:

- **Document persistence.** The spike uses the engine's browser-local persistence as a stand-in for open and save, so that "the document is reopened" is testable. Real open, save and export go through the `HostAdapter` in a later change.
- **Settings menu.** It is an in-app menu. A native menu entry for the same option would go through the `HostAdapter` later.

## Goals / Non-Goals

**Goals:**

- A verdict per risk (R1 containment and layers, R2 post-it, R3 undo, R4 WebKit) backed by passing or failing end-to-end tests, not opinion.
- A harness the scaffold change can adopt unchanged.
- The identification of the engine hooks needed for each behavior, with their cost, so the real implementation is estimated from facts.

**Non-Goals:**

- Final shapes, final visuals, or any code meant to be kept besides the harness.
- Choosing Electron or Tauri. R4 only produces a signal.
- Performance targets. A baseline measure is taken for information; it is not pass or fail.
- The avatar and surface criteria for choosing a parent when the rule is disabled (tested on the prototype, see decision 0002).

## Decisions

### D1. Layout and tooling

One package at the repository root: React, TypeScript `strict`, Vite, tldraw (version pinned exactly at the start of the spike), Biome, Vitest, Playwright. Spike shapes live in `src/spike/` only, so removal is one directory. The kept harness is the editor page in `src/app/`, `e2e/helpers`, and the configuration files.

Playwright has two projects, `chromium` and `webkit`, and every test runs on both. Firefox is not a target shell engine and is left out.

*Alternative considered*: a monorepo with a separate spike package. Rejected: overhead with no benefit at this size.

### D2. Test levels and naming

Pure geometry (footprints, overlap tests, clamping) is written as plain functions and tested first with Vitest, as the project rule asks. Every spec scenario is a Playwright test with real mouse and keyboard events.

Playwright joins `describe` and `test` titles with ` › `. A test is therefore `describe('<Requirement>')` containing `test('<Scenario>')`, which yields exactly `<Requirement> › <Scenario>`. One file per capability: `e2e/<capability>.spec.ts`.

Fixtures are seeded through a test-only read and write hook that exists only when the page is opened with an e2e flag. The behavior under test is always produced by gestures; the hook is for setup and for reading state (positions, parents, font size, layer order). Where a scenario's outcome is visual, the test also takes a screenshot assertion.

*Alternative considered*: reading state only from screenshots. Rejected: slow and brittle for geometric assertions such as "touching but not overlapping".

### D3. Shapes

Placeholder shapes, enough for the specs: Base (ellipse outline, no fill, accepts children, never clips them), Forum, Turf and Crew bar (rectangles), and Post-it. Colors and proportions follow `unfix/02-lire-le-schema.md` §2 only roughly: fidelity is not under test. A Base is selected by its outline and receives drops anywhere inside it.

### D4. Membership

Membership is the engine's parent-child relation. The drop target is the Base under the pointer position at release, as the engine does for its own frames. This keeps the target obvious to the user when a wide member overhangs. If several Bases are under the pointer (rule disabled), the topmost one wins in the spike.

*Alternative considered*: the shape center. Rejected: a long Crew bar dropped near an edge would join a Base the user did not point at.

### D5. Layering by type, with manual override

Z-order is the engine's fractional index among siblings, so layering is local to one parent, which matches the rule that Bases do not overlap.

The type rank comes from the order L in `unfix/02-lire-le-schema.md`. It is applied **at creation and at re-parenting only**: the shape is inserted at the slot for its rank among its new siblings. It is not re-applied continuously, so a manual arrange command is never undone by the system.

*Alternative considered*: computing the index continuously from the rank. Rejected: it makes manual override impossible.

### D6. Non-overlap

A pure function computes a Base footprint (the Base geometry plus the geometry of each member) and tests two footprints for overlap using the shapes' real geometry, so that rotated members count. A gesture is described by a transform (translation, or scale about an anchor) applied to the set of shapes it moves. The function `clamp(gesture, others)` returns the largest fraction of the requested transform that causes no overlap, found by bisection. This gives exact contact rather than "one frame short", and one result for the whole selection, which is the rigid-body rule.

Where to apply the clamp is the open technical question. Candidates, tried in this order:

1. **Gesture level**: override the translating and resizing behavior of the select tool, so the clamped transform is applied to all selected shapes at once.
2. **Atomic revert**: a store side effect that, at the end of an operation, restores every record changed in it when the result overlaps. Simpler, but stops one frame short of contact.
3. **Per-shape hooks**: rejected in advance, because they cannot make a selection rigid.

The same function serves move, resize, member resize, nudge by keyboard, paste, duplicate and creation (for paste, creation and duplicate, the new content is moved along its offset away from the overlap until none remains; the exact placement is not specified, see Open Questions).

The switch is read from the document at each gesture; nothing is cached.

### D7. Document settings

The setting is a field of the document record, not application state, so it travels with the document. It is written with history ignored, so it is not an undo step. The menu is a small React component outside the engine's own menu, with stable test ids, to limit coupling.

### D8. Post-it auto-fit

The post-it is a custom shape holding rich text. The engine's built-in rich text editing is the first choice; a plain text area is rejected because formatting is required.

The font size is **derived**, not stored: after each change of text or size, a hidden measuring element finds by bisection the largest size in `[min, max]` at which the text fits the width and height. Storing it would add history noise. `min` and `max` are tunable constants fixed by the spike. The computed size is exposed as a data attribute so tests can compare sizes.

Font metrics differ between Chromium and WebKit, so tests assert invariants (text fits, size decreases when shrinking, increases when enlarging), never exact sizes.

### D9. Undo

The engine's history is used as is. The spike verifies three things and records the findings:

- Records changed by the side effects of D5 and D6 join the user's gesture entry rather than creating a new one.
- While a rich text field is in edit mode, undo goes to the text editor's own history and not to the canvas.
- Leaving edit mode yields exactly one canvas entry for the whole session.

## Risks / Trade-offs

- **Playwright's WebKit is not the Tauri webview.** The WebKit build in Playwright differs from WKWebView on macOS and from WebKitGTK on Linux. → R4 is a signal that removes the obvious failures; the packaged-app smoke test of decision 0003 remains the real answer.
- **No gesture-level hook in the engine for D6.** → Fall back to atomic revert; the findings state the visible cost (stops short of contact) so the owner decides.
- **Engine API drift** (rich text, side effects, tools). → Pin the exact version; record it in 0008.
- **Auto-fit cost and flicker on large text.** → Measure on a long text; record in 0008.
- **Spike code lingers.** → It is confined to `src/spike/`, and a final task deletes it.
- **Assumption: resizing a Base moves members to keep their relative positions and does not scale them.** The PRD says only that resizing "carries" members. → Recorded here, to be confirmed by the owner with the spike running.

## Open Questions

- Tolerance of exact contact: is touching without overlap acceptable, and with what margin? (Already in `docs/open-questions.md`.)
- Behavior of the post-it when text cannot fit at the minimum font size (clip, scroll, or grow the note).
- Placement algorithm for a paste, duplicate or creation that would overlap, beyond the outcome required by the spec.
- A gesture on a Base that already overlaps another when the rule is re-enabled: blocked, or allowed while it does not worsen the overlap? No scenario covers it. The spike default is that a pair already overlapping at the start of a gesture does not constrain it, so the user can always move the Bases apart; the findings report how that feels.
