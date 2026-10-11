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

Weak test noted: `Re-parented shape is layered by type in its new Base` passes without the layering code, because the engine drops a re-parented shape on top, and a Crew is the top rank among Forum, Turf and Crew. It becomes discriminating once a post-it (rank above Crew) is present in the target Base.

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
