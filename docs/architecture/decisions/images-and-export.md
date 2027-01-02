# Images and export

Keep checked image bytes as shared assets. Sanitize imported SVG and strip metadata. Copy the scene in paint order for SVG output and rasterize it for PNG. Preserve rotations, shadows and embedded fonts. Exclude live pointers and editing controls.

## Alternatives and costs

A second renderer could run independently but would drift from the board. Reusing the scene requires explicit resource embedding and raster size limits.

Revisit if output must run without a rendering host or a supported asset cannot be embedded.

Source decisions 0052, 0054, 0062, 0071, 0086, 0087, 0090.
