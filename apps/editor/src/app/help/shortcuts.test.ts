import { describe, expect, it } from 'vitest'
import { dictionaries, type Key } from '../../i18n'
import {
	commandFor,
	KEY_BINDINGS,
	type KeyBinding,
	type Platform,
	PRESENTATION_KEYS,
} from '../board/key-bindings'
import { alternativesFor, renderKeys, SHORTCUT_GROUPS, type Token } from './shortcuts'

/**
 * The one table of the Shortcuts tab (change `help-dialog`, design D4). The browser and the
 * dictionaries cannot prove what this test proves: every row is labelled in both languages, and
 * the keys it shows are the bindings the gateway really applies.
 */

const GROUPS = [
	'selection',
	'camera',
	'pages',
	'presentation',
	'history',
	'clipboard',
	'move',
	'arrange',
	'text',
	'files',
]
const PLATFORMS: Platform[] = ['darwin', 'other']

const rows = () => SHORTCUT_GROUPS.flatMap((group) => group.shortcuts)

/** The tokens of a binding, in the order the dialog writes them. */
function tokensOf(binding: KeyBinding): Token[] {
	const tokens: Token[] = []
	if (binding.shift) tokens.push('shift')
	if (binding.alt) tokens.push('alt')
	if (binding.accel) tokens.push('mod')
	if (binding.ctrl && !binding.accel) tokens.push('control')
	tokens.push(binding.key)
	return tokens
}

/** The physical key of the tokens that a binding reads by its code (change `stacking-order`). */
const CODES: Record<string, string> = {
	']': 'BracketRight',
	'[': 'BracketLeft',
	'1': 'Digit1',
	'2': 'Digit2',
}

/** The pointer gestures: a row may list them beside its keys, no key binding stands for them. */
const GESTURES = new Set(['click', 'doubleclick', 'drag', 'wheel', 'rightclick', 'middledrag'])
const isKeys = (tokens: readonly Token[]) => !tokens.some((token) => GESTURES.has(token))

/** The key press that types a list of tokens on a platform. */
function pressOfTokens(tokens: readonly Token[], platform: Platform) {
	const key = tokens[tokens.length - 1] ?? ''
	return {
		key,
		code: CODES[key],
		accel: tokens.includes('mod'),
		shift: tokens.includes('shift'),
		alt: tokens.includes('alt'),
		ctrl: tokens.includes('control') || (platform === 'other' && tokens.includes('mod')),
	}
}

describe('The shortcut table', () => {
	it('has the ten groups in the order of the spec', () => {
		expect(SHORTCUT_GROUPS.map((group) => group.id)).toEqual(GROUPS)
	})

	it('has 64 rows, with no repeated id', () => {
		const ids = rows().map((row) => row.id)
		expect(ids).toHaveLength(64)
		expect(new Set(ids).size).toBe(64)
	})

	it('lists the lock shortcut in the Selection group, between ungroup and delete', () => {
		const selection = SHORTCUT_GROUPS.find((group) => group.id === 'selection')
		const ids = selection?.shortcuts.map((row) => row.id) ?? []
		expect(ids.slice(ids.indexOf('ungroup'), ids.indexOf('ungroup') + 3)).toEqual([
			'ungroup',
			'lock',
			'delete',
		])
		const lock = selection?.shortcuts.find((row) => row.id === 'lock')
		expect([lock?.command, lock?.label, lock?.keys]).toEqual([
			'lock',
			'help.shortcut.lock',
			[['shift', 'mod', 'l']],
		])
		expect(renderKeys(lock?.keys ?? [], 'darwin')).toBe('Shift+Cmd+L')
		expect(renderKeys(lock?.keys ?? [], 'other')).toBe('Shift+Ctrl+L')
	})

	it('lists the stacking shortcuts in the Arrange group, after Move', () => {
		const arrange = SHORTCUT_GROUPS.find((group) => group.id === 'arrange')
		expect(arrange?.label).toBe('help.group.arrange')
		expect(arrange?.shortcuts.map((row) => [row.id, row.command, row.label, row.keys])).toEqual([
			['bring-to-front', 'bringToFront', 'arrange.bringToFront', [[']']]],
			['bring-forward', 'bringForward', 'arrange.bringForward', [['alt', ']']]],
			['send-backward', 'sendBackward', 'arrange.sendBackward', [['alt', '[']]],
			['send-to-back', 'sendToBack', 'arrange.sendToBack', [['[']]],
			[
				'context-menu',
				'contextMenu',
				'help.shortcut.contextMenu',
				[['rightclick'], ['shift', 'f10'], ['contextmenu']],
			],
		])
	})

	it('lists the page shortcuts in the Pages group, after Camera', () => {
		const pages = SHORTCUT_GROUPS.find((group) => group.id === 'pages')
		expect(pages?.label).toBe('help.group.pages')
		expect(pages?.shortcuts.map((row) => [row.id, row.command, row.label])).toEqual([
			['previous-page', 'previousPage', 'help.shortcut.previousPage'],
			['next-page', 'nextPage', 'help.shortcut.nextPage'],
		])
	})

	it('gives every group and every row a label in both languages, with no fallback', () => {
		for (const group of SHORTCUT_GROUPS) {
			expect(dictionaries.en[group.label], group.id).toBeTruthy()
			expect(dictionaries.fr[group.label], group.id).toBeTruthy()
			for (const row of group.shortcuts) {
				expect(dictionaries.en[row.label], row.id).toBeTruthy()
				expect(dictionaries.fr[row.label], row.id).toBeTruthy()
			}
		}
	})

	it('gives every row keys, and no alternative empty', () => {
		for (const row of rows()) {
			expect(row.keys.length, row.id).toBeGreaterThan(0)
			for (const platform of PLATFORMS) {
				const alternatives = alternativesFor(row.keys, platform)
				expect(alternatives.length, row.id).toBeGreaterThan(0)
				for (const tokens of alternatives) expect(tokens.length, row.id).toBeGreaterThan(0)
			}
		}
	})

	it('gives no two rows of a language the same label', () => {
		for (const language of ['en', 'fr'] as const) {
			const labels = rows().map((row) => dictionaries[language][row.label] as string)
			expect(new Set(labels).size, language).toBe(labels.length)
		}
	})
})

describe('The rendered keys', () => {
	it('writes Cmd on macOS and Ctrl elsewhere', () => {
		expect(renderKeys([['mod', 's']], 'darwin')).toBe('Cmd+S')
		expect(renderKeys([['mod', 's']], 'other')).toBe('Ctrl+S')
		expect(renderKeys([['shift', 'mod', 'z']], 'darwin')).toBe('Shift+Cmd+Z')
		expect(renderKeys([['shift', 'mod', 'z']], 'other')).toBe('Shift+Ctrl+Z')
	})

	it('keeps Control for the lasso on every platform', () => {
		expect(renderKeys([['control', 'drag']], 'darwin')).toBe('Control+Drag')
		expect(renderKeys([['control', 'drag']], 'other')).toBe('Control+Drag')
	})

	it('joins the alternatives with a comma and keeps the names of the keys', () => {
		expect(renderKeys([['delete'], ['backspace']], 'darwin')).toBe('Delete, Backspace')
		expect(renderKeys([['escape']], 'darwin')).toBe('Escape')
		expect(renderKeys([['click']], 'darwin')).toBe('Click')
	})

	it('names Page Up and Page Down on both platforms', () => {
		for (const platform of PLATFORMS) {
			expect(renderKeys([['pageup']], platform), platform).toBe('Page Up')
			expect(renderKeys([['pagedown']], platform), platform).toBe('Page Down')
		}
	})

	it('writes the stacking keys the same on both platforms', () => {
		const arrange = SHORTCUT_GROUPS.find((group) => group.id === 'arrange')
		for (const platform of PLATFORMS) {
			expect(
				arrange?.shortcuts.map((row) => renderKeys(row.keys, platform)),
				platform,
			).toEqual([']', 'Alt+]', 'Alt+[', '[', 'Right click, Shift+F10, Menu'])
		}
	})

	it('shows the combinations of redo of its platform', () => {
		const redo = rows().find((row) => row.id === 'redo')
		if (!redo) throw new Error('no redo row')
		expect(renderKeys(redo.keys, 'darwin')).toBe('Shift+Cmd+Z')
		expect(renderKeys(redo.keys, 'other')).toBe('Shift+Ctrl+Z, Ctrl+Y')
	})
})

describe('The rows and the bindings of the key handler', () => {
	it('gives every command of the handler exactly one row, with the same keys', () => {
		const commands = rows().filter((row) => row.command !== undefined)
		for (const { command, keys } of KEY_BINDINGS) {
			const matching = commands.filter((row) => row.command === command)
			expect(matching, command).toHaveLength(1)
			const row = matching[0]
			if (!row) continue
			for (const platform of PLATFORMS) {
				const documented = alternativesFor(row.keys, platform)
					.filter(isKeys)
					.map((tokens) => [...tokens])
				const bound = keys
					.filter((binding) => !binding.platform || binding.platform === platform)
					.map(tokensOf)
				expect(documented, `${command} on ${platform}`).toEqual(bound)
			}
		}
	})

	it('answers its own command when fed the keys a row lists', () => {
		for (const row of rows()) {
			if (!row.command) continue
			for (const platform of PLATFORMS) {
				for (const tokens of alternativesFor(row.keys, platform).filter(isKeys)) {
					expect(
						commandFor(pressOfTokens(tokens, platform), platform),
						`${row.id} on ${platform}`,
					).toBe(row.command)
				}
			}
		}
	})

	it('documents no command that the key handler does not bind', () => {
		const bound = new Set<string>(KEY_BINDINGS.map((binding) => binding.command))
		for (const row of rows()) {
			if (row.command) expect(bound.has(row.command), row.id).toBe(true)
		}
	})
})

/** The dictionary keys the table names, so that a typo fails here and not in a browser. */
describe('The labels of the shortcut table', () => {
	it('names every row and every group with a key of the dictionaries', () => {
		for (const key of [
			...SHORTCUT_GROUPS.map((group) => group.label),
			...rows().map((row) => row.label),
		]) {
			expect(dictionaries.en[key as Key], key).toBeDefined()
		}
	})
})

describe('The Shortcuts tab lists the commands in groups', () => {
	it('The Camera group lists the navigation gestures', () => {
		const camera = SHORTCUT_GROUPS.find((group) => group.id === 'camera')
		expect(camera?.shortcuts.map((row) => [row.id, row.label])).toEqual([
			['pan', 'help.shortcut.pan'],
			['zoom', 'help.shortcut.zoom'],
			['zoom-mouse', 'help.shortcut.zoomMouse'],
			['navigation', 'help.shortcut.navigation'],
			['hand-pan', 'help.shortcut.handPan'],
			['middle-pan', 'help.shortcut.middlePan'],
			['zoom-in', 'help.shortcut.zoomIn'],
			['zoom-out', 'help.shortcut.zoomOut'],
			['zoom-reset', 'help.shortcut.zoomReset'],
			['fit-content', 'help.shortcut.fitContent'],
			['fit-selection', 'help.shortcut.fitSelection'],
			['hand-tool', 'help.shortcut.handTool'],
			['select-tool', 'help.shortcut.selectTool'],
		])
		for (const platform of PLATFORMS)
			expect(camera?.shortcuts.map((row) => renderKeys(row.keys, platform))).toEqual([
				'Wheel',
				'Control+Wheel',
				'Wheel',
				'Click',
				'Space+Drag',
				'Middle drag',
				platform === 'darwin' ? 'Cmd+=' : 'Ctrl+=',
				platform === 'darwin' ? 'Cmd+-' : 'Ctrl+-',
				platform === 'darwin' ? 'Cmd+0' : 'Ctrl+0',
				'Shift+1',
				'Shift+2',
				'H',
				'V',
			])
		expect(renderKeys([['middledrag']], 'darwin')).toBe('Middle drag')
	})

	it('The Camera group lists the zoom and fit shortcuts', () => {
		const camera = SHORTCUT_GROUPS.find((group) => group.id === 'camera')
		const ids = camera?.shortcuts.map((row) => row.id) ?? []
		const from = ids.indexOf('middle-pan')
		const zoomRows = camera?.shortcuts.slice(from + 1, from + 6)
		expect(zoomRows?.map((row) => row.id)).toEqual([
			'zoom-in',
			'zoom-out',
			'zoom-reset',
			'fit-content',
			'fit-selection',
		])
		expect(zoomRows?.map((row) => row.command)).toEqual([
			'zoomIn',
			'zoomOut',
			'zoomReset',
			'fitContent',
			'fitSelection',
		])
		expect(ids[from + 6]).toBe('hand-tool')
		for (const [platform, mod] of [
			['darwin', 'Cmd'],
			['other', 'Ctrl'],
		] as const) {
			expect(zoomRows?.map((row) => renderKeys(row.keys, platform))).toEqual([
				`${mod}+=`,
				`${mod}+-`,
				`${mod}+0`,
				'Shift+1',
				'Shift+2',
			])
		}
		for (const language of ['en', 'fr'] as const) {
			for (const row of zoomRows ?? [])
				expect(dictionaries[language][row.label], row.id).toBeTruthy()
		}
	})

	it('The Presentation group lists the presentation keys', () => {
		const ids = SHORTCUT_GROUPS.map((group) => group.id)
		expect(ids.indexOf('presentation')).toBe(ids.indexOf('pages') + 1)
		const group = SHORTCUT_GROUPS.find((g) => g.id === 'presentation')
		expect(group?.label).toBe('help.group.presentation')
		expect(group?.shortcuts.map((row) => [row.id, row.command, row.label])).toEqual([
			['present', 'present', 'help.shortcut.present'],
			['next-slide', undefined, 'help.shortcut.nextSlide'],
			['previous-slide', undefined, 'help.shortcut.previousSlide'],
			['first-slide', undefined, 'help.shortcut.firstSlide'],
			['last-slide', undefined, 'help.shortcut.lastSlide'],
			['highlighter', undefined, 'help.shortcut.highlighter'],
			['erase-highlights', undefined, 'help.shortcut.eraseHighlights'],
			['end-presentation', undefined, 'help.shortcut.endPresentation'],
		])
		const rendered = (platform: Platform) =>
			group?.shortcuts.map((row) => renderKeys(row.keys, platform))
		expect(rendered('darwin')).toEqual([
			'Cmd+Enter',
			'Right, Down, Page Down, Space, Click',
			'Left, Up, Page Up, Backspace',
			'Home',
			'End',
			'H',
			'E',
			'Escape',
		])
		expect(rendered('other')?.[0]).toBe('Ctrl+Enter')
		expect(rendered('other')?.slice(1)).toEqual(rendered('darwin')?.slice(1))
		// The keys of the slide rows are the keys the presentation applies (one table).
		const keyRows = group?.shortcuts.slice(1) ?? []
		expect(keyRows.map((row) => row.keys.filter((k) => isKeys(k as readonly Token[])))).toEqual(
			PRESENTATION_KEYS.map(({ keys }) => keys.map((k) => [k.key])),
		)
	})
})
