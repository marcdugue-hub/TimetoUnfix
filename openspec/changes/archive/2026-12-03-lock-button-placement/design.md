# Design

## Context

See proposal.md for the why. Today (`main` after `shape-lock`): `ShapeToolbar.tsx` ends with the lock button (`shape-toolbar-lock`) and shows it alone for a locked shape; `BoardPage.tsx` hides every other bar with `styleBars = lockState !== 'locked'`; the gateway publishes `lockState` (`none`, `unlocked`, `locked`) for the selection and has `setLocked(locked?: boolean)`. The core needs no change: the command, its toggle, its undo step and its refusals already exist (decision 0106, D3).

The bars on `main`, checked against `BoardPage.tsx` and the gateway sessions:

| Element | Bar on `main` | Gets |
|---|---|---|
| Base | `BaseToolbar` | lock button last |
| Post-it, free text | `PostItToolbar` | lock button last |
| Crew, Forum, Turf | `ShapeToolbar` (horizontal, above the shape) | lock button last |
| Free shapes (one or several) | `ShapeStyleToolbar` | lock button last |
| Connectors (one or several) | `ConnectorStyleToolbar` | lock button last |
| Frame | `FrameToolbar` | lock button last |
| Avatar | `AvatarToolbar` | lock button last |
| Investment Horizon star | `StarToolbar` | lock button last |
| Lifecycle badge | `BadgeToolbar` | lock button last |
| Teaming Option stamp | `TeamToolbar` | lock button last |
| Open text | `text/TextToolbar` | nothing (D4) |
| Image, unFIX card, legend | none | the lock bar (D3) |
| Several units, a group | composition palette | nothing (D5) |

## Goals / Non-Goals

**Goals:** one Lock button reachable from the bar of every element; a locked selection keeps one Unlock button; one undo step per press.

**Non-Goals:** the context menu item, the shortcut, the padlock, the core lock rules, agent commands and `author-undo` (unchanged, brief); a lock button in the composition palette.

## Decisions

### D1. One shared `LockButton` component

`src/app/LockButton.tsx` renders the divider and the `IconButton` (Lucide `ui-lock` / `ui-unlock` glyphs already in `assets/pictos/`, names `lock.lock` / `lock.unlock`, `data-testid="lock-button"`, `onMouseDown` prevented like the other bar buttons). Each bar gets an `onLock` prop and renders `<LockButton>` last. One test id for every bar keeps the tests and the agent skill simple; since a selection shows at most one bar with the button, the id stays unique in the page. Alternative: a test id per bar (`base-toolbar-lock`, ...) — more names, no gain.

The button of an unlocked bar always reads Lock and sends `setLocked(true)`: a bar is only shown for a selection that holds an unlocked element (D2), where the toggle would lock anyway.

### D2. A locked selection shows one shared lock bar instead of reducing each bar

When `lockState === 'locked'`, `BoardPage.tsx` hides every formatting bar, `ShapeToolbar` included (its locked mode is removed), and shows `src/app/LockBar.tsx` (`role="toolbar"`, `data-testid="lock-toolbar"`, name `lock.toolbar`: "Lock" / "Verrouillage") holding the `LockButton` as Unlock (`setLocked(false)`). The brief asks for "the bar of a locked element shows only the Unlock button"; one shared bar gives the user exactly that look (a small bar above the element with one button) without teaching ten bars a locked mode. Alternative: a `locked` prop in every bar — ten places to test and keep in step.

### D3. Elements with no bar get the same lock bar

`BoardPage.tsx` also shows `LockBar` (as Lock) when the selection is exactly one unlocked element and no formatting bar session is published for it: an image, an unFIX card, the legend, and any later kind that has no bar. The gateway publishes a `lockBar` session `{ locked, anchor }` computed like the shape style session (bounding box of the selection in screen pixels; `null` during a drag, a resize or an open text, and with no selection). The page decides "no other bar" from the sessions it already has, so the rule stays in one place. Placement reuses `styleBarPlacement.ts` and, like `ShapeStyleToolbar`, keeps clear of the composition palette (a locked multi-selection shows both).

Choice made without the owner: a lock bar holding the lock button alone, the simplest reading the brief offers. `image-import`, `unfix-cards` and `legend` specs are therefore not changed: the lock bar is specified once in `shape-lock`.

### D4. No lock button in the open text toolbar

The brief lists `text/TextToolbar` among the bars, but the lock command does nothing while a text is open (`shape-lock`, decision 0106 D3), so a button there would be dead. Choice made without the owner: no button in the text toolbar; closing the text (Escape) shows the Post-it, Base or shape bar, which holds it. `text-style` is not changed.

### D5. The spec of each bar is not changed

The lock button is specified once, in `shape-lock` ("Every formatting bar ends with the lock button"), which names every bar and states that it comes after the buttons each bar's own spec lists. The specs `base-toolbar`, `post-it`, `free-text`, `shapes`, `connectors`, `frames`, `avatars`, `investment-stars`, `lifecycle-badges` and `teaming-options` keep their wording ("later changes may add buttons" or an ordered list the lock button follows). This keeps the change sized for one apply. `shape-toolbar` changes because its own requirement held the button and the locked mode.

### D6. Crew, Forum and Turf keep the button in their shape toolbar

The brief says the button leaves "the vertical toolbar on the left of a Crew, Forum or Turf (`ShapeToolbar`)" for the formatting bar of each kind. On `main`, `ShapeToolbar` is the horizontal bar above the shape (its placement code in `ShapeToolbar.tsx`), and it *is* the only formatting bar of a Crew, a Forum or a Turf: `ShapeStyleToolbar` serves only the kinds with a `draw` part (the four free shapes). Removing the button from it would leave these three kinds with no bar button, against "every kind of element". Choice made without the owner: the shared button stays last in the shape toolbar of an unlocked Crew, Forum or Turf; its locked mode moves to the lock bar (D2). **To confirm with the owner** (see Open Questions).

### D7. Undo

No new step kind: each press sends the existing `SetLocked`, one step (`undo-redo`). The e2e covers one bar of each family (unFIX shapes: Base and Crew; notes: Post-it; drawing: connector; frames; annotations: star; the lock bar of an image), lock then undo then redo, and an unlock from the lock bar.

### Shell

Nothing goes through the HostAdapter: the bars are page UI. The desktop smoke (`e2e-desktop/shape-lock.spec.ts`) checks the Base toolbar and the lock bar in Electron.

### Layering

No new module outside `src/app/`; `LockButton.tsx` and `LockBar.tsx` import types only from the gateway, like the other bars. `src/layering.test.ts` needs no change.

## Risks / Trade-offs

- [A selection that shows a formatting bar for which the page publishes no session, so the lock bar shows on top of it] → the lock bar condition reads the same sessions the page renders; the e2e "Every formatting bar holds the lock button last" asserts exactly one `lock-button` per element.
- [Existing tests reading `shape-toolbar-lock` or the full button list of a bar] → the apply updates `e2e/shape-lock.spec.ts` to the modified scenarios and adds `lock-button` at the end of every button list asserted elsewhere (a list assertion that now fails for the added button is updated, never removed).
- [Bars grow by one button] → each bar is already placed from its measured size and kept inside the board.

## Open Questions

- D6: the owner described a "vertical toolbar on the left" that does not exist on `main`. If the owner meant a bar other than the shape toolbar, the follow-up only moves one `LockButton`; the specs here do not depend on it beyond the `shape-toolbar` delta.
