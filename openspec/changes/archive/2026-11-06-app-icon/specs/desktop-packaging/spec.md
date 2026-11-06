## ADDED Requirements

### Requirement: The application has its own icon

The system SHALL draw the icon of the application from one source of truth, `build/icon.svg`: the original artwork of the project that the owner chose on 2026-11-04, "the bars over the Base" (a 1024 by 1024 canvas, a deep indigo rounded square of 824 by 824 with a margin of 100, a light elliptical ring, and four rounded bars over it in Crew colors of the visual norm, V2 in `unfix/02-lire-le-schema.md`: Governance, two Value Streams and Platform, overhanging the ring as in rule L3). The artwork SHALL use no unFIX logo, no pictogram of `assets/pictos/` and no Microsoft Office icon. A script run by `npm run build:icon` SHALL generate from that file, and only from it, `build/icon.png` (1024 by 1024), `build/icon.icns` for macOS, `build/icon.ico` for Windows (16, 32, 48, 64, 128 and 256 pixels) and the PNG set Linux needs (`build/icons/<n>x<n>.png`, from 16 to 1024 pixels). The generated files SHALL be committed, each under 20 MB. Running the script a second time SHALL change no file. The origin and the license of the artwork (original work of the project, the license of the code) SHALL be recorded in `assets/README.md`, and no document of the repository SHALL call the icon a placeholder.

#### Scenario: The source is the chosen artwork
- **WHEN** `build/icon.svg` is read
- **THEN** it is a 1024 by 1024 SVG titled `TimeToUnfix` holding the indigo tile of 824 by 824 at 100, the ring, and the four bars in `#5abdfa`, `#fad45a`, `#fad45a` and `#5afa84`, and it holds no `image` element, no reference to another file and no remark calling it a placeholder

#### Scenario: The generated files exist with their sizes
- **WHEN** `npm run build:icon` has run
- **THEN** `build/icon.png` is a PNG of 1024 by 1024 pixels, `build/icon.ico` exists and lists the sizes 16, 32, 48, 64, 128 and 256, `build/icon.icns` exists and holds the sizes 16 to 1024, `build/icons/` holds a square PNG of each of 16, 32, 48, 64, 128, 256, 512 and 1024 pixels, and no file is larger than 20 MB

#### Scenario: Generating twice changes nothing
- **WHEN** `npm run build:icon` is run twice in a row
- **THEN** every generated file has the same bytes after the second run as after the first

#### Scenario: The origin of the artwork is recorded
- **WHEN** `assets/README.md`, `docs/open-questions.md` and the decision records are read
- **THEN** `assets/README.md` has a row for the application icon saying that it is original work of the project under the license of the code, and no live document of the repository (the README, `docs/` outside the dated records, `assets/`, `build/`) still calls the icon of the application a placeholder

### Requirement: The icon is shown where the application shows one

The system SHALL use the icon of the application in the package of each system, in the window of Linux and Windows, in the Dock in development on macOS and as the favicon of the web build. The configuration of the package SHALL name the icon files explicitly for the three systems, and the package SHALL carry the image the window is given as a resource next to the application. The shell SHALL give the icon to every window it opens on Linux and Windows, from the resource in a package and from `build/` when unpackaged, and SHALL set the Dock icon on macOS when the application is not packaged (a package gets its icon from its bundle). The page SHALL declare the icon as its favicon, served by the application protocol in the packaged app, with the Content Security Policy unchanged. The Help dialog SHALL stay as it is: it shows no icon.

#### Scenario: The package holds the icon files
- **WHEN** the files of the package of each system are listed
- **THEN** the macOS bundle holds the `.icns` file named by its `Info.plist` (`CFBundleIconFile`), the resources of the Windows and Linux packages hold `icon.png`, a 1024 by 1024 image that the application loads without an error, and the configuration of the package names `build/icon.icns`, `build/icon.ico` and `build/icons`

#### Scenario: The window is given the icon on Linux and Windows
- **WHEN** a window is opened on Linux or Windows, packaged or not
- **THEN** it is created with the icon image (the resource of the package, or `build/icon.png` unpackaged), and the packaged smoke finds that image in the package and loads it as a non-empty image

#### Scenario: The Dock shows the icon in development on macOS
- **WHEN** the unpackaged application starts on macOS
- **THEN** the Dock icon is set from `build/icon.png`, and a packaged application does not set it

#### Scenario: The web build declares the favicon
- **WHEN** the page of the web build is loaded
- **THEN** its head declares an icon link, the address it names answers with an SVG image, and the page reports no loading error

#### Scenario: The favicon comes from the application protocol
- **WHEN** the packaged app starts
- **THEN** the favicon of the page, if requested, is requested from the application protocol, no request of the page is for a network address, and the content security policy is the same string as before the icon
