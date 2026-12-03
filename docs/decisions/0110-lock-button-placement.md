# 0110 - Lock button placement: the Lock button in every formatting bar, a lock bar for the rest

**Status**: Proposed (owner's decisions of issue #264, 2026-12-03; change `lock-button-placement`; the choices of D3, D4 and D6 were made without the owner, D6 stays open). Follows 0106 (shape lock).

## Context

0106 put the Lock / Unlock button only in the shape toolbar of a Crew, a Forum or a Turf, and a locked selection showed no bar at all. The owner wants every selected element to be lockable from its own formatting bar, and a locked element to keep a bar that unlocks it. The context menu item, the shortcut, agent commands ignoring the lock and `author-undo` stay as they are.

## Decision

- **D1. One shared button**: `src/app/LockButton.tsx` (a divider, then the Lucide `lock` icon button named Lock / Verrouiller, `data-testid="lock-button"`) ends the Base, Post-it (Post-it and free text), shape (Crew, Forum, Turf), shape style, connector style, frame, avatar, star, badge and Teaming Option bars. It runs the lock command on the whole selection the bar serves; one undo step, as before. The former test id of the shape toolbar button is gone.
- **D2. A locked selection shows the lock bar alone**: every formatting bar, the shape toolbar included, is hidden and `src/app/LockBar.tsx` (`role="toolbar"`, `data-testid="lock-toolbar"`, named Lock / Verrouillage) holds the Unlock button alone (Lucide `lock-open`), placed like the shape style bar and clear of the composition palette. The gateway publishes a `lockBar` session (locked, single element, composition, anchor; `null` with no selection, during a gesture or with an open text). This replaces "no style toolbar for a locked selection" of 0106 D4.
- **D3. Elements with no bar** (an image, an unFIX card, the legend): one unlocked element that no formatting bar session serves shows the same lock bar, as Lock. The page decides it from the sessions it already has. Chosen without the owner, as the simplest reading of the brief.
- **D4. No button in the open text toolbar**: the lock command does nothing while a text is open (0106), so a button there would be dead. Chosen without the owner.
- **D5. The specs of the bars are unchanged**: the button is specified once in `shape-lock` ("Every formatting bar ends with the lock button"); `shape-toolbar` and `undo-redo` are modified.
- **D6. Crew, Forum and Turf keep the button in their shape toolbar**: the brief speaks of a "vertical toolbar on the left", which does not exist on `main`; the shape toolbar (horizontal, above the shape) is the only formatting bar of these kinds, so the shared button stays last in it. **Open for the owner**: if another bar was meant, the follow-up only moves one `LockButton`.

## Consequences

- Every bar is one button wider; a test that clicks near the bar of a previous selection may hit the Lock button (one Turf test now clears the selection first).
- A new kind of element with no formatting bar gets the lock bar for free; a new formatting bar must end with `LockButton` and publish a session, or the lock bar shows on top of it.
