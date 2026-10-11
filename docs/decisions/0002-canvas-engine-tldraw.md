# 0002 - tldraw as the canvas engine

**Status**: Accepted (2026-10-11)

## Context

Requirements: infinite canvas, several Bases on one canvas, custom shapes that overlap, rich-text post-its that resize and auto-fit text, connectors bound to shapes, images (JPG, PNG, SVG), reliable undo. Alternatives considered: React Flow + TipTap (MIT, but undo, images and export to be built), Excalidraw (no custom shapes, no rich text), Konva or custom (everything to build).

## Decision

Build on tldraw with a custom unFIX shape library. No further comparison.

## Consequences

- License: tldraw is source-available, not OSI open source. Non-commercial use needs a free "hobby" key (applied for, reviewed by tldraw) and shows a "made with tldraw" watermark. Each fork that redistributes the app needs its own key. See 0004.
- A short spike validates three risks on tldraw: containment and layers (non-clipping Base shape, parent-child), post-it (rich text, resize, auto-fit), undo grouping and Cmd+Z behavior.
- Containment model: membership (which Base a shape belongs to) is explicit by parent-child with re-parenting on drop; layers (z-order) follow shape type and are independent of membership; the Turf of a Value Stream Crew is derived geometrically and never stored.
