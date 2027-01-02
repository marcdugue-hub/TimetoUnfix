import { afterEach, describe, expect, it, vi } from 'vitest'
import { electronHost, type TtufxApi } from './electron'

const FILE = { name: 'plan.ttufx', bytes: new Uint8Array([1, 2, 3]) }

function fakeApi(overrides: Partial<TtufxApi> = {}): TtufxApi {
	return {
		openFile: vi.fn(async () => ({ ...FILE, ref: 'token' })),
		openImages: vi.fn(async () => [{ name: 'a.png', bytes: new Uint8Array([1]) }]),
		saveFile: vi.fn(async (file) => ({ name: file.name })),
		saveExport: vi.fn(async (file) => ({ name: file.name })),
		saveExports: vi.fn(async (files: { name: string }[]) => ({
			written: files.map((f) => f.name),
			failed: null,
		})),
		openInNewWindow: vi.fn(async () => 'opened' as const),
		newWindow: vi.fn(async () => 'opened' as const),
		initialFile: vi.fn(async () => FILE),
		openExternal: vi.fn(),
		setDocumentTitle: vi.fn(),
		setDocumentModified: vi.fn(),
		setDocumentLanguage: vi.fn(),
		onCommand: vi.fn(() => () => undefined),
		setFullScreen: vi.fn(async () => false),
		onFullScreenLeft: vi.fn(() => () => undefined),
		exportPdf: vi.fn(async (_pages, name: string) => ({ name })),
		...overrides,
	}
}

describe('Electron host', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it('reads the preload API from the window', () => {
		const api = fakeApi()
		vi.stubGlobal('window', { ttufx: api })
		const host = electronHost()
		expect(host.openFile).toBeTypeOf('function')
		// The locale of the host chooses nothing (spec `i18n`): the adapter does not carry it.
		expect(host).not.toHaveProperty('locale')
	})

	it('refuses to start without the preload API', () => {
		vi.stubGlobal('window', {})
		expect(() => electronHost()).toThrow()
	})

	it('opens a file through the shell and keeps its reference', async () => {
		const api = fakeApi()
		expect(await electronHost(api).openFile()).toEqual({ ...FILE, ref: 'token' })
		expect(api.openFile).toHaveBeenCalledOnce()
		const canceled = fakeApi({ openFile: vi.fn(async () => null) })
		expect(await electronHost(canceled).openFile()).toBeNull()
	})

	it('imports images through the shell: names and bytes, or nothing when canceled', async () => {
		const api = fakeApi()
		expect(await electronHost(api).openImages()).toEqual([
			{ name: 'a.png', bytes: new Uint8Array([1]) },
		])
		expect(api.openImages).toHaveBeenCalledOnce()
		const canceled = fakeApi({ openImages: vi.fn(async () => null) })
		expect(await electronHost(canceled).openImages()).toBeNull()
	})

	it('saves with the mode it is given and returns the name written', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		expect(await host.saveFile(FILE, 'save')).toEqual({ name: 'plan.ttufx' })
		expect(await host.saveFile(FILE, 'saveAs')).toEqual({ name: 'plan.ttufx' })
		expect(api.saveFile).toHaveBeenNthCalledWith(1, FILE, 'save')
		expect(api.saveFile).toHaveBeenNthCalledWith(2, FILE, 'saveAs')
	})

	it('answers null when the user cancels the save dialog', async () => {
		const api = fakeApi({ saveFile: vi.fn(async () => null) })
		expect(await electronHost(api).saveFile(FILE, 'save')).toBeNull()
	})

	it('lets a failed save reject', async () => {
		const api = fakeApi({
			saveFile: vi.fn(async () => {
				throw new Error('disk full')
			}),
		})
		await expect(electronHost(api).saveFile(FILE, 'save')).rejects.toThrow('disk full')
	})

	it('exports through the shell: the bytes, the format, and the name that was written', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		const file = { name: 'plan.png', bytes: new Uint8Array([137, 80]) }
		expect(await host.saveExport(file, 'png')).toEqual({ name: 'plan.png' })
		expect(api.saveExport).toHaveBeenCalledExactlyOnceWith(file, 'png')
	})

	it('answers null when the user cancels the export dialog, and lets a failed write reject', async () => {
		const file = { name: 'plan.svg', bytes: new Uint8Array([60]) }
		const canceled = fakeApi({ saveExport: vi.fn(async () => null) })
		expect(await electronHost(canceled).saveExport(file, 'svg')).toBeNull()
		const failing = fakeApi({
			saveExport: vi.fn(async () => {
				throw new Error('disk full')
			}),
		})
		await expect(electronHost(failing).saveExport(file, 'svg')).rejects.toThrow('disk full')
	})

	it('exports all pages through the shell: the files and the format unchanged, and its answer', async () => {
		const answer = { written: ['Plan-A.svg'], failed: 'Plan-B.svg' }
		const api = fakeApi({ saveExports: vi.fn(async () => answer) })
		const files = [
			{ name: 'Plan-A.svg', bytes: new Uint8Array([60]) },
			{ name: 'Plan-B.svg', bytes: new Uint8Array([61]) },
		]
		expect(await electronHost(api).saveExports(files, 'svg')).toBe(answer)
		expect(api.saveExports).toHaveBeenCalledExactlyOnceWith(files, 'svg')
		const canceled = fakeApi({ saveExports: vi.fn(async () => null) })
		expect(await electronHost(canceled).saveExports(files, 'svg')).toBeNull()
	})

	it('hands the file with its reference to a new window', async () => {
		const api = fakeApi()
		const file = { ...FILE, ref: 'token' }
		expect(await electronHost(api).openInNewWindow(file)).toBe('opened')
		expect(api.openInNewWindow).toHaveBeenCalledExactlyOnceWith(file)
	})

	it('opens a blank window through the shell', async () => {
		const api = fakeApi()
		expect(await electronHost(api).newWindow()).toBe('opened')
		expect(api.newWindow).toHaveBeenCalledOnce()
	})

	it('asks for the initial file once, whoever asks', async () => {
		const api = fakeApi()
		const host = electronHost(api)
		const [a, b] = await Promise.all([host.initialFile(), host.initialFile()])
		expect(a).toEqual(FILE)
		expect(b).toEqual(FILE)
		await host.initialFile()
		expect(api.initialFile).toHaveBeenCalledOnce()
	})

	it('opens an address through the shell and returns nothing', () => {
		const api = fakeApi()
		expect(electronHost(api).openExternal('https://unfix.com')).toBeUndefined()
		expect(api.openExternal).toHaveBeenCalledExactlyOnceWith('https://unfix.com')
	})

	it('gives the title of the document to the shell, or nothing', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentTitle('Plan 2027')
		host.setDocumentTitle(null)
		expect(api.setDocumentTitle).toHaveBeenNthCalledWith(1, 'Plan 2027')
		expect(api.setDocumentTitle).toHaveBeenNthCalledWith(2, null)
	})

	it('reports the modified state of its document to the shell', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentModified(true)
		host.setDocumentModified(false)
		expect(api.setDocumentModified).toHaveBeenNthCalledWith(1, true)
		expect(api.setDocumentModified).toHaveBeenNthCalledWith(2, false)
	})

	it('gives the language of its document to the shell, or nothing', () => {
		const api = fakeApi()
		const host = electronHost(api)
		host.setDocumentLanguage('fr')
		host.setDocumentLanguage(null)
		expect(api.setDocumentLanguage).toHaveBeenNthCalledWith(1, 'fr')
		expect(api.setDocumentLanguage).toHaveBeenNthCalledWith(2, null)
	})

	describe('A menu command with no key reaches the page through a typed command channel', () => {
		/** An API whose `onCommand` keeps the page's listener so that a test can deliver payloads. */
		function commandApi() {
			const remove = vi.fn()
			let deliver: (payload: unknown) => void = () => undefined
			const api = fakeApi({
				onCommand: vi.fn((listener: (payload: unknown) => void) => {
					deliver = listener
					return remove
				}) as unknown as TtufxApi['onCommand'],
			})
			return { api, remove, send: (payload: unknown) => deliver(payload) }
		}

		it('› An unknown command is ignored: the listener never hears a payload that does not parse', () => {
			const { api, send } = commandApi()
			const listener = vi.fn()
			electronHost(api).onCommand(listener)
			for (const payload of [
				{ name: 'reload' },
				{ name: 'setLanguage', language: 'de' },
				{ name: 'setLanguage', language: 42 },
				{ name: 'setLanguage' },
				{ name: 'setLanguage', language: 'fr', path: '/etc/passwd' },
				null,
				undefined,
				'setLanguage',
				42,
				[],
			])
				send(payload)
			expect(listener).not.toHaveBeenCalled()
		})

		it('› A valid step-page command is applied: the listener hears both directions', () => {
			const { api, send } = commandApi()
			const listener = vi.fn()
			electronHost(api).onCommand(listener)
			send({ name: 'stepPage', direction: 'next' })
			send({ name: 'stepPage', direction: 'previous' })
			expect(listener.mock.calls).toEqual([
				[{ name: 'stepPage', direction: 'next' }],
				[{ name: 'stepPage', direction: 'previous' }],
			])
		})

		it('› An unknown command is ignored: a step-page command of another argument or field', () => {
			const { api, send } = commandApi()
			const listener = vi.fn()
			electronHost(api).onCommand(listener)
			for (const payload of [
				{ name: 'stepPage' },
				{ name: 'stepPage', direction: 'up' },
				{ name: 'stepPage', direction: 2 },
				{ name: 'stepPage', direction: 'next', extra: true },
			])
				send(payload)
			expect(listener).not.toHaveBeenCalled()
		})

		it('A valid present command is applied', () => {
			const { api, send } = commandApi()
			const listener = vi.fn()
			electronHost(api).onCommand(listener)
			send({ name: 'present', from: 'first' })
			send({ name: 'present', from: 'here' })
			expect(listener.mock.calls).toEqual([
				[{ name: 'present', from: 'first' }],
				[{ name: 'present', from: 'here' }],
			])
		})

		it('An unknown command is ignored', () => {
			const { api, send } = commandApi()
			const listener = vi.fn()
			electronHost(api).onCommand(listener)
			for (const payload of [
				{ name: 'present' },
				{ name: 'present', from: 'last' },
				{ name: 'present', from: 1 },
				{ name: 'present', from: null },
				{ name: 'present', from: 'first', extra: true },
				{ name: 'present', direction: 'next' },
			])
				send(payload)
			expect(listener).not.toHaveBeenCalled()
		})

		it('› A valid command is applied: the listener hears it once and the remover stops delivery', () => {
			const { api, remove, send } = commandApi()
			const listener = vi.fn()
			const stop = electronHost(api).onCommand(listener)
			send({ name: 'setLanguage', language: 'fr' })
			expect(listener).toHaveBeenCalledExactlyOnceWith({ name: 'setLanguage', language: 'fr' })
			expect(remove).not.toHaveBeenCalled()
			stop()
			expect(remove).toHaveBeenCalledOnce()
		})
	})

	describe('The window goes full screen for a presentation', () => {
		it('Presenting asks the host for full screen and Escape gives it back', async () => {
			const setFullScreen = vi.fn(async (on: boolean) => !on)
			const host = electronHost(fakeApi({ setFullScreen }))
			expect(await host.setFullScreen(true)).toBe(false)
			expect(await host.setFullScreen(false)).toBe(true)
			expect(setFullScreen.mock.calls).toEqual([[true], [false]])
		})

		it('The host tells the page that the window left full screen', () => {
			const remove = vi.fn()
			let deliver: (...args: unknown[]) => void = () => undefined
			const onFullScreenLeft = vi.fn((listener: (...args: unknown[]) => void) => {
				deliver = listener
				return remove
			})
			const host = electronHost(
				fakeApi({ onFullScreenLeft: onFullScreenLeft as unknown as TtufxApi['onFullScreenLeft'] }),
			)
			const listener = vi.fn()
			const stop = host.onFullScreenLeft(listener)
			deliver('anything the shell would send')
			expect(listener).toHaveBeenCalledExactlyOnceWith()
			stop()
			expect(remove).toHaveBeenCalledOnce()
		})
	})

	describe('A PDF is printed by the shell from the pages the page built', () => {
		it('Desktop: the shell prints one page per page given', async () => {
			const pages = [
				{ svg: '<svg>First</svg>', width: 960, height: 540 },
				{ svg: '<svg>Second</svg>', width: 960, height: 540 },
			]
			const api = fakeApi()
			expect(await electronHost(api).exportPdf?.(pages, 'Plan.pdf')).toEqual({ name: 'Plan.pdf' })
			expect(api.exportPdf).toHaveBeenCalledExactlyOnceWith(pages, 'Plan.pdf')
			const canceled = fakeApi({ exportPdf: vi.fn(async () => null) })
			expect(await electronHost(canceled).exportPdf?.(pages, 'Plan.pdf')).toBeNull()
			const failed = fakeApi({ exportPdf: vi.fn(async () => Promise.reject(new Error('disk'))) })
			await expect(electronHost(failed).exportPdf?.(pages, 'Plan.pdf')).rejects.toThrow('disk')
		})
	})

	describe('The host adapter installs the agent skill', () => {
		/** The install function of a host, read as the page reads an optional method. */
		type Installing = { installSkill?: (destination: string) => Promise<unknown> }
		const hostOf = (api: TtufxApi): Installing => electronHost(api) as unknown as Installing

		/** An API whose install answers `answer`. */
		function installing(answer: unknown): TtufxApi {
			return { ...fakeApi(), installSkill: vi.fn(async () => answer) } as TtufxApi
		}

		it('passes the destination and answers the path written, or null', async () => {
			const api = installing({ path: '/Users/ana/.claude/skills/timetounfix' })
			const host = hostOf(api)
			expect(typeof host.installSkill).toBe('function')
			expect(await host.installSkill?.('claudeCode')).toEqual({
				path: '/Users/ana/.claude/skills/timetounfix',
			})
			expect(
				(api as unknown as { installSkill: unknown }).installSkill,
			).toHaveBeenCalledExactlyOnceWith('claudeCode')
			expect(await hostOf(installing(null)).installSkill?.('folder')).toBeNull()
		})

		it('refuses an answer that is neither null nor a path', async () => {
			for (const answer of [undefined, 'path', { path: 3 }, { name: 'x' }, [], 0]) {
				await expect(
					hostOf(installing(answer)).installSkill?.('folder') ?? Promise.resolve('none'),
					JSON.stringify(answer),
				).rejects.toThrow()
			}
		})
	})

	describe('The host adapter carries the live mode', () => {
		type Live = {
			agentLive?: () => Promise<unknown>
			setAgentLive?: (on: boolean) => Promise<unknown>
			onAgentRequest?: (handler: (request: unknown) => Promise<unknown>) => () => void
		}
		const hostOf = (api: TtufxApi): Live => electronHost(api) as unknown as Live
		const STATE = { enabled: true, token: 'a'.repeat(64), config: '{}', sessions: ['test-agent'] }

		function living(answer: unknown): TtufxApi {
			return {
				...fakeApi(),
				agentLive: vi.fn(async () => answer),
				setAgentLive: vi.fn(async () => answer),
				regenerateAgentToken: vi.fn(async () => answer),
				disconnectAgents: vi.fn(async () => answer),
				copyAgentText: vi.fn(async () => undefined),
				onAgentLive: vi.fn(() => () => undefined),
				onAgentRequest: vi.fn(() => () => undefined),
			} as TtufxApi
		}

		it('answers the state of the shell', async () => {
			const host = hostOf(living(STATE))
			expect(typeof host.agentLive).toBe('function')
			expect(await host.agentLive?.()).toEqual(STATE)
			expect(await host.setAgentLive?.(true)).toEqual(STATE)
		})

		it('refuses a state of the wrong shape', async () => {
			for (const answer of [
				undefined,
				null,
				{ enabled: 'yes', token: null, config: null, sessions: [] },
				{ enabled: true, token: 3, config: null, sessions: [] },
				{ enabled: true, token: null, config: null, sessions: 'x' },
				{ enabled: true, token: null, config: null, sessions: [3] },
			]) {
				await expect(
					hostOf(living(answer)).agentLive?.() ?? Promise.resolve('none'),
					JSON.stringify(answer),
				).rejects.toThrow()
			}
		})

		it('has no live mode when the shell gives none', () => {
			expect(hostOf(fakeApi()).agentLive).toBeUndefined()
			expect(hostOf(fakeApi()).onAgentRequest).toBeUndefined()
		})
	})
})

describe('The menus use the clipboard of the system in the desktop app', () => {
	const read = { text: 'Plan', html: '<b>Plan</b>', pictures: [] }

	function clipboardApi() {
		const readClipboard = vi.fn(async () => read)
		const writeClipboardText = vi.fn(async () => true)
		return {
			api: fakeApi({ readClipboard, writeClipboardText } as unknown as Partial<TtufxApi>),
			readClipboard,
			writeClipboardText,
		}
	}

	it('the wrapper reads the clipboard of the system through the shell', async () => {
		const { api, readClipboard } = clipboardApi()
		expect(await electronHost(api).readClipboard()).toEqual(read)
		expect(readClipboard).toHaveBeenCalledOnce()
	})

	it('the wrapper writes a text through the shell', async () => {
		const { api, writeClipboardText } = clipboardApi()
		expect(await electronHost(api).writeClipboardText('copy')).toBe(true)
		expect(writeClipboardText).toHaveBeenCalledExactlyOnceWith('copy')
	})

	it('the desktop app peeks at the clipboard', () => {
		expect(electronHost(clipboardApi().api).peeksClipboard).toBe(true)
	})
})
