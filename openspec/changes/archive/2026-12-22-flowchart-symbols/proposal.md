# Proposal

## Why

Workshop participants can draw basic flowcharts with the Shapes palette, but a start point and a subprocess each require several manually aligned objects. Give each symbol a single tool so it can be placed, labelled, styled and moved as one element.

## What Changes

- Add Start and Subprocess after Triangle in the Shapes palette.
- Give Start a 64-unit outer circle, a concentric 40-unit black disc and an optional label centred below the circle. The annulus stays transparent and the fill control styles the inner disc.
- Give Subprocess a 160 by 100 rectangle, two upright lines inset by 5 document units and the rectangle's inside label and free-shape controls.
- Include both labels in the existing Free shapes text-size family while preserving individual size overrides.
- Exercise placement, resizing, selection, styling, SVG and image exports, clipboard, files and undo. Capture and review the palette and the canvas.

## Capabilities

### New Capabilities

### Modified Capabilities

- `shapes` — define the two symbols and their geometry, selection, styling, labels, export and clipboard behaviour.
- `shape-definitions` — declare the symbol geometry, label placement and inherited free-shape capabilities in their definitions.
- `icon-toolbar` — add two localized pictograms and tools to the Shapes group.
- `text-style` — include both labels in Free shapes and apply the existing size precedence.
- `undo-redo` — cover the new tools and their shared editing gestures.
- `document-file` — round-trip both kinds with their normal geometry, text and optional style fields.
- `shape-lifecycle`, `rotation`, `text-box`, `agent-commands`, `connectors`, `i18n` — extend the existing free-shape rules where they explicitly list the applicable kinds.

## Impact

The Rust shape table and geometry consumers, the WASM definition export, the TypeScript SVG scene and palette, localized names, and the existing label and export paths will be affected. Clipboard and file support use the existing shape fields. The file format version stays the same.
