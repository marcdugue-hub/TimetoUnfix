# palette-drag-drop Specification

## Purpose

Lets the user drag an element from a palette tile and drop it where they want it on the board, as in draw.io or Miro, with the same placement as a click with an armed tool, a preview while dragging, and one undo step per drop.

## Requirements

### Requirement: A palette tile can be dragged onto the board

Every palette tile that arms a placement tool SHALL also be draggable with a mouse or a pen: a press on the tile that moves at least the drag distance of the board (4 screen pixels) starts a drag, and a release over the board drops one element of the tile's kind there. A release before that distance is the click of today and arms the tool (spec `shape-lifecycle`). A drag SHALL leave the armed tool, if any, as it was.

#### Scenario: A tile dropped on the board creates its element
- **GIVEN** an empty board and no armed tool
- **WHEN** the user presses the Value Stream Crew tile, moves the pointer onto the board and releases it there
- **THEN** the document holds one Value Stream Crew bar at its default size, centred on the release point, it is the only selected shape, and no tool is armed

#### Scenario: A short press on a tile still arms its tool
- **GIVEN** an empty board and no armed tool
- **WHEN** the user presses the Post-it tile, moves the pointer by 2 screen pixels and releases it on the tile
- **THEN** the Post-it tool is armed, its tile shows as pressed, and the document holds no shape

#### Scenario: A drag keeps the armed tool
- **GIVEN** an empty board with the Post-it tool armed
- **WHEN** the user drags the Value Stream Crew tile onto the board and releases it there
- **THEN** a Value Stream Crew bar is created, and the Post-it tool is still armed and its tile still shows as pressed

#### Scenario: A drag from the armed tile keeps it armed
- **GIVEN** an empty board with the Value Stream Crew tool armed
- **WHEN** the user drags the Value Stream Crew tile onto the board and releases it there
- **THEN** a Value Stream Crew bar is created, and the Value Stream Crew tool is still armed

#### Scenario: Every placement tile can be dragged
- **GIVEN** an empty board showing every group of the palette
- **WHEN** the user drags each tile of the palette in turn onto an empty place of the board, undoing each drop before the next
- **THEN** each drop creates exactly one shape whose kind is the kind of the tile

#### Scenario: A command button cannot be dragged
- **GIVEN** an empty board
- **WHEN** the user presses the Legend button, moves the pointer onto the board and releases it there, then does the same with the Cards button and the Import image button
- **THEN** the document holds no shape, no dialog and no file chooser opened, and no ghost was drawn

#### Scenario: Desktop: a tile dropped on the board creates its element
- **GIVEN** the desktop app with an empty document
- **WHEN** the user drags the Value Stream Crew tile onto the board and releases it there
- **THEN** the document holds one Value Stream Crew bar centred on the release point and selected, and Cmd/Ctrl+Z removes it

### Requirement: A dropped element is placed like a click placement

A drop SHALL create the element exactly as a click with the armed tool of its kind at the release point creates it (spec `shape-lifecycle`): default size, centred on the pointer, the grid magnet, the placement of a Base under the non-overlap rule (`unfix/17-regles-implicites.md`, B1), its rank in the paint order and the parent given by the containment rules. When the alignment guides are on, a drop SHALL also snap to them as a move does (spec `alignment-guides`), before the magnet.

#### Scenario: A drop is exact when the camera is moved and zoomed
- **GIVEN** a board whose camera is panned and zoomed to 150 %
- **WHEN** the user drops a Value Stream Crew tile at a screen point
- **THEN** the centre of the new bar, drawn on the screen, is the release point, and its size in the document is the default size of its kind

#### Scenario: A dropped Crew lands on the grid with the magnet on
- **GIVEN** a board with the magnet on and the alignment guides off
- **WHEN** the user drops a Value Stream Crew tile at a point whose default box does not start on a dot
- **THEN** the top-left corner of the new bar is on the nearest dot

#### Scenario: A dropped Crew snaps to an alignment guide
- **GIVEN** a board holding one Value Stream Crew bar, the guides on and the magnet off
- **WHEN** the user drops a Value Stream Crew tile so that the left edge of its default box is 3 screen pixels from the left edge of the existing bar
- **THEN** the left edge of the new bar equals the left edge of the existing bar

#### Scenario: A Crew dropped on a Base becomes its member
- **GIVEN** a board holding one Base
- **WHEN** the user drops a Value Stream Crew tile inside the circle of the Base
- **THEN** the new bar has the Base for parent and moves with it when the Base is dragged

#### Scenario: An avatar dropped on a Crew takes it for parent
- **GIVEN** a board holding one Value Stream Crew bar
- **WHEN** the user drops an avatar tile on the bar
- **THEN** the new avatar has the bar for parent and is drawn in front of it

#### Scenario: A dropped Base keeps clear of another Base
- **GIVEN** a board holding one Base, with the non-overlap rule on
- **WHEN** the user drops a Base tile so that the new Base would overlap the first one
- **THEN** the new Base is placed where it touches no other Base, as a click placement at that point places it

#### Scenario: A Post-it dropped on a container has no parent
- **GIVEN** a board holding one Base
- **WHEN** the user drops the Post-it tile inside the circle of the Base
- **THEN** the new Post-it has no parent and its text opens for typing, as after a click placement

### Requirement: A ghost previews the drop

While a tile is dragged and the pointer is over the board, the board SHALL draw a ghost of the element: the figure of its kind, drawn as its tile and its shape are drawn, at its default size and the current zoom, at the place the drop would give it, half transparent, together with the alignment guides the drop would snap to. The ghost SHALL change nothing in the document, the selection or the history. Over the palette, a toolbar or outside the window, no ghost and no guide SHALL be drawn.

#### Scenario: A ghost follows the pointer over the board
- **GIVEN** a board at 200 % zoom
- **WHEN** the user drags the Value Stream Crew tile onto the board and holds the pointer still
- **THEN** a ghost is drawn centred on the pointer, its screen size is the default size of the kind times 2, and the document still holds no shape and the history is empty

#### Scenario: The ghost shows the guide of the drop
- **GIVEN** a board holding one Value Stream Crew bar, the guides on
- **WHEN** the user drags the Value Stream Crew tile so that the left edge of the ghost is 3 screen pixels from the left edge of the bar
- **THEN** the ghost's left edge is drawn on the bar's left edge and a guide is drawn along it

#### Scenario: No ghost over the palette
- **GIVEN** a tile dragged over the board with its ghost drawn
- **WHEN** the user moves the pointer back over the palette
- **THEN** no ghost and no guide is drawn on the board

### Requirement: Dragging a tile keeps the board fluid

Moving a dragged tile over the board SHALL NOT render the board page again at each pointer move: the ghost and its guides are redrawn from the core's answer, as the guides of a move are.

#### Scenario: Dragging a tile does not render the board page
- **GIVEN** an empty board
- **WHEN** the user drags the Value Stream Crew tile over the board once with 4 pointer moves and once with 40, releasing over the palette each time
- **THEN** the board page is rendered no more often during the drag of 40 moves than during the drag of 4 moves

### Requirement: A drag that does not end on the board creates nothing

Escape pressed during a drag, or a release anywhere but over the board (over the palette, a toolbar, a dialog or outside the window), SHALL end the drag, create nothing, record no undo step, and leave the armed tool and the selection as they were.

#### Scenario: Escape cancels the drag
- **GIVEN** a board holding one selected shape and the Post-it tool armed
- **WHEN** the user drags the Value Stream Crew tile over the board, presses Escape, then releases the pointer over the board
- **THEN** no shape is created, no ghost is drawn, the history is as before, the same shape is selected and the Post-it tool is still armed

#### Scenario: A release over the palette creates nothing
- **GIVEN** an empty board
- **WHEN** the user drags the Value Stream Crew tile over the board, back over the palette, and releases it there
- **THEN** no shape is created, the history is empty and no tool is armed

#### Scenario: A release over a toolbar creates nothing
- **GIVEN** an empty board
- **WHEN** the user drags the Value Stream Crew tile over the board and releases it over the zoom controls
- **THEN** no shape is created and the history is empty

#### Scenario: A release outside the window creates nothing
- **GIVEN** an empty board
- **WHEN** the user drags the Value Stream Crew tile over the board, out of the window, and releases it there
- **THEN** no shape is created, the history is empty and no ghost is left on the board

### Requirement: One drop is one undo step

A drop SHALL record exactly one undo step, whatever the magnet, the guides, the Base placement and the parent did to the element. Undo SHALL remove the dropped element and redo SHALL bring it back at the same place, with the same id and parent.

#### Scenario: Undo removes the dropped element and redo brings it back
- **GIVEN** a board holding one Base
- **WHEN** the user drops a Value Stream Crew tile inside the Base, then presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** after the drop the history holds one more step; after undo the document is as before the drop; after redo the bar is back with the same id, place and parent

### Requirement: A drop on an online board is an ordinary creation

On an online board a drop SHALL be sent as the creation patch of a click placement, through the existing patch path, so the other participants see the element and its undo stays local (spec `live-sync`). A guest's drop SHALL be accepted only where a guest's placement is accepted today: on a page not shared with the guest the server refuses it and the guest's page gives the element back.

#### Scenario: A guest's drop on a shared page appears for the owner
- **GIVEN** an owner page and a guest page on the same online board, the first page shared with the guest
- **WHEN** the guest drops a Value Stream Crew tile on the board
- **THEN** the owner page shows the new bar at the same place, and the guest's Cmd/Ctrl+Z removes it from both pages

#### Scenario: A guest's drop on a page not shared disappears
- **GIVEN** an owner page and a guest page on the same online board, the guest sharing no page of the board
- **WHEN** the guest drops a Value Stream Crew tile on the board
- **THEN** the guest page no longer shows the bar once the server answered, and the owner page never shows it

### Requirement: Only a mouse or a pen drags a tile

A drag from a palette tile SHALL start only for a mouse or a pen pointer. A finger on a tile SHALL never start a drag, so that a tap still arms the tool as before (spec `touch-input`).

#### Scenario: A finger moved from a tile creates nothing
- **GIVEN** the drag controller of the palette
- **WHEN** a touch pointer presses a tile, moves 40 pixels and is released over the board
- **THEN** no drag starts, nothing is dropped, and the click that follows is not swallowed, so a tap on the tile still arms its tool

#### Scenario: A pen drags a tile like a mouse
- **GIVEN** the drag controller of the palette
- **WHEN** a pen pointer presses a tile, moves 40 pixels and is released over the board
- **THEN** a drag starts after 4 pixels and the release drops the tile's kind at the release point
