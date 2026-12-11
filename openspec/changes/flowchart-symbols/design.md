# Design

## Context

The shape table in `board-model` supplies geometry, editor capabilities and style defaults to `board-core` and the WASM gateway. The Shapes tiles already arm the drag-capable tool. The board scene renders SVG groups, and the export pipeline copies those groups and converts their label text for image export. See `proposal.md` for the workshop use case.

## Goals / Non-Goals

**Goals**

- Keep each symbol, its style and its label in a single shape record and the usual edit history.
- Use definition data for geometry, placement and text sizing. Reuse the free-shape tools across desktop and web.

**Non-Goals**

- Flowchart execution, semantic constraints, and additional connector behaviour are outside this change. See `unfix/02-lire-le-schema.md` for the source of the unFIX visual conventions.

## Decisions

1. **Represent each symbol as one free-shape definition.** Use the stable kinds `shapeStart` and `shapeSubprocess`, with localized names and palette pictograms. Carry the compound geometry in the definition and dispatch by primitive or capability in rendering, hit testing, drawing and resizing. The shape records already have everything needed to store their geometry, style and text. Separate shapes for the marks would make each gesture and clipboard action manage multiple records.
2. **Apply the existing fixed-ratio behaviour to Start.** Keep it square when drawn or resized, with or without Shift. Use the existing square drag convention of extending toward the pointer from the press corner using the larger dimension and snapping the press corner when the magnet is on. The inner diameter remains five eighths of the outer diameter. Apply fill only to that disc and stroke to the outer ring. Hit the painted disc and the outer rim using the normal outline tolerance. Keep the annulus open to click-through and region selection, including with No fill on. Share the geometry with selection, shadow and export.
3. **Use rectangular geometry and style controls for Subprocess.** Keep the rectangle's default radius and radius slider, including mixed selections. Apply stroke style to both inset lines as well as the outline. Their centers stay 5 document units inside the side edges and the lines meet the outer path, including when corners are rounded. Keep the ordinary rectangle's selection contour and its outline hit behaviour in No fill mode. Use the normal independent-axis resize with the rectangle's Shift behaviour.
4. **Reuse below-box placement for Start and inside placement for Subprocess.** Start uses the same centred field, gap and box positioning as the avatar. It keeps free-shape label editing and size controls. Its placement needs no vertical alignment control. Subprocess uses the existing rectangle's area, default middle alignment and text editing. Both definitions name the existing Free shapes family. Apply the established precedence of per-label override, document family size and automatic size.
5. **Use the existing rendering and host paths.** The SVG figure, label, selection contour and shadow need a consistent definition of each symbol. Page SVG and image exports reuse the scene and its export bounds, including the label below Start. Shell-dependent operations still go through `HostAdapter`: desktop file dialogs and byte I/O, clipboard paths and export save destinations. The web implementations use their existing browser paths. The file codec and clipboard decoder already accept kinds through the definition table.

## Risks / Trade-offs

- A default fill inferred as white would overwrite Start's appearance when restoring fill or displaying the style bar. Read the default from the definition at both entry points.
- New descendants in a compound SVG body can affect shadows, export bounds and selection outlines. Cover the resulting SVG and PNG, including Start's gap and the label below the symbol.
- Table inventory assertions and shipped kind listings may enumerate the original four tools. Update affected expectations under the corresponding Red steps while retaining their checks.

## Migration Plan

Existing files open through the current codec and keep their stored values. Files containing the new kinds require a build that knows those definitions. The file format version stays the same.
