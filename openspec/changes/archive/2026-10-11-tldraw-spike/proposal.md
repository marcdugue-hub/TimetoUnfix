# Proposal

## Why

Decision 0002 adopted tldraw as the canvas engine without comparison, on the strength of four risks that nobody has verified: containment and layers, the post-it, undo behavior, and rendering on WebKit. The desktop shell, the scaffold and every later change build on those answers. A failed risk found now costs a few days; found after the unFIX shapes exist, it costs the engine. The spike answers them with working code and end-to-end tests before anything else is built.

## What Changes

- Add a minimal web application (React, TypeScript `strict`, Vite, tldraw) with an end-to-end test harness (Playwright) that runs every test on a `chromium` project and a `webkit` project.
- Add throw-away placeholder shapes, just enough to exercise the risks: a non-clipping Base, and a few member shapes of different types (Forum, Turf, Crew bar) to observe layering and parent-child.
- Validate three behaviors through real gestures, each written as a spec scenario with a failing test first:
  - **Containment and layers**: parent-child membership, z-order by shape type inside a Base, and the default non-overlap of Bases (footprint, stop at contact, rigid selection).
  - **Post-it**: rich text, resize, text auto-fitted to the post-it size.
  - **Undo/redo**: one gesture is one undoable step, text editing versus canvas.
- Add a minimal in-app document settings menu with one option, the Base non-overlap switch, so the rule can be disabled and tested.
- Produce a findings record, `docs/decisions/0008`, with a go, go-with-workaround or no-go verdict per risk, and keep the harness. The spike shape code is discarded.
- A risk that fails stops the work: the findings are brought to a joint discussion, with no automatic fallback.

Not in this change: file open and save, export, internationalization, the desktop shell, the final unFIX shape library, connectors, images, and the avatar and surface criteria for choosing a parent when the non-overlap rule is disabled (tested on the prototype later).

## Capabilities

### New Capabilities

- `containment-and-layers`: membership by parent-child with re-parenting on drop, default layering by shape type inside a Base, and the non-overlap of Bases with its footprint and stop-at-contact behavior.
- `post-it`: formatted text, resize, text auto-fitted to the post-it size.
- `undo-redo`: one gesture is one undoable step, for canvas gestures and text editing, with redo shortcuts.
- `document-settings`: a document-level options menu whose first option switches the Base non-overlap rule on or off.

### Modified Capabilities

None: the project has no spec yet.

## Impact

- **New code and tooling**: `package.json`, Vite and Playwright configuration, a spike `src/` and `e2e/` tree. The commands are recorded in `AGENTS.md` when the harness exists.
- **Dependencies**: tldraw, React, Vite, Playwright (with the WebKit browser), Vitest, Biome. tldraw runs without a license key in local development; the hobby key (decision 0004) is needed only before any distribution.
- **Docs**: new `docs/decisions/0008`; `docs/decisions/README.md` index; possible updates to `docs/open-questions.md` from what the spike learns.
- **Inputs**: `unfix/17-regles-implicites.md` (B1, B2), `unfix/02-lire-le-schema.md` (L1 to L11, F1 to F4), decisions 0001 to 0003.
- **Follow-ups**: the `scaffold` change reuses the harness; the choice between Electron and Tauri uses the WebKit results.
