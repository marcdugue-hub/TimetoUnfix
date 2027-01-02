# Documents and output

A document owns ordered pages, settings, properties, shared assets and a slide sequence.
Switch pages without losing the remembered view. A template inserts a page as one undoable
change. Distinguish the shared catalogue from an owner's personal templates.

The portable .ttufx archive carries a manifest, document.json, README and referenced assets.
Opening validates the archive before handing over the new document. A failed operation
must leave the current work accessible. Reopen older files using compatible defaults.
Use the two [legacy examples](../../crates/board-file/tests/fixtures/) and
[recorded sessions](../../crates/board-core/tests/fixtures/) for compatibility checks.

Export starts with the displayed page. Exporting all pages produces separately named files.
SVG carries the necessary resources. PNG rasterizes the same drawing at the chosen scale.
Reject oversized raster output before writing a partial set. Preserve export choices and
omit editing controls. Presentation PDF follows the slide sequence. Export creates no
history step and does not replace the editable document.
