## MODIFIED Requirements

### Requirement: An owner deletes its account from the documents page

The documents page SHALL end with an "Account" section holding the button "Delete my account". The button SHALL open a confirmation dialog titled "Delete your account?" saying "Your account and every board you own alone, with its versions and images, will be deleted for good. Boards you share with other owners stay with them. This cannot be undone. You may be asked to sign in again to confirm.", with the buttons Cancel, focused first, and "Delete my account". Cancel SHALL close the dialog and change nothing. Confirming SHALL delete the account (spec `owner-auth`) and then show the sign-in screen with the message "Your account has been deleted."; a refused deletion SHALL show "Your account could not be deleted. Try again." in the dialog. When the server answers `reauth-required`, the page SHALL send the owner to the sign-in of the provider of its session as a re-authentication (spec `owner-auth`) whose return is the documents page; back on the documents page, the page SHALL open the dialog again, and the owner confirms once more; the page SHALL never delete the account without that press. A re-authentication that comes back refused or failed SHALL open the dialog with "Your sign-in could not be confirmed. Your account was not deleted."

#### Scenario: Cancel keeps the account
- **GIVEN** a signed-in owner A with a board "Plan"
- **WHEN** A presses Delete my account, then Cancel
- **THEN** the dialog closes, "Plan" is still listed under "My boards", and after a reload the documents page still lists it

#### Scenario: Confirming deletes the account
- **GIVEN** a signed-in owner A with a board "Plan" of its own and a board "Shared" it created with B as co-owner
- **WHEN** A presses Delete my account, then Delete my account in the dialog
- **THEN** the page shows the sign-in screen with "Your account has been deleted.", the browser holds no session cookie, and after a new sign-in of A the documents page lists no board under "My boards" nor "Shared with me"

#### Scenario: Another tab of the deleted owner shows the sign-in screen
- **GIVEN** a signed-in owner A with its board "Plan" open in a second tab
- **WHEN** A deletes its account from the documents page
- **THEN** the second tab shows the sign-in screen in place of the board

#### Scenario: Deleting the account is not an undo step
- **GIVEN** owners A and B, a board "Shared" created by A with B as co-owner, open in a tab of B where B placed a Post-it
- **WHEN** A deletes its account, then B presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes B's Post-it and the redo puts it back, and B's tab stays on the board throughout

#### Scenario: An old sign-in is confirmed at the provider before the deletion
- **GIVEN** a server configured with `reauth_seconds = 2`, a signed-in owner A with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, confirms its address at the provider, and presses Delete my account in the dialog shown again
- **THEN** the provider's form is shown after the first confirmation, the documents page comes back with the dialog "Delete your account?" open and "Plan" still listed, and after the second confirmation the page shows the sign-in screen with "Your account has been deleted."

#### Scenario: A re-authentication as another account deletes nothing
- **GIVEN** a server configured with `reauth_seconds = 2`, whitelisted owners A and B, A signed in with a board "Plan", and 3 seconds passed since its sign-in
- **WHEN** A presses Delete my account, then Delete my account in the dialog, and confirms B's address at the provider
- **THEN** the documents page comes back with the dialog open reading "Your sign-in could not be confirmed. Your account was not deleted.", and after Cancel "Plan" is still listed under "My boards" with A's name in the account menu
