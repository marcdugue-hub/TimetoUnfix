## Why

An operator of an online server wants its own look on the online screens (colours, fonts, logo) without forking the app and without a personal brand in this repository (issue #307, epic #316; owner's decision of 2026-12-10: a full theme per server, the public repository keeps its neutral default). Change `design-tokens` (decision 0132) made the screens outside the board read 75 public `--ttufx-` tokens; this change lets a server supply their values, its fonts and a logo.

## What Changes

- **Configuration**: an optional `theme_dir` in `board-server.toml` (a directory, inside the data volume in production), and two caps with defaults, `max_theme_file_bytes` (1 MiB) and `max_theme_bytes` (5 MiB). Absent: the neutral default, nothing served. The configuration is refused when `theme_dir` is the data directory or holds it.
- **Theme files**: `board-server` serves the top-level files of `theme_dir` at `/theme/<file>`, `GET` and `HEAD` only, on an allowlist of extensions and content types (`.css`, `.json`, `.woff2`, `.svg`, `.png`, `.webp`, `.ico`), with `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff` and a restrictive `Content-Security-Policy` of their own (the image policy: no script, sandbox), within the caps; no directory listing, no sub-directory, no hidden file, no symbolic link, no path traversal: every other address under `/theme/` answers 404, never `index.html`.
- **Theme description**: a new route `GET /theme` answers what the page needs: whether a stylesheet exists, and the logo (file, alt text, optional https link) read and checked from `theme.json`. A broken `theme.json` drops the logo only; a `theme.css` that names `--ttufx-font-base` is refused (the board font stays the product's, decision 0132).
- **Page**: in the online mode (documents page, privacy page, a board of the server), the page asks `GET /theme` through a new module `src/app/collab/theme.ts` (the only module that names `/theme`), links `/theme/theme.css` after its own stylesheets when a stylesheet exists, and shows the logo (alt text, link in a new tab) on the sign-in screen, in the documents page header and on the privacy page. A missing, refused or unreachable theme, or a logo that fails to load, leaves the neutral default and a working page. The page's content security policy is not loosened.
- **Docs**: a placeholder theme in `deploy/theme/` (no brand), `theme_dir` and the caps documented in `crates/board-server/board-server.example.toml` and `deploy/board-server.toml`, a README section in "Deploying the online server", decision 0135.

## Capabilities

### New Capabilities

- `server-theme`: the theme of an online server: its configuration and caps, the serving of its files, the description route, the page that wears it and shows its logo, and the deployment example.

### Modified Capabilities

(none; the token contract of `screen-theme` is unchanged: a theme overrides its public tokens and never `--ttufx-font-base`)

## Impact

- Server: `crates/board-server/src/config.rs` (three fields, a check), a new `crates/board-server/src/theme.rs`, routes in `lib.rs`, `board-server.example.toml`; tests `crates/board-server/tests/theme.rs`, `config.rs`, `deploy.rs`.
- Page: new `src/app/collab/theme.ts`, a logo component in `src/app/theme/`, `src/app/main.tsx`, `SignInScreen.tsx`, `DocumentsPage.tsx`, `PrivacyPage.tsx`, `BoardPage.tsx` (passes the logo to its sign-in screen), `src/app/theme/screens.css` (logo rules), `src/layering.test.ts`; tests Vitest `src/app/collab/theme.test.ts`, Playwright `e2e/server-theme.spec.ts`.
- Deployment: `deploy/theme/`, `deploy/board-server.toml`, README.
- No change to the board, the core, the document, the history, the HostAdapter, the desktop app or the page's CSP. No user gesture is added: no undo/redo impact.
