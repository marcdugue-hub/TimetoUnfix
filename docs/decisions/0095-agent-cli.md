# 0095 — The command line `ttufx`

- **Date**: 2026-11-27
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #199)
- **Change**: `agent-cli` (issue #199, UI batch 2026-11-22), third change of the agent block, after
  `agent-commands` (decision 0093) and `agent-commands-board` (decision 0094).
- **Builds on** decision 0093 (the command language, `describe`, `kinds`, the JSON Schema),
  decision 0094 (the board vocabulary, images from base64 taken in by the channel), the `.ttufx`
  codec (decision 0012) and the packaging (decision 0019).

## Context

The command language lives in the core and was reached only through an open board. An agent or a
script needs to create, read and change `.ttufx` files on disk from a terminal, on the three
systems the app ships on, without opening the app.

## Decisions

1. **A crate `crates/board-cli` builds the binary `ttufx`**, a shell like the binding: it may use
   the editor (`board-core`), the codec (`board-file`) and the model; the editor still cannot reach
   the codec. Seven subcommands in English: `new`, `apply`, `describe`, `kinds`, `schema`,
   `validate`, `version`; `--json` on each prints exactly one JSON value on the standard output,
   errors and usage errors included; exit codes 0 ok, 1 command error, 2 usage, 3 file error.
   Arguments are parsed by hand (no `clap`).
2. **The glue between editor and codec moves to a crate `board-io`** (save, open, check, images
   taken in by `prepare_command_images`, and the new `encode_base64`), which the binding re-exports
   as `file` and the command line calls: the page and `ttufx` give the same document for the same
   commands, by the same code. `layering.rs` lists every crate of the workspace and fails on one it
   does not know.
3. **`apply` is all or nothing for one run**: every command is read (JSON array or JSON Lines) and
   prepared before any is applied, they are applied in order on the session of the file, the first
   failure stops the run and nothing is written; the file is written once, through a temporary file
   in the same folder, synced and renamed over it. The commands act on the current page of the run
   (the first page of the file at the start).
4. **Images by path**: `ttufx apply` accepts `image: {path, name?}` besides the base64 bytes,
   read from the folder of the commands file (the working directory for the standard input) and
   turned into the bytes the shared step takes in; `ttufx schema` prints the language schema with
   that alternative at `/$defs/imageBytes`. The schema of the core is unchanged.
5. **Official cards are refused** by `ttufx` in this version (`unsupportedKind` at the `card`
   member, a message that sends to the app or to an image by path): their catalog and pictures
   belong to the page. A later change can share a generated catalog.
6. **`new` writes an empty document of one page** with the defaults of a new document, the
   language and the title of its options; it is not the starting Base a window shows when it opens
   without a file (made by the page), and it never overwrites a file. To be confirmed by the owner.
7. **Version and clock**: `ttufx version` and the manifest of every file it writes carry the
   `version` of `package.json` (read by `build.rs`); the time of a save comes from the system clock
   of the command line, a shell (the core still reads no clock).
8. **Packaging**: `npm run build:cli` builds `ttufx` natively into `target/cli/<os>-<arch>/`; each
   package carries it as the extra resource `bin/ttufx` (`bin/ttufx.exe` on Windows), one binary
   per architecture on macOS like the two dmg files (not universal); an afterPack hook fails the
   packaging when it is missing (electron-builder only warns). The packaging workflows build it on
   each system (the x64 macOS binary is cross-built on the arm64 runner); the packaged smoke checks
   that it is there and prints the version. It is not put on the `PATH`; the README says where it is.

## Consequences

- An agent can build a diagram with no window; a file open in the app may be written by `ttufx`,
  and the window does not see it until the file is opened again (no lock, no watch).
- Each package grows by one native binary of about 3 MB.
- The macOS and Windows packaging jobs now install the Rust toolchain (not the WASM tooling).
