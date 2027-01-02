import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
	applyFullScreen,
	CHANNELS,
	isOwnPage,
	MAX_EXPORT_BYTES,
	MAX_FILE_BYTES,
	MAX_TITLE_LENGTH,
	MAX_URL_LENGTH,
	parseAgentCopy,
	parseAgentLiveSwitch,
	parseAgentReply,
	parseClipboardText,
	parseExport,
	parseExports,
	parseFile,
	parseHostCommand,
	parseLanguage,
	parseMode,
	parseModified,
	parsePdfExport,
	parseRef,
	parseRenderResult,
	parseSkillDestination,
	parseTitle,
	parseUrl,
	sendCommand,
} from './ipc'

const MAIN_FRAME = { parent: null, url: 'app://ttufx/index.html' }

describe('isOwnPage', () => {
	it('accepts the main frame of the application page', () => {
		expect(isOwnPage(MAIN_FRAME)).toBe(true)
		expect(isOwnPage({ parent: null, url: 'app://ttufx/index.html?e2e=1' })).toBe(true)
		expect(isOwnPage({ parent: null, url: 'app://ttufx/' })).toBe(true)
	})

	it('refuses a sub frame', () => {
		expect(isOwnPage({ parent: {}, url: 'app://ttufx/index.html' })).toBe(false)
	})

	it('refuses another origin, whatever it looks like', () => {
		for (const url of [
			'https://ttufx/index.html',
			'file:///tmp/index.html',
			'app://other/index.html',
			'app://ttufx.evil/index.html',
			'app://ttufx@evil/index.html',
			'app://ttufx',
			'http://app://ttufx/',
			'',
		])
			expect(isOwnPage({ parent: null, url }), url).toBe(false)
	})

	it('refuses a call with no frame', () => {
		expect(isOwnPage(null)).toBe(false)
		expect(isOwnPage(undefined)).toBe(false)
	})
})

describe('parseMode', () => {
	it('accepts the two modes only', () => {
		expect(parseMode('save')).toBe('save')
		expect(parseMode('saveAs')).toBe('saveAs')
		for (const v of ['', 'SAVE', 'save ', 'delete', undefined, null, 1, {}, ['save']])
			expect(parseMode(v), String(v)).toBeNull()
	})
})

describe('parseRef', () => {
	it('accepts a token of the format of the registry', () => {
		expect(parseRef('0123456789abcdef0123456789abcdef')).toBe('0123456789abcdef0123456789abcdef')
		expect(parseRef(undefined)).toBeUndefined()
	})

	it('refuses anything that is not a token, a path included', () => {
		for (const v of [
			'',
			'/etc/passwd',
			'C:\\Users\\me\\plan.ttufx',
			'0123456789ABCDEF0123456789ABCDEF',
			'0123456789abcdef',
			`${'a'.repeat(33)}`,
			42,
			null,
			{},
		])
			expect(parseRef(v), String(v)).toBeNull()
	})
})

describe('parseUrl', () => {
	it('accepts a string up to the limit', () => {
		expect(parseUrl('https://unfix.com')).toBe('https://unfix.com')
		expect(parseUrl(`https://a.com/${'x'.repeat(MAX_URL_LENGTH - 14)}`)).toBeTypeOf('string')
	})

	it('refuses a longer string, an empty one and what is not a string', () => {
		expect(parseUrl(`https://a.com/${'x'.repeat(MAX_URL_LENGTH)}`)).toBeNull()
		for (const v of ['', undefined, null, 5, {}, ['https://unfix.com'], new URL('https://a.com')])
			expect(parseUrl(v), String(v)).toBeNull()
	})
})

describe('parseTitle', () => {
	it('accepts nothing and a text of at most 200 characters', () => {
		expect(parseTitle(null)).toBeNull()
		expect(parseTitle('Plan 2027')).toBe('Plan 2027')
		expect(parseTitle('')).toBe('')
		expect(parseTitle('a'.repeat(MAX_TITLE_LENGTH))).toBe('a'.repeat(MAX_TITLE_LENGTH))
	})

	it('refuses a longer text and what is not a text or nothing', () => {
		expect(parseTitle('a'.repeat(MAX_TITLE_LENGTH + 1))).toBeUndefined()
		for (const v of [undefined, 42, 0, true, {}, [], new String('x'), () => 'x'])
			expect(parseTitle(v), String(v)).toBeUndefined()
	})
})

describe('parseLanguage', () => {
	it('accepts nothing and the two codes of a document', () => {
		expect(parseLanguage(null)).toBeNull()
		expect(parseLanguage('fr')).toBe('fr')
		expect(parseLanguage('en')).toBe('en')
	})

	it('refuses a value that is not a language, which the caller ignores', () => {
		for (const v of ['de', '', 'FR', 'en-US', ' fr', 'fr ', undefined, 42, true, {}, ['fr']])
			expect(parseLanguage(v), String(v)).toBeUndefined()
	})
})

describe('parseFile', () => {
	const bytes = new Uint8Array([1, 2, 3])

	it('accepts a name and bytes, and keeps nothing else', () => {
		expect(parseFile({ name: 'plan.ttufx', bytes, extra: 'x', path: '/etc' })).toEqual({
			name: 'plan.ttufx',
			bytes,
		})
	})

	it('keeps a reference of the right format', () => {
		const ref = '0123456789abcdef0123456789abcdef'
		expect(parseFile({ name: 'a.ttufx', bytes, ref })).toEqual({ name: 'a.ttufx', bytes, ref })
		expect(parseFile({ name: 'a.ttufx', bytes, ref: '/etc/passwd' })).toBeNull()
	})

	it('accepts a name of 255 characters and not of 256', () => {
		expect(parseFile({ name: 'a'.repeat(255), bytes })).not.toBeNull()
		expect(parseFile({ name: 'a'.repeat(256), bytes })).toBeNull()
	})

	it('refuses a name that is empty, holds a separator or a null byte, or is not a string', () => {
		for (const name of ['', 'a/b', '..\\x', 'a\0b', '/etc/passwd', 5, null, undefined, {}])
			expect(parseFile({ name, bytes }), String(name)).toBeNull()
	})

	it('refuses bytes that are not bytes', () => {
		for (const b of ['abc', [1, 2, 3], { length: 3 }, new ArrayBuffer(3), null, undefined, 7])
			expect(parseFile({ name: 'a.ttufx', bytes: b }), String(b)).toBeNull()
	})

	it('accepts a Buffer, which is bytes', () => {
		expect(parseFile({ name: 'a.ttufx', bytes: Buffer.from([1]) })).not.toBeNull()
	})

	it('holds bytes to the size limit, to the byte', () => {
		expect(MAX_FILE_BYTES).toBe(256 * 1024 * 1024)
		expect(parseFile({ name: 'a.ttufx', bytes: new Uint8Array(8) }, 8)).not.toBeNull()
		expect(parseFile({ name: 'a.ttufx', bytes: new Uint8Array(9) }, 8)).toBeNull()
	})

	it('refuses what is not an object', () => {
		for (const v of [null, undefined, 'plan.ttufx', 5, [], () => 1])
			expect(parseFile(v), String(v)).toBeNull()
	})
})

describe('parseExport', () => {
	const bytes = new Uint8Array([1, 2, 3])

	it('accepts a file name alone, bytes and one of the two formats, and drops the rest', () => {
		expect(parseExport({ name: 'plan.svg', bytes, path: '/etc', ref: 'x' }, 'svg')).toEqual({
			name: 'plan.svg',
			bytes,
			format: 'svg',
		})
		expect(parseExport({ name: 'plan.png', bytes }, 'png')?.format).toBe('png')
	})

	it('refuses a format other than svg and png', () => {
		for (const format of ['pdf', 'SVG', '', 'svg ', null, undefined, 3, {}]) {
			expect(parseExport({ name: 'a.svg', bytes }, format), String(format)).toBeNull()
		}
	})

	it('refuses a name that is a path, empty, too long or not a text', () => {
		for (const name of [
			'',
			'a/b.svg',
			'a\\b.svg',
			'a\0b.svg',
			'a'.repeat(256),
			5,
			null,
			undefined,
		]) {
			expect(parseExport({ name, bytes }, 'svg'), String(name)).toBeNull()
		}
	})

	it('refuses bytes of the wrong kind', () => {
		for (const b of ['abc', [1, 2], 5, null, undefined, new ArrayBuffer(4), { length: 3 }]) {
			expect(parseExport({ name: 'a.png', bytes: b }, 'png'), String(b)).toBeNull()
		}
	})

	it('refuses bytes over 512 MiB, and accepts exactly 512 MiB', () => {
		expect(MAX_EXPORT_BYTES).toBe(536_870_912)
		expect(parseExport({ name: 'a.png', bytes: new Uint8Array(8) }, 'png', 8)).not.toBeNull()
		expect(parseExport({ name: 'a.png', bytes: new Uint8Array(9) }, 'png', 8)).toBeNull()
	})

	it('refuses a value that is not an object', () => {
		for (const v of [null, undefined, 'a.svg', 5, [], true]) {
			expect(parseExport(v, 'svg'), String(v)).toBeNull()
		}
	})
})

describe('parseExports', () => {
	const REQ = 'Exporting all pages uses the native folder chooser of the shell'
	const file = (name: string, bytes: unknown = new Uint8Array([1, 2])) => ({ name, bytes })

	it(`${REQ}: accepts a list of file names alone with the extension of the format, and drops the rest`, () => {
		const a = new Uint8Array([1])
		const b = new Uint8Array([2])
		expect(
			parseExports([{ name: 'Plan-A.svg', bytes: a, path: '/etc' }, file('Plan-B.svg', b)], 'svg'),
		).toEqual({
			files: [
				{ name: 'Plan-A.svg', bytes: a },
				{ name: 'Plan-B.svg', bytes: b },
			],
			format: 'svg',
		})
		expect(parseExports([file('Plan-Page 1.png')], 'png')?.format).toBe('png')
	})

	it(`${REQ}: refuses a list that is empty, not a list, or longer than 1 000 files`, () => {
		expect(parseExports([], 'svg')).toBeNull()
		for (const v of [null, undefined, 'a.svg', 5, {}, file('a.svg')]) {
			expect(parseExports(v, 'svg'), String(v)).toBeNull()
		}
		const many = (n: number) => Array.from({ length: n }, (_, i) => file(`p${i}.svg`))
		expect(parseExports(many(1000), 'svg')?.files).toHaveLength(1000)
		expect(parseExports(many(1001), 'svg')).toBeNull()
	})

	it(`${REQ}: refuses a format other than svg and png`, () => {
		for (const format of ['pdf', 'SVG', '', null, undefined, 3]) {
			expect(parseExports([file('a.svg')], format), String(format)).toBeNull()
		}
	})

	it(`${REQ}: refuses a name that holds a folder, is empty, too long or not a text`, () => {
		for (const name of ['', 'x/a.svg', 'x\\a.svg', 'a\0.svg', `${'a'.repeat(252)}.svg`, 5, null]) {
			expect(parseExports([file('ok.svg'), file(name as string)], 'svg'), String(name)).toBeNull()
		}
	})

	it(`${REQ}: refuses a name without the extension of the format`, () => {
		expect(parseExports([file('a.png')], 'svg')).toBeNull()
		expect(parseExports([file('a')], 'svg')).toBeNull()
		expect(parseExports([file('a.svg')], 'png')).toBeNull()
		expect(parseExports([file('asvg')], 'svg')).toBeNull()
	})

	it(`${REQ}: refuses two names equal without regard to case`, () => {
		expect(parseExports([file('a.svg'), file('A.svg')], 'svg')).toBeNull()
		expect(parseExports([file('a.svg'), file('a.svg')], 'svg')).toBeNull()
	})

	it(`${REQ}: refuses bytes of the wrong kind`, () => {
		for (const b of [[1, 2], 'abc', 5, null, undefined, new ArrayBuffer(4)]) {
			expect(parseExports([{ name: 'a.png', bytes: b }], 'png'), String(b)).toBeNull()
		}
	})

	it(`${REQ}: refuses a file over 512 MiB, and accepts exactly 512 MiB`, () => {
		expect(MAX_EXPORT_BYTES).toBe(536_870_912)
		expect(parseExports([file('a.png', new Uint8Array(8))], 'png', 8)).not.toBeNull()
		expect(
			parseExports([file('a.png', new Uint8Array(8)), file('b.png', new Uint8Array(9))], 'png', 8),
		).toBeNull()
		const huge = new Uint8Array(1)
		Object.defineProperty(huge, 'byteLength', { value: MAX_EXPORT_BYTES + 1 })
		expect(parseExports([file('a.png', huge)], 'png')).toBeNull()
	})
})

describe('The channels of the preload and of the shell', () => {
	const channels = (file: string): Record<string, string> => {
		const source = readFileSync(join(__dirname, file), 'utf8')
		const body = /const CHANNELS = \{([^}]*)\}/.exec(source)?.[1] ?? ''
		return Object.fromEntries(
			[...body.matchAll(/(\w+):\s*'([^']+)'/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
		)
	}

	it('are the same list in both files (a sandboxed preload cannot import the shell)', () => {
		const inShell = channels('ipc.ts')
		expect(Object.keys(inShell).length).toBeGreaterThan(0)
		expect(channels('preload.ts')).toEqual(inShell)
		expect(inShell).toEqual(CHANNELS)
	})

	it('are all different', () => {
		const names = Object.values(CHANNELS)
		expect(new Set(names).size).toBe(names.length)
	})

	it('has a channel for the Import image command', () => {
		expect(CHANNELS.openImages).toBe('ttufx:open-images')
	})

	it('has a channel for the Export command', () => {
		expect(CHANNELS.saveExport).toBe('ttufx:save-export')
	})

	it('has a channel for the PDF export', () => {
		expect(CHANNELS.exportPdf).toBe('ttufx:export-pdf')
	})

	it('has a channel for the export of all pages', () => {
		expect(CHANNELS.saveExports).toBe('ttufx:save-exports')
	})

	it('has a channel for the New command', () => {
		expect(CHANNELS.newWindow).toBe('ttufx:new-window')
	})

	it('has a channel for the title of the document', () => {
		expect(CHANNELS.setDocumentTitle).toBe('ttufx:set-document-title')
	})

	it('has a channel for the language of the document', () => {
		expect(CHANNELS.setDocumentLanguage).toBe('ttufx:set-document-language')
	})

	it('has a channel for the modified state of the document', () => {
		expect(CHANNELS.setDocumentModified).toBe('ttufx:set-document-modified')
	})
})

describe('parseModified', () => {
	it('accepts the two states only', () => {
		expect(parseModified(true)).toBe(true)
		expect(parseModified(false)).toBe(false)
	})

	it('refuses anything else, which the caller ignores', () => {
		for (const v of [undefined, null, 0, 1, 'true', 'false', '', {}, [], ['true']])
			expect(parseModified(v), String(v)).toBeUndefined()
	})
})

describe('A menu command with no key reaches the page through a typed command channel', () => {
	it('› A valid command is applied: the grammar accepts the set-language command', () => {
		expect(CHANNELS.command).toBe('ttufx:command')
		expect(parseHostCommand({ name: 'setLanguage', language: 'fr' })).toEqual({
			name: 'setLanguage',
			language: 'fr',
		})
		expect(parseHostCommand({ name: 'setLanguage', language: 'en' })).toEqual({
			name: 'setLanguage',
			language: 'en',
		})
	})

	it('› An unknown command is ignored: the shell half of the grammar refuses the rest', () => {
		for (const v of [
			null,
			undefined,
			'setLanguage',
			42,
			true,
			[],
			[{ name: 'setLanguage', language: 'fr' }],
			{},
			{ name: 'reload' },
			{ name: 'reload', language: 'fr' },
			{ name: 'setLanguage', language: 'de' },
			{ name: 'setLanguage', language: 'FR' },
			{ name: 'setLanguage', language: 42 },
			{ name: 'setLanguage', language: null },
			{ name: 'setLanguage' },
			{ language: 'fr' },
			{ name: 'setLanguage', language: 'fr', path: '/etc/passwd' },
		])
			expect(parseHostCommand(v), JSON.stringify(v)).toBeUndefined()
	})
})

describe('A menu command with no key reaches the page through a typed command channel (step page)', () => {
	it('› A valid step-page command is applied: the grammar accepts the two directions', () => {
		expect(parseHostCommand({ name: 'stepPage', direction: 'previous' })).toEqual({
			name: 'stepPage',
			direction: 'previous',
		})
		expect(parseHostCommand({ name: 'stepPage', direction: 'next' })).toEqual({
			name: 'stepPage',
			direction: 'next',
		})
	})

	it('› An unknown command is ignored: a step-page command of another argument or field', () => {
		for (const v of [
			{ name: 'stepPage' },
			{ name: 'stepPage', direction: 'up' },
			{ name: 'stepPage', direction: 'NEXT' },
			{ name: 'stepPage', direction: 1 },
			{ name: 'stepPage', direction: null },
			{ name: 'stepPage', language: 'fr' },
			{ name: 'stepPage', direction: 'next', path: '/etc/passwd' },
			{ name: 'setLanguage', direction: 'next' },
		])
			expect(parseHostCommand(v), JSON.stringify(v)).toBeUndefined()
	})

	it('› A command carries no path: sendCommand posts the step-page command rebuilt, once', () => {
		const send = vi.fn()
		sendCommand(
			{ isDestroyed: () => false, webContents: { send } },
			{ name: 'stepPage', direction: 'next' },
		)
		expect(send).toHaveBeenCalledExactlyOnceWith('ttufx:command', {
			name: 'stepPage',
			direction: 'next',
		})
	})
})

describe('A menu command with no key reaches the page through a typed command channel', () => {
	it('A valid present command is applied', () => {
		expect(parseHostCommand({ name: 'present', from: 'first' })).toEqual({
			name: 'present',
			from: 'first',
		})
		expect(parseHostCommand({ name: 'present', from: 'here' })).toEqual({
			name: 'present',
			from: 'here',
		})
		const send = vi.fn()
		sendCommand(
			{ isDestroyed: () => false, webContents: { send } },
			{ name: 'present', from: 'here' },
		)
		expect(send).toHaveBeenCalledExactlyOnceWith('ttufx:command', { name: 'present', from: 'here' })
	})

	it('An unknown command is ignored', () => {
		for (const v of [
			{ name: 'present' },
			{ name: 'present', from: 'last' },
			{ name: 'present', from: 'FIRST' },
			{ name: 'present', from: 1 },
			{ name: 'present', from: null },
			{ name: 'present', direction: 'next' },
			{ name: 'present', from: 'first', path: '/etc/passwd' },
			{ name: 'stepPage', from: 'first' },
		])
			expect(parseHostCommand(v), JSON.stringify(v)).toBeUndefined()
	})
})

describe('The window goes full screen for a presentation', () => {
	/** A window whose full screen state the test reads. */
	const windowFake = (full: boolean) => {
		const state = { full }
		return {
			state,
			window: {
				isFullScreen: vi.fn(() => state.full),
				setFullScreen: vi.fn((on: boolean) => {
					state.full = on
				}),
			},
		}
	}

	it('Presenting asks the host for full screen and Escape gives it back', () => {
		const { state, window } = windowFake(false)
		expect(applyFullScreen(window, true)).toBe(false)
		expect(state.full).toBe(true)
		expect(applyFullScreen(window, false)).toBe(true)
		expect(state.full).toBe(false)
		expect(window.setFullScreen.mock.calls).toEqual([[true], [false]])
	})

	it('A malformed full screen call is ignored', () => {
		const { window } = windowFake(false)
		for (const raw of ['true', 1, 0, null, undefined, {}, [true]])
			expect(applyFullScreen(window, raw), JSON.stringify(raw)).toBeUndefined()
		expect(window.setFullScreen).not.toHaveBeenCalled()
		expect(applyFullScreen(null, true)).toBeUndefined()
	})
})

describe('sendCommand', () => {
	const windowFake = (destroyed = false) => {
		const send = vi.fn()
		return { send, window: { isDestroyed: () => destroyed, webContents: { send } } }
	}

	it('A valid command is applied: posts the command on the channel of the window, once', () => {
		const { send, window } = windowFake()
		sendCommand(window, { name: 'setLanguage', language: 'fr' })
		expect(send).toHaveBeenCalledTimes(1)
		expect(send).toHaveBeenCalledWith('ttufx:command', { name: 'setLanguage', language: 'fr' })
	})

	it('An unknown command is ignored: posts only what the grammar accepts', () => {
		const { send, window } = windowFake()
		for (const bad of [
			{ name: 'reload' },
			{ name: 'setLanguage', language: 'de' },
			{ name: 'setLanguage', language: 'fr', path: '/etc/passwd' },
			null,
			'setLanguage',
		])
			sendCommand(window, bad as never)
		expect(send).not.toHaveBeenCalled()
	})

	it('The channel reaches the focused window only: does nothing for a missing or destroyed window', () => {
		const { send, window } = windowFake(true)
		sendCommand(window, { name: 'setLanguage', language: 'en' })
		expect(() => sendCommand(null, { name: 'setLanguage', language: 'en' })).not.toThrow()
		expect(() => sendCommand(undefined, { name: 'setLanguage', language: 'en' })).not.toThrow()
		expect(send).not.toHaveBeenCalled()
	})
})

describe('A PDF is printed by the shell from the pages the page built', () => {
	const page = (svg: unknown = '<svg/>', width: unknown = 960, height: unknown = 540) => ({
		svg,
		width,
		height,
	})

	it('A malformed PDF export is refused', () => {
		// Two pages of 960 by 540 and a PDF name: accepted, with anything else about a page dropped.
		expect(
			parsePdfExport([{ ...page('<svg>1</svg>'), path: '/etc' }, page('<svg>2</svg>')], 'Plan.pdf'),
		).toEqual({
			pages: [
				{ svg: '<svg>1</svg>', width: 960, height: 540 },
				{ svg: '<svg>2</svg>', width: 960, height: 540 },
			],
			name: 'Plan.pdf',
		})
		expect(parsePdfExport([page('<svg/>', 14_400, 0.5)], 'a.PDF')).not.toBeNull()
		// The list: empty, not a list, more than 1 000 pages.
		expect(parsePdfExport([], 'Plan.pdf')).toBeNull()
		for (const v of [null, undefined, 'x', 5, {}, page()]) {
			expect(parsePdfExport(v, 'Plan.pdf'), String(v)).toBeNull()
		}
		const many = (n: number) => Array.from({ length: n }, () => page())
		expect(parsePdfExport(many(1000), 'Plan.pdf')?.pages).toHaveLength(1000)
		expect(parsePdfExport(many(1001), 'Plan.pdf')).toBeNull()
		// A page: not an object, an SVG that is not a text, a size that is not in (0, 14 400].
		for (const bad of [null, 'svg', 5, [page()]]) {
			expect(parsePdfExport([bad], 'Plan.pdf'), String(bad)).toBeNull()
		}
		for (const svg of [5, null, undefined, new Uint8Array([1])]) {
			// Built by hand: `page(undefined)` would take the default SVG.
			expect(parsePdfExport([{ svg, width: 960, height: 540 }], 'Plan.pdf'), String(svg)).toBeNull()
		}
		for (const size of [0, -5, 20_000, 14_400.5, Number.NaN, Number.POSITIVE_INFINITY, '960']) {
			expect(parsePdfExport([page('<svg/>', size, 540)], 'Plan.pdf'), String(size)).toBeNull()
			expect(parsePdfExport([page('<svg/>', 960, size)], 'Plan.pdf'), String(size)).toBeNull()
		}
		// The name: a file name alone that ends with .pdf.
		for (const name of ['x/Plan.pdf', 'x\\Plan.pdf', 'a\0.pdf', 'Plan.svg', 'Plan', '', 5, null]) {
			expect(parsePdfExport([page()], name), String(name)).toBeNull()
		}
		expect(parsePdfExport([page()], `${'a'.repeat(252)}.pdf`)).toBeNull()
		// The SVG texts: at most the byte limit in all, counted in UTF-8.
		expect(parsePdfExport([page('12345678')], 'a.pdf', 8)).not.toBeNull()
		expect(parsePdfExport([page('1234'), page('12345')], 'a.pdf', 8)).toBeNull()
		expect(parsePdfExport([page('ééééé')], 'a.pdf', 8)).toBeNull()
	})
})

describe('The host adapter carries the job and the result of a render', () => {
	const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

	it('takes the files, the pages of a PDF and each failure code', () => {
		expect(parseRenderResult({ ok: true, files: [{ bytes: png }] })).toEqual({
			ok: true,
			files: [{ bytes: png }],
		})
		const page = { svg: '<svg/>', width: 960, height: 540 }
		expect(parseRenderResult({ ok: true, pdf: [page, page] })).toEqual({
			ok: true,
			pdf: [page, page],
		})
		for (const code of [
			'invalidFile',
			'unknownTarget',
			'tooLarge',
			'nothingToExport',
			'failed',
		] as const) {
			expect(parseRenderResult({ ok: false, code })).toEqual({ ok: false, code })
		}
	})

	it('refuses a result that breaks the limits of the export functions', () => {
		const tooMany = Array.from({ length: 1001 }, () => ({ bytes: png }))
		const refused: unknown[] = [
			{ ok: true, files: tooMany },
			{ ok: true, files: [] },
			{ ok: true, files: [{ bytes: 'iVBORw0KGgo=' }] },
			{ ok: true, files: [{ bytes: [137, 80, 78, 71] }] },
			{ ok: true, pdf: [{ svg: '<svg/>', width: 0, height: 540 }] },
			{ ok: true, pdf: [{ svg: '<svg/>', width: 960, height: 20_000 }] },
			{ ok: true, pdf: [] },
			{ ok: true, files: [{ bytes: png }], pdf: [{ svg: '<svg/>', width: 1, height: 1 }] },
			{ ok: false, code: 'exploded' },
			{ ok: 'yes' },
			null,
			'written',
		]
		for (const value of refused) expect(parseRenderResult(value)).toBeNull()
	})
})

describe('parseSkillDestination', () => {
	it('accepts Claude Code and a folder, as the one argument', () => {
		expect(parseSkillDestination(['claudeCode'])).toBe('claudeCode')
		expect(parseSkillDestination(['folder'])).toBe('folder')
	})

	it('The host adapter installs the agent skill › A malformed install is refused', () => {
		expect(parseSkillDestination([])).toBeNull()
		expect(parseSkillDestination(['elsewhere'])).toBeNull()
		expect(parseSkillDestination(['Folder'])).toBeNull()
		expect(parseSkillDestination([42])).toBeNull()
		expect(parseSkillDestination([null])).toBeNull()
		expect(parseSkillDestination([{ destination: 'folder' }])).toBeNull()
		expect(parseSkillDestination(['folder', '/tmp/elsewhere'])).toBeNull()
		expect(parseSkillDestination(['claudeCode', undefined])).toBeNull()
	})

	it('has a channel', () => {
		expect((CHANNELS as Record<string, string>).installSkill).toBe('ttufx:install-skill')
	})
})

describe('The host adapter carries the live mode', () => {
	it('has its channels', () => {
		const channels = CHANNELS as Record<string, string>
		expect(channels.agentLive).toBe('ttufx:agent-live-state')
		expect(channels.setAgentLive).toBe('ttufx:agent-live-set')
		expect(channels.regenerateAgentToken).toBe('ttufx:agent-token-regenerate')
		expect(channels.disconnectAgents).toBe('ttufx:agent-disconnect')
		expect(channels.copyAgentText).toBe('ttufx:agent-copy')
		expect(channels.agentLiveChanged).toBe('ttufx:agent-live')
		expect(channels.agentRequest).toBe('ttufx:agent-request')
		expect(channels.agentReply).toBe('ttufx:agent-reply')
	})

	it('A malformed live mode call is refused: the switch is one boolean', () => {
		expect(parseAgentLiveSwitch([true])).toBe(true)
		expect(parseAgentLiveSwitch([false])).toBe(false)
		for (const args of [[], ['yes'], [1], [null], [true, true], [{ on: true }]]) {
			expect(parseAgentLiveSwitch(args), JSON.stringify(args)).toBeNull()
		}
	})

	it('A malformed live mode call is refused: the copy is the token or the configuration', () => {
		expect(parseAgentCopy(['token'])).toBe('token')
		expect(parseAgentCopy(['config'])).toBe('config')
		for (const args of [[], ['secret'], ['Token'], [1], ['token', 'config']]) {
			expect(parseAgentCopy(args), JSON.stringify(args)).toBeNull()
		}
	})

	it('reads the answer of a page to a request', () => {
		const ok = { ok: true, result: { results: [] } }
		expect(parseAgentReply([3, ok])).toEqual({ id: 3, reply: ok })
		const refused = {
			ok: false,
			error: { code: 'busy', message: 'A text is open.', candidates: [{ id: 'w1' }] },
		}
		expect(parseAgentReply([4, refused])).toEqual({ id: 4, reply: refused })
		for (const args of [
			[],
			[3],
			['3', ok],
			[-1, ok],
			[1.5, ok],
			[3, { ok: 'yes' }],
			[3, { ok: true }],
			[3, { ok: false, error: { code: 3, message: 'x' } }],
			[3, { ok: false, error: { code: 'x' } }],
			[3, ok, 'extra'],
		]) {
			expect(parseAgentReply(args), JSON.stringify(args)).toBeNull()
		}
	})
})

describe('The menus use the clipboard of the system in the desktop app', () => {
	it('has a channel to read and a channel to write the clipboard', () => {
		const channels = CHANNELS as Record<string, string>
		expect(channels.readClipboard).toBe('ttufx:read-clipboard')
		expect(channels.writeClipboardText).toBe('ttufx:write-clipboard-text')
	})

	it('a write takes exactly one text', () => {
		expect(parseClipboardText(['copy'])).toBe('copy')
		expect(parseClipboardText([''])).toBe('')
		expect(parseClipboardText([3])).toBeNull()
		expect(parseClipboardText([null])).toBeNull()
		expect(parseClipboardText([{ text: 'copy' }])).toBeNull()
		expect(parseClipboardText([])).toBeNull()
		expect(parseClipboardText(['a', 'b'])).toBeNull()
	})
})
