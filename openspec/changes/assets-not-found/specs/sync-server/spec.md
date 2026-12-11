## MODIFIED Requirements

### Requirement: The server serves the web page

The server SHALL serve the files of the web page folder of its configuration on the same address as the boards: the root path gives `index.html`, and the WebSocket route of the boards stays available beside it. A path under `/assets/` SHALL give the file of that name in the `assets` folder of the web page folder, and, when there is no such file, the status 404 with an empty body and no `Cache-Control` header, never `index.html`, so that a cache in front of the server never keeps the page under the address of a missing file. Any other path that no route of the server answers SHALL give `index.html` with the status 200, as the page's own routes need. Without a web page folder, the server serves the boards only.

#### Scenario: The root gives the page
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/`
- **THEN** it receives the status 200 and the content of that `index.html`

#### Scenario: A file of the assets folder is served
- **GIVEN** a server whose web page folder holds an `index.html` and a file `assets/app-1234.js`
- **WHEN** a client requests `/assets/app-1234.js`
- **THEN** it receives the status 200, the content of that file and the `Content-Security-Policy` header of the page

#### Scenario: A missing file of the assets folder is not found
- **GIVEN** a server whose web page folder holds an `index.html` and an `assets` folder without `app-old.js`
- **WHEN** a client requests `/assets/app-old.js`
- **THEN** it receives the status 404, a body without the content of `index.html`, and no `Cache-Control` header

#### Scenario: A page route still gives the page
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/privacy`, then `/some/page`
- **THEN** each time it receives the status 200 and the content of that `index.html`
