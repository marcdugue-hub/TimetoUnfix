# Design

## Context

See `proposal.md` (Why). The decisions to record are the owner's, written in issue #231 (2026-12-02); this design only says how they land in the documents. The documents that contradict them today:

| Document | What it says now |
|---|---|
| `docs/prd.md`, section 3 | "Local-first desktop application [...] No account, no cloud, no real-time collaboration." |
| `docs/prd.md`, section 4 (Out of v1) | "Real-time collaboration, cloud storage, accounts." |
| `docs/prd.md`, section 2 | One persona family (practitioners), no workshop participant |
| `docs/decisions/0017-electron-shell-findings.md` | "The web build stays as a test and development bench, not a deliverable [...] Safari is not supported." |
| `docs/open-questions.md`, "Answered by the electron spike" | "WebKit and Safari are out. The web build stays a bench [...] not a deliverable." |
| `AGENTS.md`, Project | "The web build stays a dev and test bench, not a deliverable; Safari is not supported." |
| `openspec/config.yaml`, `context` | "the web build is a test and dev bench" |

Decision numbers: `docs/decisions/` on `main` ends at 0099; 0100 is taken by the `appimage-sandbox` change, not merged yet. The brief fixes the number of this record at **0101**.

## Goals / Non-Goals

**Goals:**

- One decision record that every later change of the batch can cite for the product shape, the architecture, the roles, the authentication, the browsers, the hosting and the scope limits.
- No document of the repository left saying the opposite of the pivot, without rewriting history: earlier decisions keep their text and get a dated follow-up note.

**Non-Goals:**

- No requirement, no scenario, no code, no test, no file format change. The online behavior (operations, the server crate, presence, the selection lock, roles, sign-in, reconnection, the browser smoke suites) is specified by the later changes of the batch.
- No deployment document: the deployment is done by hand with the owner after the batch, and the VPS configuration lives in the owner's separate repository.

## Decisions

**D1. `skip_specs: true`.** No spec-level behavior changes, so the change carries no delta and declares `skip_specs: true` in `.openspec.yaml` (OpenSpec 2.1.1 accepts a zero-delta change only with that marker). Alternative rejected: an invented requirement (for example "the web build is a deliverable") with no UI scenario to verify it, which the project rules forbid (every scenario verifiable through the UI). The one spec sentence that calls the web build a test bench (`export`, PDF format requirement) stays true until a later change gives the browser a PDF path, so it is not touched here.

**D2. Decision record 0101, "online mode".** File `docs/decisions/0101-online-mode.md`, in the house format (`# 0101 - ...`, `**Status**`, Context, Decision, Rejected options, Consequences). Status: "Accepted (owner, 2026-12-02). Amends 0017; supersedes the non-goals of `docs/prd.md`." Its Decision section lists the owner's decisions of the brief one by one, without adding any: two products on one engine; architecture A; up to 20 participants; no offline editing online; the three roles (owner, several per document with equal rights; guest by link with a name only; reader by link, read-only; no editor role); OpenID Connect with Google and Microsoft for owners only, a whitelist in the server's configuration file; the browsers and devices; the hosting and its limits (2 vCPU, 2 GB); the frugality rule (the server orders, validates, relays and stores; rendering, thumbnails, exports and text layout run in the browsers; every limit lives in the server's configuration file); undo touches only the author's own gestures in an online document; the out-of-scope list (MCP live mode online, agents on the server, Apple sign-in, backups and monitoring, deployment). Rejected options, each with its trade-offs:

- **A CRDT** (Yjs or Automerge style): gives offline editing and merges without a server authority, at the cost of a second data model beside `board-model`, tombstones and a growing history in every document, a harder mapping to the `.ttufx` format and to undo per author; the target (a facilitated workshop, online, 20 people) does not need offline merges.
- **An editor running on the server** (`board-core` authoritative on the server, the browsers sending gestures): gives one place that applies every rule, at the cost of running the editor (and text layout, which needs a browser) for every live board on a 2 vCPU, 2 GB container, and of a round trip before every visible change; it breaks the frugality constraint.
- **Apple sign-in** and **e-mail and password** are rejected for now: Apple needs a paid developer account; a password store is a liability the owner does not want.

Its row goes at the end of the table of `docs/decisions/README.md`, in the same one-cell summary style as the rows above it.

**D3. Amend 0017 by a follow-up note, not by a rewrite.** The house practice (0017 already carries "Follow-up (packaging, 0019)" and "Follow-up" notes) keeps a decision's original text and adds a dated note at the top. The note says: "Follow-up (online mode, 0101, 2026-12-02): the web build becomes a deliverable, the online product served by the owner's server; Chromium stays the main test target, a smoke suite also runs on Firefox and WebKit (Safari); the desktop shell stays Electron and does not open online documents in this batch." The "Answered by the electron spike" bullet of `docs/open-questions.md` gets the same pointer at its end rather than a rewrite.

**D4. `docs/prd.md`.** The PRD is a living document, not a record, so its text is edited in place:

- Section 2 (Users): add the workshop participants: the facilitator who owns the board (an owner, signs in), the guests who join a live workshop by link with a name only, the readers who follow by link; phones follow, tablets edit by touch.
- Section 3 (Product shape): two products on one engine: the desktop app with local `.ttufx` files, unchanged; the online web application for live workshops, used in a browser, served by the owner's server. Replace the "No account, no cloud, no real-time collaboration" sentence.
- Section 4: the "Out of v1" bullet "Real-time collaboration, cloud storage, accounts" is replaced by an "Online scope (batch 2026-12-02)" paragraph that points to 0101, and an out-of-scope bullet for what 0101 leaves out (offline editing online, the MCP live mode online, agents on the server, Apple sign-in, Electron opening online documents).
- Section 6 (Constraints): the server frugality rule and the hosting limits, by reference to 0101.
- Section 8 (Known gaps): add the online questions by reference to `docs/open-questions.md`.

**D5. `docs/open-questions.md`.** Two new sections at the end, in the house style: "Answered by the online batch plan (owner, 2026-12-02)" (the questions the brief closes: online or not, the conflict model, the participant target, offline, roles, authentication providers, browsers and Safari, devices, hosting) and "Opened by the online batch" (the questions the brief leaves open, which the later changes of the batch or the owner answer). The opened list, chosen as the simplest reading of the brief (no answer invented):

- The limits of the server's configuration file (documents per owner, size of a document and of an image, guests per board beyond 20) and their default values.
- How long an online document, its images and its guest names are kept, and the privacy notice for owners and guests (names are personal data).
- Revoking or renewing a guest or reader link.
- Moving a document between the two products (a local `.ttufx` uploaded online, an online document saved as a `.ttufx`).
- Later: Electron opening online documents, the MCP live mode on online documents, Apple sign-in.

The table of candidate capabilities at the top of the file gets one row, "Online", that points to 0101 and to the batch.

**D6. `AGENTS.md` and `openspec/config.yaml`.** AGENTS.md stays short (its own rule): the Project bullet's sentence "The web build stays a dev and test bench, not a deliverable; Safari is not supported." becomes one sentence for two products (the desktop app with local files; the online web application for live workshops, served by a Rust server, decision 0101; Chromium main target, Firefox and WebKit smoke-tested), and the Layers section gets one line announcing `crates/board-server` (the online server to come, added to `layering.rs` with its allowed dependencies by the change that creates it). No command line is added: there is no new command yet. The `context` of `openspec/config.yaml` gets the same correction, one sentence, because every later change of the batch is planned from it.

**D7. No shell-dependent part.** This change touches no code, so nothing goes through the `HostAdapter`. For the record (written in 0101 as a consequence, not decided here): an online document is opened in a browser by its URL, not through the desktop shell, so its loading and saving do not go through a file path of the `HostAdapter`; how the page talks to the server is designed by the later changes.

**D8. No personal data.** The documents name the public subdomains (`timetounfix.lesensdelia.fr`, `ttufx.lesensdelia.fr`) that the brief names, and nothing else of the server: no IP address, no e-mail address, no client secret, no whitelist entry.

## Risks / Trade-offs

- [The documents get ahead of the code: the PRD and AGENTS.md describe an online product that does not exist yet] → each new text says "batch 2026-12-02" and points to 0101; the desktop product and its commands are described as before.
- [A later change of the batch contradicts an answer written here] → 0101 records only the owner's decisions of the brief; anything else is listed as open in `docs/open-questions.md`, where a later change closes it.
- [Number collision with the unmerged `appimage-sandbox` record 0100] → this change uses 0101 as the brief says and does not touch 0100.

## Migration Plan

None: documentation only. A documentation-only pull request runs only the guard check (decision 0009); the coordinator's local gate applies.
