# Page templates

The catalogue of page templates of the online server (change `server-template-catalogue`, decision
0145). Signed-in owners read it; nothing in the interface publishes to it. It is versioned with
TimeToUnfix: the image copies this folder to `/srv/templates`, and the server reads it once at
start (`templates_dir`).

## Adding a template

1. In the app, make a document of **exactly one page** and save it.
2. Name the file `<id>.ttufx`, where `<id>` is 1 to 64 characters of lowercase letters, digits and
   hyphens, starting with a letter or a digit (for example `team-start.ttufx`). The id is the
   template's stable name: keep it when the template changes.
3. Put it at the top level of this folder (no sub-folder, no symbolic link; nothing else than this
   README and `.ttufx` files).
4. Run the catalogue test, which starts a server on this folder and fails on any refused file:
   `bash tooling/scripts/cargo.sh test -p board-server --test deploy the_image_carries_the_versioned_catalogue`
   and `npx vitest run tooling/scripts/server-packaging.test.ts`.

The title shown in the catalogue is the document's title. Each file is checked at start like an
imported board (the one-page rule, the codec's rules, the document validation, the image pipeline,
at most `max_template_bytes`); a refused file is left out and logged `template-refused`.

## Shipping a change

A change of this folder ships only with a new image version: merge it, publish the image, upgrade
the server (README, "Deploying the online server", "Page templates"). Roll back with the previous
image version.
