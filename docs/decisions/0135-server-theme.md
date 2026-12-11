# 0135 - A theme per online server

**Status**: Proposed (coordinator's decisions of issue #307, 2026-12-10; change `server-theme`). Second change of epic #316; builds on the token contract of 0132 and the asset serving of 0133.

## Context

The owner wants each online server to give the screens outside the board its own look (colours, fonts, logo) while the public repository keeps a neutral default and no brand. Decision 0132 made those screens read 75 public `--ttufx-` tokens; the page's content security policy allows styles, fonts and images from its own address only.

## Decision

- **Configuration**: optional `theme_dir` (inside the data volume in production), `max_theme_file_bytes` (default 1 MiB) and `max_theme_bytes` (default 5 MiB). Absent: nothing served, the neutral default. Refused at start: a cap of 0, a `theme_dir` that is or holds `data_dir`. A missing directory only logs `theme-missing`. Files are read at each request: a changed theme needs no restart and no release.
- **Files**: `GET`/`HEAD /theme/<name>`, top level only, a name `[A-Za-z0-9][A-Za-z0-9._-]{0,99}`, extensions `.css`, `.json`, `.woff2`, `.svg`, `.png`, `.webp`, `.ico` with fixed content types, regular files only (no symbolic link), within the per-file cap, the whole theme within the theme cap (else the whole theme is absent). Headers: `Cache-Control: no-cache`, `nosniff`, `no-referrer`, and the image policy `default-src 'none'; style-src 'unsafe-inline'; sandbox` (an SVG runs no script). Every other address under `/theme/` is an empty 404, never `index.html`, never a listing. Refusals other than a missing file are logged `theme-refused`.
- **Description**: `GET /theme` gives `{ stylesheet, logo: { src, alt, link } }` (nulls without theme), checked by the server: `theme.json` with only `logo` (a served `.svg`, `.png` or `.webp`), `logoAlt` (1 to 200 characters) and optional `logoLink` (absolute `https`); a bad `theme.json` drops the logo only.
- **Base font**: a theme never sets `--ttufx-font-base` (the board's font, its text fit, stays the product's on every server): a `theme.css` naming it is refused (`stylesheet` null, 404, `theme-refused` reason `font-base`). A guard against the mistake, not a sandbox: `theme.css` is any CSS, trusted like the configuration.
- **Page**: in the online mode only (privacy page, documents page, `?board=`; never the desktop app), `src/app/collab/theme.ts`, the only module naming `/theme`, reads the description once; `main.tsx` links the stylesheet at the end of `<head>`; the logo (alt text, link in a new tab named by the alt text, hidden when it fails to load) shows on the sign-in screen, at the start of the documents page header and above the privacy page title. Any failure leaves the neutral default. The page's CSP is unchanged. A brief unthemed first paint is accepted.
- **Docs**: a placeholder theme in `deploy/theme/` (public tokens only, `Example organisation`, a plain logo), the fields in the example configurations, a README "Theme" subsection.

## Consequences

- An operator themes its screens without a fork; the board, the Help dialog and the desktop app never change.
- The token names of 0132 are now consumed by deployed themes: renaming one is breaking.
- A favicon from the theme (`.ico` already served) is left for a follow-up.
