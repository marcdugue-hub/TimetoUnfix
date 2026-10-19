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

- **Open.** Opens a new window instead of replacing the current document, so no unsaved-changes warning is needed (needs the desktop shell).
