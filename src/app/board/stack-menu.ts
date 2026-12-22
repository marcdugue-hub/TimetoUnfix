import type { LockState, StackCommand, StackCommands } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { type Alternative, renderKeys, SHORTCUT_GROUPS } from '../help/shortcuts'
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

/** The keys of a row of the Help table, so that the menus and the Help never disagree. */
function rowKeys(id: string): readonly Alternative[] {
	for (const group of SHORTCUT_GROUPS)
		for (const row of group.shortcuts) if (row.id === id) return row.keys
	throw new Error(`no row ${id} in the Help table`)
}

/** An item whose keys are those of a row of the Help table. */
function rowItem(
	id: string,
	label: string,
	row: string,
	platform: Platform,
	disabled: boolean,
): MenuEntry {
	return { id, label, shortcut: renderKeys(rowKeys(row), platform), disabled }
}

/** Sections joined by separators; an empty section is dropped with its separator. */
function sections(...parts: MenuEntry[][]): MenuEntry[] {
	const kept = parts.filter((part) => part.length > 0)
	return kept.flatMap((part, index) =>
		index === 0 ? part : [{ separator: true } as MenuEntry, ...part],
	)
}

/**
 * The menu of the selection: the clipboard commands, the four stacking commands and the lock, then
 * Delete. Cut and Delete are disabled when every selected element is locked, Paste when the
 * clipboard is known to hold nothing the board can paste. A read-only board keeps Copy only.
 */
export function selectionMenu(t: (key: Key) => string, ctx: SelectionMenuContext): MenuEntry[] {
	const { platform, readOnly } = ctx
	const locked = ctx.lockState === 'locked'
	const copy = rowItem('copy', t('help.shortcut.copy'), 'copy', platform, false)
	if (readOnly) return sections([copy])
	return sections(
		[
			rowItem('cut', t('help.shortcut.cut'), 'cut', platform, locked),
			copy,
			rowItem('paste', t('help.shortcut.paste'), 'paste', platform, ctx.pasteKnownEmpty),
			rowItem('duplicate', t('help.shortcut.duplicate'), 'duplicate', platform, false),
		],
		[...stackMenuItems(t, ctx.commands), lockMenuItem(t, ctx.lockState, platform)],
		[rowItem('delete', t('help.shortcut.delete'), 'delete', platform, locked)],
	)
}

/**
 * The board menu, opened on an empty place: Paste, Select all, Fit to content and Zoom to 100 %.
 * A read-only board drops Paste.
 */
export function boardMenu(t: (key: Key) => string, ctx: BoardMenuContext): MenuEntry[] {
	const { platform, readOnly } = ctx
	const view = [
		rowItem('selectAll', t('help.shortcut.selectAll'), 'select-all', platform, false),
		rowItem('fitContent', t('zoom.fit'), 'fit-content', platform, false),
		rowItem('zoomReset', t('help.shortcut.zoomReset'), 'zoom-reset', platform, false),
	]
	if (readOnly) return sections(view)
	return sections([
		rowItem('paste', t('help.shortcut.paste'), 'paste', platform, ctx.pasteKnownEmpty),
		...view,
	])
}

/** The keys of the paste shortcut, as the Help table writes them (the notice of a refused read). */
export function pasteKeys(platform: Platform): string {
	return renderKeys(rowKeys('paste'), platform)
}
