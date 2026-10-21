# 0001 - Web UI in TypeScript; desktop shell deferred

**Status**: Accepted (2026-10-11); amended (2026-10-21), the shell is decided: see "Amendment: the shell is Electron"

## Context

The product is a rich editor (infinite canvas, rich-text post-its with auto-fit, connectors, images, fine undo). Rust-native GUI toolkits (egui, Slint, iced) have no mature rich-text editing, so the editor itself would have to be built. Rust was dropped as a goal; it is a means, not an objective.

## Decision

- The UI is a pure web application: React + Vite + TypeScript `strict`.
- Tooling: npm, Biome (lint and format), Vitest (logic), Playwright (UI).
- The UI reaches the host only through a small `HostAdapter` interface (open, save, export, menus).
- The desktop shell (Electron or Tauri) is chosen **after the first spike**, on weight, Linux rendering and packaging, not on the test tool.

## Consequences

- Playwright runs on the web build whatever the shell. A smoke test on the packaged app uses the shell's own tool (Playwright for Electron, WebdriverIO for Tauri, officially supported on the three OSes).
- Rust only returns if a justified need appears (Tauri host, export pipeline).

## Amendment: the shell is Electron (2026-10-21)

The owner chose Electron and gave up WebKit (one Chromium engine on the three systems). The line "the desktop shell is chosen after the first spike" is answered; the reasoning, the measured risks and the seed are in [0017](0017-electron-shell-findings.md). The rest of this decision stands: the UI is a web page that reaches its host only through `HostAdapter`. The web build stays as a test and development bench, not a deliverable; Safari is not supported. The sentence "WebdriverIO for Tauri" no longer applies: the packaged smoke uses Playwright's `_electron` (0003 amendment).
