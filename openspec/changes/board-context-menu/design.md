# Design

## Context

Issue #367 (part of #362, after #365 `zoom-shortcuts-fit`). What exists today, read from the code:

- `crates/board-core/src/editor_stacking.rs`, `context_press`: a right click hits a shape, selects the unit a click would select unless the selection holds it, and sets `context_menu = true`, which the delta carries once (`delta.rs`, `context_menu: bool`). An empty place returns with nothing changed (test `a_context_press_on_an_empty_place_changes_nothing_and_asks_for_no_menu` in `crates/board-core/tests/stacking.rs`). Ignored during a gesture and while a text is open. The input `ContextPress` is recorded and replayed (fixture `crates/board-core/tests/fixtures/stacking.json`, a right click on a Post-it).
- `src/app/board/gateway.ts`: the `contextmenu` listener cancels the browser menu, returns with the Hand on, on macOS with Control, with a menu or a dialog open or during a press, sends `contextPress`, and opens the page menu at the client point when the delta asks. `openContextMenuOverSelection` opens it from Shift+F10 and the Menu key at the center of the selection box. `copyText()`, `pasteText(text)` (a marked copy), `pasteForeignText(text, html)`, `pastePictures(files)`, `deleteSelection()`; all pastes go to `pasteAt()`, the last pointer point over the board or the center. Duplicate and select all reach the core as the recorded `keyDown` of the accelerator with `d` and `a` (no input of their own). `zoomTo(1)` and `fitContent()` are the gateway methods of the zoom keys (`zoom-shortcuts-fit`).
- The copy, cut and paste shortcuts work through the browser's `copy`, `cut` and `paste` events (`clipboard-events.ts`, `paste-plan.ts` with the pure `planPaste`). A page cannot raise these events from a click; it must use the asynchronous Clipboard API, which asks the user for permission to read (Chromium a permission prompt, Firefox and Safari a "Paste" button) and may refuse. In the desktop app the page has no clipboard permission: the shell writes the clipboard (`electron/handlers.ts`, the agent token).
- `src/app/board/stack-menu.ts`: `stackMenuItems` and `lockMenuItem` give the items as data (Vitest); `src/app/menu/ContextMenu.tsx` draws `role="menu"` with `menuitem` buttons `context-menu-<id>`, no separator; `BoardPage.tsx` holds the menu state `{ at, commands }` and runs the chosen id.
- The words exist: `help.shortcut.cut|copy|paste|duplicate|delete|selectAll|zoomReset` and `zoom.fit` in `src/i18n/en.ts` and `fr.ts`. The keys are written by `renderKeys` of `src/app/help/shortcuts.ts` from the rows of the Help table. The alert of the page is the `Alert` union of the gateway (`textCut` and others), shown by the toolbar.

## Goals / Non-Goals

**Goals:**

- One generic menu with sections and separators; the menu of the selection with the clipboard items and Delete; a new board menu on an empty place; every command identical to its shortcut, by construction (the menu sends what the shortcut sends).
- The clipboard read and written through the `HostAdapter`, so that the desktop app and the browser each use what they can.
- No file format change, no protocol change, no new input type of the core.

**Non-Goals:**

- A board menu from the keyboard (Shift+F10 with an empty selection stays a no-op, as specified today).
- Paste disabled in a browser (the page cannot know the content without asking) or a permission prompt on menu opening.
- New commands in the menus (group, align, Fit to the selection, Properties…) or in the application menu of the desktop app.
- A notice when the browser refuses to write the clipboard (Copy and Cut): see D6.

## Decisions

### D1. The core says which menu

`context_press` on an empty place (no hit) now clears the selection as a click there does (`selection` emptied, `text_box = None`), and asks for the board menu. The delta field becomes `context_menu: Option<MenuTarget>`, `MenuTarget = Selection | Board`, serialized as `"selection"`, `"board"` or absent (Tsify), replacing the boolean. A press during a gesture or with a text open still asks for nothing and changes nothing. Read-only boards run inputs on a copy (`handle_on_copy`): clearing the selection is not a document change, so it holds there too. Tests in `crates/board-core/tests/stacking.rs` first; the existing test that states "an empty place changes nothing" is rewritten (the rule is lifted by the owner), not removed. The fixture `stacking.json` right clicks a Post-it only, so it replays unchanged; it is not re-recorded.

### D2. The items are data, built by a pure function

`src/app/board/stack-menu.ts` gains `selectionMenu(t, ctx)` and `boardMenu(t, ctx)` returning `MenuEntry[]`, where `MenuEntry = ContextMenuItem | { separator: true }`. `ctx` holds the stack commands, the lock state, the platform, `readOnly`, and `pasteKnownEmpty`. The rules of the specs live there and are tested with Vitest first: the order and the three sections; the shortcuts by `renderKeys` from the rows of the Help table (`SHORTCUT_GROUPS`, looked up by row id so that the menu and the Help never disagree: `cut`, `copy`, `paste`, `duplicate`, `delete`, `select-all`, `fit-content`, `zoom-reset`), the accelerator by platform; Cut and Delete disabled on `lockState === 'locked'`; Paste disabled only on `pasteKnownEmpty`; read-only keeps `copy`, `selectAll`, `fitContent`, `zoomReset` and drops a section left empty with its separator, and never shows a leading, trailing or double separator. The ids are `cut`, `copy`, `paste`, `duplicate`, the four `StackCommand`, `lock`, `delete`, `selectAll`, `fitContent`, `zoomReset` (the `data-testid` suffixes). The labels reuse the existing dictionary keys (`help.shortcut.*`, `zoom.fit`): no new word for the items.

### D3. The generic menu draws separators

`ContextMenu` takes `entries` with separators drawn as `role="separator"` elements; the focus list holds the buttons only, so Up, Down, Home and End skip separators by construction. Nothing else of its behavior changes.

### D4. Running a command: the same input as the shortcut

`BoardPage.tsx` dispatches the chosen id after closing the menu (the keyboard goes back to the board):

- the four stacking commands and `lock`: unchanged;
- `delete`: `gateway.deleteSelection()`, the input of the Delete key;
- `duplicate` and `selectAll`: new `gateway.duplicate()` and `gateway.selectAll()`, which send the recorded `keyDown` input the shortcut sends (the accelerator with `d`, with `a`), so that a replay and the undo step are those of the shortcut;
- `fitContent`, `zoomReset`: `gateway.fitContent()`, `gateway.zoomTo(1)` (camera only, no step, as their keys);
- `copy`: `host.writeClipboardText(gateway.copyText())`;
- `cut`: what the `cut` listener of the gateway does today, in the same order: `copyText()`, nothing when it is `undefined`, else the write, then `gateway.deleteSelection()` once the write succeeded (one undo step, the step of the Delete key, as for the shortcut);
- `paste`: `gateway.pasteFromHost(read, at)` with the result of `host.readClipboard()`, see D5.

### D5. Paste from a menu: read through the host, plan, paste at the point of the menu

`HostAdapter` gains (in `src/host/index.ts`):

- `readClipboard(): Promise<ClipboardRead | 'refused'>`, `ClipboardRead = { text: string; html: string; pictures: HostImage[] }` (the `HostImage` of `openImages`: name, type, bytes);
- `writeClipboardText(text: string): Promise<boolean>`;
- `peeksClipboard: boolean`: true where reading asks the user nothing (the desktop app).

Web and online hosts (`src/host/web.ts`, the online host built on it): `navigator.clipboard.read()`, keeping `text/plain`, `text/html` and the `image/*` blobs; any rejection (`NotAllowedError`, no API) answers `'refused'`; `writeClipboardText` is `navigator.clipboard.writeText`, `false` on rejection; `peeksClipboard: false`. Desktop (`src/host/electron.ts`, preload, `electron/ipc.ts`, `electron/handlers.ts`): two IPC channels whose handlers use Electron's `clipboard` in the main process (`readText`, `readHTML`, `readImage().toPNG()` when not empty; `writeText`), validated as every other channel (`ipc.ts`), exposed by the preload as functions of the adapter (the frozen-object test of the preload lists them); `peeksClipboard: true`.

The gateway turns the read into the `PasteData` of `planPaste` (pictures as `File` objects built from the bytes) and runs the same branch the `paste` event runs (`pasteText`, `pastePictures`, `pasteForeignText`), with the point given: `pasteAt()` gains an optional override, the board-local point where the menu was opened, which the menu state keeps (the right-click point, or the center of the selection box for the keyboard). A `'refused'` read sets the alert `clipboardRefused` and nothing else; the alert goes away under the rules of `textCut` (any successful paste of a text or picture, an open, an import), because it is one value of the same `Alert` union. `'none'` does nothing.

Paste disabled (desktop only): when the menu opens and `host.peeksClipboard`, the page reads the clipboard once and, when `planPaste` of the read gives `none`, re-renders Paste disabled. The menu opens at once with Paste enabled; the answer comes within a frame (an IPC round trip), and a choice in between reads again and does nothing on an empty clipboard, which is the browser's behavior. No read on opening in a browser: it would prompt.

**Size cap of the desktop read:** the read handler of the shell passes on at most `MAX_FILE_BYTES` (the cap of the write, `parseClipboardText`, and of every file the shell reads). It looks at the size of each item before reading its bytes: an item that would bring the read over the cap is dropped, not read, and the others are passed on, as `readImages` drops an image over its limit and goes on with the others. The read is never refused as a whole: what remains (often the text) can still be pasted, and a read that keeps nothing is an empty clipboard, on which Paste does nothing.

**Shell, HostAdapter:** the clipboard read and write are the only shell-dependent parts and go through the `HostAdapter` (decision 0012: the page only moves bytes through it). The copy, cut and paste shortcuts keep their event path unchanged.

### D6. Write refusals are silent

Browsers allow `writeText` in a click handler (user activation), so a refusal is not expected. If it happens, Copy changes nothing and Cut deletes nothing (it deletes only after a successful write, so no shape is lost); no notice, since the brief asks one only for Paste. This does not make Cut differ from Cmd/Ctrl+X: the shortcut writes with `setData` inside the `cut` event, which cannot be refused, and deletes right after; on every outcome the shortcut can meet, the menu does the same (write, then the same deletion, one step). A refused write is a case only the menu can meet, and deleting nothing there is the only choice that loses no shape.

### D7. Read-only and the other rules

The page passes `readOnly` to the item builder: the gateway's read-only state (`setReadOnly` asked by the online client for a reader or a lost connection, or `deviceViewOnly` on a phone), exposed by a getter. A guest only receives the pages shared with it (spec `sharing`), so the "page it may not change" is covered by the same flag. The guards of the `contextmenu` listener (Hand, Control on macOS, open menu, dialog, press) and of the core (gesture, open text) stay; a presentation already consumes the right press first.

### D8. The notice

New `Alert` value `clipboardRefused`, new dictionary key `error.clipboardRefused` with a `{keys}` placeholder filled with `Cmd+V` or `Ctrl+V` by the platform (`renderKeys` of the `paste` row), in both dictionaries: "The browser does not let the page read the clipboard: paste with {keys}." and "Le navigateur ne laisse pas la page lire le presse-papiers : collez avec {keys}." (a plain space before the colon, as the French dictionary writes it elsewhere).

### D9. Tests

Pure rules with Vitest (`stack-menu.test.ts`, `paste-plan.test.ts` for the conversion of a read, `src/host/web.test.ts` with a stubbed `navigator.clipboard`, `electron/ipc.test.ts`, `electron/preload.test.ts`). Core with `cargo test`. Every scenario end to end with Playwright on Chromium: `e2e/context-menu.spec.ts` for the new board-menu, clipboard-menu, lock and undo scenarios; modified scenarios stay in `e2e/stacking-order.spec.ts`; the reader scenarios in `e2e/context-menu-online.spec.ts`; the language scenarios in `e2e/i18n.spec.ts`; the desktop ones in `e2e-desktop/stacking.spec.ts`. The read is granted with `context.grantPermissions(['clipboard-read', 'clipboard-write'])`; the refused read is a context without the grant (headless Chromium denies the prompt). Scenarios that name macOS and another system assert, end to end, the spelling of the system the test runs on (`isMac(page)`, as the existing lock-item test does), and both spellings with Vitest (D2).

## Risks / Trade-offs

- [The browser prompts on Paste] → Chromium asks once per site, Firefox and Safari show a "Paste" button each time: accepted, the notice covers a refusal, and the shortcut keeps its silent path.
- [A paste plan in two places] → the menu and the event share `planPaste` and the three paste methods; only the source of `PasteData` differs.
- [Changing the delta type] → `context_menu` is read in one place of the gateway; the TypeScript types come from Rust (Tsify), so the compiler finds every use.
- [Paste enabled for a frame in the desktop app] → see D5; accepted.

## Desktop suite

The change is touchy (SKILL.md of `opencode-batch`, "Desktop tests only when touchy"): it adds `HostAdapter` members, two IPC channels, preload functions and a handler in `electron/`, and modifies two requirements of `desktop-shell`. `npm run build && npm run test:desktop` runs in section 8 and, on the whole suite, as the last check (task 10.4); the gate is `gate.sh --desktop`.

## Owner flags (choices the brief left open, taken as hypotheses; flag them in the pull request)

1. The menus stay in `stacking-order` (the menu requirement keeps its name so that existing test names stay stable); no new `context-menu` capability.
2. Delete shows `Delete, Backspace`, the exact text of the Help table.
3. The board menu items show their shortcuts too (`Cmd/Ctrl+V`, `Cmd/Ctrl+A`, `Shift+1`, `Cmd/Ctrl+0`).
4. A paste from the menu of the selection also lands at the point where the menu was opened (the right-click point, or the center of the selection box for the keyboard), not at the last pointer point.
5. Read-only menus hide the items (they are not shown disabled), and the rule covers every read-only board, a lost connection included.
6. Paste in the desktop app opens enabled and turns disabled once the shell answers (D5).
7. Copy and Cut also go through the host (writing), and a refused write is silent (D6).
8. The notice uses the alert of the page with the lifetime of the cut-text alert (D8).
9. Item labels reuse the existing words of the Help table and the zoom menu; the only new key is the notice.
10. The review screens are captured online, like the zoom menu screens, so that each also has a themed picture.
11. The scenario name is kept for test-name stability; OpenSpec cannot drop a scenario from a modified requirement, so `A right click on an empty place opens no menu` keeps its name and now states the case that still opens no menu on an empty place: the Hand tool on (behavior of today). The lifted rule lives in the new requirement "A right click on an empty place opens the board menu".
12. Cut via the menu deletes only after the write succeeded; a refused write (a case the shortcut cannot meet) deletes nothing and shows nothing (D6).
13. Scenarios that located the lock item as "the fifth item" (`stacking-order` "The lock item reads Unlock on a locked selection", `i18n` "The lock is named in French") now name it the ninth item, after Send to back, and the desktop scenario "A right click opens the page's context menu in the desktop app" counts the ten items, so that each rewritten test fails before the change.
14. The scenario name "Every item is disabled for a selection with no free element" is kept for test-name stability although Cut, Copy, Duplicate, Lock and Delete are now enabled there; its text says that only the four stacking items are disabled. A rename is left to the owner.

## Choices made during the apply step

15. `HostImage` has no media type, so the read of the clipboard carries its own `ClipboardPicture` (name, type, bytes); a picture read from a clipboard has an empty name, which the paste names `image`.
16. Electron 45 exposes only the asynchronous `clipboard.read()` (W3C items) in its types: the read handler takes `text/plain`, `text/html` and the `image/*` blobs of the items, as the web host does.
17. The separator is a `div` with an explicit `role="separator"` (Biome's semantic-element rule is silenced there), so that tests and assistive tools find it as they find the items.
18. The online reader scenarios start with the owner deselecting its new Post-it: the owner's selection holds it (`presence`), and a held element is not selectable by the reader.
19. Full Chromium suite: one known environment failure, `text-style.spec.ts` "A font that fails to load leaves the board usable", because Caveat is installed in the user fonts of this Mac (`document.fonts.check` answers true); unrelated to the change.
