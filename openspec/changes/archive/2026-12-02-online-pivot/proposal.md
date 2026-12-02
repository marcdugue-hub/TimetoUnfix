# Proposal

## Why

On 2026-12-02 the owner decided that TimeToUnfix becomes **also** an online, multi-user web application for live, facilitated unFIX workshops, beside the desktop app. The product documents still say the opposite ("no account, no cloud, no real-time collaboration", "the web build is a bench, not a deliverable", "Safari is not supported"), and the 20 changes of the batch `Batch 2026-12-02 (online)` (epic #227 to #230) need one written record of the owner's decisions to cite before any code. This change is that record (issue #231, run order 1 of 21).

## What Changes

- A new decision record `docs/decisions/0101-online-mode.md`: two products on one engine, architecture A (a Rust server that orders, validates, relays and persists per-shape operations, last writer wins per shape, a light selection lock on a text being edited), the target (live workshops, up to 20 participants on a board), no offline editing online (read-only board with a "reconnecting" banner), the roles (owners, guests by link, readers by link, no editor role), the authentication (owners only, OpenID Connect with Google and Microsoft, a whitelist in the server's configuration file), the browsers (Chromium main target, a smoke suite on Firefox and WebKit, phones follow, tablets do basic editing by touch), the hosting (the owner's VPS, Docker Compose behind Caddy, 2 vCPU and 2 GB of RAM, `timetounfix.lesensdelia.fr` with `ttufx.lesensdelia.fr` redirecting to it), the server frugality rule and what is out of scope of this batch; the rejected options (a CRDT, an editor running on the server) with their trade-offs. Its row in `docs/decisions/README.md`.
- `docs/prd.md`: the non-goals "no account, no cloud, no real-time collaboration" become the online scope; the workshop guests (and readers) join the personas; the product shape and constraints name the two products.
- `docs/open-questions.md`: a section of the questions this batch closes (the owner's answers above) and the questions it opens.
- Decision 0017 amended by a follow-up note: the web build becomes a deliverable (the online product), Safari (WebKit) and Firefox are smoke-tested; the desktop shell stays Electron.
- `AGENTS.md`: one short line for the online product and the server crate to come (`crates/board-server`); the `Project` bullet that calls the web build a bench is corrected. The `context` of `openspec/config.yaml` gets the same correction, since every later change of the batch is planned from it.
- No code, no behavior, no file format change: the desktop app and its local `.ttufx` files are untouched.

## Capabilities

### New Capabilities

None. The online capabilities (operations, server, presence, roles, sign-in, and so on) are specified by the later changes of the batch, each with its own delta.

### Modified Capabilities

None. No requirement of `openspec/specs/` changes: this change records decisions in documents only, so it declares `skip_specs: true` in `.openspec.yaml`. The one spec text that calls the web build a test bench (`export`, the PDF requirement) stays true for this change, since the browser still cannot print a PDF; a later change of the batch amends it if the online product needs it.

## Impact

- Documentation only: `docs/decisions/0101-online-mode.md` (new), `docs/decisions/README.md`, `docs/decisions/0017-electron-shell-findings.md` (a follow-up note, the original decision text kept), `docs/prd.md`, `docs/open-questions.md`, `AGENTS.md`, `openspec/config.yaml` (context only).
- A documentation-only pull request: only the guard check applies (decision 0009); the local gate still runs `npm run lint` and `npm run test:unit` (the old-name guard reads every tracked text file).
- No personal data: the documents name the public subdomains only, never an e-mail address, an IP address or a secret.
