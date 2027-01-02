# Online collaboration

Owners sign in, organize boards in folders and can import or download a portable document.
Co-owners have equal rights. Sharing a link leaves the board in place. Guest links allow
editing on granted pages. Reader links allow viewing. Neither role can download or export the board. Only send authorized pages and
corresponding content. Enforce rights on the server even when controls are hidden.
Regenerating a link invalidates the previous one. Do not expose tokens in referrers.

On join, load the authorized state before editing. The server validates and orders patches.
Concurrent changes to distinct shapes survive. The last accepted change to the same shape
wins. Protect in-flight edits against older echoes. Reconnecting is read-only. Reconcile
a rejected patch with the state returned by the server. See [history](editor.md).

Owners can list and restore versions or explicitly make a version. Automatic versions
depend on changes, cadence and retention limits. Creating or restoring a version is
outside gesture history. Privacy information reflects server configuration. Reauthentication
protects account deletion. Personal templates belong to the account and are deleted with it.
