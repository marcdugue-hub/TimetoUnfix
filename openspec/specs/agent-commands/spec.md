# agent-commands Specification

## Purpose

Lets an agent (or any program) build and change unFIX diagrams through a command language of the core: semantic commands with optional coordinates, applied under the rules of the editor, one undo step each, with explicit errors, a readable description of the document and a machine-readable description of the language. It is the one source that the command line, the render, the skill and the live channel of the agent block share.

## Requirements

### Requirement: A command is a JSON object applied by the core

The system SHALL accept a command as a JSON object whose `op` member names one of `create`, `createMany`, `set`, `move`, `resize`, `delete`, `group`, `ungroup`, `arrange`, `createPage`, `setPage`, `duplicatePage`, `deletePage`, `switchPage`, `setPresentation` and `setDocument`, its other members in camelCase. The core SHALL apply a command on the elements to the current page, a page command to the page it names, and a presentation or document command to the document, and SHALL return a result: `ok: true` with the ids it `created`, `changed` and `deleted`, the id of the `page` a page command created, duplicated or acted on, and the id of the `group` a `group` command made, or `ok: false` with an `error`. A command SHALL never stop the core.

#### Scenario: A create returns the id of the created element
- **WHEN** the command `{"op":"create","kind":"base","label":"Acme"}` is applied to an empty document
- **THEN** the result is `ok: true` with one id in `created`, empty `changed` and `deleted`, and the document holds one Base of that id whose label is "Acme"

#### Scenario: A command with an unknown op is refused
- **WHEN** the command `{"op":"explode","target":"Acme"}` is applied
- **THEN** the result is `ok: false` with the error code `invalidCommand`, a message naming every operation of the language, and the document is unchanged

#### Scenario: A command with a missing member is refused
- **WHEN** the command `{"op":"move","to":{"x":0,"y":0}}` is applied, with no target
- **THEN** the result is `ok: false` with the error code `invalidCommand` and a message naming the member `target`, and the document is unchanged

#### Scenario: A command acts on the current page
- **WHEN** a document of two pages has its second page current and the command `{"op":"create","kind":"base"}` is applied
- **THEN** the Base is on the second page and the first page is unchanged

#### Scenario: A page command returns the id of its page
- **WHEN** the command `{"op":"createPage","name":"Ideas"}` is applied to a document of one page
- **THEN** the result is `ok: true` and its `page` is the id of the new page named "Ideas"

### Requirement: A failed command changes nothing and says why

A command that fails SHALL leave the document exactly as it was, the counter of ids, the pages, the current page, the presentation and the properties and settings of the document included, SHALL record no undo step and SHALL keep the redo stack. Its error SHALL hold a `code`, an English `message` that says what to change, a JSON Pointer `pointer` to the faulty member when the core can know it (the root otherwise), and the data that helps: `candidates` (id and label path) for an ambiguous or unknown reference, `min` and `max` for a value out of bounds.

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

#### Scenario: A failed page command changes nothing
- **WHEN** the page "Ideas" receives `{"op":"setPage","page":"Ideas","name":"Board","index":0,"background":"#12"}`
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/background`, and the page keeps its name, its position and its background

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
- **WHEN** the command `{"op":"create","kind":"turf"}` is applied, `turf` being a legacy kind
- **THEN** the result is `ok: false` with the code `unsupportedKind`, and the message names the kinds `create` accepts, `postIt` among them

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

A `create` with `in` naming a container SHALL make an element of a kind that can be contained a member of that container: its centre inside it, so that the container is its parent. Without `at` it SHALL take the first place free of elements of its family there: nearest to the centre in a Crew or a Forum, row by row from the top in a Base or a Turf; else the centre. A Base created in a container SHALL be a Base marker (B4, `unfix/17-regles-implicites.md`). A kind that is never contained follows "Create puts an element inside an area".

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

A `set` command SHALL change the element named by `target`: its `label` or its `text` (the name of a frame), its `kind` to another kind of the same family and figure, its `fill`, `textColor`, `iconFill` and `stroke` (a hex `#rrggbb`, `{"slot": n}` for a document colour, or `null` for none; on a Post-it, `fill` also takes a colour name of its palette), its `fontSize` (a number from 6 to 200, or `"auto"`), for the kinds that have them `lead`, `face` and `number`, the style of a free shape (`noFill`, `strokeWidth`, `dash`, `radius`), the mode of a free text (`fit`), and the style of a connector (`dash`, `startHead`, `endHead`, `route`). Its id, box, parent and members SHALL not change; a member the kind does not have SHALL fail with `invalidValue`.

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

#### Scenario: A Post-it takes a colour of its palette by name
- **WHEN** a Post-it labelled "Idea" receives `{"op":"set","target":"Idea","fill":"green"}`, and then `{"op":"set","target":"Idea","fill":"yellow"}`
- **THEN** it holds `#c7e9b8` after the first command and no fill after the second, as the swatches Green and Yellow of its palette would give

#### Scenario: A free shape takes a dashed outline
- **WHEN** a rectangle labelled "Start" receives `{"op":"set","target":"Start","stroke":"#d32f2f","dash":"dashed","strokeWidth":5,"noFill":true}`
- **THEN** the rectangle holds the stroke `#d32f2f`, the dash `dashed`, the width 5 and no fill, as the shape style bar would give

#### Scenario: A connector takes its style and its label
- **WHEN** a connector receives `{"op":"set","target":"<its id>","label":"pays","route":"straight","startHead":"circle","endHead":"triangle","dash":"dotted"}`
- **THEN** the connector carries the label "pays", the straight route, a circle at its start, a triangle at its end and a dotted line, and its ends are unchanged

#### Scenario: A frame is renamed
- **WHEN** a frame named "Intro" receives `{"op":"set","target":"Intro","label":"Welcome"}`
- **THEN** the frame is named "Welcome" and its box is unchanged

#### Scenario: A style member on a Crew is refused
- **WHEN** a Crew receives `{"op":"set","target":"Payments","dash":"dashed"}`
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/dash`, and the Crew is unchanged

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

The core SHALL describe the document, in JSON and as a short indented text: its properties, settings, document colours, text sizes and presentation, its pages in order with their background, the current one marked, and on each page its elements as a tree, children in paint order, each with its id, kind, family, role, label, box, parent, group, colours, style, imposed font size and, for the kinds that have them, its lead, face, number, the slide number of a frame and the ends of a connector. Describing SHALL change nothing.

#### Scenario: The JSON form holds the tree
- **WHEN** a document holds the Base "Acme" with the Crew "Payments" holding the lead "Ana", and it is described in JSON
- **THEN** the first page holds one root element, the Base, whose child is the Crew, whose child is the avatar with `lead` true, each with its id, kind, label and box

#### Scenario: The text form is indented
- **WHEN** the same document is described as text
- **THEN** each element is one line with its id, kind, label and box, indented by two spaces per level of the tree, under a line naming its page

#### Scenario: Describing changes nothing
- **WHEN** a document is described while the history holds one step
- **THEN** the document, the selection and the history are unchanged

#### Scenario: Frames are described with their slide number
- **WHEN** the first page holds the frames "A" and "B" and the second page the frame "C", the presentation order is "C", "A", "B", and the document is described
- **THEN** the frames carry the slide numbers 2, 3 and 1, the document lists their ids in that order as its presentation, and the text form shows `slide=2` on the line of "A"

#### Scenario: Connectors are described with their ends
- **WHEN** a connector joins the bottom anchor of the Crew "Checkout" to the top anchor of the Crew "Payments" with the label "pays", and the document is described
- **THEN** the connector carries its label, its route, and the ends `from` with the id of "Checkout" and the anchor `bottom` and `to` with the id of "Payments" and the anchor `top`, each with its point

#### Scenario: Pages are described with their background
- **WHEN** the second page has the background of slot 2 of the document colours, `#d6edfe`, and the document is described
- **THEN** the second page carries the background `#d6edfe` with slot 2, and the first page carries none

#### Scenario: The document is described with its properties
- **WHEN** a document has the title "Retail", the author "Ana", the language `fr`, the frame ratio 4:3, the transition `cut`, slot 1 of its colours `#336699` named "Brand" and the Post-it size 24, and it is described
- **THEN** the description holds each of them, and the sizes of the other families are absent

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

The core SHALL list every kind of the definitions table with its key, family, role (contains, contained), English and French names (those of the interface, `i18n`), default size, the kinds it may be created in, whether `create` accepts it (every kind that is not legacy), the members `create` and `set` accept for it, and for the Post-it the colours of its palette by name. The list SHALL be read from the table, so that a new row is listed with no other change.

#### Scenario: Kinds lists every kind of the table
- **WHEN** the kinds are listed
- **THEN** the list holds one entry per row of the definitions table, in the order of the table

#### Scenario: The names of a kind are those of the interface
- **WHEN** the kinds are listed
- **THEN** the English and French names of every kind equal the names the English and French dictionaries give to its name key

#### Scenario: A Crew lists the containers it may be created in
- **WHEN** the kinds are listed
- **THEN** the entry of `crewPlatform` is accepted by `create`, has the default size 452 by 44, and lists the Bases, the Turfs, the Crews and the Forums among the kinds it may be created in, the entry of `postIt` is accepted by `create`, and the entry of the legacy `turf` is not

#### Scenario: Every kind that is not legacy is accepted
- **WHEN** the kinds are listed
- **THEN** every entry that is not legacy is accepted by `create`, and the entry of `connector` lists `from`, `to`, `route`, `startHead` and `endHead` among its members

#### Scenario: The palette of the Post-it is that of the interface
- **WHEN** the kinds are listed
- **THEN** the entry of `postIt` lists the names `yellow`, `pink`, `green`, `blue`, `orange` and `grey` in that order, each with the colour the Post-it palette of the page gives it, `yellow` with none

### Requirement: The language is described by a JSON Schema

The core SHALL ship a JSON Schema of the commands, which every channel may hand to an agent. Every command that the tests of the language apply SHALL validate against it, and it SHALL describe each operation of the language.

#### Scenario: The schema validates every command of the tests
- **WHEN** the tests of the command language apply their commands
- **THEN** each command they expect to apply validates against the schema, and each command they expect to be refused as `invalidCommand` is refused by the schema too

#### Scenario: The schema names every operation
- **WHEN** the schema is read
- **THEN** it accepts an object for each of the sixteen operations of "A command is a JSON object applied by the core" and refuses an object whose `op` is none of them

### Requirement: The open board applies commands

The page SHALL apply a command through its gateway to the open board, as one recorded input, and SHALL draw what it did at once: the elements, the current page and its background. The result SHALL be returned to the caller. The test hook SHALL offer `command`, `describe`, `kinds` and `commandSchema`.

#### Scenario: A command builds a Base with two Crews on the board
- **WHEN** the test hook applies a command that creates the Base "Acme" with two Crews
- **THEN** the result lists three created ids and the board draws the Base and both Crews at the places the document gives

#### Scenario: A failed command draws nothing
- **WHEN** the test hook applies a command that fails
- **THEN** the result holds the error and the board draws what it drew before

#### Scenario: A workshop board command is drawn and undone in one step
- **WHEN** the board holds the frame "Ideas", the test hook applies a `createMany` of six Post-its with texts in a grid of three columns inside it, and the user presses the undo shortcut once and then the redo shortcut
- **THEN** the board draws the six Post-its inside the frame after the command, none of them after the undo, the frame still drawn, and the six again at the same places after the redo

#### Scenario: A page command is drawn on the board
- **WHEN** the test hook applies `{"op":"createPage","name":"Ideas","background":"#fff8e1"}`
- **THEN** the page control shows "Ideas" as the current page and the board is drawn on `#fff8e1`

### Requirement: A text that no page measured is laid out by the page

A Post-it or a free text whose text was set by a command, or read from a file written without the page, SHALL be grown by the page to the height its text needs, as an edit session would grow it: within the undo step of that command, and with no undo step and no modified marker after an open.

#### Scenario: A file written without the page opens with its Post-it grown
- **WHEN** a file whose Post-it holds ten lines of text at the default height of its kind is opened
- **THEN** the Post-it is drawn as high as its text needs, the history is empty and the document is not modified

#### Scenario: A long text set by a command grows the Post-it in the same step
- **WHEN** the test hook sets ten lines of text on a Post-it of the board with a `set` command and the user presses the undo shortcut once
- **THEN** the Post-it had grown to fit its text, and the undo gives back both its former text and its former height

### Requirement: A Post-it is created with its text and its colour

`create` SHALL accept the Post-it (`postIt`) with its `label` or `text` and a `fill`: a colour name of its palette (`post-it`, "A Post-it takes one of six colors"), a hex or a document colour. It SHALL be created on top of the free stack, with no parent, and SHALL not open for editing.

#### Scenario: A Post-it is created pink with its text
- **WHEN** the command `{"op":"create","kind":"postIt","text":"Idea","fill":"pink"}` is applied
- **THEN** a Post-it of 200 by 200 holds the text "Idea" and the fill `#ffd1dc`, has no parent, is the last element of the free stack, and no text is open for editing

#### Scenario: A colour name outside the palette is refused
- **WHEN** the command `{"op":"create","kind":"postIt","fill":"purple"}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue`, the pointer `/fill`, and a message that names the six colours of the palette

#### Scenario: A colour name on a kind that has no palette is refused
- **WHEN** the command `{"op":"create","kind":"shapeOval","fill":"pink"}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/fill`

### Requirement: A free text is created in its auto mode or as a text box

`create` SHALL accept the free text (`text`) in its auto mode by default, its width from `size` or its kind and its height following its text (`free-text`), and as a **text box** with `"fit": true`: the box of `size` or of its kind kept and its font fitted to it, as a free text drawn by a drag.

#### Scenario: A free text is created in its auto mode
- **WHEN** the command `{"op":"create","kind":"text","text":"Note"}` is applied
- **THEN** the free text holds "Note", is 200 wide, is not in its fit mode, and the delta asks the page to measure it

#### Scenario: A text box keeps its box
- **WHEN** the command `{"op":"create","kind":"text","text":"Agenda","fit":true,"size":{"w":300,"h":120}}` is applied
- **THEN** the free text is in its fit mode, 300 by 120

### Requirement: A free shape is created with its style

`create` SHALL accept the free shapes of `shapes` with their style: `stroke` and `fill` (a hex, a document colour or `null`), `noFill`, `strokeWidth` (0.5 to 20), `dash` (`solid`, `dashed`, `dotted`) and, for the rectangle and Subprocess, `radius` (0 to 32), each stored as the shape style bar stores it.

#### Scenario: Every free shape can be created
- **WHEN** one element of each of `shapeOval`, `shapeRect`, `shapeDiamond`, `shapeTriangle`, `shapeStart` and `shapeSubprocess` is created
- **THEN** each command succeeds, each element has the kind it named and the default size of its kind, and each is in the free stack

#### Scenario: A rectangle is created with its style
- **WHEN** slot 1 of the document colours holds `#fff8e1` and the command `{"op":"create","kind":"shapeRect","label":"Start","stroke":"#d32f2f","fill":{"slot":1},"dash":"dashed","strokeWidth":5,"radius":12}` is applied
- **THEN** the rectangle holds the label "Start", the stroke `#d32f2f`, the fill `#fff8e1` referring to slot 1, the dash `dashed`, the width 5 and the radius 12

#### Scenario: A radius on an oval is refused
- **WHEN** the command `{"op":"create","kind":"shapeOval","radius":12}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/radius`

#### Scenario: A stroke width out of the bounds is refused
- **WHEN** the command `{"op":"create","kind":"shapeRect","strokeWidth":40}` is applied
- **THEN** the result is `ok: false` with the code `outOfBounds`, the pointer `/strokeWidth`, `min` 0.5 and `max` 20

### Requirement: A connector joins two elements

`create` of a `connector` SHALL take `from` and `to`, each a reference to a connectable element of the current page, attached at `fromAnchor` or `toAnchor` or by default at the pair of facing anchors, or a point, a free end. It SHALL accept `label`, `stroke`, `dash`, `startHead`, `endHead` and `route`, the defaults of `connectors` otherwise.

#### Scenario: A connector joins two Crews with a label
- **WHEN** the Base "Acme" holds the Value Stream Crew "Checkout" above the Platform Crew "Payments", both created by commands with no coordinates, and the command `{"op":"create","kind":"connector","from":"Checkout","to":"Payments","label":"pays"}` is applied
- **THEN** one connector is created, its start attached to "Checkout" at its `bottom` anchor and its end to "Payments" at its `top` anchor, with the label "pays", the elbow route and the default arrowheads

#### Scenario: A connector is created with its style
- **WHEN** the command `{"op":"create","kind":"connector","from":"Checkout","to":"Payments","route":"straight","endHead":"triangle","dash":"dashed","stroke":{"slot":1}}` is applied while slot 1 holds `#336699`
- **THEN** the connector has the straight route, a triangle at its end, a dashed line and the colour `#336699` referring to slot 1

#### Scenario: A connector with a free end
- **WHEN** the command `{"op":"create","kind":"connector","from":"Checkout","fromAnchor":"right","to":{"x":900,"y":40}}` is applied
- **THEN** the start is attached to "Checkout" at its `right` anchor and the end is free at 900, 40

#### Scenario: A connector to an unknown element is refused
- **WHEN** the command `{"op":"create","kind":"connector","from":"Checkout","to":"Nowhere"}` is applied
- **THEN** the result is `ok: false` with the code `notFound` and the pointer `/to`, and no connector is created

#### Scenario: A connector to an avatar is refused
- **WHEN** the command `{"op":"create","kind":"connector","from":"Checkout","to":"Ana"}` is applied and "Ana" is an avatar
- **THEN** the result is `ok: false` with the code `notConnectable` and the pointer `/to`

#### Scenario: A connector without its ends is refused
- **WHEN** the command `{"op":"create","kind":"connector","from":"Checkout"}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/to`

### Requirement: An image is created from its bytes

`create` of an `image` SHALL accept `image`, its `name` and its bytes as base64 `data`. The channel SHALL take the bytes in through the pipeline of `image-import` (one asset per same bytes, metadata stripped, SVG sanitized, 20 MiB at most) before the core applies the command, and the image SHALL take the size an import of the same file gives. The core SHALL never read a file.

#### Scenario: An image is created from base64
- **WHEN** a command creates an `image` whose `data` is the base64 of a PNG of 4 by 2 pixels named "logo.png"
- **THEN** one image is created that shows the asset of those bytes, with the size an import of the same file gives, and the session holds that asset

#### Scenario: An image that is not an image is refused
- **WHEN** a command creates an `image` whose `data` is the base64 of the text "just some notes"
- **THEN** the result is `ok: false` with the code `invalidImage`, the pointer `/image/data` and a message naming the image, no element is created and no asset is added

#### Scenario: Data that is not base64 is refused
- **WHEN** a command creates an `image` whose `data` is "%%%"
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/image/data`

#### Scenario: An image command is drawn on the board
- **WHEN** the test hook applies a command that creates an image from the base64 of a PNG, and the user presses the undo shortcut once
- **THEN** the board draws the image with its picture after the command and no image after the undo

### Requirement: A frame is created as a slide of the document ratio

`create` of a `frame` SHALL make a frame named by its `label` (or "Frame N" in the language of the document), of the default size of the frame ratio, or of the width of `size` with the height the ratio gives. Without `at` it SHALL stand 40 units right of the frame of the page that comes last in the presentation, on its top, and it SHALL join the end of the presentation.

#### Scenario: A frame is created with its name at the document ratio
- **WHEN** the command `{"op":"create","kind":"frame","label":"Intro"}` is applied to an empty page of a 16:9 document
- **THEN** the frame "Intro" is 1280 by 720 at the origin and is the last slide of the presentation

#### Scenario: A second frame is placed after the last frame
- **WHEN** a page holds the frame "Intro" at the origin and a Post-it at 2000, 0, and the command `{"op":"create","kind":"frame","label":"Goals"}` is applied
- **THEN** the frame "Goals" has its top-left corner at 1320, 0

#### Scenario: A frame takes the height of its ratio
- **WHEN** the command `{"op":"create","kind":"frame","size":{"w":1920,"h":500}}` is applied in a 16:9 document
- **THEN** the frame is 1920 by 1080

#### Scenario: A frame in a 4:3 document
- **WHEN** the command `{"op":"create","kind":"frame"}` is applied to an empty page of a 4:3 document
- **THEN** the frame is 960 by 720 and is named as a frame created by its tile

#### Scenario: A frame inside a container is refused
- **WHEN** the command `{"op":"create","kind":"frame","in":"Acme"}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/in`

### Requirement: Create puts an element inside an area

`in` MAY name a frame, and for a kind that is never contained (the Post-it) a container: an **area**. The element SHALL lie inside the box of the area, at `at` relative to its top-left corner or at the first free place row by row from the top, and its parent SHALL still follow the rules, never the frame. An element whose centre leaves the area SHALL fail with `notInside`.

#### Scenario: A Post-it created in a frame lies inside it
- **WHEN** the page holds the frame "Ideas" at the origin and the command `{"op":"create","kind":"postIt","in":"Ideas"}` is applied
- **THEN** the Post-it lies inside the box of the frame and has no parent

#### Scenario: Coordinates in a frame are relative to it
- **WHEN** the frame "Ideas" lies at 2000, 0 and the command `{"op":"create","kind":"postIt","in":"Ideas","at":{"x":100,"y":50}}` is applied
- **THEN** the Post-it has its top-left corner at 2100, 50

#### Scenario: A Post-it created in a Base lies inside it with no parent
- **WHEN** the command `{"op":"create","kind":"postIt","in":"Acme"}` is applied
- **THEN** the Post-it lies inside the box of the Base "Acme" and has no parent

#### Scenario: An element outside its frame is refused
- **WHEN** the frame "Ideas" is 1280 by 720 and the command `{"op":"create","kind":"postIt","in":"Ideas","at":{"x":2000,"y":0}}` is applied
- **THEN** the result is `ok: false` with the code `notInside` and the pointer `/at`

### Requirement: Create many lays several elements out in one command

`createMany` SHALL create its `items` (1 to 200 elements, each with the members of a `create` but `op` and `in`) in order, laid out by `layout`: a `row` (tops aligned), a `column` (lefts aligned) or a `grid` (cells of the largest item, `columns` or as square as it can be), `gap` apart (20 by default), placed `in` an area or container, `nextTo` an element, `at` a point, or at the default place.

#### Scenario: Twelve Post-its in three columns inside a frame
- **WHEN** the frame "Ideas" lies at the origin, 1920 by 1080, and the command `{"op":"createMany","in":"Ideas","layout":{"type":"grid","columns":3,"gap":20},"items":[...]}` with twelve items of kind `postIt` is applied
- **THEN** twelve Post-its are created in the order of the items, item `k` with its top-left corner at 20 + 220 × (k mod 3), 20 + 220 × ⌊k / 3⌋, each inside the frame

#### Scenario: Shapes laid out in a row next to an element
- **WHEN** the rectangle "Start" lies at the origin, 160 by 100, and the command `{"op":"createMany","nextTo":"Start","layout":{"type":"row"},"items":[{"kind":"shapeOval"},{"kind":"shapeDiamond"}]}` is applied
- **THEN** the oval has its top-left corner at 180, 0 and the diamond at 360, 0

#### Scenario: A column is aligned on its left
- **WHEN** the command `{"op":"createMany","at":{"x":0,"y":0},"layout":{"type":"column","gap":10},"items":[{"kind":"postIt"},{"kind":"shapeRect"}]}` is applied
- **THEN** the Post-it has its top-left corner at 0, 0 and the rectangle at 0, 210

#### Scenario: A grid without columns is as square as it can be
- **WHEN** the command `{"op":"createMany","at":{"x":0,"y":0},"items":[...]}` with five items of kind `postIt` and no layout is applied
- **THEN** the Post-its are laid out in a grid of three columns, the fourth one at 0, 220

#### Scenario: A layout that does not fit its frame is refused
- **WHEN** the frame "Ideas" is 1920 by 1080 and a `createMany` of twelve Post-its in a `row` with the gap 20 is applied in it
- **THEN** the result is `ok: false` with the code `notInside` and the pointer `/items/9`, and no Post-it is created

### Requirement: Group and ungroup gather elements

`group` SHALL make one group of the outermost units of its `targets`, as the Group command of `groups` does on a selection of them, and SHALL return its id; fewer than two units SHALL fail with `invalidValue`. `ungroup` SHALL remove the outermost group of its `target`, as Ungroup does.

#### Scenario: Two Post-its are grouped
- **WHEN** the Post-its "A" and "B" receive `{"op":"group","targets":["A","B"]}`
- **THEN** one group holds both, the result gives its id as `group`, and lists both Post-its in `changed`

#### Scenario: A group is ungrouped
- **WHEN** the Post-its "A" and "B" form a group and `{"op":"ungroup","target":"A"}` is applied
- **THEN** the document holds no group and both Post-its remain

#### Scenario: A single element cannot be grouped
- **WHEN** the command `{"op":"group","targets":["A"]}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/targets`

#### Scenario: An element in no group cannot be ungrouped
- **WHEN** the Post-it "A" belongs to no group and `{"op":"ungroup","target":"A"}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/target`

### Requirement: Arrange changes the place of a free element in the free stack

`arrange` SHALL move its free `target` `to` the `front` or the `back` of the free stack, or `forward` or `backward` past the next overlapping free element, as the commands of `stacking-order` do. An element that is not free SHALL fail with `notFree`.

#### Scenario: A Post-it is brought to the front
- **WHEN** the overlapping Post-its "A", "B" and "C" lie in that order in the free stack and `{"op":"arrange","target":"A","to":"front"}` is applied
- **THEN** the free stack holds "B", "C", "A"

#### Scenario: A Post-it is sent backward
- **WHEN** the same Post-its receive `{"op":"arrange","target":"C","to":"backward"}`
- **THEN** the free stack holds "A", "C", "B"

#### Scenario: An unFIX element cannot be arranged
- **WHEN** a Crew receives `{"op":"arrange","target":"Payments","to":"front"}`
- **THEN** the result is `ok: false` with the code `notFree` and the pointer `/target`

### Requirement: A page is referenced by its id or its name

A page command SHALL name a page by a string: its id when a page has that id, otherwise its name, compared as a label is. A name that matches no page SHALL fail with `notFound` and the pages as candidates; one that matches several SHALL fail with `ambiguous`.

#### Scenario: A page is found by its name in any case
- **WHEN** the document holds the pages "Page 1" and "Ideas" and `{"op":"switchPage","page":"ideas"}` is applied
- **THEN** the page "Ideas" is current

#### Scenario: An unknown page is refused with the pages
- **WHEN** `{"op":"switchPage","page":"Nowhere"}` is applied
- **THEN** the result is `ok: false` with the code `notFound`, the pointer `/page` and candidates naming "Page 1" and "Ideas"

#### Scenario: Two pages of the same name are ambiguous
- **WHEN** two pages are named "Ideas" and `{"op":"deletePage","page":"Ideas"}` is applied
- **THEN** the result is `ok: false` with the code `ambiguous` and the ids of both pages as candidates, and both pages remain

### Requirement: Pages are created, duplicated and deleted by commands

`createPage` SHALL add a page at the end with its `name` and `background`, `duplicatePage` SHALL copy a page right after it, named `name` or "<name> copy" ("<name> (copie)" in a French document), and `deletePage` SHALL remove one, as the operations of `pages` do; the new page SHALL become current. The last page SHALL fail with `lastPage`.

#### Scenario: A page is created and becomes current
- **WHEN** a document of one page receives `{"op":"createPage","name":"Ideas","background":"#fff8e1"}` and then `{"op":"create","kind":"postIt"}`
- **THEN** the document holds two pages, the second named "Ideas", current, with the background `#fff8e1`, and the Post-it is on it

#### Scenario: A page is duplicated with its background
- **WHEN** the page "Ideas" with the background `#fff8e1` holds a Post-it, and `{"op":"duplicatePage","page":"Ideas"}` is applied
- **THEN** a page named "Ideas copy" follows "Ideas", is current, has the background `#fff8e1` and holds a Post-it of another id at the same place, and "Ideas" is unchanged

#### Scenario: The copy of a page of a French document is named in French
- **WHEN** a document whose language is `fr` receives `{"op":"duplicatePage","page":"Idées"}`
- **THEN** the copy is named "Idées (copie)"

#### Scenario: A page is deleted
- **WHEN** the document holds "Page 1" and the current page "Ideas" with two Post-its, and `{"op":"deletePage","page":"Ideas"}` is applied
- **THEN** "Page 1" is the only page and is current, and the result lists both Post-its in `deleted`

#### Scenario: The last page cannot be deleted
- **WHEN** a document of one page receives `{"op":"deletePage","page":"Page 1"}`
- **THEN** the result is `ok: false` with the code `lastPage` and the page remains

### Requirement: A page is renamed, reordered and given a background by one command

`setPage` SHALL change the page named by `page`, the current one by default: its `name` (cleaned as a page name), its position `index` (0 for the first, clamped to the last) and its `background` (a hex, a document colour, or `null` for the default), as the operations of `pages` do, in one command.

#### Scenario: A page is renamed, moved and given a background in one command
- **WHEN** slot 2 of the document colours holds `#d6edfe`, the second page "Ideas" receives `{"op":"setPage","page":"Ideas","name":"Board","index":0,"background":{"slot":2}}`
- **THEN** the page is the first, named "Board", with the background `#d6edfe` referring to slot 2

#### Scenario: A page background is reset to the default
- **WHEN** the current page has the background `#fff8e1` and receives `{"op":"setPage","background":null}`
- **THEN** the page has the default background

### Requirement: A command switches the current page

`switchPage` SHALL make the page it names current, with the selection and the camera that page remembers, as switching from the page control does. It changes no document: its result SHALL list nothing in `created`, `changed` and `deleted`.

#### Scenario: Switching the page by a command
- **WHEN** the first of two pages is current and `{"op":"switchPage","page":"Ideas"}` is applied
- **THEN** the page "Ideas" is current, and the result is `ok: true` with empty `created`, `changed` and `deleted`

### Requirement: The presentation is ordered and given its transition by a command

`setPresentation` SHALL put the frames of its `order` (references; an id reaches a frame of any page) first in the presentation, in that order, the other slides after them in their former order, and SHALL set the `transition` (`animated` or `cut`). An element that is not a frame, or a frame named twice, SHALL fail with `invalidValue`.

#### Scenario: Three frames are put in presentation order with a transition
- **WHEN** the frames "A", "B" and "C" were created in that order and `{"op":"setPresentation","order":["C","A"],"transition":"cut"}` is applied
- **THEN** the presentation order is "C", "A", "B" and the transition is `cut`

#### Scenario: An element that is not a frame is refused in the order
- **WHEN** `{"op":"setPresentation","order":["A","Payments"]}` is applied and "Payments" is a Crew
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/order/1`, and the order is unchanged

#### Scenario: A frame named twice is refused in the order
- **WHEN** `{"op":"setPresentation","order":["A","A"]}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/order/1`

### Requirement: The document is set by a command

`setDocument` SHALL set the `title`, `author` and `description` (plain or Markdown by `format`; an empty string removes one), the `language` (`en`, `fr`), the `frameRatio` (`16:9`, `4:3`, the frames re-fitted), the document `colors` given by slot, and the `textSizes` given by family (`null` removes one), as the Properties dialog does.

#### Scenario: The properties of the document are set
- **WHEN** the command `{"op":"setDocument","title":"Retail","author":"Ana","description":"**Goal**\nOne board","format":"markdown","language":"fr"}` is applied
- **THEN** the document has the title "Retail", the author "Ana", a description of two paragraphs whose first is bold, and the language `fr`

#### Scenario: An empty title removes it
- **WHEN** a document titled "Retail" receives `{"op":"setDocument","title":""}`
- **THEN** the document has no title

#### Scenario: The document colours are set and followed
- **WHEN** slot 2 holds `#336699`, a rectangle's stroke refers to it, and `{"op":"setDocument","colors":[{"slot":2,"hex":"#aa3300","name":"Brand"}]}` is applied
- **THEN** slot 2 holds `#aa3300` named "Brand", the rectangle's stroke is `#aa3300`, and the other slots are unchanged

#### Scenario: A document colour is emptied
- **WHEN** slot 3 holds `#00aa00` and `{"op":"setDocument","colors":[{"slot":3,"hex":null}]}` is applied
- **THEN** slot 3 is empty, as an Apply of the Properties dialog with that slot cleared leaves it

#### Scenario: The frame ratio re-fits the frames
- **WHEN** two pages each hold a frame of 1280 by 720 at the origin and `{"op":"setDocument","frameRatio":"4:3"}` is applied
- **THEN** both frames are 1280 by 960 at the origin

#### Scenario: The text sizes of the document are set
- **WHEN** the document gives Crew titles the size 20 and receives `{"op":"setDocument","textSizes":{"postIt":24,"crewTitle":null}}`
- **THEN** the document gives Post-its the size 24, Crew titles no size, and the other families what they had

#### Scenario: A text size out of the bounds is refused
- **WHEN** `{"op":"setDocument","textSizes":{"postIt":300}}` is applied
- **THEN** the result is `ok: false` with the code `outOfBounds`, the pointer `/textSizes/postIt`, `min` 6 and `max` 200

#### Scenario: An invalid document colour is refused
- **WHEN** `{"op":"setDocument","title":"Retail","colors":[{"slot":1,"hex":"#12"}]}` is applied
- **THEN** the result is `ok: false` with the code `invalidValue` and the pointer `/colors/0/hex`, and the document has its former title

### Requirement: Commands issue ids of the author seed

The system SHALL issue the ids of the elements, groups and pages that a command creates (`create`, `createMany`, a connector, an image, `group`, `createPage`, `duplicatePage`) in the form of the author seed of the session that applies it (see "New ids carry the author seed of the session" in `board-core`), and the result SHALL return those ids, so that a later command can reference them.

#### Scenario: A command in the open app carries the author seed
- **GIVEN** a page whose session has the author seed `ab`
- **WHEN** the test hook applies `{"op":"create","kind":"base","label":"Acme"}`
- **THEN** the result lists one created id that starts with `base-ab-`, and the board draws the Base under that id

#### Scenario: A connector command carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a board holding the Bases "A" and "B"
- **WHEN** the test hook applies a command that creates a connector from "A" to "B"
- **THEN** the result lists one created id that starts with `connector-ab-`

### Requirement: The step of a command is recorded shape by shape

The system SHALL record the step of a command that changes the shapes of a page as one operation per shape it created, changed, deleted or moved in the paint order, never as the whole list of the shapes of the page, so that its patch, its undo and its redo touch only those shapes: a shape another participant created or changed on the same page after the command SHALL stay as that participant left it. Without remote changes, undo SHALL still give back the exact shapes from before the command and redo the exact shapes from after it, with their ids and places in the paint order.

#### Scenario: The patch of a command names only the shapes it changed
- **GIVEN** a page holding three Post-its
- **WHEN** a command moves one of them
- **THEN** the patch of the command holds one operation, which puts that Post-it at its new place

#### Scenario: Undo of a command keeps a shape another participant created
- **WHEN** a command creates the Base "Acme" with two Crews, a remote patch then puts a Post-it on the same page, and the user presses Cmd/Ctrl+Z
- **THEN** the board draws neither the Base nor the Crews, and still draws the Post-it

#### Scenario: Undo and redo of a command give back the paint order
- **GIVEN** a page holding four Post-its
- **WHEN** a command deletes the second, an `arrange` command brings the first to the front, the user presses Cmd/Ctrl+Z twice and then Cmd/Ctrl+Shift+Z twice
- **THEN** after the two undos the page holds the four Post-its in their first order, and after the two redos it holds three, the first one on top, as after the commands
