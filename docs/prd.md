# TimeToUnfix product requirements

A practitioner should be able to draw a Base-level organization diagram, refine it with
a group and use it in workshop slides. Keep the canvas free-form and the symbol library
recognizable. Users decide what an arrangement means. The product is free, open source
and non-commercial. Code is dual licensed MIT OR Apache-2.0. See [asset terms](../assets/README.md).

The desktop application works with local files on macOS, Linux and Windows. The browser
application adds facilitated workshops for owners, guest editors and readers. Both use
the same Rust engine, TypeScript interface and portable .ttufx format. Keep rendering,
text measurement, thumbnails and export on the client. The server validates access,
orders changes and stores shared work.

## What users can do

1. Start a diagram with the [library](product/library.md), then combine symbols with
   [text, images and connectors](product/content.md).
2. [Arrange and revise](product/editor.md) the drawing. A completed editing gesture can
   be undone in one step without reverting another participant's contribution.
3. [Organize pages and export](product/documents.md), reopen a local file or
   [automate an edit](product/desktop.md).
4. [Share selected pages](product/collaboration.md), run a [workshop](product/workshops.md)
   and present a sequence of frames.

The chapters describe delivered behavior. See the [glossary](product/glossary.md),
[capability map](product/capabilities.md) and [open questions](open-questions.md).
A useful acceptance exercise is to recreate the [reference diagram](../docs/business_needs/unfix/images/modele-complet-base.png),
reopen it and present it. A time target and representative diagram size remain open.
