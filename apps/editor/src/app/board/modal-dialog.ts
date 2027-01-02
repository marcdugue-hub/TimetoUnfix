/**
 * True when a modal dialog of the page (Help, Properties, Export) is open: it owns the window, so
 * the board is silent (spec `unfix-cards`, "The cards dialog is docked and leaves the board
 * usable"; change `help-dialog`, design D3). The cards dialog is not modal, so `:modal` leaves it
 * out and the board keeps its pointer, its keys and its clipboard while it is open. The element
 * on screen is the element that silences the board, so no state has to be passed down.
 */
export function modalDialogOpen(): boolean {
	return document.querySelector('dialog[open]:modal') !== null
}
