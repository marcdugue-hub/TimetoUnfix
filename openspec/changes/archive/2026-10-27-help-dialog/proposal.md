# Proposal

## Why

The editor has more than thirty commands, most of them reachable only by a combination of keys or a
modifier held during a drag (Shift and a drag selects, Control and a drag draws a lasso, Alt and a
drag duplicates, the arrows nudge), and nothing in the application says which combination does
what: the toolbar shows pictograms and tooltips, and the user has to discover the rest by chance.
The application also uses work that requires a credit (the unFIX content and diagram conventions,
four text fonts, an emoji set, two icon sets and the project's own drawings), and no screen of the
product states them or the version of the application.

Two documents hold what is missing — the specs of the board and the license rows of
`assets/README.md` and `assets/pictos/README.md` — but they are developer documents, not something
a user of the desktop app can read. The batch now has a complete keyboard, so the moment is right to
document it from one table instead of scattering hints.

## What Changes

- A **Help dialog** opens three ways and always shows the same thing: a **Help button** ("?") at the
  end of the Display group of the top bar, a **Help entry in the application menu** of the desktop
  app, and the **`?` key** when no text is being edited and no dialog is open.
- The dialog is **modal**, closed by Escape or by its close button, keeps the focus inside for the
  keyboard, and leaves the document, the selection, the armed tool and the history exactly as they
  were: opening and closing it is not an undoable step.
- It holds **two tabs**:
  - **Shortcuts**: grouped lists — Selection, Camera, History, Clipboard, Move, Text, Files — fed by
    **one table of data** in the page (action id, keys, French and English label). The platform
    names the accelerator: Cmd on macOS, Ctrl elsewhere; the physical Control of the lasso stays
    "Control". A unit test checks that every entry has both labels and that the keys listed for the
    commands the page handles are the bindings the key handler really applies.
  - **Licenses and credits**: the application (`MIT OR Apache-2.0`, copyright "Marc Dugué, Le sens
    de l'IA"), the unFIX content and diagram conventions (`CC BY-NC-SA`, unFIX / M3K), the fonts
    Inter, Lora, Caveat and JetBrains Mono (`SIL OFL 1.1`, via `@fontsource`), the Fluent Emoji
    avatars (`MIT`), and the pictograms of `assets/pictos/` (Lucide `ISC`, Tabler `MIT` and the
    drawings of the project `MIT`) — each with its name, its author or source, its license and a
    link that opens outside the application. The credits come from one data module, so the later
    change `unfix-cards` only adds one entry (the official cards).
- The dialog shows the **version** of the application (the build constant taken from
  `package.json`).
- Everything the dialog says is in French or in English like the rest of the interface, through
  `src/i18n/`; the unFIX terms and the names of the licenses stay as they are.

## Capabilities

### New Capabilities

- `help-dialog`: the Help dialog itself — the three ways to open it, its modal behaviour and its
  focus rules, its two tabs, the grouped table of shortcuts and its platform names, the list of
  credits with their licenses and links, and the version it shows.

### Modified Capabilities

- `icon-toolbar`: the Display group of the top bar ends with a ninth button, Help, after the guides
  switch, and the keyboard path of the bar reaches it.
- `i18n`: the Help button and the whole dialog (dialog name, tab names, group names, shortcut
  labels, the fixed words of the credits) follow the language of the interface, and the license
  names, the authors and the unFIX terms do not.
- `desktop-shell`: the application menu gains a Help menu whose entry opens the same dialog, with
  the labels of the host's language and one path to the page.

## Impact

- The page: a new Help dialog component with its two tabs, a new data module for the shortcuts and
  one for the credits (with their unit tests), the Display group's command list in
  `src/app/topBar.ts`, the key path of the page (`src/app/BoardPage.tsx` and the key handler of
  `src/app/board/`), the styles of a modal of `src/app/ui.css`, and the two dictionaries
  (`src/i18n/en.ts`, `fr.ts`) with their unit test.
- The pictograms: one new open-license file in `assets/pictos/` for the Help button
  (`ui-help.svg`, Lucide, ISC) and its row in `assets/pictos/README.md`. No official unFIX image is
  added: `unfix/` stays read-only and the credits cite it (`unfix/10-sources-et-limites.md`).
- The shell: one menu template and its labels (`electron/menu-template.ts`, `electron/labels.ts`,
  `electron/keys.ts`), with their unit tests and a desktop scenario.
- No document change, no `.ttufx` change, no format version change, no parity fixture change: the
  dialog is session state of the page and holds nothing of the document, and the core is untouched.
- No new dependency: the version comes from the build constant that already exists, and the four
  fonts and the avatars are the ones already bundled.
