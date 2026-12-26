import { describe, expect, it } from 'vitest'
import type { StackCommands } from '../../core-pkg/board'
import { dictionaries, type Key, type Language } from '../../i18n'
import { boardMenu, type MenuEntry, selectionMenu, stackMenuItems } from './stack-menu'

/**
 * The items of the context menu of the selection (change `stacking-order`, design D8): pure data
 * that the generic menu draws, so that their order, their shortcuts, their labels and their
 * disabled state need no browser.
 */

const tOf = (language: Language) => (key: Key) => dictionaries[language][key]
const ALL: StackCommands = {
	bringToFront: true,
	bringForward: true,
	sendBackward: true,
	sendToBack: true,
}

describe('The selection has a context menu with the four commands', () => {
	it('the items are the four commands in order with their shortcuts', () => {
		const items = stackMenuItems(tOf('en'), ALL)
		expect(items.map((item) => item.id)).toEqual([
			'bringToFront',
			'bringForward',
			'sendBackward',
			'sendToBack',
		])
		expect(items.map((item) => item.shortcut)).toEqual([']', 'Alt+]', 'Alt+[', '['])
	})
})

describe('An item of the context menu is disabled when it would do nothing', () => {
	it('each item follows its flag', () => {
		const items = stackMenuItems(tOf('en'), {
			bringToFront: false,
			bringForward: true,
			sendBackward: false,
			sendToBack: true,
		})
		expect(items.map((item) => item.disabled)).toEqual([true, false, true, false])
		const none = stackMenuItems(tOf('en'), {
			bringToFront: false,
			bringForward: false,
			sendBackward: false,
			sendToBack: false,
		})
		expect(none.map((item) => item.disabled)).toEqual([true, true, true, true])
	})
})

describe('The context menu follows the language of the document', () => {
	it('The context menu is labelled in French', () => {
		const items = stackMenuItems(tOf('fr'), ALL)
		expect(items.map((item) => item.label)).toEqual([
			'Mettre au premier plan',
			'Avancer',
			'Reculer',
			"Mettre à l'arrière-plan",
		])
		expect(items.map((item) => item.shortcut)).toEqual([']', 'Alt+]', 'Alt+[', '['])
	})

	it('The context menu is labelled in English', () => {
		const items = stackMenuItems(tOf('en'), ALL)
		expect(items.map((item) => item.label)).toEqual([
			'Bring to front',
			'Bring forward',
			'Send backward',
			'Send to back',
		])
	})
})

// The menus of change `board-context-menu` (design D2): the items as data, in three sections.

const NONE: StackCommands = {
	bringToFront: false,
	bringForward: false,
	sendBackward: false,
	sendToBack: false,
}

const idsOf = (entries: readonly MenuEntry[]) =>
	entries.map((entry) => ('separator' in entry ? '|' : entry.id))
const itemOf = (entries: readonly MenuEntry[], id: string) => {
	const found = entries.find((entry) => !('separator' in entry) && entry.id === id)
	if (!found || 'separator' in found) throw new Error(`no item ${id}`)
	return found
}
const selection = (over: Partial<Parameters<typeof selectionMenu>[1]> = {}) =>
	selectionMenu(tOf('en'), {
		commands: ALL,
		lockState: 'unlocked',
		platform: 'other',
		readOnly: false,
		pasteKnownEmpty: false,
		...over,
	})
const board = (over: Partial<Parameters<typeof boardMenu>[1]> = {}) =>
	boardMenu(tOf('en'), { platform: 'other', readOnly: false, pasteKnownEmpty: false, ...over })

describe('The selection has a context menu with the four commands', () => {
	it('the menu of the selection holds three sections in order', () => {
		expect(idsOf(selection())).toEqual([
			'cut',
			'copy',
			'paste',
			'duplicate',
			'|',
			'bringToFront',
			'bringForward',
			'sendBackward',
			'sendToBack',
			'lock',
			'|',
			'delete',
		])
	})

	it('the items show the shortcuts of the Help table on each system', () => {
		const shortcuts = (platform: 'darwin' | 'other') =>
			selection({ platform }).map((entry) => ('separator' in entry ? '|' : entry.shortcut))
		expect(shortcuts('darwin')).toEqual([
			'Cmd+X',
			'Cmd+C',
			'Cmd+V',
			'Cmd+D',
			'|',
			']',
			'Alt+]',
			'Alt+[',
			'[',
			'Shift+Cmd+L',
			'|',
			'Delete, Backspace',
		])
		expect(shortcuts('other')).toEqual([
			'Ctrl+X',
			'Ctrl+C',
			'Ctrl+V',
			'Ctrl+D',
			'|',
			']',
			'Alt+]',
			'Alt+[',
			'[',
			'Shift+Ctrl+L',
			'|',
			'Delete, Backspace',
		])
	})

	it('the items are labelled with the words of the Help table', () => {
		const labels = selection().map((entry) => ('separator' in entry ? '|' : entry.label))
		expect(labels).toEqual([
			'Cut',
			'Copy',
			'Paste',
			'Duplicate',
			'|',
			'Bring to front',
			'Bring forward',
			'Send backward',
			'Send to back',
			'Lock',
			'|',
			'Delete',
		])
	})
})

describe('An item of the context menu is disabled when it would do nothing', () => {
	it('the stacking items follow their flags and the others stay enabled', () => {
		const entries = selection({ commands: NONE })
		for (const id of ['bringToFront', 'bringForward', 'sendBackward', 'sendToBack'])
			expect(itemOf(entries, id).disabled).toBe(true)
		for (const id of ['cut', 'copy', 'paste', 'duplicate', 'lock', 'delete'])
			expect(itemOf(entries, id).disabled).toBe(false)
		const some = selection({ commands: { ...NONE, sendToBack: true } })
		expect(itemOf(some, 'sendToBack').disabled).toBe(false)
		expect(itemOf(some, 'bringToFront').disabled).toBe(true)
	})

	it('Copy, Duplicate and Lock are enabled on a locked selection', () => {
		const entries = selection({ lockState: 'locked' })
		for (const id of ['copy', 'duplicate', 'lock']) expect(itemOf(entries, id).disabled).toBe(false)
	})
})

describe('Cut and Delete of the context menu are disabled on a locked selection', () => {
	it('Cut and Delete are disabled when every element is locked', () => {
		const entries = selection({ lockState: 'locked' })
		expect(itemOf(entries, 'cut').disabled).toBe(true)
		expect(itemOf(entries, 'delete').disabled).toBe(true)
	})

	it('Cut and Delete are enabled as soon as one element is unlocked', () => {
		for (const lockState of ['unlocked', 'none'] as const) {
			const entries = selection({ lockState })
			expect(itemOf(entries, 'cut').disabled).toBe(false)
			expect(itemOf(entries, 'delete').disabled).toBe(false)
		}
	})
})

describe('A right click on an empty place opens the board menu', () => {
	it('the board menu holds Paste, Select all, Fit to content and Zoom to 100 %', () => {
		expect(idsOf(board())).toEqual(['paste', 'selectAll', 'fitContent', 'zoomReset'])
		const labels = board().map((entry) => ('separator' in entry ? '|' : entry.label))
		expect(labels).toEqual(['Paste', 'Select all', 'Fit to content', 'Zoom to 100 %'])
		expect(board().every((entry) => !('separator' in entry) && !entry.disabled)).toBe(true)
	})

	it('the board menu shows the shortcuts of the Help table on each system', () => {
		const shortcuts = (platform: 'darwin' | 'other') =>
			board({ platform }).map((entry) => ('separator' in entry ? '|' : entry.shortcut))
		expect(shortcuts('darwin')).toEqual(['Cmd+V', 'Cmd+A', 'Shift+1', 'Cmd+0'])
		expect(shortcuts('other')).toEqual(['Ctrl+V', 'Ctrl+A', 'Shift+1', 'Ctrl+0'])
	})

	it('the board menu is labelled in French', () => {
		const entries = boardMenu(tOf('fr'), {
			platform: 'other',
			readOnly: false,
			pasteKnownEmpty: false,
		})
		expect(entries.map((entry) => ('separator' in entry ? '|' : entry.label))).toEqual([
			'Coller',
			'Tout sélectionner',
			'Ajuster au contenu',
			'Zoom à 100 %',
		])
	})
})

describe('The context menu runs the clipboard commands', () => {
	it('Paste is disabled only when the clipboard is known to hold nothing to paste', () => {
		expect(itemOf(selection(), 'paste').disabled).toBe(false)
		expect(itemOf(board(), 'paste').disabled).toBe(false)
		expect(itemOf(selection({ pasteKnownEmpty: true }), 'paste').disabled).toBe(true)
		expect(itemOf(board({ pasteKnownEmpty: true }), 'paste').disabled).toBe(true)
		expect(itemOf(selection({ pasteKnownEmpty: true }), 'cut').disabled).toBe(false)
	})
})

describe('A read-only board shows only the menu items that change nothing', () => {
	it('the menu of the selection holds Copy alone with no separator', () => {
		expect(idsOf(selection({ readOnly: true }))).toEqual(['copy'])
		expect(idsOf(selection({ readOnly: true, lockState: 'locked', commands: NONE }))).toEqual([
			'copy',
		])
	})

	it('the board menu holds the view items', () => {
		expect(idsOf(board({ readOnly: true }))).toEqual(['selectAll', 'fitContent', 'zoomReset'])
	})

	it('no menu shows a leading, trailing or double separator', () => {
		for (const entries of [
			selection(),
			selection({ readOnly: true }),
			board(),
			board({ readOnly: true }),
		]) {
			const ids = idsOf(entries)
			expect(ids[0]).not.toBe('|')
			expect(ids[ids.length - 1]).not.toBe('|')
			expect(ids.join(',')).not.toContain('|,|')
		}
	})
})
