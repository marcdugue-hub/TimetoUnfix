# 0002 - tldraw as the canvas engine

**Status**: Superseded by [0010](0010-drop-tldraw-own-board.md) (2026-10-19). Was: Accepted (2026-10-11); amended (2026-10-11), see "Amendment: containment and spike scope". The amendment's rules about Bases (non-overlap, membership, layering) remain product requirements.

## Context

Requirements: infinite canvas, several Bases on one canvas, custom shapes that overlap, rich-text post-its that resize and auto-fit text, connectors bound to shapes, images (JPG, PNG, SVG), reliable undo. Alternatives considered: React Flow + TipTap (MIT, but undo, images and export to be built), Excalidraw (no custom shapes, no rich text), Konva or custom (everything to build).

## Decision

Build on tldraw with a custom unFIX shape library. No further comparison.

## Consequences

- License: tldraw is source-available, not OSI open source. Non-commercial use needs a free "hobby" key (applied for, reviewed by tldraw) and shows a "made with tldraw" watermark. Each fork that redistributes the app needs its own key. See 0004.
- A short spike validates four risks on tldraw: containment and layers (non-clipping Base shape, parent-child, Base non-overlap), post-it (rich text, resize, auto-fit), undo grouping and Cmd+Z behavior, and rendering on Chromium and WebKit (the engine of Tauri on macOS and Linux).
- Containment model: membership (which Base a shape belongs to) is explicit by parent-child with re-parenting on drop; layers (z-order) follow shape type and are independent of membership; the Turf of a Value Stream Crew is derived geometrically and never stored.

## Amendment: containment and spike scope

Decided during the exploration of the spike (2026-10-11). The rule's provenance is a practice convention, see `unfix/17-regles-implicites.md` (B1 to B4).

- **Bases do not overlap by default.** The footprint of a Base is its ellipse plus the members that overhang it. A move, resize, paste or creation that would make two footprints touch stops at the last position without contact. The whole moved selection stops together, as one rigid body, with no sliding along the edge.
- **Layering is therefore local to one Base.** Z-order follows shape type inside a Base; no cross-Base layering is needed, which removes the main tension with tldraw's sibling-ordered z-index.
- **The rule can be disabled per document** from a document settings menu. The setting is stored in the document file. It is not part of the undo history (to confirm in the spec).
- **Membership when the rule is disabled.** Parent-child stays explicit and stored. The parent is chosen at drop time, not continuously: the Base holding the most avatars, then the Base covering most of the shape's surface. Re-enabling the rule moves nothing: it applies to later gestures only. This choice is to be tested on the prototype.
- **A Base that belongs to another Base** is a small ring marker (house inside, name below) in the parent; the detail is a separate Base. The marker is a later shape change, not part of the spike.
- **If a spike risk fails, stop and discuss.** There is no automatic fallback; the response depends on why the risk failed.
- **Spike output**: a findings decision record (0008) with a go / no-go per risk, and the reusable test harness (Vite and Playwright). Spike shape code is thrown away.
