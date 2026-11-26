# agent-commands Specification

## Purpose

Lets an agent (or any program) build and change unFIX diagrams through a command language of the core: semantic commands with optional coordinates, applied under the rules of the editor, one undo step each, with explicit errors, a readable description of the document and a machine-readable description of the language. It is the one source that the command line, the render, the skill and the live channel of the agent block share.

## Requirements

### Requirement: A command is a JSON object applied by the core

The system SHALL accept a command as a JSON object whose `op` member names one of `create`, `set`, `move`, `resize` and `delete`, its other members in camelCase. The core SHALL apply it to the current page and SHALL return a result: `ok: true` with the ids it `created`, `changed` and `deleted`, or `ok: false` with an `error`. A command SHALL never stop the core.

#### Scenario: A create returns the id of the created element
- **WHEN** the command `{"op":"create","kind":"base","label":"Acme"}` is applied to an empty document
- **THEN** the result is `ok: true` with one id in `created`, empty `changed` and `deleted`, and the document holds one Base of that id whose label is "Acme"

#### Scenario: A command with an unknown op is refused
- **WHEN** the command `{"op":"explode","target":"Acme"}` is applied
- **THEN** the result is `ok: false` with the error code `invalidCommand`, a message naming the five operations, and the document is unchanged

#### Scenario: A command with a missing member is refused
- **WHEN** the command `{"op":"move","to":{"x":0,"y":0}}` is applied, with no target
- **THEN** the result is `ok: false` with the error code `invalidCommand` and a message naming the member `target`, and the document is unchanged

#### Scenario: A command acts on the current page
- **WHEN** a document of two pages has its second page current and the command `{"op":"create","kind":"base"}` is applied
- **THEN** the Base is on the second page and the first page is unchanged

### Requirement: A failed command changes nothing and says why

A command that fails SHALL leave the document exactly as it was, the counter of ids included, SHALL record no undo step and SHALL keep the redo stack. Its error SHALL hold a `code`, an English `message` that says what to change, a JSON Pointer `pointer` to the faulty member when the core can know it (the root otherwise), and the data that helps: `candidates` (id and label path) for an ambiguous or unknown reference, `min` and `max` for a value out of bounds.

#### Scenario: A Crew in a Post-it is refused
- **WHEN** the document holds a Post-it with the label "Ideas" and the command `{"op":"create","kind":"crewBar","in":"Ideas"}` is applied
- **THEN** the result is `ok: false` with the code `notAContainer`, the pointer `/in`, a message saying that a Post-it contains nothing, and the document is unchanged

#### Scenario: An unknown kind is refused with candidates
- **WHEN** the command `{"op":"create","kind":"crewPlatfrom"}` is applied
- **THEN** the result is `ok: false` with the code `unknownKind`, the pointer `/kind`, and candidates that include `crewPlatform`

#### Scenario: A failure inside a subtree changes nothing
- **WHEN** the command creates a Base whose second child has the kind `nothing`
- **THEN** the result is `ok: false` with the code `unknownKind` and the pointer `/children/1/kind`, the document holds no new shape, and the counter of ids is the one it had before the command

#### Scenario: A failed command keeps the redo stack
- **WHEN** the user moves a Base, undoes the move, applies a command that fails, and redoes
- **THEN** the move is done again

#### Scenario: A command is refused while a text is open
- **WHEN** a Post-it is open for editing on the board and a command is applied
- **THEN** the result is `ok: false` with the code `busy`, the open text is unchanged, and the document is unchanged

### Requirement: An element is referenced by its id or its label

A command SHALL name an element of the current page by a string: its id when an element has that id, otherwise its label, compared without case and with runs of spaces read as one, or a path of labels separated by `/`, each segment being an ancestor of the next in the containment tree. A reference that matches nothing SHALL fail with `notFound`; one that matches several elements SHALL fail with `ambiguous` and list them.

#### Scenario: An element is found by its id
- **WHEN** the document holds a Crew bar of id `crewBar-3` and the command `{"op":"delete","target":"crewBar-3"}` is applied
- **THEN** the Crew bar is deleted

#### Scenario: An element is found by its label in any case
- **WHEN** the document holds a Base labelled "Acme Corp" and the command `{"op":"set","target":"acme   corp","label":"Acme"}` is applied
- **THEN** the Base is labelled "Acme"

#### Scenario: An ambiguous label lists the candidates
- **WHEN** the Bases "Acme" and "Beta" each hold a Crew labelled "Payments" and the command `{"op":"delete","target":"Payments"}` is applied
- **THEN** the result is `ok: false` with the code `ambiguous`, two candidates with their ids and the paths `Acme/Payments` and `Beta/Payments`, and both Crews remain

#### Scenario: A path resolves an ambiguous label
- **WHEN** the same document receives `{"op":"delete","target":"Beta/Payments"}`
- **THEN** the Crew of the Base "Beta" is deleted and the one of "Acme" remains

#### Scenario: A label that matches nothing is not found
- **WHEN** the command `{"op":"delete","target":"Nowhere"}` is applied
- **THEN** the result is `ok: false` with the code `notFound` and the pointer `/target`

### Requirement: Create places an element where the rules put it

A `create` command SHALL make one element of the kind it names at the default size of its kind, with its `label` as text when given. Without `at` and without `in`, the element SHALL stand to the right of the content of the page, aligned on its top, 40 units away, or at the origin on an empty page. A created Base SHALL keep the non-overlap rule of `base-non-overlap` when it is on, as a click does.

#### Scenario: A Base is created at the default size of its kind
- **WHEN** the command `{"op":"create","kind":"base","label":"Acme"}` is applied to an empty page
- **THEN** the Base is 416 by 400 with its top-left corner at the origin and has no parent

#### Scenario: A second Base stands to the right of the first
- **WHEN** a page holds one Base at the origin and the command `{"op":"create","kind":"baseLooselyAligned","label":"Beta"}` is applied
- **THEN** the new Base has the same top as the first, its left edge 40 units right of the right edge of the first, and the two do not overlap

#### Scenario: A kind outside the vocabulary of this version is refused
- **WHEN** the command `{"op":"create","kind":"postIt"}` is applied
- **THEN** the result is `ok: false` with the code `unsupportedKind`, and the message names the kinds `create` accepts

### Requirement: Create accepts coordinates and a size

A `create` command SHALL accept `at` (the top-left corner) and `size` (width and height) in document units. At the top level `at` is a point of the page; inside a container it is relative to the top-left corner of that container. A size SHALL be within the bounds of its kind, otherwise the command fails with `outOfBounds`. The rules of the core SHALL still apply, and the result SHALL report where the element ended.

#### Scenario: A Base created with coordinates is where they say
- **WHEN** the command `{"op":"create","kind":"base","at":{"x":1000,"y":200},"size":{"w":600,"h":580}}` is applied to an empty page
- **THEN** the Base is 600 by 580 with its top-left corner at 1000, 200

#### Scenario: A Base created onto another one is placed beside it
- **WHEN** the non-overlap rule is on, a Base lies at the origin, and a Base is created with `at` 100, 100
- **THEN** the new Base stands beside the first one as a click at that place would put it, and the two do not overlap

#### Scenario: A size under the minimum of the kind is refused
- **WHEN** the command `{"op":"create","kind":"crewBar","size":{"w":0,"h":44}}` is applied
- **THEN** the result is `ok: false` with the code `outOfBounds`, the pointer `/size/w` and the minimum width of the kind as `min`

### Requirement: Create puts an element inside a container

A `create` with `in` SHALL make the element a member of that container: its centre inside it, so that the container is its parent. Without `at` it SHALL take the first place free of elements of its family there: nearest to the centre in a Crew or a Forum, row by row from the top in a Base or a Turf; else the centre. A Base created in a container SHALL be a Base marker (B4, `unfix/17-regles-implicites.md`).

#### Scenario: A Crew created in a Base is its member
- **WHEN** the page holds the Base "Acme" and the command `{"op":"create","kind":"crewPlatform","label":"Payments","in":"Acme"}` is applied
- **THEN** the Crew has the Base as its parent and its centre lies inside the Base

#### Scenario: Two Crews created in a Base do not overlap
- **WHEN** two Value Stream Crews are created one after the other in the same Base
- **THEN** both have the Base as their parent and their boxes do not overlap

#### Scenario: An avatar created in a Crew is its member
- **WHEN** the command `{"op":"create","kind":"avatarLead","label":"Ana","in":"Acme/Payments"}` is applied
- **THEN** the avatar has the Crew as its parent and is a lead

#### Scenario: Coordinates inside a container are relative to it
- **WHEN** the Base "Acme" lies at 500, 0 and the command `{"op":"create","kind":"crewBar","in":"Acme","at":{"x":0,"y":100}}` is applied
- **THEN** the Crew has its top-left corner at 500, 100

#### Scenario: Coordinates outside the container are refused
- **WHEN** the command `{"op":"create","kind":"crewBar","in":"Acme","at":{"x":2000,"y":2000}}` is applied
- **THEN** the result is `ok: false` with the code `notInside` and the pointer `/at`, and the document is unchanged

#### Scenario: A Base created in a Base is a marker
- **WHEN** the command `{"op":"create","kind":"base","label":"Mobile","in":"Acme"}` is applied
- **THEN** the new Base is a 64 by 64 marker whose parent is "Acme"

### Requirement: Create builds a subtree in one command

A `create` command SHALL accept `children`, a list of elements to create inside it, each with the members of a `create` but `op` and `in`, at any depth, and `members`, a number of member avatars or a list of them (`label`, `lead`, `face`, `kind`), created inside it after its children. The whole subtree SHALL be one command: one result listing every created id, parents first, and one undo step.

#### Scenario: A Crew is created with five members
- **WHEN** the command `{"op":"create","kind":"crewPlatform","label":"Payments","in":"Acme","members":5}` is applied
- **THEN** six ids are created, the Crew first, and five avatars have the Crew as their parent, none of them overlapping another

#### Scenario: Members are created with their names and their lead
- **WHEN** a Crew is created with `"members":[{"label":"Ana","lead":true},{"label":"Bo"}]`
- **THEN** the Crew holds a lead avatar named "Ana" and a member avatar named "Bo"

#### Scenario: A Base is created with two Crews
- **WHEN** the command creates the Base "Acme" with the children Value Stream Crew "Checkout" and Platform Crew "Payments"
- **THEN** three ids are created, the Base first, and both Crews have the Base as their parent

### Requirement: The unFIX vocabulary can be created

`create` SHALL accept every kind of these families of the definitions table that is not legacy: the Bases (four types), the Turfs (four types), the Crews (seven types), the Forums (ten types), the avatars, the Investment Horizon stars, the lifecycle badge, the Teaming Options, plus the legend and the cards. Their meaning is in `unfix/02-lire-le-schema.md`, `unfix/03-crews.md`, `unfix/04-forums.md`, `unfix/05-base-turf-gouvernance.md` and `unfix/07-annotations-du-schema.md`.

#### Scenario: Every Crew type can be created
- **WHEN** one Crew of each of the seven Crew kinds is created in a Base
- **THEN** each command succeeds and each Crew has the kind it named and the default size of its kind

#### Scenario: Every Forum type can be created
- **WHEN** one Forum of each of the ten Forum kinds is created in a Base
- **THEN** each command succeeds and each Forum has the kind it named

#### Scenario: A Turf type can be created in a Base
- **WHEN** the command `{"op":"create","kind":"turfProductArea","label":"Retail","in":"Acme"}` is applied
- **THEN** the Turf has the Base as its parent

#### Scenario: An avatar takes a face
- **WHEN** an avatar is created in a Crew with `"face":"cowboy-hat-face"`
- **THEN** the avatar holds the face `cowboy-hat-face` and is a member

#### Scenario: A star is created in a Crew
- **WHEN** the command `{"op":"create","kind":"starDisruption","in":"Acme/Payments"}` is applied
- **THEN** the star has the Crew as its parent

#### Scenario: A lifecycle badge takes its number
- **WHEN** the command `{"op":"create","kind":"lifecycleBadge","number":4,"in":"Acme/Payments"}` is applied
- **THEN** the badge carries the number 4

#### Scenario: A badge number of zero is refused
- **WHEN** a lifecycle badge is created with `"number":0`
- **THEN** the result is `ok: false` with the code `outOfBounds`, the pointer `/number` and `min` 1

#### Scenario: A Teaming Option is created
- **WHEN** the command `{"op":"create","kind":"teamLiquid","in":"Acme/Payments"}` is applied
- **THEN** the stamp has the Crew as its parent

#### Scenario: A Base marker is created at the top level
- **WHEN** the command `{"op":"create","kind":"base","label":"Mobile","marker":true}` is applied
- **THEN** the Base is a 64 by 64 marker with no parent

#### Scenario: The legend is created once
- **WHEN** the legend is created, and then the command `{"op":"create","kind":"legend"}` is applied again
- **THEN** the first command succeeds, the second fails with the code `unique` and names the id of the existing legend

#### Scenario: A card without its picture is refused
- **WHEN** the core receives `{"op":"create","kind":"card"}` with no picture in the session
- **THEN** the result is `ok: false` with the code `missingPicture` and the document is unchanged

### Requirement: The board resolves the official cards of a command

A command applied through the page SHALL accept, on an element of the kind `card`, `card` naming an official card by its deck and its file (`unfix/cartes/README.md`), and optionally `language` (`en` or `fr`, by default the language of the document, English for a card with no French picture). The page SHALL load that picture into the session before the core applies the command, and SHALL fail with `notFound` and candidates for an unknown card.

#### Scenario: A French card is placed in a French document
- **WHEN** a French document receives, through the page, a command that creates the card of the Value Stream Crew in the Base "Acme"
- **THEN** a card shape is drawn with the French picture of that card, inside the Base

#### Scenario: An unknown card is refused by the page
- **WHEN** a command names the card `{"deck":"crew-types","file":"999-nothing.png"}`
- **THEN** the result is `ok: false` with the code `notFound`, candidates from the deck `crew-types`, and the document is unchanged

### Requirement: The texts of a command accept Markdown

A `label` or a `text` of a command SHALL be plain text by default, one paragraph per line, and SHALL be read as Markdown when the command has `"format":"markdown"`, by the same reader as a pasted Markdown text (`clipboard`). The stored text SHALL be in the text format of the document.

#### Scenario: A plain label is stored as typed
- **WHEN** a Base is created with the label `Acme *Corp*`
- **THEN** its text reads "Acme *Corp*" with no formatting

#### Scenario: A Markdown text is formatted
- **WHEN** a Crew is created with the text `**Payments**\nCards and wallets` and `"format":"markdown"`
- **THEN** its text holds two paragraphs, the first one bold

### Requirement: Set changes an element

A `set` command SHALL change the element named by `target`: its `label` or its `text`, its `kind` to another kind of the same family and figure, its `fill`, `textColor` and `iconFill` (a hex `#rrggbb`, `{"slot": n}` for a document colour, or `null` for none), its `fontSize` (a number from 6 to 200, or `"auto"`), and for the kinds that have them `lead`, `face` and `number`. Its id, box, parent and members SHALL not change.

#### Scenario: A Crew is renamed
- **WHEN** the command `{"op":"set","target":"Payments","label":"Billing"}` is applied
- **THEN** the Crew is labelled "Billing" and its id, box and parent are unchanged, and the result lists it in `changed`

#### Scenario: A Crew changes its type and keeps its members
- **WHEN** the Value Stream Crew "Checkout" holding two avatars receives `{"op":"set","target":"Checkout","kind":"crewPlatform"}`
- **THEN** it is a Platform Crew with the same id, box and parent, and it still holds both avatars

#### Scenario: A type of another family is refused
- **WHEN** a Crew receives `{"op":"set","target":"Checkout","kind":"forumMarket"}`
- **THEN** the result is `ok: false` with the code `incompatibleKind` and candidates listing the Crew kinds

#### Scenario: A fill refers to a document colour
- **WHEN** slot 2 of the document colours holds `#0a7f5c` and a Base receives `{"op":"set","target":"Acme","fill":{"slot":2}}`
- **THEN** the Base is filled with `#0a7f5c` and refers to slot 2, as the colour chooser would do

#### Scenario: An empty slot is refused
- **WHEN** slot 5 of the document colours is empty and a Base receives `"fill":{"slot":5}`
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/fill/slot`

#### Scenario: A font size is imposed
- **WHEN** a Crew receives `{"op":"set","target":"Payments","fontSize":20}`
- **THEN** the Crew holds the imposed size 20, as the text size control would give it

#### Scenario: A font size out of the bounds is refused
- **WHEN** a Crew receives `"fontSize":300`
- **THEN** the result is `ok: false` with the code `outOfBounds`, `min` 6 and `max` 200

#### Scenario: An avatar becomes a lead
- **WHEN** a member avatar receives `{"op":"set","target":"Bo","lead":true}`
- **THEN** the avatar is a lead

### Requirement: Move moves an element as a drag does

A `move` command SHALL move the element named by `target` to `to` (its new top-left corner, relative to its container when `in` is given) or by `by` (an offset), or into the container named by `in`, where it takes a place as a created element does. The members it carries SHALL move with it, the non-overlap rule SHALL stop a Base at contact as a drag does, and its parent SHALL be computed again at its new place.

#### Scenario: A Base moves with its members
- **WHEN** the Base "Acme" holding a Crew with an avatar receives `{"op":"move","target":"Acme","by":{"dx":200,"dy":0}}`
- **THEN** the Base, the Crew and the avatar are 200 units further right, and the result lists the Base and its members as changed

#### Scenario: A moved Base stops at contact
- **WHEN** the non-overlap rule is on and a Base is moved onto another Base
- **THEN** it stops at contact as a drag would, and the result reports its final box

#### Scenario: A Crew moves into another Base
- **WHEN** the Crew "Payments" of "Acme" receives `{"op":"move","target":"Acme/Payments","in":"Beta"}`
- **THEN** the Crew has "Beta" as its parent and its avatars follow it

### Requirement: Resize gives an element a size

A `resize` command SHALL give the element named by `target` the `size` it names, its top-left corner kept, within the bounds of its kind and of its members, under the rules of a resize by a handle (`shape-resize`), the scaling of members by a Base included. A kind that cannot be resized SHALL fail with `notResizable`.

#### Scenario: A Crew is resized
- **WHEN** a Crew bar receives `{"op":"resize","target":"Payments","size":{"w":598,"h":44}}`
- **THEN** the Crew is 598 by 44 with the same top-left corner

#### Scenario: A Base resize scales its members when the rule is on
- **WHEN** the member scaling switch is on and a Base holding a Crew is resized to twice its width
- **THEN** the Crew is scaled as a resize by a handle would scale it

#### Scenario: An avatar cannot be resized
- **WHEN** an avatar receives a `resize` command
- **THEN** the result is `ok: false` with the code `notResizable`

### Requirement: Delete removes an element and what it holds

A `delete` command SHALL remove the element named by `target` with every element it holds, at every depth, and the connectors attached to them, as the Delete key does, and the result SHALL list every removed id.

#### Scenario: A Base is deleted with its members
- **WHEN** the Base "Acme" holding a Crew with two avatars receives `{"op":"delete","target":"Acme"}`
- **THEN** the four elements are gone and the result lists their four ids in `deleted`

### Requirement: Describe gives the document as a tree

The core SHALL describe the document, in JSON and as a short indented text: its pages in order, the current one marked, and on each page its elements as a tree, children in paint order, each with its id, kind, family, role, label, box, parent, colours, imposed font size and, for the kinds that have them, its lead, face and number. Describing SHALL change nothing.

#### Scenario: The JSON form holds the tree
- **WHEN** a document holds the Base "Acme" with the Crew "Payments" holding the lead "Ana", and it is described in JSON
- **THEN** the first page holds one root element, the Base, whose child is the Crew, whose child is the avatar with `lead` true, each with its id, kind, label and box

#### Scenario: The text form is indented
- **WHEN** the same document is described as text
- **THEN** each element is one line with its id, kind, label and box, indented by two spaces per level of the tree, under a line naming its page

#### Scenario: Describing changes nothing
- **WHEN** a document is described while the history holds one step
- **THEN** the document, the selection and the history are unchanged

### Requirement: Describe warns about what breaks the unFIX norm

The description SHALL end with warnings, each with a code, the ids it concerns, a message and the rule it reads, for what can be checked from the shapes alone: `outsideParent` (P3 and A2, `unfix/02-lire-le-schema.md`), `orphan` (`unfix/03-crews.md`, `unfix/05-base-turf-gouvernance.md`), `basesOverlap` (B1 and B2, `unfix/17-regles-implicites.md`) and `orientation` (V6). A warning SHALL never block a command.

#### Scenario: An avatar outside its Crew is warned about
- **WHEN** an avatar whose parent is a Crew bar sticks out of the box of the bar and the document is described
- **THEN** the warnings hold one `outsideParent` that names the avatar and the Crew

#### Scenario: A Crew outside any Base is warned about
- **WHEN** a Crew lies on the page with no parent and the document is described
- **THEN** the warnings hold one `orphan` that names the Crew

#### Scenario: Two overlapping Bases are warned about
- **WHEN** the non-overlap rule is off, two Bases overlap, and the document is described
- **THEN** the warnings hold one `basesOverlap` that names both Bases

#### Scenario: A Value Stream Crew drawn upright is warned about
- **WHEN** a Value Stream Crew is resized to 44 by 452 and the document is described
- **THEN** the warnings hold one `orientation` that names the Crew

#### Scenario: A diagram that keeps the norm has no warning
- **WHEN** a Base holding a Platform Crew with two avatars, all created by commands with no coordinates, is described
- **THEN** the warnings are empty

### Requirement: Kinds lists the vocabulary of the definitions table

The core SHALL list every kind of the definitions table with its key, family, role (contains, contained), English and French names (those of the interface, `i18n`), default size, the kinds it may be created in, and whether `create` accepts it in this version. The list SHALL be read from the table, so that a new row is listed with no other change.

#### Scenario: Kinds lists every kind of the table
- **WHEN** the kinds are listed
- **THEN** the list holds one entry per row of the definitions table, in the order of the table

#### Scenario: The names of a kind are those of the interface
- **WHEN** the kinds are listed
- **THEN** the English and French names of every kind equal the names the English and French dictionaries give to its name key

#### Scenario: A Crew lists the containers it may be created in
- **WHEN** the kinds are listed
- **THEN** the entry of `crewPlatform` is accepted by `create`, has the default size 452 by 44, and lists the Bases, the Turfs, the Crews and the Forums among the kinds it may be created in, and the entry of `postIt` is not accepted by `create` in this version

### Requirement: The language is described by a JSON Schema

The core SHALL ship a JSON Schema of the commands, which every channel may hand to an agent. Every command that the tests of the language apply SHALL validate against it, and it SHALL describe each of the five operations.

#### Scenario: The schema validates every command of the tests
- **WHEN** the tests of the command language apply their commands
- **THEN** each command they expect to apply validates against the schema, and each command they expect to be refused as `invalidCommand` is refused by the schema too

#### Scenario: The schema names every operation
- **WHEN** the schema is read
- **THEN** it accepts an object for each of `create`, `set`, `move`, `resize` and `delete` and refuses an object whose `op` is none of them

### Requirement: The open board applies commands

The page SHALL apply a command through its gateway to the open board, as one recorded input, and SHALL draw what it did at once. The result SHALL be returned to the caller. The test hook SHALL offer `command`, `describe`, `kinds` and `commandSchema`.

#### Scenario: A command builds a Base with two Crews on the board
- **WHEN** the test hook applies a command that creates the Base "Acme" with two Crews
- **THEN** the result lists three created ids and the board draws the Base and both Crews at the places the document gives

#### Scenario: A failed command draws nothing
- **WHEN** the test hook applies a command that fails
- **THEN** the result holds the error and the board draws what it drew before

### Requirement: A text that no page measured is laid out by the page

A Post-it or a free text whose text was set by a command, or read from a file written without the page, SHALL be grown by the page to the height its text needs, as an edit session would grow it: within the undo step of that command, and with no undo step and no modified marker after an open.

#### Scenario: A file written without the page opens with its Post-it grown
- **WHEN** a file whose Post-it holds ten lines of text at the default height of its kind is opened
- **THEN** the Post-it is drawn as high as its text needs, the history is empty and the document is not modified

#### Scenario: A long text set by a command grows the Post-it in the same step
- **WHEN** the test hook sets ten lines of text on a Post-it of the board with a `set` command and the user presses the undo shortcut once
- **THEN** the Post-it had grown to fit its text, and the undo gives back both its former text and its former height
