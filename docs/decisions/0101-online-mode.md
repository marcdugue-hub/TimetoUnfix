# 0101 - Online mode: a multi-user web application for live workshops

**Status**: Accepted (owner, 2026-12-02). Amends 0017; supersedes the non-goals of `docs/prd.md` ("no account, no cloud, no real-time collaboration").

## Context

Until now TimeToUnfix is a local-first desktop application: one person edits a `.ttufx` file on their machine, the web build is only a development and test bench (0017), and the PRD lists real-time collaboration, cloud storage and accounts as out of v1. The owner runs live, facilitated unFIX workshops and wants the participants on the same board at the same time, from their own browser. On 2026-12-02 the owner decided that TimeToUnfix becomes **also** an online, multi-user web application, beside the desktop app (issue #231, epic #227, batch `Batch 2026-12-02 (online)`). This record writes those decisions down so that every change of the batch can cite them; the behavior itself is specified by the later changes, each with its own delta.

## Decision

- **Two products, one engine.** The desktop app (Electron) stays and keeps its local `.ttufx` files. Online documents are used **in a browser**, served by the owner's server. Electron does not open online documents in this batch.
- **Architecture A** (Figma-like): a Rust server orders, validates, relays and persists per-shape operations. Conflicts are resolved **last writer wins per shape**. A text being edited is protected by a light lock, the selection lock. No CRDT, and no editor running on the server.
- **Target**: live, facilitated workshops, **up to 20 participants** on one board.
- **No offline editing online**: when the connection drops, the board turns read-only with a "reconnecting" banner.
- **Roles**: owner (several owners per document, with equal rights), guest (joins by link with a name only, no account), reader (follows by link, read-only). There is no editor role.
- **Authentication**: for owners only, OpenID Connect with **Google and Microsoft**. Owner accounts are on a **whitelist** in the server's configuration file. No Apple sign-in, no e-mail and password.
- **Undo** in an online document touches only the author's own gestures.
- **Browsers and devices**: Chromium is the main test target; a small smoke suite also runs on Firefox and WebKit (Safari). The web build stops being only a test bench: it is the online product. Phones can join and follow a board; tablets can also do basic editing by touch.
- **Hosting**: a single small server (the reference instance, operated outside this repository, decision 0142), Docker Compose behind Caddy, on a full host name with a short name redirecting to it. The server container is capped at 2 vCPU and 2 GB of RAM.
- **Server frugality**: anything compute-heavy (rendering, thumbnails, exports, text layout) runs in the participants' browsers; the server orders, validates, relays and stores. Every limit lives in the server's configuration file, never hard-coded.
- **Out of scope of this batch**: the MCP live mode on online documents (it stays in the desktop app, 0098), agents on the server, Apple sign-in, backups and monitoring of the server (handled by the owner in a separate repository), and the deployment (done by hand with the owner when the batch ends).

## Rejected options

- **A CRDT** (Yjs or Automerge style). For: offline editing, and merges without a server authority. Against: a second data model beside `board-model`, tombstones and a history that grows in every document, a harder mapping to the `.ttufx` format and to undo per author. The target (a facilitated workshop, online, 20 people) does not need offline merges.
- **An editor running on the server** (`board-core` authoritative on the server, the browsers sending gestures). For: one place that applies every rule. Against: running the editor, and text layout, which needs a browser, for every live board on a 2 vCPU, 2 GB container, and a round trip before every visible change. It breaks the frugality constraint.
- **Apple sign-in**: needs a paid Apple developer account. Rejected for now.
- **E-mail and password**: a password store is a liability the owner does not want. Rejected.

## Consequences

- A new crate, `crates/board-server`, will hold the server; the change that creates it adds it to `crates/board-core/tests/layering.rs` with its allowed dependencies.
- The desktop app keeps working on local `.ttufx` files: an online feature never breaks the local mode, and any new document setting stays an optional field with a default (format version 1).
- An online document is opened in a browser by its URL, not through the desktop shell, so its loading and saving do not go through a file path of the `HostAdapter`; how the page talks to the server is designed by the later changes of the batch.
- The web build becomes a deliverable (0017 amended): the Playwright suite gains multi-user tests (several browser contexts against a local `board-server` binary) and a small smoke suite on Firefox and WebKit.
- Questions this decision leaves open are listed in `docs/open-questions.md`, section "Opened by the online batch".
