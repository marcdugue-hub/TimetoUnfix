# Selection and edit commands

Rectangle and lasso share selection rules. Copy uses local identities and remaps references on insertion. Preserve hierarchy and paint order when duplicating trees. Route shortcuts, menus and lock controls through the same editor operations.

## Alternatives and costs

Independent handlers would simplify individual widgets but risk inconsistent undo and lock behavior. A marked clipboard payload needs a distinct external paste path.

Revisit if a platform clipboard strips required information or a new operation breaks tree ordering.

Source decisions 0016, 0028, 0029, 0030, 0031, 0053, 0070, 0106, 0110, 0144.
