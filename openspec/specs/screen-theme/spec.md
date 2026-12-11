# screen-theme Specification

## Purpose

The look of the online screens outside the board (sign-in and its states, owner, trash, guest link and name screens, documents page and its dialogs, privacy page, Share dialog, account menu) comes from named design tokens with a neutral default theme, the contract that a server theme overrides, while the board and the desktop app keep their look.

## Requirements

### Requirement: Design tokens style the online screens

The screens outside the board SHALL take their colours, font families, font sizes, spacing, radii, shadows and the styles of their buttons, fields and focus rings from design tokens: CSS custom properties on the root element whose names start with `--ttufx-` and are listed in decision 0132. Giving a token another value on the root element SHALL change every screen that uses it, with no other change. The stylesheet of those screens SHALL hold no raw colour value and no raw font family.

#### Scenario: A token restyles the sign-in screen
- **GIVEN** an owner without a session on the sign-in screen of an online board
- **WHEN** the root element of the page gets `--ttufx-color-surface: #102030` and `--ttufx-color-text: #f0f0f0`
- **THEN** the card of the sign-in screen has the background `#102030` and its title the colour `#f0f0f0`

#### Scenario: A token restyles the documents page
- **GIVEN** a signed-in owner on the documents page
- **WHEN** the root element of the page gets `--ttufx-color-notice: #203040`
- **THEN** the backup banner at the top of the page has the background `#203040`

#### Scenario: A token restyles the Share dialog
- **GIVEN** a signed-in owner on an online board who opened the Share dialog
- **WHEN** the root element of the page gets `--ttufx-color-surface: #102030`
- **THEN** the Share dialog has the background `#102030`

#### Scenario: A token restyles the account menu
- **GIVEN** a signed-in owner on an online board who opened the account menu from the own avatar
- **WHEN** the root element of the page gets `--ttufx-color-border: #ff0000`
- **THEN** the panel of the account menu has a border of colour `#ff0000`

#### Scenario: A theme font reaches the screens
- **GIVEN** a guest opening a guest link, on the name screen
- **WHEN** the root element of the page gets `--ttufx-font-body: monospace`
- **THEN** the name field and the Join button of the name screen are written in `monospace`

#### Scenario: The screens stylesheet holds no raw colour
- **GIVEN** the stylesheet of the screens outside the board
- **WHEN** its declarations are read
- **THEN** none holds a hexadecimal, `rgb`, `rgba`, `hsl`, `hsla` or named colour, nor a font family other than `inherit`, outside a `var(--ttufx-…)` reference

### Requirement: The board keeps its look under a theme

The board, its toolbars, its palettes, the Help dialog and the desktop app SHALL keep their colours and their font whatever value the tokens of decision 0132 take. The base font of the page SHALL come from a token kept outside the theme contract, `--ttufx-font-base`, whose value is `system-ui, sans-serif`.

#### Scenario: A theme leaves the top bar unchanged
- **GIVEN** a participant on an online board
- **WHEN** the root element of the page gets `--ttufx-color-surface: #102030`, `--ttufx-color-text: #f0f0f0` and `--ttufx-font-body: monospace`
- **THEN** the top bar, its buttons and the side palette keep the background, the colour and the font family they had before

#### Scenario: A theme leaves the Help dialog unchanged
- **GIVEN** a participant on an online board who opened the Help dialog
- **WHEN** the root element of the page gets `--ttufx-color-surface: #102030` and `--ttufx-color-text: #f0f0f0`
- **THEN** the Help dialog keeps its white background and its dark text

### Requirement: The default theme keeps the current look

Without a server theme, the screens outside the board SHALL look as before this change, except for the merges and the contrast adjustment listed in decision 0132, and except for the documents page and its dialogs, restyled by decision 0138 (spec `documents-page`, "The documents page and its dialogs wear the tokens") with the backup banner kept in its colours, and except for the fields, focus rings and link colour added to the Share dialog, the account menu and the Privacy link by decision 0139: the system font, the current colours, sizes, spacing and radii, and no shadow.

#### Scenario: The sign-in card keeps its colours
- **GIVEN** an owner without a session on the sign-in screen of an online board
- **WHEN** the screen is shown with the default theme
- **THEN** the page behind the card is `#f4f4f4`, the card is white with a border `#d0d0d0` and a radius of 8 pixels, its text is `#1a1a1a` and its font family is `system-ui, sans-serif`

#### Scenario: The documents banner keeps its colours
- **GIVEN** a signed-in owner on the documents page
- **WHEN** the page is shown with the default theme
- **THEN** the backup banner has the background `#fff4ce`, the text `#3d2f00` and a bottom border `#e6d48a`

### Requirement: Text colours of the default theme meet WCAG AA

Every pair of a text colour and the background it is shown on in the default theme SHALL have a contrast ratio of at least 4.5 to 1, disabled text included.

#### Scenario: Every text pair reaches 4.5 to 1
- **GIVEN** the default values of the tokens and the list of text and background pairs of decision 0132
- **WHEN** the contrast ratio of each pair is computed with the WCAG 2.1 formula
- **THEN** every ratio is at least 4.5

#### Scenario: A disabled button reads at AA
- **GIVEN** a guest opening a guest link, on the name screen
- **WHEN** the guest empties the name field
- **THEN** the Join button is disabled and its text is `#767676` on white

### Requirement: Control boundaries of the default theme meet WCAG 1.4.11

Every boundary that identifies a control of the screens outside the board in the default theme (field borders, button borders, the focus ring) SHALL have a contrast ratio of at least 3 to 1 against the background it is shown on.

#### Scenario: Every control boundary reaches 3 to 1
- **GIVEN** the default values of the tokens and the list of boundary and background pairs of decision 0132
- **WHEN** the contrast ratio of each pair is computed with the WCAG 2.1 formula
- **THEN** every ratio is at least 3

#### Scenario: The name field border reads at 3 to 1
- **GIVEN** a guest opening a guest link, on the name screen
- **WHEN** the screen is shown with the default theme
- **THEN** the name field has a border `#8a8a8a` on white

### Requirement: The token names are a public contract

Every token named in decision 0132 SHALL have a default value in the default theme, and the screens outside the board SHALL use no `--ttufx-` token outside that list.

#### Scenario: Every listed token has a default
- **GIVEN** the list of tokens of decision 0132
- **WHEN** the default theme is read
- **THEN** it gives a value to each listed token, and to no other `--ttufx-` token than `--ttufx-font-base`

#### Scenario: The screens use only listed tokens
- **GIVEN** the stylesheet of the screens outside the board
- **WHEN** its `var(--ttufx-…)` references are read
- **THEN** each one names a token of the list
