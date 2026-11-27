# Design

## Context

See proposal.md for the motivation. What exists:

- The command language lives in `board-core` (`commands/`): `Editor::apply_command(Command) -> CommandOutcome` is the native entry point (change `agent-commands`, design D2, which already named "the future CLI" as its caller), `Editor::describe()` / `describe_text()` (the text form ends with the warnings), `commands::kinds::kinds()`, and `commands::COMMAND_SCHEMA` (draft 2020-12, `crates/board-core/schema/commands.schema.json`).
- The glue between the editor and the codec is `crates/board-wasm/src/file.rs`: `save_bytes(editor, now, app_version)`, `open_bytes`, `check_file`, `prepare_image`, and `prepare_command_images` (change `agent-commands-board`, design D9), which decodes the base64 `image` of a command, runs it through `board_file::image::prepare`, adds the asset and writes the `picture`. It is plain Rust, tested natively by `crates/board-wasm/tests/command_images.rs` and `pages_file.rs`.
- The official cards are resolved by the page (`src/app/cards/resolve.ts`, `catalog.ts`): the catalog of decks, files and languages is TypeScript; the core ignores `card` and refuses a card with no `picture` (`missingPicture`).
- The starting Base of a window opened without a file is made by the page (`src/app/starter.ts`, `starter-board`), not by the core.
- `crates/board-core/tests/layering.rs` lists the four crates and what each may depend on; it does not notice a crate it does not list.
- Packaging (`electron-builder.yml`): macOS builds two dmg files, x64 and arm64, ad-hoc signed; Windows NSIS x64; Linux AppImage and deb x64. `app-build` (page and shell) is built once on Linux and downloaded by the macOS and Windows jobs. Missing `extraResources` sources only log a warning in electron-builder (`fileMatcher.js`, "file source doesn't exist"), they do not fail the build.

## Goals / Non-Goals

**Goals:**

- One native binary `ttufx` per system and architecture, with the behavior of `specs/agent-cli/spec.md`, giving the same document as the app for the same commands (same core, same image pipeline, same codec).
- Files written atomically; a failed run never changes the file.
- Shipped in every package, checked by the packaged smoke.

**Non-Goals:**

- Putting `ttufx` on the `PATH` (no symlink, no installer step); the README says where the binary is on each system.
- Placing official cards from the command line (refused in this version, D8).
- Rendering (`agent-render`), the skill (`agent-skill`), the MCP server (`agent-mcp`), a live channel to a running app.
- Watching or locking files: the app does not watch files, the command line takes no lock.
- Undo history in the file: a run is not an undo step of anything (the history is not saved).

## Decisions

### D1. A crate `board-cli` that builds the binary `ttufx`

`crates/board-cli`, a binary crate (`[[bin]] name = "ttufx"`, `src/main.rs`), plus a small library target (`src/lib.rs`) holding the subcommands so that `main` only maps the result to an exit code. Dependencies: `board-core`, `board-file`, `board-model`, `board-io` (D2), `serde`, `serde_json`. Dev-dependencies: `jsonschema` (the version `board-core` already uses, no network resolver), `zip` (to read manifests in tests).

Arguments are parsed by hand: seven subcommands, three options (`--json`, `--lang`, `--title`) and `--help`. Alternative: `clap`. Rejected: a large dependency (and its tree) for a handful of words, and the exit code 2 and the messages are easier to own exactly. Help text is a constant per subcommand.

Output: data on the standard output; with `--json`, exactly one JSON value on the standard output in every case, errors included (`{"ok":false,"error":{...}}`), so that an agent parses one stream; without `--json`, errors on the standard error. Exit codes: 0 ok, 1 command error, 2 usage, 3 file error; printed in `ttufx --help`.

### D2. The glue between editor and codec moves to a crate `board-io`

The coordinator asked to share the image step instead of copying it. `crates/board-wasm/src/file.rs` moves whole, unchanged, to a new library crate `crates/board-io` (`src/lib.rs`), which depends on `board-core`, `board-file` and `board-model` and nothing else (no `wasm-bindgen`). `board-wasm` depends on it and re-exports it as `pub use board_io as file;`, so `board_wasm::file::…` and the tests of `crates/board-wasm/tests/` are unchanged. `board-io` also gets `encode_base64`, the inverse of the existing `decode_base64` (D7).

Alternatives:
- `board-cli` depends on `board-wasm` as an `rlib`. Rejected: the native binary would link the JavaScript binding (`wasm-bindgen`, `tsify` with `js`) for nothing, and the binding is not a library for other shells.
- Put the walk over a command in `board-file`. Impossible: the codec cannot reach the editor (`layering.rs`), and the walk handles `Command` and `Editor`.
- Copy the step into `board-cli`. Rejected by the coordinator note.

This departs from the literal brief ("board-cli may use board-file and board-core"): the CLI reaches them directly and through `board-io`; the editor still cannot reach the codec. The layering table (D3) names the new crate.

### D3. Layering

`REQUIRED` in `crates/board-core/tests/layering.rs` gains:

| Crate | May depend on |
|---|---|
| `board-io` | `board-core`, `board-file`, `board-model` |
| `board-cli` | `board-core`, `board-file`, `board-model`, `board-io`, `serde`, `serde_json` |

and `board-wasm` gains `board-io`. A new test reads `members` of the root `Cargo.toml` and fails, naming it, on a crate that `REQUIRED` does not list (the function that finds them, `unlisted(members, required)`, is tested on a made-up list, so that the scenario "A crate the test does not know is refused" has a failing test before it passes). The scenario "The editor still cannot reach the codec" is the existing `the_editor_cannot_reach_the_file_libraries` and the manifest check of `board-core`; its doc comment gets the scenario name.

### D4. Version and clock

`crates/board-cli/build.rs` reads `version` from the root `package.json` (a few lines of string search, no build dependency), sets `TTUFX_VERSION` for `env!`, and prints `cargo:rerun-if-changed=../../package.json`. `ttufx version` prints it, and every save passes it as `app_version` to `save_bytes`. Alternative: keep the crate version in sync with `package.json`. Rejected: two places to bump at each release.

The time of a save (`now`, ISO 8601 UTC with milliseconds, the form of `Date.toISOString()` that the page passes) is read from the system clock by the command line, a shell, formatted with a small civil-from-days function (no `chrono`). The core still reads no clock.

### D5. `new` writes an empty document of one page

`ttufx new` builds `Editor::new()` (one page "Page 1", the default settings), applies a `setDocument` command with `title` and `language` when given (so the rules of the core check them), and saves. It does **not** add the starting Base of the app: that Base is part of what a *window* shows when it opens without a file (`starter-board`: "the document and the view a window shows"), it is made by the page, and an agent would have to delete it before building its own diagram. Reading chosen: "as the app's New does" = the same blank document and defaults, with the properties the options set. Recorded as a doubt for the owner; adding a `--starter` option later is cheap.

`new` refuses an existing path (exit 3) rather than overwrite it: there is no `--force` in the brief, and losing a document by a typo is worse than asking the agent to delete it. The path is taken as given (no `.ttufx` added). `--lang` accepts `fr` and `en` only (exit 2 otherwise, before any write).

### D6. `apply`: read, prepare, apply, write once

1. Read the document file (exit 3 on a read or decode error, with `invalidFile` or `fileFormatTooNew`) and open it into an `Editor` with `board_io::open_bytes`.
2. Read the commands from the named file, or the standard input for `-` or no argument. Text whose first non-blank character is `[` is a JSON array; otherwise JSON Lines, one value per non-blank line. Every command is parsed into a `serde_json::Value` first; a text that is not JSON gives `invalidCommand` with the index of the faulty element (the array) or of the faulty non-blank line (JSON Lines), before anything is applied.
3. Prepare every command, in order, before applying any: refuse a card (D8); replace each image path by its bytes (D7); deserialize the value into `Command` (`serde_json::from_value`; an error becomes `CommandOutcome::invalid(message)`, as the page's channel does).
4. Apply each command in order: `board_io::prepare_command_images` (the shared image step), then `Editor::apply_command`. Stop at the first `ok: false`.
5. When every command succeeded and there was at least one, save with `board_io::save_bytes` and write the file safely (D9). Otherwise write nothing.

Output: text, one line per command, `[i] ok created: …; changed: …; deleted: …` (plus `page`/`group` when present), and on failure `[i] error <code> at <pointer>: <message>` with the candidates, `min` and `max` on the next lines, then `Nothing was written; <file> is unchanged.` JSON: `{"ok":true,"file":…,"written":true,"results":[{"index":0,…outcome}]}` or `{"ok":false,"file":…,"written":false,"results":[…before],"failed":{"index":3,"error":{…}}}`. Exit 1 on a failed or unreadable command.

All or nothing is exact because nothing touches the disk before step 5: a failure in steps 1 to 4 leaves the file byte-identical. The results printed for the commands before a failure are what they did in the run that was then dropped; the text and the JSON say `written: false`.

The commands act on the current page of the run: the session opened from the file starts on its first page (as an open does), and `switchPage`, `createPage` and `duplicatePage` change it for the next commands (`agent-commands`). The current page is not written in the file.

### D7. Images by path, and the schema of the command line

The command line accepts, wherever the language takes `image: {name, data}`, also `image: {path}` with an optional `name`. In step 3 of D6 it walks the value (the `create` element, its `children` recursively, the `items` of `createMany`), reads each path (relative to the folder of the commands file, or to the working directory for the standard input; absolute as given), and rewrites the member to `{name, data}` with `board_io::encode_base64` of the bytes, `name` defaulting to the file name. A path that cannot be read gives `invalidValue` at `<element pointer>/image/path`, naming the path. The bytes then go through `prepare_command_images` like any base64 image, so a path and its base64 give the same asset and size, and a file that is not an image gives `invalidImage` at `/image/data` (the pointer the shared step gives). Encoding then decoding costs a copy of at most 20 MiB; it buys one code path for the bytes. A file larger than 20 MiB is read whole before the shared step refuses it; acceptable for an agent tool.

`ttufx schema` prints `COMMAND_SCHEMA` with `/$defs/imageBytes` replaced by `{"oneOf":[<the original object>, <the path object>]}`, where the path object requires `path` (string) and allows `name`, `additionalProperties: false`, and says that only the command line reads it. The language schema of the core is not changed (the page takes bytes only); the patch is done on the parsed JSON at that pointer, and a test fails if the pointer is missing.

### D8. Official cards are refused in this version

The catalog of the cards is TypeScript (`catalog.ts`) and the pictures are files of the page (`assets/cards/`, packaged next to the page, inside the asar). Resolving them in Rust would mean either a second catalog to keep in step or reading the TypeScript, and finding the pictures inside the package from the binary. In this version, step 3 of D6 refuses any element, child or item that holds a `card` member with `unsupportedKind`, the pointer of that `card` member (`/card`, `/children/0/card`, `/items/2/card`), and the message "ttufx cannot place an official card in this version: place it in the app (Cards), or create an image from a picture file with image.path.", before any command is applied. A `card` kind with no `card` member reaches the core, which refuses it with `missingPicture` as it does for any channel. A later change can resolve the cards from a catalog generated for both sides.

### D9. Safe writes

Write the bytes to a temporary file in the folder of the target (`.<file name>.<process id>.tmp`), `sync_all`, then `std::fs::rename` over the target (atomic on the same volume on macOS and Linux; on Windows `rename` replaces the target with `MoveFileExW(MOVEFILE_REPLACE_EXISTING)`). On any error the temporary file is removed and the run exits with 3. When the target exists, its permissions are copied to the temporary file before the rename. A file open in the app may be written: the app reads a file only when it opens it, so the window keeps showing its own copy, and saving from that window later replaces what `ttufx` wrote; the help of `apply` and of `ttufx` says so.

### D10. `describe`, `kinds`, `schema`, `validate`, `version`

- `describe <file>`: `describe_text()` (the core's text form, warnings included), or `describe()` as JSON. Reads only.
- `kinds`: one line per kind, `<key>  <family>  <English name>  <w>x<h>  create: yes|no`; JSON: `{"kinds":[KindInfo…]}`, the same object as the binding's `kinds()`.
- `schema`: D7, always JSON (`--json` accepted and changes nothing).
- `validate <file>`: `board_io::check_file`; on refusal exit 3 with `invalidFile` or `fileFormatTooNew` (the codes of the binding's `OpenCode`); otherwise open, describe, print `ok` and the warnings (or `{"ok":true,"warnings":[…]}`), exit 0.
- `version`: the version (D4); JSON `{"version":"…"}`.

### D11. Building and packaging the binary

- `npm run build:cli` runs `scripts/build-cli.ts` (node, like the other scripts): `bash scripts/cargo.sh build --release -p board-cli`, with `--target <triple>` when `--arch x64|arm64` asks for another architecture than the machine's (macOS only), then copies the binary to `target/cli/<os>-<arch>/ttufx` (`ttufx.exe` on Windows), where `<os>` and `<arch>` are electron-builder's `${os}` (`mac`, `win`, `linux`) and `${arch}` (`x64`, `arm64`). `target/` is already ignored by git and by the package's `files`.
- `electron-builder.yml`: per system `extraResources`, `from: target/cli/mac-${arch}/ttufx` → `bin/ttufx` (macOS, in `Contents/Resources`), `target/cli/win-${arch}/ttufx.exe` → `bin/ttufx.exe`, `target/cli/linux-${arch}/ttufx` → `bin/ttufx`. electron-builder expands `${arch}` in `from` per architecture, so each dmg carries the binary of its architecture: per-architecture, consistent with the two dmg files. Alternative: one universal binary (`lipo`) in both dmg files. Rejected: twice the size in each dmg for no gain, since each dmg is already one architecture.
- An `afterPack` hook, `scripts/after-pack.cjs` (CommonJS, since electron-builder `require`s hooks and the root package is a module), checks that `<resources>/bin/ttufx[.exe]` exists in the packed app and fails with a message naming the file and `npm run build:cli` otherwise (a missing `extraResources` source is only a warning in electron-builder). Its check is a pure function, tested by Vitest (`scripts/after-pack.test.ts`).
- macOS signing: electron-builder's ad-hoc signature (`identity: "-"`) signs the nested binaries of the bundle; the Rust linker also ad-hoc signs arm64 binaries. A copy downloaded with the dmg carries the quarantine of its app; the README gives the `xattr` command that the app's install already documents.
- Workflows: the macOS job of `package.yml` sets up Rust (`./.github/actions/setup-rust`), adds the targets `aarch64-apple-darwin` and `x86_64-apple-darwin`, and runs `npm run build:cli -- --arch arm64` and `-- --arch x64` before packaging; the Windows job and the package job of `package-linux.yml` set up Rust and run `npm run build:cli`. The `pull_request` paths of `package-smoke.yml` gain `crates/board-cli/**` and `crates/board-io/**`. `.agents/skills/opencode-batch/scripts/gate.sh --pkg` runs `npm run build:cli` before `npm run package -- --dir`.
- Packaged smoke: `e2e-packaged/cli.spec.ts` starts the packaged app, reads `process.resourcesPath` from it (the AppImage is extracted while it runs), lists `bin/` there, runs `bin/ttufx version` with `execFileSync` while the app is open, and compares with `package.json`.
- Where the binary is, per system, goes in the README: `TimeToUnfix.app/Contents/Resources/bin/ttufx`, `%LOCALAPPDATA%\Programs\TimeToUnfix\resources\bin\ttufx.exe` (per-user NSIS), `/opt/TimeToUnfix/resources/bin/ttufx` (deb); inside the AppImage only after `--appimage-extract`.

### D12. Tests

- `crates/board-cli/tests/*.rs` run the real binary (`env!("CARGO_BIN_EXE_ttufx")`) with `std::process::Command` in a temporary folder (one per test, under `std::env::temp_dir()`, removed at the end), checking exit codes, outputs and file bytes. A helper module `tests/common/mod.rs` holds `run(args, stdin) -> (code, stdout, stderr)`, `temp_dir()` and a PNG builder like the one of `command_images.rs`. Test names: the scenario in snake case, `<Requirement> › <Scenario>` in the doc comment. Commands of the tests are validated against the output of `ttufx schema` in `apply`-helper calls, as `board-core`'s command tests do with the language schema.
- The read-only folder scenario runs on Unix only (`#[cfg(unix)]`, permissions `0o555`); a run as root would bypass it and is not a case of the CI.
- `e2e/agent-cli.spec.ts` (Chromium): builds the binary with `bash scripts/cargo.sh build -p board-cli` in `beforeAll` (generous timeout, a no-op when up to date; the e2e workflow already sets up Rust), writes a file with `ttufx new` and `ttufx apply` in a temporary folder, and opens it through the real chooser (`openFile` of `e2e/helpers/files.ts`); a helper `e2e/helpers/cli.ts` runs the binary.
- The config rule that every scenario is verified "through the UI with real user gestures": the user interface of `ttufx` is the terminal; its tests run the real binary with real arguments and real files, which is its end-to-end path. The one scenario that involves the app is the e2e above.

### D13. Shell and HostAdapter

Nothing of this change goes through the HostAdapter, the IPC or the preload: the command line runs outside the app and reaches the file system itself, as a shell. The page and the Electron shell are unchanged (the only shell-side changes are packaging configuration and tests).

## Risks / Trade-offs

- [A command line writes a file that a window has open; saving from the window later drops the command line's changes] → Documented in the help and the README; no lock in this version.
- [The x64 macOS binary is cross-built on an arm64 runner and never run in CI (the smoke runs the arm64 app only)] → Pure Rust, no C dependency; the x64 app is packaged and checked for the file by the `afterPack` hook. Same limit as the x64 app today.
- [The AppImage hides its resources] → The README says to extract it; the deb is the form to use for an agent on Linux.
- [Moving `file.rs` to `board-io` touches the binding] → A pure move with a re-export; the binding's tests and the e2e suite are unchanged and must stay green.
- [Gatekeeper may block the binary of a downloaded app from a terminal] → README: the `xattr -dr com.apple.quarantine` already documented for the app covers the binary inside it.
- [Cards are refused] → Clear error and an alternative (an image by path); a later change can share a generated catalog.
- [`new` makes an empty document, not the starting Base of a window] → Recorded in D5 as a reading of the brief for the owner to confirm.

## Migration Plan

No file format change: `ttufx` writes format version of the codec as the app does. Rollback is removing the crate, the scripts and the packaging entries; nothing else depends on them.

## Choices made during apply

- D3: `unlisted` is test tooling in `layering.rs`, so it was written whole in the Red commit
  rather than as a `todo!()` stub (an implementation commit may not touch a test file); the test
  proves the refusal on a made-up list (`board-nothing`).
- D1: a usage error with `--json` also prints `{"ok":false,"error":{"code":"usage",...}}` on the
  standard output (the usage still goes to the standard error), so that every run with `--json`
  prints one JSON value, as the requirement says. A text error on the standard error ends with its
  code in parentheses (`(invalidFile)`). Error codes of the command line itself, beside those of
  the language: `usage`, `fileExists`, `unreadableFile`, `unwritableFile`, `invalidFile`,
  `fileFormatTooNew`.
- D6: an `apply` run that fails while the commands are read or prepared (not JSON, not a command,
  an image path that cannot be read, a card) prints no result: nothing was applied. `new` and
  `apply` print `{"ok":true,"file":...}` and `Wrote <file>.`.
- D10: `validate` opens the file with `board_io::open_bytes` (the same answer as `check_file`, which
  a test of `board-io` guards) and prints `ok: <file> opens in the app` then the warnings.
- D11: the macOS and Windows jobs of `package.yml` install the pinned toolchain with `rustup`
  (and the two Apple targets) rather than `./.github/actions/setup-rust`, which also builds the
  wasm-bindgen CLI that these jobs do not need.

## Open Questions

- Whether a later version should put `ttufx` on the `PATH` (a symlink in `/usr/local/bin` from the deb, an App Paths entry on Windows, a menu item on macOS). Does not change this change's specs.
