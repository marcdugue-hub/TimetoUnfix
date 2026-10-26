# UX optimisations (later)

Improvements the owner wants, none urgent. Each is its own small change when there is time. Decisions already taken are in `docs/decisions/`.

## Creation

- **Placement of a created Base.** In a later version a Base created over another appears to the right of it, with its top aligned on the top of the Base it overlapped (today: pushed along the line from the center of the overlapped footprint to the click, 16 units of padding; when it cannot settle, to the right of everything at the height of the click). This also replaces the fallback of the current search.
- **Palette button already pressed.** Pressing the pressed button should disarm the tool, like Escape (today only Escape does).
- **Padding of created Bases.** The 16 units are a constant of the core; the value must be configurable somewhere (document setting or preference, to decide).

## Preferences and document properties

- **Photo metadata (EXIF).** Removed on import by default; the behavior may become a choice in the preferences, once preferences exist.
- **Language in the document.** The language is remembered in the document (today it comes from the host locale and is not remembered).
- **Author and title.** Edited in the document properties (today they are written and read back, never invented, and have no UI).

## Files and windows

- **Open.** Opens the document in a new window instead of replacing the current one, so no unsaved-changes warning is needed. **Done for the web build** (change `selection-clipboard`, decision 0016): a new browser tab, with a link in an alert when the browser blocks it. A real window waits for the desktop shell, which will give the same `HostAdapter` method.
- **New document (Cmd/Ctrl+N).** A blank document in a new window. Waits for the desktop shell: a browser reserves the shortcut and a page cannot take it.

## Handled by the UI batch 2026-10-26 (owner, epic #90)

- **Placement of a created Base** (to the right of the Base it overlapped, top aligned): change `base-placement`. The 16-unit padding stays a constant; it is not made configurable.
- **Palette button already pressed** disarms the tool: change `palette-reorg`.
- **Language in the document**: change `document-language`.
- **Author and title**, plus a free description: change `document-properties`.
- **New document (Cmd/Ctrl+N)** is done (change `new-document-laser`).
- **EXIF**: always removed on import, no preference (change `image-import`).
