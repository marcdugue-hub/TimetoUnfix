# Open product questions

Seeds for `/openspec-explore`. Decisions already taken are in `docs/decisions/`; product intent in `docs/prd.md`.

## Candidate capabilities (starting split, to refine)

| Capability | Notes |
|---|---|
| Workspace | Infinite canvas, pan and zoom, several Bases on one canvas |
| unFIX shapes | Base, Turf, 7 Crew types, 10 Forum types, people, Captain and Chair markers |
| Containment and layers | Membership by parent-child, default layering by type, manual override |
| Text and titles | Formatted text blocks and titles |
| Post-it | Formatted text, resize, auto-fit text |
| Images | JPG, PNG, SVG import |
| Connectors | Between post-its first; other shapes TBD |
| Undo/redo | One gesture, one step; text edit versus canvas |
| Document | Open, save, autosave, recent files |
| Export | Formats, granularity (selection, frame, whole canvas) |
| Internationalization | fr and en UI, unFIX terms untranslated |
| Desktop shell | Electron or Tauri, packaging, menus, native dialogs |

## To decide in exploration

- Document format: JSON snapshot of the tldraw store versus a zip bundle with assets; file extension; versioning and migration.
- Images in files: embedded or referenced.
- Export: SVG and PNG scope, PDF, selection or whole canvas.
- Multi-page documents: in or out of v1.
- Connectors: only between post-its, or between any shapes.
- How Captain and Chair markers are represented and attached to Crews and Forums.
- Performance target: expected number of shapes per canvas.
- Accessibility level.
- Success criteria and the time budget for the reference diagram.
- Code license (MIT or Apache-2.0) and when to make the repository public.
