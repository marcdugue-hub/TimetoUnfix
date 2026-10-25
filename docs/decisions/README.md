# Decisions

Short architecture decision records. Not loaded by default: read the one you need.

| # | Decision | Status |
|---|---|---|
| [0001](0001-stack-and-deferred-shell.md) | Web UI in TypeScript; desktop shell chosen after the spike | Accepted |
| [0002](0002-canvas-engine-tldraw.md) | tldraw as the canvas engine | Superseded by 0010 |
| [0003](0003-testing-strategy.md) | Test levels, Playwright, TDD rules | Accepted |
| [0004](0004-licensing-and-assets.md) | Licenses and visual assets | Accepted |
| [0005](0005-context-architecture.md) | How agent context is organized | Accepted |
| [0006](0006-telemetry.md) | Development telemetry with OpenObserve | Accepted |
| [0007](0007-git-workflow.md) | Git workflow | Accepted |
| [0008](0008-tldraw-spike-findings.md) | tldraw spike: verdict per risk, workarounds, measures | Superseded by 0010 |
| [0009](0009-ci-github-actions.md) | CI on GitHub Actions: Linux on pull requests, workflows with path filters, no branch protection, packaging workflows on tags and by hand | Accepted, amended 2026-10-22 |
| [0010](0010-drop-tldraw-own-board.md) | Drop tldraw (license tied to a domain), build our own board; Rust/WASM core | Accepted |
| [0011](0011-core-spike-findings.md) | Core spike: verdict per risk for the Rust/WASM core, measures, carried risks | Accepted |
| [0012](0012-file-format-and-layering.md) | The `.ttufx` file (ZIP), strict layers enforced by crates, open shape kinds, ids and history, measures | Accepted |
| [0013](0013-rich-text-and-edit-mode.md) | Rich text as a Markdown-inspired string owned by the core, edit mode, text measures as data, fit in the view, TipTap overlay, generic resize, measures | Accepted |
| [0014](0014-unfix-shapes-and-icon-toolbar.md) | The 23 unFIX kinds as rows, pictograms and labels as data, member resize clamp with its own setting, icon toolbar and side palette | Accepted pending review of the chosen values |
| [0015](0015-avatars.md) | Avatars: a smiley on a disc as a table row, face and role as data, four inputs, a plain one-line name that is clickable over its measured extent (`TextExtent`), toolbar and grid of 125 faces | Accepted pending review of the chosen values and the French face names |
| [0016](0016-selection-and-clipboard.md) | Selection by rectangle and lasso (one region test), duplicate and paste as one insertion of copies, the system clipboard as a marked text with local ids, Save and Open shortcuts, Open in a new window with a hand-over by message and a blocked-window fallback | Accepted pending review of the chosen values and the real checks on a Mac |
| [0017](0017-electron-shell-findings.md) | The desktop shell is Electron (pinned, built with tsc alone); the web build is a test and dev bench, Safari unsupported; verdict per risk (menu and clipboard events, accelerators and undo/redo, `app://` and CSP, isolation, `_electron` smoke, test hook, Linux CI), carried risks, owner checks on a Mac | Accepted pending the owner's checks on a Mac |
| [0018](0018-desktop-host-and-file-in-place.md) | The desktop host: Save and Save As in place with an opaque reference (the page never sees a path), atomic write, real windows pulled by the new page, every IPC call checked, locale and menu language from the host, layering rules, dev command | Accepted pending the owner's checks on a Mac |
| [0019](0019-desktop-packaging.md) | Desktop packaging: electron-builder (dmg, NSIS, AppImage, deb), unsigned builds with an ad-hoc signed macOS app, built once on Linux, notices in every package, packaged smoke, workflows on tags and by hand, draft releases with checksums, macOS lifecycle kept | Accepted pending the owner's checks on a Mac, Windows and Linux |
| [0020](0020-zoom-controls.md) | Zoom controls: a fixed cluster at the bottom right, ten-point steps and a four-level menu, two recorded camera inputs (`zoomTo`, `setCamera`), zooming never an undo step | Accepted pending the owner's review of the values |
| [0021](0021-starter-board.md) | The starting board: one Fully Integrated Base from the table of definitions, framed once at start in the board area (100 % or reduced with a 32-pixel margin) through the recorded `setCamera` input, initial state and never an undo step, the test hook keeps its empty start with a `starter=1` opt-in | Accepted pending the owner's review of the values |
| [0022](0022-base-resize.md) | The Base is resizable through its definition row (minimum 40 by 40, no circle lock); its members scale with the box from a snapshot (avatars keep their size, members floored at their minimum); the footprint clamp is computed after the scaling; a third document setting and switch for the member scaling, on by default; one gesture, one undo step; nothing shell-dependent | Accepted pending the owner's review of the values |
| [0023](0023-base-toolbar.md) | The Base toolbar on a selected Base: the fill as one optional shape field written only when set (no format bump), two inputs with one single-entry helper, two named groups (four type buttons that change the kind in place, six fill swatches), the avatar-toolbar pattern with a 12-pixel gap, the fill drawn under the outline and under the members, the house backing on the fill, the type change limited to the Base kinds, nothing shell-dependent | Accepted pending the owner's review of the values |
| [0024](0024-base-hit-shadows.md) | A Base hit anywhere inside its outline (read from the role, box excluded), Alt and Control forcing a rectangle or a lasso from anywhere (Control wins, handle and tool keep their behaviour), White as one more fill swatch, the soft shadow as a definition part drawn by one shared SVG filter on a `[data-part="surface"]`, and a `shadows` document setting on by default with no format bump | Accepted pending the owner's review of the values |
| [0025](0025-grid-snap.md) | A dot grid drawn by one screen-space pattern under every shape (20 document units, 1.2-pixel dots, hidden under 8 pixels of spacing) and a nearest-point magnet applied by move, resize and creation only, as two independent document settings off by default with no format bump; the non-overlap clamp and the minimum size win over the magnet | Accepted pending the owner's review of the values |
| [0026](0026-alignment-guides.md) | Alignment guides during a move and a resize: one document setting on by default, a pure core module with a 6-screen-pixel threshold, per-axis snapping to the six lines of the other boxes, size matching with dimension markers, the guide winning over the magnet per axis, the clamps and the minimum winning over the snap, one-pixel magenta lines in the camera group | Accepted pending the owner's review of the values |

Dates: all decided on 2026-10-11 during the initial discovery session and the spike that followed.
