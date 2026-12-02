# Command files

How a file of commands for `ttufx apply` is shaped. This is a guide with examples, not the language: `ttufx schema` gives every operation and member, `ttufx kinds --json` every kind.

## The file

- A JSON array of commands, or JSON Lines (one command per line). Each command is an object whose `op` names the operation.
- The commands run in order. A run is all or nothing: at the first refused command nothing is written, and the answer gives its `index`, an error `code`, a `message` that says what to change and a `pointer` to the faulty member.
- Commands on elements act on the current page.

## Naming elements

An element is named by its id (`crewBar-k3x9-5`, printed by `ttufx describe`; an older file may hold ids of the plain form `crewBar-5`) or by its label, compared without case. When two elements share a label, use a path of labels from the outside in: `"Retail/Checkout"`. Labels you choose are the easiest references: keep them unique.

## Creating

```json
{ "op": "create", "kind": "base", "label": "Northwind" }
{ "op": "create", "kind": "crewBar", "label": "Checkout", "in": "Northwind" }
{ "op": "create", "kind": "avatarLead", "label": "Ana", "in": "Northwind/Checkout" }
```

- Without `at`, the core places the element where its rules put it: a top-level element to the right of the content, a member at the first free place of its container.
- The parent of an element is the container in front under its centre. An element whose centre falls on a Crew bar becomes a member of that Crew, and a container created later takes in what is centred on it: put the centre of a vertical Crew or a Capability Crew in the gap between two stream bars, and give `at` and `size` when the default place would put it on a bar.
- `in` puts the element in a container (a Base, a Turf, a Crew, a Forum): it becomes its member. `in` may also name a frame, or a container for a free element such as a Post-it: the element lies inside its box with no parent.
- `at` (`{"x": 0, "y": 120}`, the top-left corner) is relative to the container or frame named by `in`, else a point of the page. `size` (`{"w": 452, "h": 44}`) must stay within the bounds of the kind.
- `children` creates a subtree in one command: each child has the members of a `create` but `op` and `in`.
- `members` adds avatars to a Crew or a Forum: a number, or a list such as `[{"label": "Ana", "lead": true}, {"label": "Bo"}]`.
- `label` is plain text; add `"format": "markdown"` to read it as Markdown.

```json
{
  "op": "create",
  "kind": "baseStronglyAligned",
  "label": "Northwind",
  "children": [
    { "kind": "crewGovernance", "label": "Leadership", "members": [{ "label": "Ana", "lead": true }] },
    { "kind": "crewPlatform", "label": "Payments", "members": 3 }
  ]
}
```

`createMany` lays out several items in one command, as a `row`, a `column` or a `grid`, in an area, next to an element or at a point:

```json
{ "op": "createMany", "in": "Ideas", "layout": { "type": "grid", "columns": 3 }, "items": [{ "kind": "postIt", "label": "One" }, { "kind": "postIt" }] }
```

## Changing

```json
{ "op": "set", "target": "Checkout", "label": "Payments" }
{ "op": "move", "target": "Payments", "to": { "x": 40, "y": 200 } }
{ "op": "resize", "target": "Payments", "size": { "w": 500, "h": 44 } }
{ "op": "delete", "target": "Payments" }
```

`set` also changes colors, text sizes and the kind within a family; `group`, `ungroup` and `arrange` work on free elements. See `ttufx schema` for their members.

## Pages, frames and the presentation

```json
{ "op": "createPage", "name": "Ideas" }
{ "op": "duplicatePage", "page": "Ideas", "name": "Ideas, step 2" }
{ "op": "switchPage", "page": "Ideas" }
{ "op": "create", "kind": "frame", "label": "Customers" }
{ "op": "setPresentation", "order": ["Customers"], "transition": "cut" }
{ "op": "setDocument", "title": "Workshop", "language": "en" }
```

- A new or duplicated page becomes current.
- A frame is a slide at the ratio of the document. A new frame stands to the right of the last frame of the page and joins the end of the presentation, so frames created in order are the slides in that order.
- `setPage` renames, reorders or colors a page; `deletePage` removes one.

## Images

An image is given by a path relative to the commands file: `{ "op": "create", "kind": "image", "image": { "path": "logo.png" } }`.

## Reading the result

Each result has the `index` of its command and the ids it `created`, `changed` and `deleted`. Then run `ttufx describe` to see the tree and its warnings.
