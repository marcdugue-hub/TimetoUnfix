# Open product questions

Seeds for `/openspec-explore`. Decisions already taken are in `docs/decisions/`; product intent in `docs/prd.md`.

## Candidate capabilities (starting split, to refine)

| Capability | Notes |
|---|---|
| Workspace | Infinite canvas, pan and zoom, several Bases on one canvas |
| unFIX shapes | Base, Turf, 7 Crew types, 10 Forum types, people, Captain and Chair markers |
| Containment and layers | Membership by parent-child, default layering by type, manual override; Base non-overlap with footprint, stop at contact, rigid selection (decided, see 0002) |
| Document settings | Menu of document-level options; first option is the Base non-overlap switch, stored in the file |
| Base marker | Small ring with house and name for a Base inside a Base; detail lives in a separate Base |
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
- Document settings: is changing a setting part of the undo history (default: no)? In-app menu or native shell menu (the latter goes through the `HostAdapter`)?
- Base marker: linked to its detailed Base by identity or only by name? Does its outline carry the Base type? Navigation by click (later idea).
- Base non-overlap: is exact contact without overlap tolerated? What does a stopped gesture look like (no message planned)?
- Criteria for the parent Base when the rule is disabled (most avatars, then most surface): to test on the prototype.
- Performance target: expected number of shapes per canvas.
- Accessibility level.
- Success criteria and the time budget for the reference diagram.
- Code license (MIT or Apache-2.0) and when to make the repository public.
