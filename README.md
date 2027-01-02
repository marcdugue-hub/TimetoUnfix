# TimeToUnfix

A desktop editor (macOS, Windows, Linux) to draw unFIX organization diagrams on an infinite canvas, with a library of unFIX symbols. Free, open source, non-commercial.

> **Test version, no warranty / Version de test, sans garantie.** See [below](#test-version-no-warranty).

The version in this repository covers the Base level. Product intent: [`docs/prd.md`](docs/prd.md). Decisions: [`docs/decisions/`](docs/decisions/README.md). Open questions: [`docs/open-questions.md`](docs/open-questions.md).

## Install

Download the file for your system from the Releases page of the repository.

| System | File | Install |
|---|---|---|
| macOS (Apple silicon) | `TimeToUnfix-<version>-mac-arm64.dmg` | Open the dmg, drag the app to Applications |
| macOS (Intel) | `TimeToUnfix-<version>-mac-x64.dmg` | Same |
| Windows (64 bits) | `TimeToUnfix-<version>-win-x64.exe` | Run it; it installs for your user only, no administrator rights |
| Linux, any distribution | `TimeToUnfix-<version>-linux-x86_64.AppImage` | `chmod +x` the file, then run it |
| Linux, Debian and Ubuntu | `TimeToUnfix-<version>-linux-amd64.deb` | `sudo apt install ./TimeToUnfix-<version>-linux-amd64.deb` |

Each release carries `SHA256SUMS.txt`: compare the checksum of the file you downloaded with it before you install.

### File association

The package declares `.ttufx` as a document type of the application (decision 0043), so a double click on a document opens it, and a `.ttufx` can be opened from the file manager.

- **macOS**: the app's `Info.plist` declares the type as an editor of `.ttufx`. Install the app in Applications, then open a `.ttufx` once; macOS remembers the application for the type. If another app took it, select the document, Get Info, Open with, then Change All.
- **Windows**: the installer registers the type for your user only (no administrator rights), which is why a `.ttufx` opens when you double click it right after the installation. An unsigned build may still show SmartScreen on the first start (see below), not on the document.
- **Linux, deb**: the package registers the mime type `application/x-ttufx` and its glob. Use the file manager's "Open with" once if another application claimed the type. **AppImage**: the type is in the desktop entry of the AppImage, but a copied AppImage carries no mime database entry; a right click, "Open with", then "TimeToUnfix" once is enough.

Opening a document that is already open brings its window to the front instead of opening a second one. The File menu's **Open Recent** submenu lists the last ten files; the list is kept in the application's user data folder, never in the document, and **Clear menu** empties it.

## Export

The Export button of the top bar (or Cmd/Ctrl+Shift+X, or File, Export in the desktop app) takes the
whole drawing out as a picture for a slide, a document or a chat. The dialog offers:

- **SVG**: a self-contained file. The bundled fonts the texts use are embedded, the images are embedded, the
  text stays text, and it holds no script and no address of the outside. A text with no font of its own keeps the system
  stack, so another machine may draw it with another face. The text of a shape is a `foreignObject`: browsers and recent
  Inkscape draw it, some slide software does not; use the PNG there.
- **PNG** at x1, x2 or x4 (x2 by default), rasterized from the same drawing. The size is shown in the dialog; a size over
  16 384 pixels on a side or 100 megapixels is refused with a message, choose a smaller scale or the SVG.
- **Background** (the board color, or transparent) and **Grid** (the dot grid). The choices you change are kept in the
  document, with no undo step and no modified mark: they reach the file the next time you save.

The file holds the shapes only (no selection, handle, guide or toolbar), with a margin of 32 units. Exporting a
selection, a frame or a PDF is not offered.

## Command line

Every package carries `ttufx`, a command-line tool that creates, reads and changes `.ttufx` documents without opening the app, for an agent or a script. It applies the command language of the app (the same core, the same image pipeline, the same file codec) and writes files the app opens like any other.

```
ttufx new plan.ttufx --lang en --title "Retail"   # a new document of one empty page
ttufx apply plan.ttufx commands.json              # a JSON array or JSON Lines of commands; - or nothing reads the standard input
ttufx describe plan.ttufx                         # the document as a tree, with its warnings
ttufx kinds                                       # the kinds of elements
ttufx schema                                      # the JSON Schema of the commands
ttufx validate plan.ttufx                         # why a file cannot be opened, or its warnings
ttufx render plan.ttufx --page 1 --out page.png   # draw a page, a frame, elements or the presentation with the app
ttufx version                                     # the version of the app
ttufx help                                        # the help; ttufx <subcommand> --help for one subcommand
```

- `--json` on any subcommand prints exactly one JSON value on the standard output, errors included; without it the output is text and errors go to the standard error.
- Exit codes: `0` success, `1` a command could not be applied or the target of a render cannot be drawn, `2` usage error, `3` a file could not be read, decoded or written, `4` the app that renders could not be found, started or could not render.
- `apply` is all or nothing: the file is written once, when every command succeeded; at the first failing command it prints the results before it and the error with the index of the command, and the file stays byte for byte as it was. A file is written through a temporary file in the same folder and a rename, so a failed run never leaves a broken file.
- An image may be given by its path, `"image": {"path": "logo.png"}`, read from the folder of the commands file (the working directory for the standard input), as well as by its base64 bytes. The official cards cannot be placed by `ttufx` in this version: place them in the app (Cards).
- A file open in the app may be written: the app reads a file only when it opens it, so the window does not see the change until the file is opened again, and saving from that window replaces what `ttufx` wrote.

### Rendering

`ttufx render` lets an agent see what it built: it writes what the Export dialog of the app gives for one target, drawn by the app itself (the same text layout, the same export code).

```
ttufx render plan.ttufx --page 1 --out page.png                    # a page by its position (from 1) or its name, the whole drawing
ttufx render plan.ttufx --frame Intro --format svg --out intro.svg  # a frame by its name or its id
ttufx render plan.ttufx --selection-of s3,s7 --out part.png         # elements of one page, by their ids (ttufx describe)
ttufx render plan.ttufx --presentation --format pdf --out deck.pdf  # the presentation, one page per slide
ttufx render plan.ttufx --presentation --out slides                 # one image per slide: slides/slide-01.png, slide-02.png, ...
```

- The format is PNG unless `--format svg` or `--format pdf` says otherwise. The scale and the Background start from the choices the document records (the last export of the dialog), else x2 and on; `--scale 1|2|3|4` (PNG only) and `--no-background` replace them; the Grid follows the dialog. An existing output is replaced; the document is never written.
- The file and the target are checked before the app starts: a missing file, an unknown page, frame or element is reported at once, with the pages and frames the document holds.
- The app is found from `--app <path>`, else the environment variable `TTUFX_APP`, else the app this `ttufx` ships in. A path may be the executable of the app, a `.app` bundle on macOS, or a checkout of this repository: in development run `npm run build && npm run build:electron`, then `TTUFX_APP=<repository root> ttufx render ...` (or `--app .`), with the `ttufx` of `bash tooling/scripts/cargo.sh build -p board-cli` (`temp/target/debug/ttufx`).
- A render starts its own short-lived, hidden instance of the app (no window, no Dock icon, no taskbar entry, a temporary profile removed afterwards): it works while the app is open, even on the same file, and never touches the open windows or the recent files. A render reads the file on disk, not the unsaved state of a window.
- On Linux with no display (neither `DISPLAY` nor `WAYLAND_DISPLAY`), `ttufx` starts the app with Chromium's headless platform; `xvfb-run -a ttufx render ...` works too.

`ttufx` is not put on the `PATH`. It is inside the installed app:

| System | Path |
|---|---|
| macOS | `/Applications/TimeToUnfix.app/Contents/Resources/bin/ttufx` (the binary of the architecture of the dmg) |
| Windows | `%LOCALAPPDATA%\Programs\TimeToUnfix\resources\bin\ttufx.exe` |
| Linux, deb | `/opt/TimeToUnfix/resources/bin/ttufx` |
| Linux, AppImage | inside the image only: `./TimeToUnfix-<version>-linux-x86_64.AppImage --appimage-extract` writes `squashfs-root/resources/bin/ttufx` |

On macOS, the quarantine mark of a downloaded app covers the tool too: remove it as for the app (see Unsigned builds, `xattr -dr com.apple.quarantine "/Applications/TimeToUnfix.app"`). On Windows, SmartScreen does not check a program started from a terminal.

To build it from the sources for this machine: `npm run build:cli` (it lands in `temp/target/cli/<os>-<arch>/`).

## Agent skill

The app ships a skill that teaches an AI agent (Claude Code, opencode or any other) to build unFIX diagrams, workshop boards and presentations with `ttufx`: what a `.ttufx` file is, how to call `ttufx` and look at its work with `ttufx render`, a short unFIX modelling guide, a working method and six tested recipes (one diagram per Base type, a workshop board and a progressive presentation).

- In the app, the **Agent skill** button (top right, first of the Display group) opens a dialog with two installs: **Install for Claude Code** copies the skill to `~/.claude/skills/timetounfix/`; **Copy to a folder…** asks for a folder and copies it to `<folder>/timetounfix/` (for opencode or another agent). An existing `timetounfix` folder is replaced only after a question. The installed `SKILL.md` names the absolute paths of the `ttufx` and of the app of this installation: install again after an update or a move of the app.
- The web build (the dev bench) shows the button disabled: the install needs the desktop app.
- The skill lives in `assets/agent/skill/timetounfix/` of the repository (`SKILL.md`, `references/`, `recipes/`) and in `skill/timetounfix/` of the resources of every package. Its recipes are applied by `cargo test` (`crates/board-cli/tests/recipes.rs`: no error, no warning), and its text is checked against the commands, subcommands and kinds of `ttufx` (`tooling/scripts/agent-skill.test.ts`, `crates/board-cli/tests/skill.rs`).
- In development (`npm run dev:desktop`), the installed skill names the `ttufx` of the checkout, the output of `npm run build:cli` (`temp/target/cli/<os>-<arch>/ttufx`), else `temp/target/release/ttufx`: run `npm run build:cli` first. It names the checkout as the app, which `ttufx render --app <checkout>` takes once `npm run build && npm run build:electron` have run.
- An AppImage runs from a temporary mount: the paths written by its install hold only while it runs. On Linux, install the deb for agents.

### Live mode

An agent can also drive the open windows live, through `ttufx mcp` (an MCP server over stdio): the user watches each command and undoes it with Cmd/Ctrl+Z like a gesture. It is off by default. In the Agent skill dialog, turn on **Allow agents to control TimeToUnfix**: the dialog shows a token and an MCP configuration (the path of `ttufx`, `args: ["mcp"]`, `TTUFX_TOKEN` and `TTUFX_SOCKET`) to paste into the agent (`.mcp.json` for Claude Code, `opencode.json` for opencode; the skill gives both). The app listens on a local socket of its user data folder (a named pipe on Windows), never on a network port, and refuses a request without its token. While an agent is connected, a badge shows it in the top bar; **Disconnect** or turning the preference off ends its session, and **Regenerate** changes the token. Decision 0098.

## Unsigned builds

These builds are **not signed**: there is no code-signing certificate yet (and so no automatic update). The operating system warns before the first start. This is expected; it does not mean the file is damaged.

Check what you downloaded first. Put `SHA256SUMS.txt` next to the file and run `sha256sum --check --ignore-missing SHA256SUMS.txt` (macOS: `shasum -a 256 --check --ignore-missing SHA256SUMS.txt`; Windows PowerShell: `Get-FileHash <file>` and compare with the line of the file). The release is built by the `Package` workflow of this repository from a version tag.

### macOS

The app is ad-hoc signed (so that it can run on Apple silicon) but not by a developer Apple knows. Gatekeeper says that it cannot verify the app.

- On macOS 15 (Sequoia) and later: try to open the app once, then System Settings, Privacy and Security, scroll to the message about "TimeToUnfix", and choose Open Anyway.
- On older macOS: right-click (or Control-click) the app and choose Open, then Open again.
- Or, in a terminal, remove the quarantine mark that the download added: `xattr -dr com.apple.quarantine "/Applications/TimeToUnfix.app"`.

### Windows

SmartScreen shows "Windows protected your PC". Choose More info, then Run anyway.

### Linux

- AppImage: `chmod +x TimeToUnfix-<version>-linux-x86_64.AppImage`, then run it. On Ubuntu 24.04 an AppImage needs FUSE 2: `sudo apt install libfuse2t64`. Without FUSE, run it with `APPIMAGE_EXTRACT_AND_RUN=1 ./TimeToUnfix-<version>-linux-x86_64.AppImage`.
- deb: `sudo apt install ./TimeToUnfix-<version>-linux-amd64.deb` installs the app in `/opt/TimeToUnfix` and adds it to the application menu.
- Sandbox: an AppImage cannot carry the setuid sandbox helper of Chromium. Where the system also refuses unprivileged user namespaces (Ubuntu 23.10 and later), the AppImage and its `ttufx render` run **without the Chromium sandbox** (decision 0100). The deb keeps the sandbox: prefer it on Debian and Ubuntu.

## Develop

Needs Node.js (see `.nvmrc`) and Rust (see `AGENTS.md` for the setup).

```
npm ci
npm run dev            # the web page on http://localhost:5173 (test and dev bench)
npm run dev:desktop    # the Electron app, unpackaged (on a Mac it first names the Electron bundle of node_modules TimeToUnfix, see AGENTS.md)
npm run build:cli      # the command-line tool ttufx for this machine
npm run package -- --dir   # a package for this system, without installer (needs npm run build, build:electron and build:cli first)
```

All commands are listed in [`AGENTS.md`](AGENTS.md).

## Online server (development)

The server of the online mode is `crates/board-server` (decision 0107). On a Mac, `npm run dev:online` starts it with the page and prints the address of a board to open in two browsers. Its image holds the page built beforehand:

```sh
npm run build
docker build -f crates/board-server/Dockerfile -t ttufx-board-server .
docker run --read-only --tmpfs /tmp -v ttufx-data:/data -p 7171:7171 ttufx-board-server
```

Every limit is in `/data/board-server.toml` (edit it in the volume, then restart); the documents are in `/data/board-server.sqlite`; `/healthz` answers `ok`; the log is JSON lines on the standard output. A deleted board stays in the trash of the documents page for `trash_seconds` (30 days by default), then is removed for good at the next collection of unused images. The server keeps versions of each changed board for its owners (Versions on the documents page): one before the first change of every `version_interval_seconds` (one day by default), kept `version_retention_seconds` (7 days), at most `max_versions_per_document` (20) per board, the version requests limited by `max_version_requests_per_minute` (30) per owner. The privacy page (`https://<server>/privacy`, linked from the sign-in, documents and guest name screens) shows the contact of `privacy_contact` and the country of `privacy_country` (two letters, ISO 3166-1, such as `CA`): set both in `/data/board-server.toml` only, never in the repository (decision 0119); an owner deletes its account and the boards it owns alone with Delete my account on the documents page. An owner imports a `.ttufx` file as a new board from the documents page: `max_import_bytes` (100 MiB by default) bounds the file, `max_import_entries` (10 000) and `max_import_unpacked_bytes` (256 MiB) bound what its archive unpacks to. Owners sign in with Google or Microsoft (decision 0111) and guests and readers join by the links of the Share dialog (decision 0112); to put the server on the internet, follow [Deploying the online server](#deploying-the-online-server).

A board opens at `https://<server>/?board=<name>` (decision 0108). When the connection is lost (a network drop, a restart of the server), the page shows "Reconnecting…", turns read-only and joins again on its own, then shows the board as the server holds it. The server sends a content security policy with the page.

## Deploying the online server

The repository holds what a deployment needs, with placeholders only (decision 0127): `deploy/compose.yml` (the hardened container: external network `edge`, no published port, no capability, read-only root file system, 2 vCPU and 2 GB of RAM, the named volume `ttufx-data`), `deploy/Caddyfile` (the proxy: TLS, WebSockets, `ttufx.` redirected to `timetounfix.`, the server's own security policy as a default) and `deploy/board-server.toml` (the configuration of a deployed server, every guard documented). Copy them to the server and replace the placeholders there, never in the repository: the domain `example.org`, the account `your-account`, the client ids and secrets, the admin's address.

This guide is for any self-hoster. The reference production instance is not deployed from this repository: its operator deploys a published `server-vX.Y.Z` release, following the Operator notes of its GitHub Release (decision 0152).

### OpenID Connect clients

Owners sign in with Google or Microsoft (decision 0111). Register one client per provider, with the public address of the server (`public_url`, such as `https://timetounfix.example.org`):

1. **Google**: in the Google Cloud console, create an OAuth client of type "Web application", with the authorised redirect URI `<public_url>/auth/google/callback`.
2. **Microsoft**: in Microsoft Entra, register an application for "Accounts in any organizational directory and personal Microsoft accounts", with the Web redirect URI `<public_url>/auth/microsoft/callback`; create a client secret; under Token configuration, add the optional ID claims `email` and `xms_edov` (without `xms_edov` a work account is refused as unverified).

Write each client id and secret under `[providers.google]` and `[providers.microsoft]` of the configuration file.

### Configuration and data

The container reads `/data/board-server.toml` in the volume `ttufx-data` (mounted on `/data`), next to the database `/data/board-server.sqlite` and the images. A new volume receives a minimal file from the image: replace it with a filled-in copy of `deploy/board-server.toml` (`public_url`, the providers, the `[[owners]]` whitelist with one `admin = true`, `trust_address_roles = false`, the privacy contact and country), then restart the container. The secrets live only in that file. HSTS is left out of the Caddy example on purpose: add it once the domain is settled.

### Theme

A server may give the screens outside the board (sign-in, documents page, privacy page, the dialogs of those screens) its own colours, fonts and logo, without a fork and without a release (decision 0135). Copy the placeholder theme `deploy/theme/` into the volume, for example to `/data/theme`, change it there, and set `theme_dir = "/data/theme"` in `/data/board-server.toml` (the theme directory may not be the data directory nor hold it). Its top level may hold:

- `theme.css`: any CSS, trusted like the configuration, meant to set the public tokens of decision 0132 (`apps/editor/src/app/theme/tokens.ts` lists them; a renamed token is a breaking change). It never sets `--ttufx-font-base`, the font of the boards: the server refuses a `theme.css` that names it (`theme-refused`, reason `font-base`). A theme styles the online screens only, never the board, its toolbars or the desktop app.
- fonts (`.woff2`) with their `@font-face` in `theme.css`, and a logo (`.svg`, `.png` or `.webp`), referenced by relative URLs: the page's security policy allows styles, fonts and images from the server only, so a remote URL is blocked by the browser.
- `theme.json`: `{ "logo": "logo.svg", "logoAlt": "<name of the organisation>", "logoLink": "https://<its site>" }`, `logoLink` optional and `https` only. The logo shows on the sign-in screen, at the start of the documents page header and above the privacy page title; its alt text names it (and its link) for assistive technologies. An invalid `theme.json` drops the logo only.

The server serves only those top-level files with the extensions `.css`, `.json`, `.woff2`, `.svg`, `.png`, `.webp` and `.ico`, never a sub-directory, a hidden file or a symbolic link, each at most `max_theme_file_bytes` (1 MiB by default) and the whole theme at most `max_theme_bytes` (5 MiB; beyond, no theme is served). Refused files are logged as `theme-refused`, a missing `theme_dir` as `theme-missing` at start. The files are read at each request and sent with `Cache-Control: no-cache`: a changed theme shows at the next load of the page, without a restart. Remove `theme_dir` to go back to the neutral default.

### Page templates

The server offers signed-in owners a read-only catalogue of page templates (decision 0145), versioned with TimeToUnfix: the folder `assets/templates/` of the repository, copied into the image at `/srv/templates`. The owner adds a template by saving a document of exactly one page from the app as `assets/templates/<id>.ttufx` (`<id>`: 1 to 64 lowercase letters, digits and hyphens, starting with a letter or a digit), then running the catalogue test (`assets/templates/README.md`). Nothing in the interface publishes to the catalogue, and the server has no write route for it.

The server reads `templates_dir` once at start (`templates_dir = "/srv/templates"` in `deploy/board-server.toml` and in the image's own configuration) and checks every file like an imported board: the one-page rule, the codec's rules, the document validation, the image pipeline and the caps `max_template_bytes` (5 MiB per file), `max_templates` (100) and `max_catalogue_bytes` (50 MiB in all). A refused file is left out and logged `template-refused` with its reason; a catalogue over a whole-catalogue cap is served empty and logged `catalogue-refused`; a missing folder is logged `templates-missing`; then `catalogue-loaded` gives the number of templates served. After an upgrade, check the start log for these lines. Only signed-in owners read `/catalogue` and `/catalogue/<id>`; guests, readers and anonymous callers are refused.

A catalogue change ships with a new image version: merge the change to `assets/templates/`, publish the image and upgrade (below); it rolls back with the previous image version, with no database migration and no change to the volume. A volume made before the catalogue keeps its old `/data/board-server.toml` without `templates_dir`, and its catalogue stays empty: add `templates_dir = "/srv/templates"` to that file once, then restart the container.

Each signed-in owner also keeps personal templates (decision 0147): the card Templates of the documents page, Export as template in the menu of a page, and the template editor at `/?template=<id>`. They are stored in the database, one checked one-page `.ttufx` file each with its images, outside the image quota of the boards. Two limits of `/data/board-server.toml` bound them: `max_personal_templates` (100 per owner) and `max_personal_template_bytes` (5 MiB per template), so an owner holds at most 500 MiB of templates with the defaults; every write of a file also takes the owner's import slot and respects `min_free_disk_gb`. Templates are deleted with their owner's account.

Each signed-in owner also classifies its boards in folders one level deep (decision 0149): a default folder named after the given name of its sign-in (or shown "Default folder"), which cannot be renamed or deleted, and folders of its own made from New folder on the documents page; a board belongs to one folder of its creator and moves with Move to in its More menu, co-owners see it under Shared with me grouped by the creator's folder. One limit of `/data/board-server.toml` bounds them: `max_folders_per_owner` (100 per owner, the default folder included; 0 is refused at start). Folders are deleted with their owner's account.

Each board row of the documents page shows a preview of the board's first page (decision 0151), drawn by the editor of a signed-in owner when the board is opened or its first page changes, and kept by the server with the board's revision; a board not opened since shows a neutral placeholder. One limit of `/data/board-server.toml` bounds it: `max_thumbnail_bytes` (262144 bytes per preview; 0 is refused at start). Previews are deleted with their board.

### Publishing the image

The workflow `Server image` (`.github/workflows/server-image.yml`) builds `crates/board-server/Dockerfile` for `linux/amd64` and pushes `ghcr.io/<account>/ttufx-board-server:<version>`, one exact version tag, never `latest`, and refuses a version that already exists. Start it by pushing a tag `server-v1.2.3` or by hand with the version `1.2.3`. Without GitHub, when the owner asks for it, the same image is built on the Mac and loaded on the server over SSH:

```sh
node tooling/scripts/ship-server-image.ts --host <ssh host> --image ghcr.io/<account>/ttufx-board-server --version 1.2.3 --dry-run   # prints the steps
node tooling/scripts/ship-server-image.ts --host <ssh host> --image ghcr.io/<account>/ttufx-board-server --version 1.2.3
```

### Upgrade

Back up the volume first (for example `docker run --rm -v ttufx-data:/data -v "$PWD":/backup busybox tar czf /backup/ttufx-data.tgz /data`). Set the new exact version in the `image:` line of `compose.yml`, then run `docker compose pull && docker compose up -d`. A weekly `docker compose pull` never moves the server, since its tag is exact.

### Rollback

Put the previous exact version back in the `image:` line of `compose.yml`, then run `docker compose pull && docker compose up -d`. If the newer server changed the database, restore the backup of the volume taken before the upgrade.

## Cross-browser smoke

The whole end-to-end suite runs on Chromium. A small smoke (decision 0126) checks that guests of an online board on Firefox and Safari get the same board: join by a guest link, create, move and edit a Post-it, undo and redo, the fit of its text against Chromium, paste a text, follow the facilitator's page and the presentation, the reconnection banner. It also runs the tap-only touch tests in WebKit with the iPhone and iPad profiles. Browsers covered: Firefox and WebKit (Safari's engine) on the desktop, WebKit iPhone and iPad for the tap-only tests.

```sh
npx playwright install firefox webkit   # once per machine (Chromium is already installed for the suite)
npm run test:smoke
```

It runs locally (on a Mac, closest to Safari) and through the `Cross-browser smoke` workflow, started by hand; never on pull requests.

## Releasing

The version of the app is the `version` of `package.json`; a release is the tag `v<version>`.

1. In a pull request, bump the version: `npm version <version> --no-git-tag-version` (for example `0.2.0`, or `0.2.0-rc.1` for a pre-release). Merge it.
2. Run the `Cross-browser smoke` workflow by hand on the merge commit (Actions tab, Run workflow) and wait for it to pass.
3. Tag the merge commit and push the tag: `git tag v<version> && git push origin v<version>`.
4. The `Package` workflow checks that the tag and `package.json` agree, builds the page and the core once on Linux, packages and smoke-tests the three systems, and creates a **draft** GitHub Release with the installers and `SHA256SUMS.txt`. A tag with a suffix (`v0.2.0-rc.1`) is marked as a pre-release.
5. Download and try an artifact, read the draft, then publish it by hand. The workflow never publishes.

To test the packaging without releasing, run the `Package` workflow by hand (Actions tab, Run workflow): it packages and smoke-tests the three systems and keeps the files with their checksums as the artifact `release-files`, and publishes nothing. The repository is public since 2026-12-02 (decision 0099), so its hosted runners are not billed.

## Test version, no warranty

TimeToUnfix 1.0 is published **for testing only**. It is not a finished product and it is not meant for work whose loss or error would cause harm.

The application, its command-line tool `ttufx`, its agent skill, its live mode and its code are provided **"as is", without warranty of any kind**, express or implied, including, without limitation, the warranties of merchantability, fitness for a particular purpose, accuracy, and non-infringement. The author makes no promise of correction, support, updates or availability.

To the fullest extent permitted by applicable law, **the author and the contributors shall not be liable** for any claim or damage, direct or indirect, incidental, special or consequential, arising from the use of, the inability to use, or the results of the application, its tools or its code, including, without limitation, loss or corruption of data, files or documents, loss of work, interruption of business, damage to equipment or software, security incidents, and the actions taken by AI agents connected to the application through the command line or the live mode. You use them at your own risk and you alone are responsible for the documents you make, keep and share with them, and for the agents you allow to control them. Keep copies of your documents.

By installing or using TimeToUnfix you accept these terms. They repeat and complete the disclaimer of warranty and the limitation of liability of the licenses under which the code is published (sections 7 and 8 of the Apache License 2.0, the last paragraph of the MIT License), which prevail where they give the author a wider protection. Nothing in them limits a liability that the applicable law does not allow to limit.

### Version de test, sans garantie (français)

TimeToUnfix 1.0 est publié **uniquement à des fins de test**. Ce n'est pas un produit fini et il n'est pas destiné à un travail dont la perte ou l'erreur causerait un préjudice.

L'application, son outil en ligne de commande `ttufx`, son skill pour agents, son mode en direct et son code sont fournis **« en l'état », sans aucune garantie**, expresse ou implicite, notamment de qualité marchande, d'adéquation à un usage particulier, d'exactitude ou d'absence de contrefaçon. L'auteur ne s'engage à aucune correction, assistance, mise à jour ni disponibilité.

Dans toute la mesure permise par la loi applicable, **l'auteur et les contributeurs ne pourront être tenus responsables** d'aucune réclamation ni d'aucun dommage, direct ou indirect, accessoire, spécial ou consécutif, résultant de l'utilisation, de l'impossibilité d'utiliser ou des résultats de l'application, de ses outils ou de son code, notamment la perte ou l'altération de données, de fichiers ou de documents, la perte de travail, l'interruption d'activité, les dommages au matériel ou aux logiciels, les incidents de sécurité et les actions des agents d'IA connectés à l'application par la ligne de commande ou le mode en direct. Vous les utilisez à vos propres risques et vous êtes seul responsable des documents que vous créez, conservez et partagez avec eux, ainsi que des agents que vous autorisez à les piloter. Gardez des copies de vos documents.

En installant ou en utilisant TimeToUnfix, vous acceptez ces conditions. Elles reprennent et complètent l'exclusion de garantie et la limitation de responsabilité des licences sous lesquelles le code est publié (articles 7 et 8 de la licence Apache 2.0, dernier paragraphe de la licence MIT), qui s'appliquent lorsqu'elles protègent davantage l'auteur. Rien dans ces conditions ne limite une responsabilité que la loi applicable interdit de limiter. En cas de divergence, la version anglaise fait foi.

## License

MIT or Apache-2.0, at your option: [`LICENSE-MIT`](LICENSE-MIT), [`LICENSE-APACHE`](LICENSE-APACHE). Every package also carries the license of Electron (`LICENSE.electron.txt`), the notices of Chromium (`LICENSES.chromium.html`) and `THIRD_PARTY_NOTICES` for the bundled artwork. Official unFIX images are documentation only and are never bundled in the app.

The unFIX material in this repository (the notes and official images of [`docs/business_needs/unfix/`](docs/business_needs/unfix/), and the official cards of [`assets/cards/`](assets/README.md#official-unfix-cards), the only official images bundled in the app) is not covered by the code license: it is the work of unFIX / M3K, published under **CC BY-NC-SA** ("unFIX, (c) M3K, CC BY-NC-SA, https://unfix.com/"), and it may be shared and adapted for non-commercial purposes only, with attribution and under the same license. TimeToUnfix is an independent project, not endorsed by unFIX or M3K. unFIX is a trademark of its owner.
