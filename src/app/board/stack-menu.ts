import type { StackCommand, StackCommands } from '../../core-pkg/board'
import type { Key } from '../../i18n'

/** One item of the context menu of the board: data that the generic menu draws. */
export interface MenuItem {
	id: StackCommand
	label: string
	shortcut: string
	disabled: boolean
}

/**
 * The four items of the context menu of the selection (change `stacking-order`, design D8), in
 * the order of the spec, labelled in the language of the document and disabled when their command
 * would change nothing.
 */
export function stackMenuItems(_t: (key: Key) => string, _commands: StackCommands): MenuItem[] {
	return []
}
