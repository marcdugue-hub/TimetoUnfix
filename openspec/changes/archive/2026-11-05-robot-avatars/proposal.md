## Why

A facilitator who draws a team often has AI agents in it next to the people. Today every avatar is a human-looking smiley, so an AI agent cannot be told apart at a glance. The product owner asked for robot avatars that read at the size of the current avatars, reachable from the palette, and a face picker that separates people from AI.

## What Changes

- A new set of **12 robot faces**, drawn for the project (original artwork, under the license of the project code, `MIT OR Apache-2.0`), in the flat style of the Fluent smileys so that they read at 20 by 20 units. No existing open collection met both "open license" and "readable at that size" (see `design.md`, D1).
- The **third avatar tile** of the palette (today the Member "Smiling avatar") becomes a **Robot avatar** tile: a Member created with the first robot face. The two other Member tiles and the Lead tile are unchanged. A robot behaves exactly like any avatar: same size, same Member or Lead disc, same name, same toolbar, same move, copy, undo.
- The Face button of the avatar toolbar opens a grid with **two tabs**: **People** (the Fluent smileys, 124 faces, the robot emoji leaves it) and **AI** (the 12 robots and the Fluent robot emoji). The grid opens on the tab of the current face. Any face can be given to any avatar, so a human smiley can be chosen on a robot and a robot on a human.
- The old kind `avatarSmiling` stays in the table as a **legacy kind** (no tile), so every file written before opens unchanged.
- The robot faces have names in French and English, written by the editor like the 125 smileys (the owner does not review them).
- `assets/README.md` documents the new set and its license.

## Capabilities

### New Capabilities

None. The robot avatar is an avatar: it extends the existing capabilities.

### Modified Capabilities

- `avatars`: the kinds of avatar (the third becomes the robot), the faces an avatar can draw (the robot set joins the Fluent set), and the face grid (two tabs).
- `icon-toolbar`: "The four avatar tiles show their faces and roles" (the third tile shows a robot).
- `i18n`: the names of the avatar tiles, the two tabs and the 12 robot faces, in both languages.

## Impact

- `crates/board-model/src/definitions.rs`: a new row `avatarRobot` at the third place of the avatars, `avatarSmiling` becomes legacy (the table goes from 44 to 45 rows, 28 tiles in the palette as before).
- `assets/avatars/robots/` (12 SVG and a license note), `assets/README.md`.
- Page: `src/app/icons/faces.ts` (two sources of faces), `src/app/AvatarToolbar.tsx` (tabs), `src/i18n/` (`faces.ts`, `en.ts`, `fr.ts`).
- No change of the file format and no change to the Rust editor logic: the face stays a name string, and an unknown face is already drawn as the default face and kept.
- Page bundle: 12 small SVG added to the eagerly loaded faces, to be measured against the 0.5 MB limit of decision 0015.
- Out of scope: photos and drawn people (open question in `docs/open-questions.md`), a search in the grid, robot-specific discs or roles, changing the size of avatars.
