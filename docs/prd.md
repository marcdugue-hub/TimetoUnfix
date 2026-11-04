# Product Requirements (v0, lean)

Working name: TimetoUnfix. Written from the initial discovery session (2026-10-11).
Anything marked **TBD** is not decided. Behavior at scenario level belongs in OpenSpec specs, not here.

## 1. Goal

Make it easy to build unFIX organization diagrams ("schémas unFIX") in a desktop application that behaves like draw.io, but is specialized for unFIX: its symbols, its nesting and its overlapping layers (Base, Turfs, Crews, Forums).

## 2. Users

- Individual practitioners (coaches, consultants, organization designers) who produce diagrams for workshops and slides. Primary user: the project owner.
- **TBD**: validate this persona list and rank their needs.

## 3. Product shape

- A free-form, infinite canvas editor, not a semantic editor with automatic layout.
- An unFIX symbol library whose shapes are typed (Base, Turf, Crews, Forums, people) and follow the official visual norm (see `unfix/02-lire-le-schema.md`).
- Local-first desktop application for Mac, Linux and Windows. No account, no cloud, no real-time collaboration.
- Free, open source, non-commercial.

## 4. v1 scope

In:

- Infinite canvas; several Bases on the same canvas.
- unFIX shapes at Base level: Base, Turf, the 7 Crew types, the 10 Forum types, people, Captain and Chair markers, and the Base marker (small ring with a house and the name below, for a Base that belongs to another Base; see `unfix/17-regles-implicites.md`, B4). The marker is not clickable in v1.
- Overlapping layers and containment: moving or resizing a Base carries its members; default layering by shape type, adjustable by hand.
- Bases do not overlap by default: a move, resize, paste or creation stops at contact, and the whole moved selection stops together. The footprint of a Base includes its members that overhang it (`unfix/17-regles-implicites.md`, B1 and B2).
- A document settings menu. Its options disable the Base non-overlap rule, the member resize rule (a resized Crew or Forum stops at another Base) and the member scaling rule (resizing a Base scales its members) for that document; the settings are saved in the file. Until the menu exists they are three switches in the toolbar. When disabled, a shape dropped on overlapping Bases joins the Base holding the most avatars, then the one covering most of its surface (to be tested on the prototype).
- Titles and formatted text.
- Images (JPG, PNG, SVG).
- Post-its: formatted text, resizable, text auto-fitted to the post-it size.
- Connectors between post-its (extension to other shapes **TBD**).
- Reliable undo/redo (Cmd+Z on Mac, Ctrl+Z elsewhere).
- Local document files (format **TBD**); document settings are saved in the file.
- Export of the whole drawing as SVG or PNG (change `export`, decision 0054). Export of a selection or a frame, and PDF, stay open (`docs/open-questions.md`).
- UI in French and English, French by default.

Out of v1:

- unFIX annotations (Investment Horizons, Lifecycle Stages, Teaming Options) and scaling levels (League, Crowd).
- Real-time collaboration, cloud storage, accounts.
- Automatic layout, warnings or hard constraints on unFIX rules: the user does what they want. The one default constraint is the non-overlap of Bases, which the user can disable per document.
- Clicking a Base marker to open its detailed Base (a later idea).
- A norm-conformance agent is a possible later idea, not planned.

## 5. Principles

- User freedom first: the editor never refuses or warns about a layout, with one exception: two Bases do not overlap by default, and the user can disable that rule per document.
- Fidelity to the unFIX visual norm, whose source of truth is `unfix/`.
- Undo/redo is a headline requirement and is verified by end-to-end tests.
- Every behavior is specified (OpenSpec) and covered by an end-to-end test.

## 6. Constraints

- Own board engine, no tldraw (decisions 0010 and 0011): a headless core in Rust compiled to WASM, a TypeScript page drawing SVG; desktop shell chosen later. See `docs/decisions/`.
- Code under the permissive dual license `MIT OR Apache-2.0` (decision 0004); unFIX-derived content stays CC BY-NC-SA.
- Pictograms are open-license placeholders until replaced by in-house drawings.

## 7. Success criteria

**TBD.** Candidate to validate: a practitioner rebuilds the reference diagram `unfix/images/modele-complet-base.png` from scratch in a time to be set, with no fight against the tool and with undo behaving as expected.

## 8. Known gaps

Personas and priorities, performance targets (diagram size), accessibility, document format, export formats, multi-page documents, how images are stored in a file, how a Base marker is linked to its detailed Base, whether changing a document setting is undoable. See `docs/open-questions.md`.

## 9. Sequencing

1. Two spikes, both done. The first, on tldraw (`tldraw-spike`, decision 0008), validated the behaviors; tldraw was then dropped because its license key is tied to a domain (0010). The second (`core-spike`, decision 0011) validated the Rust/WASM core with a TypeScript page. Output: findings records, the reusable test harness, and the spike code, kept as the seed of the product (0011).
2. Scaffold: done by the second spike (project setup, test harness, CI), then closed by a cleanup chore (license, removal of the measurement probe, documents brought up to date).
3. Foundations: done (change `foundations`, decision 0012): creating and deleting shapes with a palette, ids from the document that keep replays deterministic, an open shape model (Base, Crew bar and Turf as rows of a table), the `.ttufx` file with `HostAdapter`, Open and Save, French and English.
4. Rich post-it: change `rich-post-it` (done, decision 0013): the Post-it, formatted text stored as a string in the file, edit mode with a formatting toolbar and links, text fitted to the box, and a generic resize with eight handles.
5. The unFIX shapes: change `unfix-shapes-icon-toolbar` (done, decision 0014): the four Bases, the seven Crews and the ten Forums as rows of the table, with their pictogram and an editable label; Crews, Forums and the Turf resizable (the Base joins them in `base-resize`), with a resized member stopping at another Base under its own document setting; an icon toolbar and a side palette of tiles grouped by family.
6. Avatars: change `avatar-smileys` (done, decision 0015): a smiley on a disc from the Fluent Emoji set (125 faces), Member or Lead, a toolbar to change the face, the role and the name, and an optional plain name under the disc that is clickable.
7. Contents next: image import (JPEG, PNG, SVG) and free text and titles, then the rest of the people (photos, Captain and Chair markers, the Base marker) and the annotations, then the rest of the v1 scope, as separate changes.
8. The resizable Base: change `base-resize` (decision 0022): every Base of the four types is resizable through the generic mechanism (minimum 40 by 40, no circle lock, the house keeps its size and anchor); its members scale with the box from a gesture snapshot (avatars keep their size, members floored at their minimum); the Base non-overlap rule stops a resize at exact contact with the footprint computed after the scaling; the member scaling is a third document setting, on by default, with its own toolbar switch.
9. The Base toolbar: change `base-toolbar` (decision 0023), right after `base-resize`: a selected Base shows a small toolbar above it, with four icon buttons that change its type in place (same id, position, size, label, fill, parent, members and place in the paint order, one undo step) and six swatches that give it one of five greys or no fill (one undo step); the fill is an optional field of the shape, written only when set, drawn under the outline and under the members, and outside the hit area, so a document with no fill is written exactly as before.
