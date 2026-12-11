## Context

See proposal.md (Why). The screens outside the board read the 75 public `--ttufx-` tokens of decision 0132 (`src/app/theme/tokens.css`, `screens.css`); the board, its toolbars, the Help dialog and the desktop app keep raw CSS; `html` wears `--ttufx-font-base`, outside the contract. `board-server` serves the built page from `web_root` (`ServeDir` with an `index.html` fallback, `/assets` without fallback since decision 0133) with `CONTENT_SECURITY_POLICY` (`crates/board-server/src/lib.rs`: `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`) and serves images at `/media/<id>` with `MEDIA_POLICY` and `nosniff` (`media.rs`). The page reaches the server only through `src/app/collab/` (`src/layering.test.ts`); `main.tsx` chooses the privacy page, the documents page or the board page.

## Goals / Non-Goals

**Goals:**
- An operator themes the online screens with files in one directory: token values and any CSS in `theme.css`, `woff2` fonts, a logo with alt text and an optional link.
- Safe file serving: allowlist, caps, no traversal, no listing, no script in an SVG, no change of the page's CSP.
- A missing or broken theme never breaks the page.
- The server part can be applied, tested and merged before the page part.

**Non-Goals:**
- A theme for the board, its toolbars, the Help dialog or the desktop app; a dark mode; a favicon (`.ico` is served, nothing links it yet: a follow-up may add a `favicon` field); a theme editor; a brand in this repository.
- Validating the content of `theme.css` beyond the one guard of D6 (the operator controls the server and is trusted like its configuration).

## Decisions

### D1. Configuration: `theme_dir`, `max_theme_file_bytes`, `max_theme_bytes`

`theme_dir: Option<String>` (default absent), `max_theme_file_bytes: u64` (default 1 048 576), `max_theme_bytes: u64` (default 5 242 880), in `Config` with `deny_unknown_fields` as every field. `Config::check` refuses a cap of 0 and a `theme_dir` that is the data directory or an ancestor of it (compared after `canonicalize` when both exist, else on the normalised text), so that the theme route can never reach the database even with a future allowlist change. A `theme_dir` that does not exist is accepted (the operator may create it later): the server logs one warning `theme-missing` at start and serves no theme until it appears. Files are read at each request (no restart, no release, D5). Alternatives: a theme baked in the image (rejected: a release per look), a theme in the database with an upload route (rejected: an attack surface and a UI for one operator).

### D2. Files: top level only, a strict name, an allowlist

`GET`/`HEAD /theme/{*path}` (and `/theme/`) go to one handler. A name is served only when all hold: one path segment matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$` (no `/`, `\`, `..` start, no leading dot, no percent-decoded separator: axum decodes the segment first, so `..%2F` arrives as `../` and is refused); its lowercase extension is in the table `css → text/css; charset=utf-8`, `json → application/json`, `woff2 → font/woff2`, `svg → image/svg+xml`, `png → image/png`, `webp → image/webp`, `ico → image/x-icon`; `symlink_metadata` says a regular file (a symbolic link is refused even when it points inside); its size is at most `max_theme_file_bytes`; the theme as a whole is within `max_theme_bytes` (D3). Anything else answers 404 with an empty body, never `index.html`, the same answer for a missing and a refused file (no oracle). Refusals other than a plain missing file are logged once per request as `theme-refused` with the name and the reason (an oversized or linked file is an operator's mistake worth a line). Alternative: `ServeDir` on `theme_dir` (rejected: it serves sub-directories, follows links, guesses types for any extension and has no size cap).

### D3. The theme cap

The theme's size is the sum of the sizes of the regular files with an allowed extension at the top level of `theme_dir`. Above `max_theme_bytes`, the whole theme is treated as absent (every file 404, `GET /theme` describes no theme) and `theme-refused` is logged with reason `theme-too-large`. Partial service (the first files up to the cap) was rejected: which half of a theme shows would depend on directory order.

### D4. Headers of a theme file

Every served theme file carries `Content-Type` from the table, `Cache-Control: no-cache` (the browser revalidates, so a changed theme shows at the next load without a release; `/assets/*` keeps the proxy's long cache, decision 0133), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` (`MEDIA_POLICY`, the policy of the images): an SVG opened directly runs no script and loads nothing. The page's `CONTENT_SECURITY_POLICY` is unchanged: `theme.css` is same-origin (`style-src 'self'`), its fonts are same-origin (`font-src 'self'`), the logo is same-origin (`img-src 'self'`); a remote URL in `theme.css` is blocked by the browser, which is the intended limit. No `ETag` work beyond what the handler gives for free; `HEAD` answers the headers without body.

### D5. The description route `GET /theme`

Always present (with or without `theme_dir`), `Cache-Control: no-cache`, JSON:

```json
{ "stylesheet": "/theme/theme.css" | null,
  "logo": { "src": "/theme/<file>", "alt": "<text>", "link": "https://…" | null } | null }
```

`stylesheet` is set when `theme.css` passes D2 and D6. `logo` is set when `theme.json` passes D2, parses as an object with only the fields `logo`, `logoAlt`, `logoLink` (an unknown field refuses the file, like the configuration), `logo` names a file that passes D2 with extension `svg`, `png` or `webp`, `logoAlt` is a non-empty string of at most 200 characters after trimming (a logo with a link must have a name), and `logoLink`, when present, is an absolute `https://` URL with a host and no credentials (`http`, `javascript:`, relative refused). A refused `theme.json` drops the logo only (logged `theme-refused`), the stylesheet stays. A route rather than the page reading `/theme/theme.json` itself: the server checks once, the page receives a shape it can trust, and the page does not request a file that may not exist (no 404 noise in the console). The theme's own `theme.json` stays fetchable at `/theme/theme.json` (allowlisted) but the page never reads it.

### D6. `--ttufx-font-base` stays the product's

Decision 0132 left `--ttufx-font-base` outside the contract; the coordinator's preference is that a theme never sets it (the board font, its text fit and measured line boxes, stays the product's on every server). The server refuses a `theme.css` whose text holds `--ttufx-font-base` anywhere: 404 on `/theme/theme.css`, `stylesheet: null` in `GET /theme`, `theme-refused` logged with reason `font-base`. This guards the plain mistake; it is not a sandbox (an `@import` of another allowlisted `.css` or a rule on `html` can still reach the board, and the README says a theme styles the screens through the public tokens only). Alternatives: documentation only (rejected: the mistake is silent and changes every board's text layout), a page-side `!important` (rejected: fights the cascade and still loses to a more specific rule).

### D7. Page: `src/app/collab/theme.ts`, read once in the online mode

`readTheme(fetcher): Promise<ServerTheme>` calls `GET /theme` (`cache: 'no-store'`) and returns `{ stylesheet: string | null, logo: { src, alt, link } | null }`, keeping only values of the expected shape (`src` and `stylesheet` must start with `/theme/`, `link` with `https://`); a network error, a non-OK status or a body that is not that JSON (the Vite dev server answers `index.html`) gives `{ stylesheet: null, logo: null }`. It is the only module that names `/theme` (layering test). `main.tsx` calls it only in the online mode (`!window.ttufx` and the privacy page, the documents page or a `?board=` address); the desktop app never asks. When `stylesheet` is set, `main.tsx` appends `<link rel="stylesheet" href>` at the end of `<head>`, after the page's own stylesheets (equal specificity on `:root`, the later one wins). A brief unthemed first paint is accepted (the alternative, holding the render until the answer, delays every screen for servers without theme). A stylesheet that fails to load or does not parse leaves the defaults.

### D8. Logo placement and accessibility

`src/app/theme/ServerLogo.tsx` (types only from `src/app/collab/`) renders `<img class="server-logo" src alt>`, wrapped in `<a href target="_blank" rel="noopener noreferrer">` when there is a link, so the link's accessible name is the alt text. It hides itself (renders nothing) when the image fires `error`, so a broken logo never shows a broken-image box. It shows: above the title of the sign-in screen card (`SignInScreen`, both on the board page and the documents page), at the start of the documents page header, above the title of the privacy page. Size by raw rules in `screens.css` (`max-height: 48px; max-width: 240px`), overridable by `theme.css`; no new token, so the contract of decision 0132 is unchanged. `main.tsx` passes the theme promise's logo to `PrivacyPage`, `DocumentsPage` and `BoardPage` (which gives it to its `SignInScreen`) as a prop; the screens make no network call.

### D9. Deployment example and README

`deploy/theme/` holds a placeholder theme: `theme.css` setting a few colour tokens to neutral values with a comment pointing at decision 0132's list, `theme.json` with `logo: "logo.svg"`, `logoAlt: "Example organisation"`, `logoLink: "https://example.org"`, and a plain geometric `logo.svg` (no brand, no font file). `deploy/board-server.toml` documents `theme_dir = "/data/theme"` commented out with the two caps; `crates/board-server/tests/deploy.rs` checks that the example theme is served whole by a server pointed at `deploy/theme` (stylesheet and logo described). README, "Deploying the online server": where to put the theme, what it may hold, the caps, the `--ttufx-font-base` rule, that the theme reaches the online screens only, and that a change shows at the next page load.

### HostAdapter

Nothing goes through the HostAdapter: the theme is an online-server feature; the desktop page never calls `GET /theme`.

## Risks / Trade-offs

- [A theme's `theme.css` is any CSS and can disturb the board] → the operator is trusted (brief); D6 catches the obvious case; README states the boundary.
- [Unthemed first paint] → accepted (D7); a theme that only sets tokens repaints in one frame.
- [Per-request directory reads] → one `read_dir` plus metadata of at most a few files per theme request; themes are fetched once per page load.
- [Renaming a token breaks themes] → decision 0132's rule; the placeholder theme in `deploy/` is checked by a test.

## Migration Plan

None: without `theme_dir` the server and the page behave as before. Rollback is removing `theme_dir`.

## Apply notes (server part, 2026-12-11)

Choices made while applying sections 1 to 4, without a question to the owner:

- **Logged refusals**: D2 said a linked file is worth a `theme-refused` line; the apply logs only the refusals an operator must act on and that carry a reason the tests check (`file-too-large`, `theme-too-large`, `font-base`, and the reasons of an invalid `theme.json`: `invalid`, `logo-alt`, `logo-link`, `logo-name`, `logo-missing`). A symbolic link, a hidden file, a sub-directory and a missing file are an unlogged empty 404, the same answer as a missing file, so that a probe of the address fills no log.
- **Swap between check and read**: the file opened must have the device and inode that `symlink_metadata` saw, and it is read at most one byte over the file cap; a file replaced by a link or grown between the two is refused. No `O_NOFOLLOW` flag (it would need `libc` for a per-system constant).
- **Theme size**: counts the regular files with an allowed extension at the top level, hidden ones included (D3 as written), so a hidden file cannot carry a theme over its cap unnoticed.
- **`logoLink`**: besides `https://`, a host and no `@` in the authority, a link with a space, a control character or a backslash is refused.
- **Order of the TDD cycles**: 2.2 left the `/theme/` route and `symlink_metadata` to 2.4, and 3.2 left `deny_unknown_fields` to 3.4, so that 2.3 and 3.3 had real red tests; the one shared judging function of 3.5 was written in 3.2, where the logo needed the file rule. The deploy comment of `theme.css` does not spell the base-font token: the server's own guard (D6) refuses any `theme.css` whose text names it, comments included.
- **`scripts/server-packaging.test.ts`**: its check that every configuration field is documented in `deploy/board-server.toml` failed between 1.2 and 4.2 (the new fields), and passes again from 4.2.
- **README**: the Theme subsection describes the whole change, the page part included (sections 5 to 8); if the server part is merged alone, the page does not read the theme until the page part lands.

## Apply notes (page part, 2026-12-11)

- **Build of the server alone**: `GET /theme` answered with `axum::Json`, whose `json` feature only the fake provider (a dev-dependency) enables, so `cargo test` passed while `cargo build -p board-server` (the e2e web servers, the Docker image) failed. The answer is now serialised with `serde_json` like the other JSON routes (commit `fix(server)`, caught by the e2e web server start, no Rust test can build the binary without its dev-dependencies).
- **Online mode**: `main.tsx` reads the theme when the page is not in the desktop shell and is the privacy page, the documents page or an address with a `board` parameter (D7); the stylesheet link is appended once the description arrives.
- **The logo as a promise**: `main.tsx` passes `theme.then((t) => t.logo)` to `PrivacyPage`, `DocumentsPage` and `BoardPage` (which give it to `SignInScreen`); `ServerLogo` resolves it itself, so the three screens hold no state of their own for it. This is the one place of task 7.3: no refactor commit.
- **`readTheme`**: besides D7, a logo with an empty or blank alt text is dropped (the server already refuses it), and a prefix alone (`/theme/`, `https://`) is not a value.
- **Fonts in `theme.css`**: their URLs are relative to `/theme/theme.css` (`url("brand.woff2")`), which the e2e test uses; the documents page fetches the font on the sign-in screen and again after the provider, so the test requires every fetch to answer 200 rather than exactly one fetch.
- Decision 0135 and the README already described the page part as built; unchanged.

## Open Questions

- A favicon from the theme (`.ico` is already served): left for a follow-up.

Gate of the page part (2026-12-11): lint, lint:rust, typecheck, test:unit (1292), test:core green; full e2e on Chromium 4733 passed, 1 failed: `text-style.spec.ts` › A font that fails to load leaves the board usable, which also fails on 4ea73afb (before the page part) on this Mac only, because Caveat is installed in `~/Library/Fonts` (`document.fonts.check` finds the system face); not caused by this change. test:desktop 358 passed, 7 skipped.
