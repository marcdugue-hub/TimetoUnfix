# Design

## Context

The Documents page currently groups the server logo, backup notice and Privacy link in a sticky notice bar. Server themes already carry a logo and public style tokens. The Help dialog already holds the credit records.

## Goals / Non-Goals

**Goals**

- Give the title and logo a distinct themed header above the backup notice.
- Provide About in the browser language.

**Non-goals**

- Online MCP, changes to board actions, or production theme deployment.

## Decisions

1. Keep one sticky stack containing the header and the notice. Inset the header and use the surface, text, border, typography and radius tokens. The notice still owns its warning colours and Privacy link.
2. Keep the existing server logo link and alternate text. Give its renderer an optional decorative fallback used only by the Documents page. The default mark is a neutral horizontal placeholder. The branded logo comes from the operator's theme, with the private deployment tracked in #311.
3. Use a native modal dialog for About. Use the existing application and unFIX credit records as the source for attribution, licenses and links. See `unfix/10-sources-et-limites.md` and `unfix/cartes/README.md`. The creator's site is a separate link. The web page uses ordinary browser links and dialogs, with no HostAdapter changes.

## Risks / Trade-offs

A long logo can crowd the heading or action on small windows. Bound its width and allow the heading and action to wrap. Check the default and example themes at desktop and narrow widths.
