# Proposal

## Why

The daily versions of `document-versions` (decision 0118) keep the state of a board before its first change of each rhythm. An owner who is about to run a risky workshop step (a big reorganisation, a guest exercise on the whole board) has no way to keep the state *now*: the next daily version may be hours away, and it holds the state before the day's first change, not the current one. The owner decided on 2026-12-07 (issue #287) that an owner may create a version by hand, in addition to the daily ones.

## What Changes

- A **Create a version** button in the Versions dialog of the documents page stores the board's current state as a version at once (owners and co-owners only). The list marks it "Created by hand" (translated), next to the existing "Before restore" mark; it is restored like any other version.
- A new server route `POST /board/<name>/versions` creates it: owner session, `X-CSRF-Token` and the server's `Origin` required (else 403 `forbidden`), 400 `in-trash`, 507 `disk-low` below the minimum free disk, counted by the per-owner rate limit of the version routes (429 `rate-limited`). Guests and readers can never create a version.
- A version made by hand (kind `manual`) follows the rules of the others: the retention (`version_retention_seconds`), the cap (`max_versions_per_document`, the oldest `before-restore` versions removed first, then the oldest of the daily and hand-made ones), the rhythm (it is a version "of any kind" for `version_interval_seconds`), and the images it names stay stored while it is kept.
- The daily principle is unchanged. Creating a version is not a document gesture: it sends no patch and records no undo step; restoring stays outside Cmd/Ctrl+Z.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-versions`: the `manual` kind, its creation route and its rights, its place in the cap and the rate limit, the Create a version button and the "Created by hand" mark.
- `i18n`: the words of creating a version in both languages.

## Impact

- `crates/board-server`: one route (`POST /board/{name}/versions`) and its handler in `versions.rs`, reusing `owner_request`, the version rate limit, the free-disk check and `store.add_version`; no schema change (the `kind` column is free text), no new configuration field, no new crate or dependency.
- Page: `createVersion` in `src/app/collab/versions.ts` (still the only module naming `/versions`), the `manual` kind accepted by `readVersions`, the Create a version button and the "Created by hand" mark in `src/app/documents/VersionsDialog.tsx`, dictionaries.
- The board page, the desktop app, local `.ttufx` files and the `HostAdapter` are untouched.
