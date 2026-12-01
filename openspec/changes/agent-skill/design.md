# Design

## Context

See proposal.md for the motivation. What exists:

- `ttufx` (`crates/board-cli`, changes `agent-cli` and `agent-render`): `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version`. `describe` ends with the warnings `outsideParent`, `orphan`, `basesOverlap` and `orientation` (`agent-commands`). `render --app` and `TTUFX_APP` accept the executable of the app, a `.app` folder or a checkout folder (one holding `electron/dist/main.js`); a packaged `ttufx` finds its app beside itself.
- The language of commands: `crates/board-core/schema/commands.schema.json` (its `properties.op.enum` lists the sixteen operations); elements are referenced by id, by label, or by a path of labels (`Acme/Payments`); `in` puts an element in a container or in a frame (an area); `duplicatePage` copies a page and makes it current; a new frame joins the end of the presentation.
- The package: `electron-builder.yml` ships `bin/ttufx` per system (`extraResources`); `scripts/after-pack.cjs` fails a package without it; the packaged smoke (`e2e-packaged/cli.spec.ts`) reads `process.resourcesPath` from the running app.
- The host adapter (`src/host/index.ts`): optional methods exist for what only the desktop has (`exportPdf?`); the web host omits them and the page disables the matching control. The preload (`electron/preload.ts`) exposes exactly the host functions as `window.ttufx`; every channel is checked in `electron/ipc.ts` and handled in `electron/handlers.ts`, with the shell's own words in `electron/labels.ts` (a copy of the page's dictionaries, decision 0018). The export of all pages already uses the folder chooser (`showOpenDialog` with `openDirectory` and `createDirectory`), attached to the window, titled in the window's language. `e2e-desktop/helpers/dialogs.ts` stubs `showOpenDialog`, `showSaveDialog` and `showMessageBox`.
- The top bar (`src/app/topBar.ts`, `src/app/Toolbar.tsx`): the Display group holds the Presentation button and the settings button (`BehaviorMenu`); a disabled command stays in place with `aria-disabled` and a tooltip saying why (the Export button of an empty document, `hint` of `IconButton`). The one-row width of the bar was measured at 376 pixels with the two buttons of the Display group (design D10 of `presentation-sequence`), each button adding about 38 pixels.
- Pictograms: `assets/pictos/` with its table in `assets/pictos/README.md` (the row of `assets/README.md` points to it); Lucide 1.55.0 (ISC) is the usual source.

## Goals / Non-Goals

**Goals:**

- A skill an agent can follow alone: where `ttufx` is, how to drive it, what a correct unFIX diagram is, how to check its work, and complete examples that are known to work.
- Recipes and skill text that cannot go stale silently: tests break when an operation, a subcommand or a kind disappears, or when a recipe stops building cleanly.
- One click from the app to install the skill with the paths of that app.

**Non-Goals:**

- The live mode (`agent-mcp`): only a placeholder section.
- Putting `ttufx` on the `PATH`, or installing for any agent other than Claude Code by name (other agents get "Copy to a folder…").
- Updating an installed skill automatically when the app is updated (the user installs again; the question asks before replacing).
- Placing official cards in recipes (`ttufx` refuses them in this version, `agent-cli`).
- Changing the core, the language, `ttufx` or the file format.

## Decisions

### D1. The skill folder and its two placeholders

`agent/skill/timetounfix/` holds:

- `SKILL.md`: front matter (`name: timetounfix`, a `description` that says when to use it: building or changing unFIX diagrams, workshop boards or presentations as `.ttufx` files); then the sections "TimeToUnfix and .ttufx files", "Calling ttufx", "The command language" (points to `ttufx schema` and `ttufx kinds`, and to `references/command-files.md`), "Modelling unFIX" (points to `references/unfix-modelling.md`), "Working method", "Recipes" (one line per recipe), "Live mode" (placeholder: "Not available yet: a later version of the app lets an agent drive an open window.").
- `references/command-files.md`: how a command file is shaped (array or JSON Lines, all or nothing per run, references by label and path of labels, `in`, `children`, `members`, pages, frames and the presentation, images by path), with short examples; every operation and kind it names is checked (D4). It never restates the schema: it ends by sending to `ttufx schema`.
- `references/unfix-modelling.md`: D2.
- `recipes/`: D3.

The examples of `SKILL.md` write `ttufx <subcommand>`. At its top, `SKILL.md` says: "In this skill, `ttufx` is the program at `{{TTUFX}}` and the app that draws is `{{APP}}`: run `"{{TTUFX}}"` by that path, and pass `--app "{{APP}}"` to `ttufx render` (or set `TTUFX_APP`)." The install replaces `{{TTUFX}}` and `{{APP}}` everywhere in `SKILL.md` only (the other files are copied unchanged). Alternative: write the path in every example. Rejected: the examples would be unreadable and the checks of D4 would have to parse paths.

Writing `--app` even in a package (where `ttufx` finds its app alone) costs nothing and makes the dev install work the same way.

### D2. The modelling guide

`references/unfix-modelling.md`, at most 200 lines, in the project's own words, derived from the project's `unfix-model` skill (`.agents/skills/unfix-model/SKILL.md`) and the files it routes to for the Base level (`unfix/01` to `05`, `unfix/02-lire-le-schema.md` for the visual norm, `unfix/17-regles-implicites.md`). It covers: the Base and its four types and their kinds (the outline carries the type, V8); the seven Crew types with their kind keys, orientation = role (V6) and placement (L1 to L8, Partnership left and Experience right, L4); Forums behind the streams (L7) and their ten kinds; Turfs behind streams (L8) and their four kinds; avatars and the lead (P1 to P3); stars and badges (A1 to A5); free labels (V11), no connectors between unFIX shapes (V9), the customer not drawn (V10); Bases do not overlap (B1); and what each `describe` warning means and how to fix it. Every creatable kind key of the families base, turf, crew and forum appears in backticks (checked, D4). Its header names its sources: unfix.com (the unFIX model by Jurgen Appelo, The unFIX Company) and the `unfix-model` skill of the TimeToUnfix repository, and says it is a summary, not the model. It does not use the French pattern library (`unfix/11`, CC BY-NC-SA) so that nothing of that license travels into the skill. Colors and proportions are left out: the kinds carry them.

### D3. The recipes

JSON arrays (readable, one command per element, accepted by `ttufx apply`), applied to a file made by `ttufx new` with no option. Each recipe starts with a `setDocument` giving its title. Names are invented for the recipes; none comes from the owner's workshop material (`unfix/export_miro/`, fiche 14) nor from the labels of the kit's examples (`unfix/15` §3), whose structure the Base recipes follow:

| Recipe | Base (kind) | Contents, after `unfix/15-kit-visuel-et-exemples.md` |
|---|---|---|
| `base-fully-integrated.json` | "Brightpath Learning" (`base`) | §3.1: Governance "Leadership Team" with two avatars (one lead); Turf "Courses" holding the Value Stream Crews "Course Team A", "Course Team B", "Course Team C" and "Learner Support"; Functional Forums "Design Guild" and "Content Guild"; Facilitation Crews "Product Owners" and "Learning Coaches" |
| `base-strongly-aligned.json` | "Parcelway" (`baseStronglyAligned`) | §3.2: Governance "Leadership Team"; Turf "Shipping" with "Inbound Team" and "Outbound Team"; Turf "Notifications" with "Messaging Team"; Partnership "Carrier Relations" (left); Experience "Customer Care" (right); Platform "Logistics Platform" |
| `base-loosely-aligned.json` | "Studio Kestrel" (`baseLooselyAligned`) | §3.3: Governance "Studio Board"; Value Stream Crews "Client Projects 1" to "3"; Capability "Data Science Team"; Technological Forums "Web Development" and "Mobile Development"; Facilitation "Delivery Management"; Experience "Account Management" |
| `base-fully-segregated.json` | "Seedbed Ventures" (`baseFullySegregated`) | §3.4: Governance "Venture Board"; Value Stream Crews "Venture One" and "Venture Two", each with a Disruption star; Market Forums "Retail Forum" and "Health Forum"; Capability "Security Team" and "Analytics Team"; Experience "Founder Experience"; Platform "Common Services" |
| `workshop-board.json` | none | One page "Workshop": three frames created one after the other (so side by side, left to right, and the slides in that order), "Customers", "Value streams" and "Needs"; in each, `in` the frame, a title text, an instruction text ("Write one customer group per Post-it.", …) and three Post-its, some empty, some with an example |
| `progressive-presentation.json` | "Harbor Bikes" (`base`) | One page per step, each with one frame around the Base: "1 · The Base" (the empty Base in the frame), "2 · Value streams", "3 · Governance and platform", "4 · Facilitation, experience, partnership", "5 · Forums and capabilities", "6 · People". Each step after the first is `duplicatePage` of the previous one (named for the step, current), a `set` that renames its frame, then the new elements `in` the Base by its label. The frames join the presentation in the order they are made, so the slides follow the steps with no `setPresentation` |

Annotations (stars, badges, avatars) are added where the kit's example has them, as long as `describe` gives no warning; when the core's placement gives an `outsideParent` or an `orientation` warning, the recipe gives `at` or `size` rather than dropping the element. Elements are created without coordinates wherever the core places them correctly (`agent-commands`, "Create places an element where the rules put it"); the recipes are checked by rendering them during apply (`ttufx render`, look at the PNG), and the layout is adjusted until it reads as the kit's example. The exact labels may change at apply when a layout needs it; they stay invented, and the scenarios do not depend on them.

TDD path (tasks group 3): the first green writes six minimal recipes (each a valid, warning-free document: a Base for the four Base recipes and the presentation, one frame for the workshop board); then each recipe's own scenarios fail and drive its content.

### D4. The checks of the skill

- **Vitest**, `scripts/agent-skill.test.ts` (with the other repository guards such as `scripts/old-name.test.ts`; `vitest.config` and `tsconfig.json` already include `scripts/`): reads the skill files, checks the scenarios of "The skill is a folder of the repository", "The skill points to the vocabulary instead of copying it", "The skill gives a working method" and the operation half of "The skill names only commands that exist". Operations are found by the pattern `"op"\s*:\s*"([A-Za-z]+)"` in `SKILL.md`, `references/*.md` and `recipes/*.json`, and compared with `properties.op.enum` of `crates/board-core/schema/commands.schema.json` (the file `ttufx schema` is built from; the command line only extends the image object, `agent-cli` D7). The finder `unknownOps(text, ops)` is test tooling in the test file; "A stale operation is caught" runs it on a made-up text, so the check is proven to fail.
- **cargo**, `crates/board-cli/tests/skill.rs`: runs the real binary (`tests/common`). Subcommands: the pattern `\bttufx ([a-z]+)\b` in `SKILL.md` and `references/*.md`, compared with the subcommands printed by `ttufx --help`; kinds: `"kind"\s*:\s*"([A-Za-z]+)"` in the same files and the recipes, compared with the keys of `ttufx kinds --json`; the guide's length, sources, and every creatable kind of the families `base`, `turf`, `crew`, `forum` in backticks.
- **cargo**, `crates/board-cli/tests/recipes.rs`: the folder holds exactly the six files, each parses as a JSON array; each is applied with `ttufx new` + `ttufx apply <recipe> --json` in its own temporary folder (exit 0, `written: true`), then `ttufx describe --json` (warnings empty); the per-recipe scenarios read the description tree (kinds, children, labels, boxes, pages) and the presentation order (`document.presentation` of the description lists the frame ids in slide order). The folder is found from `CARGO_MANIFEST_DIR` (`../../agent/skill/timetounfix`).
- **Desktop**, `e2e-desktop/agent-skill.spec.ts` "A recipe draws in the app": `ttufx new`, `apply` of the recipe and `render --page 1 --format svg --app <repository root>` through `e2e-desktop/helpers/render.ts`.

The config rule "every scenario verifiable through the UI": the skill's user interface is the agent reading files and running `ttufx` in a terminal; its tests read the real files and run the real binary, which is its end-to-end path (as `agent-cli` D12). The install, which has a UI, is tested end to end in the desktop app.

### D5. Packaging

`electron-builder.yml`, top-level `extraResources` (every system): `from: agent/skill/timetounfix`, `to: skill/timetounfix`. The source is a folder of the repository, so it cannot be missing the way the built `ttufx` can; no `afterPack` check is added. Packaged smoke: a new test in `e2e-packaged/skill.spec.ts` reads `process.resourcesPath` from the running app (the AppImage shows its files only while it runs) and compares the files. `package-smoke.yml` paths gain `agent/skill/**`.

### D6. The install in the shell (`electron/skill.ts`, `electron/handlers.ts`)

Pure functions in `electron/skill.ts`, tested by Vitest (`electron/skill.test.ts`):

- `skillPaths({ packaged, resourcesPath, execPath, checkout, platform, arch, exists })` → `{ source, ttufx, app }`. Packaged: `source = <resources>/skill/timetounfix`, `ttufx = <resources>/bin/ttufx` (`ttufx.exe` on Windows), `app = execPath`. Unpackaged: `source = <checkout>/agent/skill/timetounfix`; `ttufx` = the first that exists of `<checkout>/target/cli/<os>-<arch>/ttufx[.exe]` (the output of `npm run build:cli`, `<os>` being `mac`, `win` or `linux`) and `<checkout>/target/release/ttufx[.exe]`, and the first of them when neither exists (the README says to run `npm run build:cli`); `app = <checkout>`, which `ttufx render --app` and `TTUFX_APP` accept. `checkout` is `resolve(__dirname, '..', '..')` from `electron/dist/`, as the icon of the unpackaged app is found. `exists` is injected so the test needs no files.
- `fillSkill(text, { ttufx, app })`: `split('{{TTUFX}}').join(ttufx)` and the same for `{{APP}}` (never a regular expression replacement, so `$&` and backslashes are written literally).
- `claudeSkillsFolder(home)` → `<home>/.claude/skills`; `home` is `os.homedir()` (from `HOME` on macOS and Linux, `USERPROFILE` on Windows, which lets the desktop test point it at a temporary folder).

The handler of the channel `ttufx:install-skill`, after the sender check of every channel and `parseSkillDestination` (`electron/ipc.ts`: exactly one argument, `'claudeCode'` or `'folder'`):

1. The parent folder: `claudeSkillsFolder(homedir())`, or the folder chooser attached to the window (`openDirectory`, `createDirectory`; title and button from `LABELS`, D8); a canceled chooser answers `null`.
2. `target = <parent>/timetounfix`. When something exists there (`lstat`), the message box attached to the window: type `question`, message "Replace the agent skill?", detail "<target> already exists. Its files will be replaced.", buttons Replace and Cancel, `defaultId` and `cancelId` on Cancel. Cancel answers `null`.
3. `mkdir(parent, { recursive: true })`; copy `source` into a sibling temporary folder `<parent>/.timetounfix-<pid>-<n>.tmp` (`fs.cp`, recursive); rewrite its `SKILL.md` with `fillSkill`.
4. When `target` exists, rename it to `<parent>/.timetounfix-<pid>-<n>.old`; rename the temporary folder to `target`; remove the old one. If the second rename fails, the old one is renamed back.
5. On any error the temporary folder is removed and the call rejects (the page shows the failure); the destination is as it was.
6. Answers `{ path: target }`.

Nothing becomes the file of a window, a recent file or a change of title. Alternative to step 2: a question inside the page, with a second call. Rejected: the page would need an opaque reference to the chosen folder between the two calls, and the native question matches how the shell already asks about unsaved work; the desktop stub answers it (`answerMessageBox`).

### D7. The host adapter

`src/host/index.ts`: `installSkill?(destination: 'claudeCode' | 'folder'): Promise<SkillInstall | null>`, `SkillInstall = { path: string }`; `null` when the user canceled the chooser or the question; rejects on failure. Optional like `exportPdf?`: the web host has none, which is how the page knows to disable the button. `src/host/electron.ts` wraps `window.ttufx.installSkill` and checks the answer (an object with a string `path`, or `null`). The preload gains `installSkill`. This is the one place where the page receives a path (the brief's decision, recorded as an exception in "The page is isolated from the system"): it only shows it and never sends it back; the page still chooses no path.

Shell-dependent parts that go through the HostAdapter: the folder chooser, the replacement question, the copy and the paths. The page holds only the dialog.

### D8. The button and the dialog in the page

- `src/app/topBar.ts`: `AGENT_SKILL_BUTTON = { id: 'agent-skill-button', label: 'toolbar.agentSkill', icon: 'ui-agent-skill' }`, rendered first in the Display group by `Toolbar.tsx`. Without `host.installSkill`: `aria-disabled="true"`, the `hint` "The agent skill needs the desktop app.", no `onClick` (the Export pattern), so it keeps its place and the keyboard path. With it: `aria-haspopup="dialog"`, and a press ends a text edit (as the other buttons of the bar do) and opens the dialog.
- `src/app/skill/AgentSkillDialog.tsx`: a modal dialog built like the Properties dialog (`role="dialog"`, `aria-modal`, focus trapped, Escape and Close close it and give the focus back to the button), `data-testid` `agent-skill-dialog`; two paragraphs (the two sentences); buttons `agent-skill-claude`, `agent-skill-folder`, `agent-skill-close`. While a call runs, the two install buttons are `aria-disabled` (one install at a time). A result shows `role="status"` (`agent-skill-status`) "The skill is installed in <path>."; `null` shows nothing; a rejection shows `role="alert"` (`agent-skill-error`) "The skill could not be installed.". The dialog sends no input to the gateway: nothing reaches the document or the history.
- The page's words: `toolbar.agentSkill`, `toolbar.agentSkillNeedsDesktop`, `skill.title`, `skill.intro1`, `skill.intro2`, `skill.installClaude`, `skill.copyToFolder`, `skill.close`, `skill.installed` (with a `{path}` slot), `skill.failed`, in `src/i18n/en.ts` and `fr.ts`. English: "The agent skill teaches an AI agent, such as Claude Code or opencode, to build unFIX diagrams, workshop boards and presentations with ttufx, the command-line tool of this app." / "Install it once: the agent then knows where ttufx is and how to check its work." French: "Le skill pour agent apprend à un agent IA, comme Claude Code ou opencode, à construire des schémas unFIX, des tableaux d'atelier et des présentations avec ttufx, l'outil en ligne de commande de cette application." / "Installez-le une fois : l'agent sait alors où trouver ttufx et comment vérifier son travail."
- The shell's words (`electron/labels.ts`, both tables): `skillChooser` "Copy the agent skill" / "Copier le skill pour agent", `skillChooserButton` "Copy" / "Copier", `skillReplace` "Replace the agent skill?" / "Remplacer le skill pour agent ?", `skillReplaceDetail` "{path} already exists. Its files will be replaced." / "{path} existe déjà. Ses fichiers seront remplacés.", `replace` "Replace" / "Remplacer"; Cancel reuses `cancel`.

### D9. The width of the top bar

The Display group grows by one button, so the one-row width grows from 376 to about 414 pixels. The scenarios use 440 (one row) and 400 (wrapped); the exact width is measured at apply and written here (Choices made during apply). The existing layout (wrap under the File group, palette below) needs no change.

### D10. The pictogram

Lucide 1.55.0 `bot` (ISC), saved as `assets/pictos/ui-agent-skill.svg` with the stroke of the other `ui-` pictograms, and recorded in the table of `assets/pictos/README.md` ("Agent skill button of the Display group", `bot`, Lucide 1.55.0, ISC). The brief says "recorded in `assets/README.md`": the project records each pictogram in the pictos table that `assets/README.md` points to, so the row goes there and `assets/README.md` is unchanged (its row already covers Lucide pictograms).

### D11. Development and README

README: a section "Agent skill": what it is, the button, the two destinations, and where the files are (`agent/skill/timetounfix/` in the repository, `skill/timetounfix/` in the resources). In development the installed `SKILL.md` names the `ttufx` of the checkout (`npm run build:cli` first, else `target/release/ttufx`) and the checkout as the app (`npm run build && npm run build:electron` so that `ttufx render --app <checkout>` works). Decision record `docs/decisions/0097-agent-skill.md` and its row.

## Risks / Trade-offs

- [The AppImage runs from a temporary mount: the paths written are valid only while it runs] → README: the deb is the form for agents on Linux (already said for `ttufx`); the install still works.
- [An installed skill goes stale when the app is updated or moved] → The README says to install again after an update; the question before replacing makes that safe.
- [A recipe's layout looks wrong though `describe` is clean] → The apply step renders each recipe and looks at it; the desktop test checks one recipe draws its labels and colors.
- [The install writes into the user's home folder (`~/.claude`)] → Only on the user's press, only `skills/timetounfix`, asking before replacing; the desktop test points the home folder to a temporary folder.
- [Showing a path to the page departs from decision 0018] → One read-only path, for display only, recorded as the single exception in the spec and the decision record.
- [The operation, subcommand and kind checks rely on patterns] → They cover the forms the skill uses (`"op": "…"`, `"kind": "…"`, `ttufx <subcommand>`); `references/command-files.md` keeps to them.

## Migration Plan

No file format change and no change to `ttufx`. Rollback: remove the folder, the resource entry, the host method, the button and the dialog.

## Choices made while proposing (no owner available)

- The Agent skill button is the first button of the Display group, before Presentation, so that the settings button stays at the far right and the Presentation button right before it (both already specified).
- The replacement question is a native message box of the shell (D6), not a question in the page.
- The success message and the failure are shown inside the dialog, which stays open.
- In the web build the button uses `aria-disabled` (not `disabled`) so that it keeps its tooltip and its place in the keyboard path, as the Export button of an empty document does.
- In development the app path written is the checkout folder, the value `ttufx render --app` takes for a checkout.
- The check of operations is a Vitest test (the brief); the checks of subcommands and kinds are cargo tests, which run the real binary instead of copying its lists.

## Choices made during apply

- The one-row width of the top bar with the Agent skill button, measured in Chromium: the File group is 262 pixels wide and the Display group 118, so the bar fits on one row from 412 pixels (12 + 262 + 8 + 118 + 12) and wraps from 410. The scenarios keep 440 (one row) and 400 (wrapped) (D9).
- The tooltip of the disabled Agent skill button in the web build is the reason alone ("The agent skill needs the desktop app."), as the Export button of an empty document shows its reason alone; the scenario "The button is named in both languages" reads "its tooltip carries the same name" as the name found in the tooltip, case aside ("agent skill", "skill pour agent").
- The core makes the container in front under the centre of an element its parent, and a container created later takes in what is centred on it. The Base recipes therefore give `at` and `size`, and put the centre of every vertical Crew and Capability Crew in the gap between two stream bars. In the Fully Integrated recipe the Facilitation Crews cross the Turf's streams, so the Turf is their parent; the scenarios of "A recipe draws a diagram of each Base type" count what a Base and its Turfs hold.
- The Base recipes draw a Base of 520 by 500 (the kit's ratio, about 1.04 : 1) with 598-unit stream bars overhanging it (L3). Labels changed from the table of D3 where the layout needed it: the streams of the Loosely Aligned recipe are "Projects A" to "C" (a shorter label leaves room for the people), the Forums carry no avatars (their centre would fall on a stream), the lifecycle badges of the Fully Segregated recipe sit in their stream bars after the star (a badge outside every Crew, Forum or Turf is an `orphan`), and the Forums of the presentation are "Mechanics" and "Digital".
- The progressive presentation has no Partnership Crew: its step 4 is "4 · Facilitation and experience" (a Partnership Crew on the left would cover the labels of the streams of this small Base).
- The workshop board's titles are questions ("Who are our customers?"), not the frame names, so that `in` names the frame without ambiguity; the titles and instructions are fitted text boxes (`fit`), since `create` takes no font size.

## Open Questions

- Whether a later version should also offer an install for other agents by name (opencode's skills folder) besides "Copy to a folder…". Does not change this change's specs.
