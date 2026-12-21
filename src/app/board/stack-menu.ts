import type { LockState, StackCommand, StackCommands } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { type Alternative, renderKeys } from '../help/shortcuts'
import type { Platform } from './key-bindings'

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

/** The item of the lock command (change `shape-lock`, design D4). */
export interface LockMenuItem {
	id: 'lock'
	label: string
	shortcut: string
	disabled: boolean
}

/** The keys of the lock command, as the Help table writes them. */
const LOCK_KEYS: readonly Alternative[] = [['shift', 'mod', 'l']]

/**
 * The fifth item of the context menu, after the four of the free stack: Unlock when every selected
 * element is locked, Lock otherwise, with the accelerator of the platform, always enabled.
 */
export function lockMenuItem(
	t: (key: Key) => string,
	lockState: LockState,
	platform: Platform,
): LockMenuItem {
	return {
		id: 'lock',
		label: t(lockState === 'locked' ? 'lock.unlock' : 'lock.lock'),
		shortcut: renderKeys(LOCK_KEYS, platform),
		disabled: false,
	}
}

/** One entry of a menu of the board (change `board-context-menu`, design D2): an item or a separator. */
export type MenuEntry =
	| { id: string; label: string; shortcut: string; disabled: boolean }
	| { separator: true }

/** What the menu of the selection depends on when it opens. */
export interface SelectionMenuContext {
	commands: StackCommands
	lockState: LockState
	platform: Platform
	readOnly: boolean
	pasteKnownEmpty: boolean
}

/** What the board menu depends on when it opens. */
export interface BoardMenuContext {
	platform: Platform
	readOnly: boolean
	pasteKnownEmpty: boolean
}

/** The menu of the selection. */
export function selectionMenu(_t: (key: Key) => string, _ctx: SelectionMenuContext): MenuEntry[] {
	throw new Error('not implemented')
}

/** The board menu, opened on an empty place. */
export function boardMenu(_t: (key: Key) => string, _ctx: BoardMenuContext): MenuEntry[] {
	throw new Error('not implemented')
}
