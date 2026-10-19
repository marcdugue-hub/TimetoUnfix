# Findings draft (working notes for `docs/decisions/0008`)

Engine: tldraw 5.5.2 (pinned), React 19.3.0, Vite 8.3.4, Playwright 1.64.0.

## R1. Containment and layers

Status: scenarios pass on `chromium` and `webkit` (19 of 19). Checkpoint 3.15: the owner validated operation-level interpolation as the clamp mechanism (2026-10-11).

| Behavior | How it is obtained | Engine hook | Passes without code? |
|---|---|---|---|
| Membership by drop, re-parenting at the pointer | Base extends `BaseFrameLikeShapeUtil`; drop target is the Base under the pointer (`hitInside`) | built-in drag and drop manager | yes, 4 of 4 (mutation checked: refusing children fails them) |
| Members follow Base resize, keep size | `canResizeChildren` true; the member `onResize` returns nothing when its parent is in the selection, so the engine repositions it by its scaled center | `ShapeUtil.onResize` | yes for the position, custom for the size rule |
| Not clipped, selectable outside the outline | `getClipPath` undefined, `shouldClipChild` false | `ShapeUtil` | yes (mutation checked) |
| Default layering by type | rank at creation and at re-parenting only, via `getIndexBetween` | store side effects (after create, after change of `parentId`) | no: custom, 2 of 3 scenarios discriminate |
| Manual layer override | none needed: rank is not re-applied | arrange commands | passes without code |
| Non-overlap | see below | store side effects | no: custom |

Weak test found and fixed: `Re-parented shape is layered by type in its new Base` passed without the layering code, because the engine drops a re-parented shape on top. A post-it (rank above Crew) now sits in the target Base, which makes it fail without the code (mutation checked).

### Non-overlap: which mechanism

The design lists two candidates: (1) override the select tool translating and resizing states, (2) atomic revert in a store side effect. A third was built and is what the tests run against:

**Operation-level interpolation.** An operation-complete store handler collects, per atomic store operation, the before state of every changed shape. If the result overlaps, it bisects the interpolation between the before and after states (positions, rotation, size) with one fraction for everything changed, and writes the interpolated state back inside the same operation.

- Exact contact (within 0.25 micro-pixel), not one frame short. Rigid by construction.
- One mechanism for move, resize, member resize, paste and creation. No override of the select tool.
- Same undo step: the correction happens in the operation of the gesture, which stays under the gesture's history mark.
- Costs and limits found:
  - The engine does not expose "history is replaying" publicly, so `undo`, `redo`, `bail`, `bailToMark` are wrapped to keep corrections out of a replay.
  - The behavior is path dependent: each pointer move is clamped against the previous accepted state, so there is no sliding along the edge, as specified, and the shape follows the pointer again as soon as it retreats.
  - A shape dragged out of Base A toward Base B stops where A's footprint touches B, until it is re-parented to B at drop (or by the drag timer). With instantaneous mouse input the re-parenting happens at drop only, so the member ends at the contact position and not under the pointer.
  - Seeding and imports must go through a bypass (`withoutNonOverlap`), otherwise overlapping fixtures are moved.
  - Rotation is interpolated but not specified: no scenario covers rotating a Base.
  - Keyboard nudge is covered by the same mechanism (any store operation) but has no scenario yet.

Why not option 1 here: translating exposes a protected `updateShapes` hook, but resizing keeps its snapshot, its update method and its change tracker private, so a clamp would need private member access or a wrapper around pointer events. Option 1 would also leave paste and nudge uncovered.

## Measured facts to keep

- The engine page bounds of an ellipse come from its polygon vertices, so they can be up to about 0.8 px smaller than the true ellipse. Tests build Base footprints from position and size, not from page bounds.
- The Base hollow ellipse is hit-tested inside only for drops, never for selection: clicking inside a Base selects nothing, as intended.
- Selecting a shape then dragging at one of its handles resizes: tests must grab a Base away from its handles.

## Open points to carry to `docs/open-questions.md`

- Contact tolerance: the clamp stops 0.25 micro-pixel short of contact.
- Member dragged from a Base through another Base: sticks at contact until re-parented.
- Member growth overlapping a neighbor Base when its own Base is not moving: clamped (scenario `Growing a member stops at contact`).

## R2. Post-it

Status: 9 of 9 scenarios pass on `chromium` and `webkit`, 8 repeats each with no failure (144 runs).

- Shape: custom `ShapeUtil` with `w`, `h`, `richText`; text drawn and edited with the engine's own `RichTextLabel` (TipTap). Bold and italic work with keyboard shortcuts and the engine's contextual toolbar. No custom editor needed.
- Auto-fit: derived, never stored. Bisection on whole pixels with `editor.textMeasure.measureHtml` (the engine's hidden measuring element), computed in render with `useMemo`, so there is no second pass and no flicker. The size is exposed as `data-fontsize`.
- Constants: `MIN_FONT_SIZE` 8, `MAX_FONT_SIZE` 72 (px), padding 12, line height 1.3, minimum box 60 x 60.
- Cost: a post-it with 400 words renders and fits in under one frame pair on both engines (23 to 42 ms including two animation frames of the probe itself).
- Below the minimum: the text is clipped (`overflow: hidden`); a 400 word text in 200 x 200 is rendered at 8 px, 940 px tall, and clipped. Not specified: clip, scroll or grow the note is an open question for the owner.
- Mutation checked: with the font range collapsed to a constant, the four `Text fits the post-it` scenarios fail.

### Facts about the engine's rich text editor (these cost test time, they matter for the real shapes)

- Keys sent back to back are partly dropped or applied out of order: 16 `ArrowLeft` sent without pause left the caret off by up to 3 characters (about 1 run in 4 on the built-in note too, measured). One animation frame between presses removed it.
- Typing within about 100 ms of entering edit mode can be overwritten: on double-click the engine selects all text from a start-up timer, after the first typed characters. Measured: the post-it lost its first character in 2 runs of 16; the built-in note in 0 of 16. Tests wait for the editor to be created and the timer to pass.
- On macOS, `Home` and `End` scroll instead of moving the caret, so tests use `Meta+ArrowDown` there.
- `Cmd+A` then typing replaces the whole text in one step.
- Clicking a toolbar-less shape: the post-it tool is a custom tool state (click to create, then `startEditingShapeWithRichText`) with a toolbar entry through `components.Toolbar` and `overrides.tools`.
- Moving focus to a real `<input>` in a menu makes the canvas shortcuts ignore the next key press: the settings option is a `button role="switch"`, so undo works right after toggling.
- Selecting then clicking on empty canvas is itself an undo step in the engine (deselect). Not a defect; tests of undo do not click the canvas in between.

## R3. Undo and redo

Status: 15 of 15 scenarios pass on `chromium` and `webkit` (5 repeats each, 150 runs, no failure). Two engine behaviors needed an override, neither changes a scenario's wording (checkpoint 6.7 condition not met), both are product semantics the owner should confirm.

| Scenario group | Result | How |
|---|---|---|
| One gesture is one step (move, resize, create, delete, multi-selection move, paste, layer command) | passes without code | the engine opens a history mark per gesture; corrections made by the spike side effects run inside the same operation |
| Drop onto another Base, stopped move | passes with the spike code | re-parenting and the contact clamp stay in the gesture's mark |
| Redo with Cmd+Shift+Z or Ctrl+Shift+Z | passes without code | bound by the engine |
| Redo with Ctrl+Y | **needs an override** | the engine binds redo to `cmd+shift+z,ctrl+shift+z` only; `overrides.actions` adds `ctrl+y` |
| A new gesture clears redo | passes without code | |
| Undo inside text edit reverts typing only | passes without code | TipTap handles undo while editing |
| Undo after leaving edit mode reverts the edit session | passes without code | the whole edit session is one entry |
| Undo after the edit session reaches the previous gesture | **needs an override** | see below |

### Selection is an undo step in the engine

Measured sequence after "move a shape, double-click a post-it, type, leave edit mode": undo 1 reverts the text, undo 2 only restores the previous selection (nothing visible changes), undo 3 reverts the move. The scenario requires the move at undo 2.

Mechanism built: `editor.undo` and `editor.redo` are wrapped and keep stepping while the step they just replayed changed no document record (shape, page, asset, binding, document), detected with `store.extractingChanges`. A selection-only entry is therefore never a stop.

Consequences to confirm with the owner:

- Selection can no longer be restored by undo. This is the usual behavior of diagram editors, and the engine's default is the exception.
- The wrapper replays through the engine's own undo, so each skipped entry is still applied; a long run of selection-only entries is replayed in one call (bounded at 50).
- Same wrapper family as the replay tracking of R1: `undo`, `redo`, `bail`, `bailToMark` are patched on the instance.

### Mutation checks

- A stopping point on every shape change makes 11 of the 15 fail, so the passing tests can fail.
- Without the skipping wrapper `Undo after the edit session reaches the previous gesture` fails and nothing else.

## R4. WebKit and cross-engine run

Playwright 1.64.0, WebKit 27.2 (build 2370) against Chromium, on macOS 26 (Darwin 25.5). Whole suite: 54 tests per project, 108 runs, all pass; 5 to 8 repeat runs of the editing and undo suites with no failure.

Differences and accommodations:

- No scenario behaves differently on the two engines and no product code is engine specific.
- Same font sizes on both engines for the five probe texts (27, 14, 34, 64, 72 px) on this host. Both use the same system font here: on a Linux or Windows host the numbers will differ, which is why the tests assert invariants.
- Test-only accommodations, valid on both engines: pacing of key events, waiting for the rich text editor start-up (see R2), `Home` and `End` replaced on macOS, a wait between copy and paste.
- One unexplained run: WebKit failed 4 scenarios once, in a full parallel run right after dependency changes (the dev server was reoptimizing); the same scenarios passed in every one of the following runs (more than ten full runs). Not reproduced.
- Playwright's UA for Chromium is a Windows one while its `navigator.platform` follows the host, so tldraw sees Chromium as non-macOS. The Redo scenario for the platform therefore presses the host's own shortcut and the Ctrl+Y scenario emulates Linux explicitly.
- Limit that remains: Playwright's WebKit is not WKWebView (macOS shell) nor WebKitGTK (Linux shell). The packaged-app smoke test of decision 0003 stays the real answer for the shell choice.

## Baseline measure (information only)

Scene: 10 Bases and 200 shapes (19 members each), dragging one Base with its members.

| Situation | Chromium | WebKit |
|---|---|---|
| Frame interval, rule off (mean, max) | 16.8 ms, 33 ms | 16.7 ms, 31 ms |
| Frame interval, rule on, free movement | 16.7 ms, 33 ms | 16.8 ms, 35 ms |
| Frame interval, rule on, clamp engaged | 16.8 ms, 33 ms | 16.7 ms, 29 ms |
| Synchronous cost of one move operation, rule off | 0.0 ms | 0.0 ms |
| ... rule on, free movement (mean, p95) | 0.5 ms, 0.8 ms | 0.5 ms, 1 ms |
| ... rule on, clamp engaged (mean, p95, max) | 7.2 ms, 15 ms, 18 ms | 5.4 ms, 11 ms, 20 ms |

The frame interval is bound by the display refresh. Engaged clamping reaches 18 to 20 ms in the worst operation, about one frame, with 64 samples and 40 bisection steps on polygons rebuilt at each step.

Finding while measuring: before a swept-box prefilter, a free move cost 14 to 21 ms per operation, because the tunnel guard sampled the whole request even far from any other Base. Pairs whose swept boxes cannot meet are now skipped, which brought it to 0.5 ms. The measure lives in `e2e/baseline-measure.spec.ts` and runs with `MEASURE=1`.
