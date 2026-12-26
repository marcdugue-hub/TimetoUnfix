# 0148 - Using the page templates of an online server

**Status**: Proposed (decisions of issue #356, epic #341, 2026-12-23; change `insert-page-template`).

## Context

The server catalogue (decision 0145) and the personal templates (decision 0147) hold one-page templates, but nothing used them: a facilitator could neither add a template page to a board nor start a board from one. Issue #356 asks for both, and for a copy of a server template into one's own templates. The batch decisions add: only signed-in owners online are offered the menus; an inserted page and a new board leave out the frames and the slide sequence; the destination board keeps its presentation and slides; a new board from a template belongs to the caller with the ordinary defaults of a new board.

## Decision

- **Templates menu** (D6): a Templates button (`templates-button`, Lucide `layout-template`, ISC) in the File group between Export and Help, shown only on an online board joined by a signed-in owner (the condition of Share), never in the template editor. It opens a `role="menu"` popup with two labelled groups, "Server templates" (the catalogue in its order, named by title, else page name) and "My templates" (the personal templates, last changed first, named by title, else "Untitled template"), "No templates" for an empty one; both lists read at each opening; Escape and a press outside close it, focus back on the button; the classes and tokens of the documents More menu, so it follows the server theme.
- **Insertion** (D1 to D3): `board_io::take_template` reads the file within the server's default import bounds (`TEMPLATE_BOUNDS`), writes its page out with `page_template` (frames dropped, colours and text sizes as drawn), takes each image it shows through `prepare_image` (an identity that changes refuses it as `bad-image`) and keeps the page pending in the editor; the gateway sends each image to the board as an image import does, then the input `insertTemplatePage` appends a copy of the pending page under new ids at the end of the list, current, as one `PageCreate` step and one patch operation. A refusal (file, image, server) discards the pending page and the fresh assets, records no step and shows "The template could not be inserted: <reason>." in the board's alert.
- **New board from template** (D4, D7): a secondary button after Import a board in My boards opens a modal dialog of the same two sections; choosing an entry reads the file, makes a board file in the browser (`template_file`: the template's one page alone, no frame, no slide sequence, an empty title), sends it through `POST /documents/import` and opens the new board as New board does, with an empty history.
- **Copy to my templates** (D7): a button on each server row of the dialog sends the catalogue file unchanged through `POST /templates/import` (every check of that import applies, its title is the title of the file), then the card Templates reads its list again and the dialog says "“<title>” was copied to your templates." in a polite live region, or "The template could not be copied: <reason>.".
- **Page module** (D5): `src/app/collab/catalogue.ts` is the only module of the page that names `/catalogue` (`src/layering.test.ts`).
- **No server change**: no route, configuration or schema; every existing check, cap, quota and authorization applies.

## Choices made at apply

- `template_file` takes `now` and `app_version` as the other encoders do; the core reads no clock.
- `BoardPage.tsx` imports the catalogue and template reads itself, as it already does for Export as template; the menu and the dialog make no network call.
- After a copy the card Templates is remounted so that it reads its list again.

## Consequences

- A refused image upload can leave earlier uploads stored but unreferenced; the media collector of the server reclaims them.
- Each opening of the menu fetches both lists: fresh lists, no cache to invalidate.
- A template whose whole content is a frame gives an empty page.
