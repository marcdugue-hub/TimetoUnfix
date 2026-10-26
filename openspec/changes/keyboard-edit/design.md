# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **Keys are relayed, never interpreted, by the page.** `gateway.ts` listens to `keydown` on `window`, cancels the browser default of the keys the board owns today (the shortcuts of undo, redo, duplicate, group, save, open, new, and Delete/Backspace) and sends `Input::KeyDown { key, mods }` to the core, which lowercases the key in `key_down` (`crates/board-core/src/editor.rs`). The core ignores every key while a shape is open for editing (`Editor::handle` returns the pending delta), and `key_down` ignores every key but Escape while a gesture is not `Idle`. `mods.accel` is Cmd on macOS and Ctrl elsewhere (`modsOf`), `mods.shift` the physical Shift.
- **The page already has one ownership rule** for clipboard events: `src/app/board/clipboard-events.ts` (`boardOwnsClipboardEvent`) decides from the event target and the session whether a `copy`, `cut` or `paste` is the board's, with a Vitest test. There is no equivalent for keys: the only page-side key rules are inline in the gateway (Enter and Space on a button, the link field, the editing early return).
- **A drag owns the whole move pipeline**: `start_translating` takes `moving_set` = `closure(doc, selection)`, `translate` applies the alignment guides, then the magnet, then the `TranslateClamp` of the non-overlap rule (`base-non-overlap`), and `pointer_up` recomputes the parents and records one `Entry::between`. `TranslateClamp::clamp(from, to)` stops the set at exact contact and never slides it.
- **A paste is one function**: `paste_fragment(fragment, screen)` (`editor_copy.rs`) converts the screen point to a document point and calls `insert_copies(fragment, Anchor::Center(point))`, which places the center of the copied box there, then places a group holding a Base beside the Bases it would overlap, then records one entry. The page sends the paste where the pointer last was over the board, or at the centre of the visible board when it was never over it.
- **Laser mode is a page mode** that consumes every key and the clipboard events in the capture phase on `window` (`src/app/laser/LaserPointer.ts`): nothing reaches the gateway or the core while it is on. Native dialogs of the shell take the keyboard by construction.
- **The desktop menu is the shell's own**: `electron/keys.ts` maps a command to the key the page already handles, `electron/menu-template.ts` shows the accelerator and does not register it, and a click presses the key in the focused window (decision 0017). The menu labels live in `electron/labels.ts`, duplicated on purpose because `electron/` never imports `src/`.
- **Layering** stays as `src/layering.test.ts` and `crates/board-core/tests/layering.rs` enforce it: rules in `board-core`, the page relays and draws, no file library in the core, no shell below the page.

## Goals / Non-Goals

**Goals:**

- Three commands with one owner each: select all and the arrow step in the core's `key_down`, the cascade in the paste function, the menu entry in `electron/`, and a single page-side rule that decides which keys the board owns.
- An arrow press that goes through the drag's own clamp and parent rule, so that "the move is the same as a drag" needs no second implementation of the non-overlap rule.
- A paste cascade that resets exactly when the brief says, decided from the document the core owns, not from a list of commands the page would have to remember.
- A page guard that keeps the controls of the page (menus, buttons, text fields, dialogs) working, tested with Vitest because it needs no browser.

**Non-Goals:**

- No new document setting, field, shape or file format change, and no change to the clipboard text or its version.
- No help dialog and no shortcut table for it (the reason of decision 0030 still holds).
- No new string in `src/i18n/`: the only words are the menu's, in the shell's own table.
- No change to `laser-pointer`: the mode already ignores every key, select all and the arrows included.
- No menu entry for the arrow keys, no new toolbar button, no new pictogram.
- No unFIX rule or visual convention: this change touches no shape, no color and no layout of the diagram.

## Decisions

### D1: Select all is a key of the core on the selection it owns

`key_down` gains one branch: `key == "a"`, `mods.accel`, no Shift and no Alt. It sets the selection to the ids of `doc.shapes` in paint order (back to front), clears the selected text box, and records nothing. The delta already publishes the selection, the composition counts and the group outlines computed from the selection, so the page redraws every outline and the dashed box of every group without a rule of its own: a group whose shapes are all selected is a selected group, exactly as "A group is the unit of the selection" in `groups` states.

Shift and Alt are excluded: Shift+Cmd+A means nothing yet and stays free, and Alt is the duplicate modifier of a press. A text open for editing never reaches this branch, because the core ignores every key then and the page leaves the key to the editor, which selects its whole text; that is the browser's own select-all the brief asks for.

The command is idempotent: pressed again on a full selection it changes nothing, adds no step and does not clear the redo stack.

Alternative rejected: a `role: 'selectAll'` in the Electron menu. It would act on the page's text, never on the board, and would do nothing on a document without focus in a field. Alternative rejected: selecting the shapes of the document in the page. The selection is a field of the editor and the only source of the delta; the page holds no copy of it.

### D2: An arrow press is one clamped step, recorded as one entry

Four keys map to a unit vector: `arrowleft` `(-1, 0)`, `arrowright` `(1, 0)`, `arrowup` `(0, -1)`, `arrowdown` `(0, 1)`. The step is `20` when `settings.snap` is on and `1` otherwise (`grid-snap`, "The magnet gives the arrow keys their step"), multiplied by 10 when Shift is held. The offset to apply is the unit vector times the step, in document units, whatever the zoom; Alt and Control change nothing to it.

The press then runs a `nudge(offset)` that reuses the drag's building blocks and none of its pointer logic:

1. nothing happens when the selection is empty (`moving_set` empty) or when a gesture is running (the `Idle` guard of `key_down`);
2. `start_translating(pt(0, 0))` builds the snapshot of `closure(doc, selection)` — the subtree of every selected container, so a Crew's avatars follow and a shape selected with its ancestor moves once;
3. the non-overlap clamp is built lazily, as `translate` does — `TranslateClamp::new(clamp_parts(&moving))` when `settings.non_overlap` is on — and applied to the candidate offset from `(0, 0)`, so the press stops at exact contact when it would overlap, and moves by nothing when no part of the step is free;
4. the accepted offset is applied, the parents are recomputed (`reparent_after_move`, as at the drop of a drag), and one `Entry::between(&snapshot, &doc)` is recorded.

Neither the alignment guides nor the magnet run: `translate` is not called, so no guide is drawn and no axis is snapped. The guides are the reward of a pointer gesture (`alignment-guides`) and the magnet snapping the result would contradict "A press is not snapped onto a grid point".

A press that moves nothing (clamp back to the origin, or an empty `Entry`) records nothing: `History::record` drops an empty entry and keeps the redo stack, so a blocked press is "a command that changes nothing" as `undo-redo` states.

A held key repeats: the browser sends a `keydown` per repeat, and each of them is a press with its own entry, which is what "each press is one undo step" says. The page does not filter `e.repeat` for the arrows, unlike Save and Open, which run once.

Alternative rejected: keep one `Translating` open across several presses and record at the end. The brief asks one step per press, so that undo gives back one unit at a time. Alternative rejected: call `translate` with a synthetic pointer point. It would apply the guides and the magnet — both excluded — and would divide the offset by the zoom.

### D3: The page decides which keys the board owns, and nothing else

A new pure module `src/app/board/keyboard-events.ts`, next to `clipboard-events.ts`, holds `boardOwnsKeyEvent(target, key)`:

- `false` when the event target is an editable element — `input`, `textarea`, `select`, or `contenteditable` — with the same set the clipboard rule uses;
- `false` when the target is inside a control that has its own keys: a `button`, a `[role="menuitemradio"]`, a menu, a toolbar (`[data-text-ui]`), or a dialog (`[role="dialog"]`);
- `true` for the two families this change adds — `a` with the accelerator, and the four arrow keys — when none of the above holds.

The gateway asks it only for those keys, cancels the browser default when the board owns them, and sends the key as it sends every other. The existing early return while a text is open keeps the keys of the text to the text; the existing Enter and Space guard for buttons is untouched, and the new rule covers the same selectors, so the two cannot disagree.

The laser mode needs nothing: its capture-phase listener on `window` consumes every key. A native dialog of the shell needs nothing either: the page has no focus while it is up.

Alternative rejected: the rule in the core. The core sees `key` and `mods`, never the focus, and giving it the DOM would break the layering. Alternative rejected: an inline condition in the gateway, as for Enter and Space: it would be untestable without a browser, and the project asks for a Vitest test first for behaviour that needs no browser.

### D4: The paste cascade is one memory in the editor, dropped by a delta that shows another change

`Editor` gains `paste_repeat: Option<PasteRepeat>`, where `PasteRepeat { fragment: Fragment, center: Pt, times: u32 }`.

On `Input::Paste { fragment, x, y }`:

1. `center` is the document point of `(x, y)`, as `paste_fragment` computes it today;
2. when the memory holds an equal `fragment` (the model derives `PartialEq`) and the same `center`, `times += 1` and the copies are placed at `Anchor::Center(center + 24 * times)`; otherwise the memory is replaced by `{ fragment, center, times: 0 }` and the copies are placed at `Anchor::Center(center)`;
3. the non-overlap placement of a group holding a Base then runs as it always does, from that center, so a cascade of Bases still lands beside the Bases it would overlap;
4. the paste records its one entry as it does today: the cascade changes where the copies land, never how many steps they are.

The memory is dropped in `handle`, after the input, when the input is neither a `Paste` nor one of the two measurements the page sends (`TextMeasured`, `TextExtent`) and the delta it produced reports a changed or removed shape, or a new paint order. That is exactly "another command changed the document": a move, a resize, a creation, a deletion, a duplicate, a cut, a group or composition command, an undo or a redo. A change of the camera, of the selection, of the tool or of a setting changes no shape and leaves the cascade alone; a pointer move changes the center the next paste compares with, and so starts the cascade again through step 2.

The measurements are excluded on purpose: the page measures the text of a pasted shape right after the paste (`Delta::measure`), and that answer must not be taken for a command.

Alternative rejected: the memory in the page, keyed by the clipboard text. The page would own a placement rule, it cannot see the commands that change the document, and two windows with the same copy would share nothing anyway. Alternative rejected: a map per content. The brief says one paste of another content resets the memory, so one slot is the rule.

### D5: The Edit menu entry is a command of the shell that presses the page's key

`electron/keys.ts` gains `selectAll` → `{ keyCode: 'A', modifiers: [accel] }`; `electron/menu-template.ts` puts it in the Edit menu after Paste, before the separator that precedes Duplicate, as a `command(...)` like the others (`registerAccelerator: false`, a click presses the key in the focused window). `electron/labels.ts` gains `selectAll` in both tables: "Select All" and "Tout sélectionner". The keys, menu and labels have their own tests (`electron/keys.test.ts`, `electron/menu-template.test.ts`, `electron/labels.test.ts`), and the desktop suite presses the entry in a real window (`e2e-desktop/`).

This keeps one path per command: the key the menu presses is the key the user could press, the page's handler selects, and the step count is the same.

**Shell-dependent parts:** the menu entry and its labels, both inside `electron/`. **None of this change goes through the `HostAdapter`, the preload or the IPC**: nothing is asked of the shell, no dialog is shown, no file is touched, and the page learns nothing new from the shell.

Alternative rejected: a `role: 'selectAll'` (see D1). Alternative rejected: a page-side menu of its own — the desktop menu is the only one.

### D6: No new page string and no new i18n key

The three commands show no label of their own on the board: select all and the arrows have no button, and the cascade has no control. The only words are the menu's, which live in `electron/labels.ts` because the shell owns that table and may not import `src/i18n/` (`src/layering.test.ts`). So `src/i18n/` is untouched, and the test that compares the two dictionaries stays green.

### D7: What does not change

No field in `Document` or `Settings`, nothing in `board-model` or `board-file`, no `.ttufx` version bump, no change to the clipboard text or its version, no change to `src/host/`, to the preload or to the laser mode. A file written by an older build opens unchanged, and a document saved after this change is the same document.

### D8: Requirement and scenario names

- `board-interaction`: two `ADDED` requirements, "Selecting every shape with the keyboard" and "The arrow keys move the selection". Every existing requirement and scenario keeps its name, so every existing test keeps its subject.
- `clipboard`: one `ADDED` requirement, "Pasting the same copy again cascades"; "Pasting shapes" is untouched and keeps its scenarios.
- `undo-redo`: two `MODIFIED` requirements, "One gesture is one undo step" (the arrow press joins the gestures) and "Selection, camera and settings are not undo steps" (select all joins the non-steps), with every existing scenario copied unchanged and the new ones appended at the end.
- `grid-snap`: one `ADDED` requirement, "The magnet gives the arrow keys their step"; "The magnet snaps to the nearest grid point" keeps its text, which already says a keyboard nudge does not snap.
- `desktop-shell`: one `ADDED` requirement, "Select All reaches the board from the Edit menu", in the pattern of "Group and Ungroup reach the board from the Edit menu".

### D9: The tests written first, and the three that guard what exists

Every scenario gets a test named `<Requirement> › <Scenario>`, Rust where no browser is needed (`crates/board-core/src/editor_tests.rs`), Vitest for the page guard, Playwright for what the user does.

- Failing first: the core rules of select all, the arrow step (unit, ten, magnet step, clamp, subtree, one entry per press, empty selection), and the cascade (content, centre, resets); the page guard for the keys the board owns; every Playwright scenario of select all (selection, Delete in one step, group outline, key canceled), of the arrow keys (each distance, clamp, subtree, laser, key canceled), of the cascade, of `grid-snap` and of the desktop menu.
- **Three scenarios are guards, not new behaviour**, and are expected to pass before the code: "Select all while a text is open selects the text", "Select all in a text field leaves the board alone" and "An arrow press with a menu open leaves the board alone". They state what the new keys must not break (the text editor's own select-all, the link field, the menus that navigate with the arrows). They are written with the others, run first, and watched to stay green; no other scenario may be green before its code.
- Parity fixtures are replayed unchanged: no recorded session presses Cmd/Ctrl+A, an arrow key or a repeated paste. A red replay is a regression to fix, never a fixture to regenerate.

## Risks / Trade-offs

- **A held arrow key fills the history with one step per repeat.** It is the literal reading of "each press is one undo step" and it is what `undo-redo` now states; a user who wants a long move uses a drag. If it proves painful, batching repeats is a later decision on the same spec sentence.
- **The clamp can stop a press at a fraction of a unit** (it stops at exact contact, it does not refuse the press). A 1-unit press can therefore move 0.37 units, which is the same answer a drag gives at contact; the spec says "stops at exact contact".
- **The cascade resets on a camera move between two pastes**, because the centre is a document point and the pointer has not moved on screen. It is the safe side of "the paste center equals the center of the previous paste": the copies never land where the user did not put the pointer, and a pan between pastes is rare.
- **The page guard has to stay in step with the controls of the page.** It is one narrow allowlist (two key families) with a Vitest test over the target kinds, and the three guard scenarios exercise the menu and the text field in a browser; a control added later that wants an arrow key only has to be a button, a menu or a dialog to be covered.
- **The paste memory holds a clone of the fragment** (one copy, bounded by the 10 000-shape limit of a paste). It is one slot, dropped as soon as another command changes the document, and it is session state, never a record.
- **No existing test states the old stacking behaviour**, so none is edited: "Paste creates the copied shape at the pointer" pastes the same copy at two zoom levels, which changes the document point of the same screen point, and "Ids of the copy are not reused" pastes twice and asserts only the ids. No Playwright or cargo test pastes the same content twice at the same centre and asserts where it landed; the cascade is added with its own scenarios and no existing scenario changes meaning.
- **No parity fixture changes**, so a green replay is the proof that the three commands did not alter a single recorded gesture.

## Migration Plan

Nothing to migrate. The document, the `.ttufx` file, the clipboard text and its version are untouched; only the keys and one placement rule of the paste change, and they are stated by the specs and driven by the tests. Rollback is the revert of the change: no file written by it needs an older build to understand it.

## Choices made during propose

Nobody can answer questions during the run; each of these is the simplest reading consistent with the brief.

- **Alt and Control change nothing to an arrow press.** The brief gives a meaning to Shift only; the two other keys mean something at a press of the pointer, not at a key, and inventing a second effect (a jump of the camera, a duplicate) would add behaviour nobody asked for.
- **A held arrow key is a press per repeat**, so each repeat is one step, rather than one step per hold.
- **The parent is recomputed after an arrow press**, as at the drop of a drag: the brief says the move is the same as a drag, and the drop of a drag is part of the move.
- **The cascade offset is added to the centre the pointer gives**, before the non-overlap placement, so a cascade of Bases keeps the rule of a created Base and still lands beside the Bases it would overlap.
- **The cascade resets on a camera move** between two pastes (see Risks), because the comparison is made on the document point.
- **The memory is one slot**, not one per content: the brief says pasting another content resets it.
- **Select all clears the selected text box** of a shape: the box belongs to a single shape, and the selection is no longer one shape.
- **Select all is placed after Paste in the Edit menu**, the place every desktop application gives it, before the separator that precedes Duplicate.
- **The page guard also covers menus and buttons**, although the brief names only text fields and dialogs: the language menu, the zoom menu and the menus of the toolbars already navigate with the arrow keys, and a new arrow command must not steal them.
- **The three guard scenarios are expected to pass before the code** (D9), because they protect the text editor, the link field and the menus from the new keys.
- **No shortcut table** for a future help dialog, for the reason of decision 0030: the spec sentences are the table until the help dialog introduces its first reader.
- **The decision record is 0031**, the next free number at apply time.

## Choices made during apply

Nobody could answer questions during the run; each of these is the simplest reading consistent with the brief, written here when the code revealed it.

- **A press the clamp leaves under `NUDGE_EPSILON` (1e-4 document units) over the whole offset moves nothing.** The clamp stops at contact by bisection and returns a few 1e-7 units for a one-unit press on a shape already at contact; without this threshold that remainder becomes a recorded step of 4e-7 units, which the spec calls "moves by nothing". The threshold is on the whole offset, so a press that a future diagonal offset leaves free on one axis still moves on that axis.
- **The page guard takes the key, the accelerator and a structural target** (`tagName`, `isContentEditable`, `closest(selector)`), never an `Element`: Vitest runs in Node, with no DOM, exactly as `clipboard-events.ts` does. `isBoardKey` compares the key lowercased, because the gateway relays `event.key` in lowercase.
- **`Paste creates the copied shape at the pointer` legitimately changed.** Its two iterations paste at the same *document* point at two zoom levels (the helper converts a document point, not a screen point), so the cascade offsets the second paste; the design's risk note assumed the opposite. It now pastes at a different document point per zoom and still checks the conversion of the pointer.
- **A held key is not filtered**: the page does not look at `event.repeat` for the arrows, as D2 says, so each repeat is one step.
