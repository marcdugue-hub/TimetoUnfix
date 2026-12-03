# board-core Specification

## Purpose

Defines the observable properties that the headless-core architecture (decision 0010) must deliver: a recorded gesture replays to the same document outside any browser, what is drawn is what the document holds, and interaction stays fluid at the size of the first spike's baseline. These are the properties the spike must prove for the architecture to be adopted.

## Requirements

### Requirement: Deterministic gesture replay

The system SHALL record the raw input events of a session (pointer, wheel, keyboard, tool and setting commands, with their timestamps), and SHALL reproduce exactly the same document when the same events are replayed on the same starting document, in a browser or outside any browser. That includes the shapes the session created and deleted, with their ids. The outcome of a replay SHALL NOT depend on the wall clock, on the speed of the replay, or on the history of earlier replays.

#### Scenario: Replay reproduces a real drag
- **WHEN** the user drags a Base against another one with real mouse events, then a fresh page with the same starting document replays the recorded events
- **THEN** the replayed document has the same shape positions and the same undo history length as the document after the real drag

#### Scenario: Replay is repeatable
- **WHEN** the same recorded events are replayed twice from the same starting document
- **THEN** both resulting documents are identical

#### Scenario: Replay runs without a browser
- **WHEN** the events recorded from a real drag in the browser are replayed by the core test runner, with no browser and no page
- **THEN** the resulting document is identical to the one read from the page after the real drag

#### Scenario: Replay covers undo and cancel
- **WHEN** the recorded events include a drag, a canceled drag, an undo and a redo
- **THEN** replaying them reproduces the document and the undo and redo availability seen in the browser

#### Scenario: Replay covers creation and deletion
- **WHEN** the recorded events include arming a tool, creating shapes of several kinds (one of them placed beside a Base), deleting a Base with its members, an undo and a redo
- **THEN** replaying them, in a fresh page and by the core test runner with no browser, reproduces the document, the ids of its shapes, the counter of ids, and the undo and redo availability seen in the first session

### Requirement: The page draws what the document holds

The system SHALL draw each shape of the document as vector graphics at the position, size and order the document gives, updating the drawing during a drag and not only at release. A Base SHALL be drawn as an ellipse outline with no fill that does not clip its members.

#### Scenario: Shapes are drawn where the document says
- **WHEN** a document with two Bases and three members is shown at 100 % zoom
- **THEN** every shape appears at the screen position given by its document position and the camera

#### Scenario: The drawing follows the pointer during a drag
- **WHEN** the user presses on a Base outline, moves the pointer 60 pixels and has not yet released
- **THEN** the Base and its members are already drawn at their moved positions

#### Scenario: Overhanging member is fully visible
- **WHEN** a Crew bar member is wider than its Base so that both ends lie beyond the outline
- **THEN** the whole bar is visible, including the parts outside the outline

#### Scenario: Drawing and document stay equal after any gesture
- **WHEN** the user performs a drag, an undo and a redo
- **THEN** after each of them the drawn position of every shape equals its position in the document

### Requirement: Interaction stays fluid at baseline size

The system SHALL handle a pointer move event, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and SHALL keep the median frame interval within 10 % of the display refresh interval measured on an idle page. This holds on a document of 10 Bases and 200 shapes when one Base is dragged with its 19 members, both when the drag is free and when the non-overlap rule stops it against another Base. The figures are those of the first spike's baseline (decision 0008), the reference for comparison.

#### Scenario: Free drag at baseline size
- **WHEN** the user drags a Base with 19 members through free area on a document of 10 Bases and 200 shapes, with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval

#### Scenario: Drag against an obstacle at baseline size
- **WHEN** the user drags the same Base into another Base and keeps moving, with 120 pointer moves of which most are stopped at contact
- **THEN** the same two limits hold

#### Scenario: Camera zoom at baseline size
- **WHEN** the user zooms with Ctrl and the wheel in 20 steps on the same document
- **THEN** the median frame interval stays within 10 % of the idle refresh interval

### Requirement: Text edits and resizes replay identically

The system SHALL replay a recorded session that creates a post-it, edits its text, resizes it and undoes and redoes those steps, with the same final document on the native build of the core and in Chromium, bit for bit. The text measurements that the page makes (the height a text needs at a width) SHALL be part of the recorded session as data, so that a replay needs no layout engine. The replay SHALL NOT depend on the font of the machine.

#### Scenario: Replay reproduces a session with text and resize
- **WHEN** a real session that creates a post-it, types a text, resizes it by a handle, undoes and redoes is recorded and replayed natively and in Chromium
- **THEN** the final documents and histories are equal to the recorded ones

#### Scenario: Replay with text needs no browser
- **WHEN** the recorded session with text is replayed by `cargo test` on a machine with no browser and no fonts
- **THEN** the final document is the recorded one

### Requirement: The page draws the text of the document

The system SHALL draw the text of every shape that holds one, from the document and its definition, in the same place and with the same size as the box of the shape, after every gesture, undo, redo, open and edit session. The text drawn SHALL be what the document holds, and what the editor shows SHALL be what the document will hold once the session is closed.

#### Scenario: The text is drawn where the document says
- **WHEN** a document with two post-its holding text is seeded
- **THEN** each text is drawn inside the box of its post-it

#### Scenario: The drawing and the document stay equal after any gesture
- **WHEN** the user creates a post-it, types, resizes, moves, undoes and redoes
- **THEN** after each of these the drawn text, position and size of the post-it are those of the document

#### Scenario: Text is drawn after an open
- **WHEN** the user opens a file holding a post-it with text
- **THEN** the text is drawn in the post-it with its formatting

### Requirement: Pages replay identically

The system SHALL record the six page operations (`createPage`, `renamePage`, `deletePage`, `duplicatePage`, `reorderPage`, `switchPage`; see `pages`) as inputs of the session like the other inputs, with the data they need (the id of the page, the name the page sent, the position) and their timestamps, and SHALL reproduce exactly the same document when the same inputs are replayed on the same starting document, in a browser or outside any browser: the same pages with their ids, names, order and shapes, the same shape and group ids, the same counter of ids, the same current page, the same camera and selection of each page, and the same undo and redo availability. A starting document that has no page list, as every document recorded before the pages, SHALL read as a document of one page named "Page 1" holding its shapes, so that a recorded session of such a document replays unchanged and its recorded final document, read the same way, is equal. The outcome SHALL NOT depend on the wall clock, on a random source, on the speed of the replay or on the history of earlier replays. The native build of the core and the WASM build SHALL give identical results, bit for bit.

#### Scenario: Replay reproduces a session with pages
- **WHEN** a real session that creates a page, draws a Base on it, renames the page, switches back to the first page, moves a shape, undoes twice (the second undo making the other page current), redoes, duplicates a page and deletes a page is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, the page lists, the current page, the ids, the counter, the histories and the selection are equal to the recorded ones

#### Scenario: Replay with pages needs no browser
- **WHEN** the recorded session with pages is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit

#### Scenario: A session recorded before the pages replays unchanged
- **WHEN** each parity fixture recorded before the pages, whose starting document and recorded final document have no page list, is replayed natively and in Chromium
- **THEN** the final documents, histories, selections and cameras are equal to the recorded ones, with no fixture regenerated

#### Scenario: Replay is repeatable with pages
- **WHEN** the same recorded session with pages is replayed twice from the same starting document
- **THEN** both resulting documents are identical

### Requirement: The page draws the current page only

The system SHALL draw the shapes of the current page, at the position, size and order the page gives, and nothing of any other page. When the current page changes — a switch, a deletion of the current page, or an undo or a redo that makes another page current — the drawing SHALL be rebuilt from the new current page, and the camera and the selection SHALL be those that page remembered (see "Each page remembers its camera and its selection" in `pages`). The page SHALL be given the list of pages (id and name, in order) and the current page by the core with every change, so that a later change can show them; this change adds no control for them.

#### Scenario: Only the shapes of the current page are drawn
- **WHEN** the first page holds three shapes, the second page holds two, and the second page is made current
- **THEN** the board draws two shapes, each at the screen position given by its document position and the camera

#### Scenario: The drawing and the document stay equal across a switch
- **WHEN** the user drags a shape, switches page, switches back, undoes and redoes
- **THEN** after each of these the drawn position of every shape equals its position in the document of the current page

#### Scenario: A file is drawn on its first page
- **WHEN** the user opens a file of two pages
- **THEN** the board draws the shapes of the first page and the page list holds both pages, in order

### Requirement: Stacking commands replay identically

The system SHALL record the four commands of `stacking-order` and the right click that opens the context menu as inputs of the session like the other inputs, with the data they need (the command, the point of the press) and their timestamps, and SHALL reproduce exactly the same document when the same inputs are replayed on the same starting document, in a browser or outside any browser: the same paint order, the same selection, the same undo and redo availability. The outcome SHALL NOT depend on the wall clock, on a random source, on the speed of the replay or on the history of earlier replays, and the native build of the core and the WASM build SHALL give identical results, bit for bit. Opening the context menu with the keyboard and closing it SHALL leave no input, since they change neither the document nor the selection.

#### Scenario: Replay reproduces a session that reorders the free stack
- **WHEN** a real session that creates two Post-its and a free text that overlap, right clicks a Post-it, brings it to the front from the context menu, presses `[`, Alt+] and Alt+[ on a selection of two of them, and undoes and redoes once, is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, paint orders, histories and selections are equal to the recorded ones

#### Scenario: Replay of the stacking commands needs no browser
- **WHEN** the recorded stacking session is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit

### Requirement: Commands replay identically

The system SHALL record each command of `agent-commands` applied to the board as an input of the session, with the whole command and its timestamp, and SHALL reproduce the same document when the inputs are replayed on the same starting document, in a browser or outside any browser: the same shapes, ids, counter, parents, paint order and undo and redo availability, a failed command failing the same way, bit for bit between the native and the WASM builds.

#### Scenario: Replay reproduces a session with commands
- **WHEN** a session that applies, through the test hook, a command creating a Base with two Crews and five members, a `set`, a `move`, a failed command, an undo and a redo is recorded and replayed in a fresh page and by the core test runner
- **THEN** the final documents, ids, counters and histories are equal to the recorded ones

#### Scenario: Replay with commands needs no browser
- **WHEN** the recorded session with commands is replayed by `cargo test` on a machine with no browser
- **THEN** the final document is the recorded one, bit for bit

#### Scenario: Replay of commands is repeatable
- **WHEN** the same recorded session with commands is replayed twice from the same starting document
- **THEN** both resulting documents are identical

### Requirement: The editor never reaches the file codec

The system SHALL keep the document model, the codec of `.ttufx` files, the editor and the shells in separate crates, and a test SHALL enforce which crate may depend on which library: the editor SHALL reach neither the codec nor a file library, and the codec SHALL not reach the editor. Only the shells, the binding of the page and the command line of `agent-cli`, and the glue they share, SHALL reach both the editor and the codec.

#### Scenario: The command line may use the editor and the codec
- **WHEN** the layering test reads the manifests of the crates
- **THEN** the crate of the command line may depend on the editor, the codec, the model and the shared glue, and the test passes with the command line depending on them

#### Scenario: The editor still cannot reach the codec
- **WHEN** the editor names the codec in its manifest or its sources
- **THEN** the layering test fails and names the editor and the codec

#### Scenario: A crate the test does not know is refused
- **WHEN** the workspace holds a crate that the layering test does not list
- **THEN** the test fails and names that crate

### Requirement: New ids carry the author seed of the session

The system SHALL let the host give the editor of a session an author seed, a string of 1 to 16 characters made of lowercase ASCII letters and digits that starts with a letter, unique per session: the server gives it to a participant of an online board (see `live-sync`), the page draws it when it starts a local session, in the web build and in the desktop shell alike, and the command line draws it for each run (see `agent-cli`). While a seed is set, every id the editor issues SHALL take the form `<kind>-<seed>-<n>` for a shape of any kind (connectors, images, frames, legends and cards included), `group-<seed>-<n>` for a group and `page-<seed>-<n>` for a page, where `n` comes from the counter of ids of the document, which only goes up, and where an id already held in the document is skipped as before (see "Shape ids are issued by the document" in `shape-lifecycle` and "Ids are unique across the pages" in `pages`). Two sessions with different seeds SHALL never issue the same id. Without a seed the editor SHALL issue ids of the form `<kind>-<n>`, `group-<n>` and `page-<n>`, as before this requirement, so that a recorded session with no seed replays unchanged. A seed that does not follow the rule above SHALL be ignored, the session keeping the seed it had. Giving the seed SHALL be an input of the session, recorded and replayed like the others; it SHALL NOT change the document, SHALL NOT be an undo step and SHALL NOT be written in the file. The core SHALL draw no seed itself: it holds no clock and no random source, and the same document, the same seed and the same inputs SHALL always give the same ids, in a browser or outside any browser.

#### Scenario: A created shape carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a document whose counter of ids is at 0
- **WHEN** the user creates a Base from the toolbar
- **THEN** the Base has the id `base-ab-0`

#### Scenario: A group and a page carry the author seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the user creates two Post-its, groups them with Cmd/Ctrl+G and creates a page
- **THEN** the group id starts with `group-ab-` and the new page id starts with `page-ab-`

#### Scenario: A drawn connector carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding two Bases
- **WHEN** the user draws a connector from the first Base to the second
- **THEN** the connector id starts with `connector-ab-`

#### Scenario: Two sessions never issue the same id
- **GIVEN** two pages that open the same file, one with the author seed `ab` and one with the author seed `cd`
- **WHEN** each creates a Base
- **THEN** the two Bases have different ids, `base-ab-<n>` and `base-cd-<n>`

#### Scenario: A local session draws its own seed
- **WHEN** the page starts a local session with no seed given to it and the user creates a Base
- **THEN** the id of the Base matches `base-<seed>-<n>`, where the seed is 4 lowercase letters or digits starting with a letter

#### Scenario: A page without a seed keeps the plain form
- **GIVEN** a test page opened with no author seed
- **WHEN** the user creates a Base in an empty document
- **THEN** the Base has the id `base-0`

#### Scenario: A seed that breaks the rule is ignored
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the seed `A-1` is given to the session and the user creates a Base
- **THEN** the id of the Base starts with `base-ab-`

#### Scenario: Giving the seed is not an undo step
- **WHEN** a fresh page is given the author seed `ab`
- **THEN** undo and redo are not available and the document is unchanged

#### Scenario: A session with a seed replays identically
- **WHEN** a session given the author seed `ab` creates a Base, a group and a page, and its recorded inputs are replayed by the core test runner with no browser
- **THEN** the replayed document holds the same ids, the same counter of ids and the same undo and redo availability as the recorded one

### Requirement: A recorded step gives a patch

The system SHALL hand the page, with the result of every input that recorded a step of the history, a patch: the list of the operations that turn the document before the step into the document after it, one per shape, group or page that changed, each shape operation naming the page it belongs to and holding the whole shape after the change (a created shape also holds its place in the paint order), plus the author seed of the session and the base version, the sequence number of the last remote patch the session applied (0 when none). An input that recorded no step SHALL give no patch, a pointer move during a gesture included. A change of the document-level state that is not an undo step (a rule or the grid switched, the document properties or the language set) SHALL give a patch too, with the whole state after the change, and still no step. A change no step records and that is no document-level state (the growth of the texts the page measured after an open, the camera, the selection, the current page, the Export choices) SHALL give no patch.

#### Scenario: A drag gives one patch with the shape after
- **GIVEN** a page whose session has the author seed `ab` and a board holding one Post-it
- **WHEN** the user drags the Post-it 200 pixels to the right
- **THEN** no input before the release gives a patch, and the release gives one patch of author `ab`, base version 0, holding one operation that puts the Post-it, with its new position, on the current page

#### Scenario: A canceled drag gives no patch
- **WHEN** the user drags a Post-it and presses Escape before releasing
- **THEN** no input of the gesture gives a patch

#### Scenario: A created shape carries its place in the paint order
- **GIVEN** a board holding two Post-its
- **WHEN** the user creates a third Post-it from the palette
- **THEN** the patch puts the new Post-it with the place 2 in the paint order of the current page

#### Scenario: Moving a Base gives the Base and its members
- **GIVEN** a Base holding a Crew bar
- **WHEN** the user drags the Base
- **THEN** the patch puts the Base and the Crew bar, each with its new position, and nothing else

#### Scenario: A setting gives a patch and no step
- **WHEN** the user switches the grid on from the behavior menu
- **THEN** the input gives a patch holding the settings of the document with the grid on, and undo is not available

#### Scenario: Switching the page gives no patch
- **WHEN** a document has two pages and the user switches to the second
- **THEN** the input gives no patch

### Requirement: A patch has a versioned wire format

The system SHALL write a patch as a JSON object with the members `v` (the version of the format, 1), `author` (the author seed, left out when the session has none), `base` (the base version) and `ops`, each operation a JSON object whose `op` member names it, its other members in camelCase. The operations of version 1 are `put`, `delete` and `order` (a shape of a page), `group` and `ungroup` (a group of a page), `pageCreate` (a page with its shapes and groups), `pageDelete`, `pageRename`, `pageMove` and `pageBackground` (a page), `slides`, `documentColors`, `settings` and `properties` (the document). A patch read back from its JSON SHALL equal the patch written. The core SHALL ignore, changing nothing, a remote patch of another version.

#### Scenario: A patch written and read back is the same patch
- **WHEN** the patch of a session that creates a Post-it, groups two shapes, creates a page and sets the document colours is written to JSON and read back
- **THEN** the patch read equals the patch written, its `v` is 1 and each operation has its `op` member

#### Scenario: A patch of another version is ignored
- **WHEN** a remote patch of version 2 that puts a Post-it is applied
- **THEN** the board does not change and the input gives no patch

### Requirement: A remote patch applies without history

The system SHALL apply a remote patch, with the sequence number the server gave it, as written: each operation on the page it names, the current page or a parked one, with no rule applied again (no non-overlap, no membership recomputed), no history entry and no patch of its own. A `put` of a shape the page does not hold SHALL add it at its place in the paint order, or on top without one; a `put` of a shape it holds SHALL replace it where it is. A deleted shape SHALL leave the selection. An operation on a page or a shape the document does not hold, other than a `put`, SHALL change nothing. The result SHALL be the usual result of an input, so that the page redraws what changed on the current page only. The session SHALL then take the sequence number of the patch as its base version.

#### Scenario: A remote move is drawn on the other page
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of the first handed to the second through the test hook
- **WHEN** the user of the first page drags the Post-it 200 pixels to the right
- **THEN** the second page draws the Post-it at its new position, and undo is not available on the second page

#### Scenario: A remote change of a parked page is drawn when the page is entered
- **GIVEN** a document of two pages, the first current
- **WHEN** a remote patch puts a Post-it on the second page, and the user then switches to the second page
- **THEN** the first page draws no new shape, and the second page draws the Post-it

#### Scenario: A remote patch applies no rule
- **GIVEN** a board holding two Bases apart, with the non-overlap rule on
- **WHEN** a remote patch puts the second Base over the first
- **THEN** the two Bases overlap as the patch wrote them

#### Scenario: A remote delete leaves the selection
- **GIVEN** a board holding two selected Post-its
- **WHEN** a remote patch deletes one of them
- **THEN** the board draws the other Post-it alone, still selected

#### Scenario: The next own patch carries the base version
- **WHEN** a remote patch numbered 7 is applied and the user then creates a Post-it
- **THEN** the patch of the creation has the base version 7

### Requirement: A remote change of a shape under a gesture waits for its end

The system SHALL keep aside, while a gesture is in progress or a shape is open for editing, the remote operations on the shapes that gesture holds (the selection, the shape open for editing, and every shape the gesture has changed so far) and a remote delete of the current page, and SHALL apply the remote operations on the other shapes at once. At the end of the gesture, an operation kept aside SHALL be dropped when the step of the gesture changed that shape (the own step comes later in the server's order and is the last writer), and applied otherwise (a canceled gesture, or a shape the step did not change).

#### Scenario: My drag is the last writer
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it elsewhere, and the user then releases
- **THEN** the Post-it is where the user released it, and the patch of the drag puts it there

#### Scenario: A remote change wins at the end of a canceled drag
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it to another place, and the user then presses Escape
- **THEN** the Post-it is at the place the remote patch gave it

#### Scenario: A remote change of another shape applies during my drag
- **GIVEN** a board holding two Post-its, the user dragging the first
- **WHEN** a remote patch moves the second
- **THEN** the board draws the second at its new place before the user releases the first

#### Scenario: A remote change of the text being edited waits for the end of the edit
- **GIVEN** a Post-it open for editing
- **WHEN** a remote patch changes its fill, and the user then closes the editor without changing the text
- **THEN** the fill does not change while the editor is open, and the Post-it has the remote fill once it is closed

### Requirement: The patches of a session rebuild its document

The system SHALL guarantee that applying, in order, the patches a session produced to a copy of its starting document gives the same content as the session's own document: the same pages in the same order, with their names, backgrounds, shapes in paint order and groups, the same slides, document colours, settings and properties. The counter of ids, the current page, the camera, the selection, the Export choices and the assets are not content. This SHALL hold for every parity fixture, natively and in Chromium.

#### Scenario: Each parity session rebuilds its document natively
- **WHEN** the inputs of each parity fixture are replayed by the core test runner and the patches they gave are applied to a second editor seeded with the same starting document
- **THEN** the content of the two documents is equal, for every fixture

#### Scenario: Each parity session rebuilds its document in Chromium
- **WHEN** the inputs of each parity fixture are replayed in a page and the patches they gave are applied, through the test hook, to the same starting document seeded again
- **THEN** the content of the document is the content the replay ended with, for every fixture

### Requirement: A remote patch marks the own steps it overtakes

The system SHALL mark as overtaken, when an operation of a remote patch is applied (at once, or at the end of the gesture that held it aside, see "A remote change of a shape under a gesture waits for its end"), every own step of the undo and the redo stacks that changed what the operation changed, by these keys: a shape by its id, with a `delete` of the page of the shape counting as a change of it; a group by its id; a page by its id, any shape or group operation on it counting as a change of the page for a step that created or deleted it; and each part of the document level (the order of the slides, the document colours, the text sizes, the other settings, the properties) only when the operation changed its value. A remote operation held aside and then dropped because the own step wrote the same shape SHALL mark nothing. Marking SHALL change neither the document nor the stacks. A marked step whose only overtaken key is the order of the slides, beside shape operations, SHALL keep its shape operations and lose only its order of the slides. After a remote patch, the order of the slides the editor last committed SHALL be the order the document holds, so that the next own step records it as its `before`.

#### Scenario: A remote move of a shape of my step marks it
- **GIVEN** a board holding two Post-its, the user having dragged the first
- **WHEN** a remote patch puts the first Post-it at another place, and the user presses Cmd/Ctrl+Z
- **THEN** the first Post-it stays where the remote patch put it, the undo gives no patch, and undo is not available

#### Scenario: A remote move of another shape marks nothing
- **GIVEN** a board holding two Post-its, the user having dragged the first
- **WHEN** a remote patch puts the second Post-it at another place, and the user presses Cmd/Ctrl+Z
- **THEN** the first Post-it is back at its former place and the second stays where the remote patch put it

#### Scenario: A remote change held aside and dropped marks nothing
- **GIVEN** a board holding one Post-it that the user is dragging
- **WHEN** a remote patch moves the same Post-it elsewhere, the user releases, and presses Cmd/Ctrl+Z
- **THEN** the Post-it is back at its place from before the drag

#### Scenario: A remote setting that leaves the text sizes marks no text size step
- **GIVEN** a board where the user changed the text sizes of the document
- **WHEN** a remote patch switches the grid on, and the user presses Cmd/Ctrl+Z
- **THEN** the text sizes are back to their former values and the grid stays on

#### Scenario: A remote change of a document-level part marks the own step of that part
- **GIVEN** a board where the user set the document colours, then the text sizes, then the title of the document by a command
- **WHEN** a remote patch sets other document colours, other text sizes and another title, and the user presses Cmd/Ctrl+Z three times
- **THEN** the document colours, the text sizes and the title are the remote ones, and undo is not available

#### Scenario: The next own step records the order of the slides a remote patch left
- **GIVEN** a board holding the frames "A" and "B" in that sequence
- **WHEN** a remote patch sets the sequence to "B", "A", the user then creates a frame and presses Cmd/Ctrl+Z
- **THEN** the sequence is "B", "A"

### Requirement: A patch applies to a document without the editor

The system SHALL apply a patch to a document held as data alone (every page holding its own shapes and groups, no current page, no selection, no history), with the same meaning as a remote patch applied by the editor (see "A remote patch applies without history"): each operation on the page it names, as written, with no rule; a `put` of a shape the page does not hold adds it at its place in the paint order, or on top without one; an operation on a page or a shape the document does not hold, other than a `put`, changes nothing. This is the copy of the document the server keeps. Applying, in order, the patches of a session to its starting document this way SHALL give the same content as the session's own document (as defined in "The patches of a session rebuild its document"), for every parity fixture.

#### Scenario: Each parity session rebuilds its document without the editor
- **WHEN** the inputs of each parity fixture are replayed by the core test runner and the patches they gave are applied, without an editor, to the same starting document
- **THEN** its content is the content of the replayed session, for every fixture

#### Scenario: An operation on a missing page changes nothing
- **GIVEN** a document of one page
- **WHEN** a patch that deletes a shape of a page the document does not hold is applied without the editor
- **THEN** the document is unchanged
