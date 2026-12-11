# Proposal

## Why

The online Documents page needs a header that reflects the server's identity and gives owners direct access to information about TimeToUnfix (#334).

## What Changes

- Add a floating header with the product title, wide logo and server theme colours.
- Use a neutral placeholder when no server logo is available.
- Add a localized About dialog with creator, license and website information.

## Capabilities

### New Capabilities

### Modified Capabilities

- `documents-page`: Add the themed header and the About dialog.
- `server-theme`: Define the Documents placeholder alongside the existing server logo behavior.

## Impact

Online Documents presentation, shared logo rendering, credits and localization. The existing theme format and server routes suffice.
