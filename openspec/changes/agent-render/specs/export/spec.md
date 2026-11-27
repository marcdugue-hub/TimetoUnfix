# Spec Delta

## ADDED Requirements

### Requirement: A render gives the files of the Export dialog

The system SHALL build the files of a render (see `agent-cli`, "Render draws the target into its output") in the page, with the same building as the Export dialog and no drawing of its own: a page as the Scope Whole drawing of that page, a frame as the Scope Frame, the elements named as the Scope Selection of those elements, and the presentation as the Scope Presentation, with the same format, scale, Background and Grid. A render SHALL change nothing in the document and SHALL record no choice.

#### Scenario: Desktop: a rendered SVG is the SVG of the Export dialog
- **WHEN** a file holding a Base, a Governance Crew and a Post-it holding "Alpha" in the font Lora is opened in the desktop app and exported as an SVG of the whole drawing with the Background on and the Grid off, and the same file is rendered by `ttufx render` with `--page 1 --format svg`
- **THEN** the two files are byte for byte identical

#### Scenario: Desktop: a rendered PNG has the size and the pixels of the Export dialog
- **WHEN** the same file is exported from the desktop app as a PNG at x2 and rendered with `--page 1 --scale 2`
- **THEN** the two images have the same width and height, and the pixels at the middle of the right end of the Governance Crew, inside the text of the Post-it and at the top left corner are the same in both

#### Scenario: Desktop: a rendered frame is the frame of the Export dialog
- **WHEN** a file whose page holds a frame "Intro" with a Post-it in it and a Crew bar across its edge is exported from the desktop app with the Scope Frame as an SVG, and rendered with `--frame Intro --format svg`
- **THEN** the two files are byte for byte identical

### Requirement: The presentation of a render in PNG or SVG gives one file per slide

The system SHALL give, for the presentation of a render in PNG or SVG, one file per slide in the order of the sequence (see `presentation`), across every page, each the file that the Scope Frame of the frame of that slide gives with the same choices: its rectangle, clipped at its edge, no frame and no name of a frame, a slide that meets no shape giving the background and the grid alone.

#### Scenario: Desktop: each slide file is the file of its frame
- **WHEN** a file whose first page holds the frames "A" with the Post-it "One" and "B" with nothing in it, and whose second page holds the frame "C" with the Post-it "Three", is rendered with `--presentation --format svg --out slides`
- **THEN** `slide-01.svg` holds "One", `slide-02.svg` holds no text, `slide-03.svg` holds "Three", and each is byte for byte the SVG that the Scope Frame of its frame gives in the desktop app
