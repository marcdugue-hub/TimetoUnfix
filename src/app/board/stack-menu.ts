import type { StackCommand, StackCommands } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { type Alternative, renderKeys } from '../help/shortcuts'

/** One item of the context menu of the board: data that the generic menu draws. */
export interface MenuItem {
	id: StackCommand
	label: string
	shortcut: string
	disabled: boolean
}

/** The four commands in the order of the menu, with their label and their keys. */
export const STACK_ITEMS: readonly {
	id: StackCommand
	label: Key
	keys: readonly Alternative[]
}[] = [
	{ id: 'bringToFront', label: 'arrange.bringToFront', keys: [[']']] },
	{ id: 'bringForward', label: 'arrange.bringForward', keys: [['alt', ']']] },
	{ id: 'sendBackward', label: 'arrange.sendBackward', keys: [['alt', '[']] },
	{ id: 'sendToBack', label: 'arrange.sendToBack', keys: [['[']] },
]

/**
 * The four items of the context menu of the selection (change `stacking-order`, design D8), in
 * the order of the spec, labelled in the language of the document and disabled when their command
 * would change nothing. The shortcuts are written by the renderer of the Help table, the same on
 * every system (they name no accelerator).
 */
export function stackMenuItems(t: (key: Key) => string, commands: StackCommands): MenuItem[] {
	return STACK_ITEMS.map(({ id, label, keys }) => ({
		id,
		label: t(label),
		shortcut: renderKeys(keys, 'other'),
		disabled: !commands[id],
	}))
}
