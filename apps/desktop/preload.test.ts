import { ipcRenderer } from 'electron'
import { beforeAll, describe, expect, it, vi } from 'vitest'

// The preload talks to Electron only through `contextBridge` and `ipcRenderer`; both are faked so
// that the object it exposes to the page can be read and driven here.
const fake = vi.hoisted(() => {
	type Handler = (event: unknown, ...args: unknown[]) => void
	return {
		exposed: {} as Record<string, unknown>,
		on: [] as { channel: string; handler: Handler }[],
		removed: [] as { channel: string; handler: Handler }[],
	}
})

vi.mock('electron', () => ({
	contextBridge: {
		exposeInMainWorld: (_name: string, api: Record<string, unknown>) => {
			fake.exposed = api
		},
	},
	ipcRenderer: {
		invoke: vi.fn(async () => undefined),
		on: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => {
			fake.on.push({ channel, handler })
		},
		removeListener: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => {
			fake.removed.push({ channel, handler })
		},
	},
}))

type OnCommand = (listener: unknown) => () => void

describe('A menu command with no key reaches the page through a typed command channel', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('› The preload still exposes only the host adapter: onCommand joins the frozen object', () => {
		expect(Object.isFrozen(fake.exposed)).toBe(true)
		expect(typeof fake.exposed.onCommand).toBe('function')
		expect(Object.keys(fake.exposed).sort()).toEqual([
			'agentLive',
			'copyAgentText',
			'disconnectAgents',
			'exportPdf',
			'finishRender',
			'initialFile',
			'installSkill',
			'newWindow',
			'onAgentLive',
			'onAgentRequest',
			'onCommand',
			'onFullScreenLeft',
			'openExternal',
			'openFile',
			'openImages',
			'openInNewWindow',
			'readClipboard',
			'regenerateAgentToken',
			'renderJob',
			'saveExport',
			'saveExports',
			'saveFile',
			'setAgentLive',
			'setDocumentLanguage',
			'setDocumentModified',
			'setDocumentTitle',
			'setFullScreen',
			'writeClipboardText',
		])
	})

	it('› A valid command is applied: the listener gets the payload and never the IPC event', () => {
		const onCommand = fake.exposed.onCommand as OnCommand
		const listener = vi.fn()
		onCommand(listener)
		const registered = fake.on.find((r) => r.channel === 'ttufx:command')
		expect(registered).toBeDefined()
		const event = { sender: { id: 1 } }
		registered?.handler(event, { name: 'setLanguage', language: 'fr' })
		expect(listener).toHaveBeenCalledTimes(1)
		expect(listener.mock.calls[0]).toEqual([{ name: 'setLanguage', language: 'fr' }])
	})

	it('› A valid command is applied: the remover takes the handler off', () => {
		const onCommand = fake.exposed.onCommand as OnCommand
		const before = fake.on.length
		const remove = onCommand(vi.fn())
		const handler = fake.on[before]?.handler
		expect(typeof remove).toBe('function')
		remove()
		expect(fake.removed.some((r) => r.channel === 'ttufx:command' && r.handler === handler)).toBe(
			true,
		)
	})

	it('› An unknown command is ignored: a listener that is not a function registers nothing', () => {
		const onCommand = fake.exposed.onCommand as OnCommand
		const before = fake.on.length
		for (const bad of [undefined, null, 'fr', 42, {}]) {
			const remove = onCommand(bad)
			expect(typeof remove).toBe('function')
			expect(() => remove()).not.toThrow()
		}
		expect(fake.on.length).toBe(before)
	})
})

describe('Exporting all pages uses the native folder chooser of the shell', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('› the preload invokes ttufx:save-exports with the files and the format, as they come', async () => {
		const saveExports = fake.exposed.saveExports as (files: unknown, format: unknown) => unknown
		expect(typeof saveExports).toBe('function')
		const files = [{ name: 'Plan-A.svg', bytes: new Uint8Array([1]) }]
		await saveExports(files, 'svg')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:save-exports', files, 'svg')
	})
})

describe('The window goes full screen for a presentation', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The preload exposes the full screen functions', async () => {
		const setFullScreen = fake.exposed.setFullScreen as (on: unknown) => Promise<unknown>
		const onFullScreenLeft = fake.exposed.onFullScreenLeft as (listener: unknown) => () => void
		expect(typeof setFullScreen).toBe('function')
		expect(typeof onFullScreenLeft).toBe('function')
		await setFullScreen(true)
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:set-full-screen', true)
		const before = fake.on.length
		const listener = vi.fn()
		const remove = onFullScreenLeft(listener)
		const registered = fake.on[before]
		expect(registered?.channel).toBe('ttufx:full-screen-left')
		registered?.handler({ sender: { id: 1 } }, 'payload')
		expect(listener).toHaveBeenCalledExactlyOnceWith()
		remove()
		expect(
			fake.removed.some(
				(r) => r.channel === 'ttufx:full-screen-left' && r.handler === registered?.handler,
			),
		).toBe(true)
		// A listener that is not a function registers nothing.
		const count = fake.on.length
		expect(() => onFullScreenLeft('no')()).not.toThrow()
		expect(fake.on.length).toBe(count)
	})
})

describe('A PDF is printed by the shell from the pages the page built', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The sender of a PDF export is checked', async () => {
		// The preload forwards the call as it comes; the shell checks the sender and the arguments.
		const exportPdf = fake.exposed.exportPdf as (pages: unknown, name: unknown) => unknown
		expect(typeof exportPdf).toBe('function')
		const pages = [{ svg: '<svg/>', width: 960, height: 540 }]
		await exportPdf(pages, 'Plan.pdf')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:export-pdf', pages, 'Plan.pdf')
	})
})

describe('The host adapter carries the job and the result of a render', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The preload exposes the render functions', async () => {
		expect(Object.isFrozen(fake.exposed)).toBe(true)
		const renderJob = fake.exposed.renderJob as (...args: unknown[]) => Promise<unknown>
		const finishRender = fake.exposed.finishRender as (result: unknown) => Promise<unknown>
		expect(typeof renderJob).toBe('function')
		expect(typeof finishRender).toBe('function')
		await renderJob()
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:render-job')
		// The result goes as it comes: the shell checks the sender and the value.
		const result = { ok: true, files: [{ bytes: new Uint8Array([1]) }] }
		await finishRender(result)
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:finish-render', result)
	})
})

describe('The host adapter installs the agent skill', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The preload exposes the install function', async () => {
		expect(Object.isFrozen(fake.exposed)).toBe(true)
		const installSkill = fake.exposed.installSkill as (...args: unknown[]) => Promise<unknown>
		expect(typeof installSkill).toBe('function')
		// The arguments are forwarded as they come, so that the shell can refuse a malformed call.
		await installSkill('folder')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:install-skill', 'folder')
		await installSkill('folder', '/tmp/elsewhere')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith(
			'ttufx:install-skill',
			'folder',
			'/tmp/elsewhere',
		)
	})
})

describe('The host adapter carries the live mode', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The preload exposes the live mode functions', async () => {
		expect(Object.isFrozen(fake.exposed)).toBe(true)
		const call = (name: string) => fake.exposed[name] as (...args: unknown[]) => Promise<unknown>
		for (const name of [
			'agentLive',
			'setAgentLive',
			'regenerateAgentToken',
			'disconnectAgents',
			'copyAgentText',
			'onAgentLive',
			'onAgentRequest',
		]) {
			expect(typeof fake.exposed[name], name).toBe('function')
		}
		// The calls go as they come: the shell checks the sender and the arguments.
		await call('agentLive')()
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-live-state')
		await call('setAgentLive')('yes')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-live-set', 'yes')
		await call('regenerateAgentToken')()
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-token-regenerate')
		await call('disconnectAgents')()
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-disconnect')
		await call('copyAgentText')('token')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-copy', 'token')

		// The state the shell pushes reaches the listener without the IPC event.
		const onAgentLive = fake.exposed.onAgentLive as (listener: unknown) => () => void
		let before = fake.on.length
		const listener = vi.fn()
		const remove = onAgentLive(listener)
		const registered = fake.on[before]
		expect(registered?.channel).toBe('ttufx:agent-live')
		const state = { enabled: false, token: null, config: null, sessions: [] }
		registered?.handler({ sender: { id: 1 } }, state)
		expect(listener).toHaveBeenCalledExactlyOnceWith(state)
		remove()
		expect(
			fake.removed.some(
				(r) => r.channel === 'ttufx:agent-live' && r.handler === registered?.handler,
			),
		).toBe(true)

		// A request of an agent: the handler gets the request, never the id, and its answer goes back
		// with the id.
		const onAgentRequest = fake.exposed.onAgentRequest as (handler: unknown) => () => void
		before = fake.on.length
		const answer = { ok: true, result: { results: [] } }
		const handler = vi.fn(async () => answer)
		onAgentRequest(handler)
		const request = fake.on[before]
		expect(request?.channel).toBe('ttufx:agent-request')
		const asked = { method: 'apply', params: { commands: [] } }
		request?.handler({ sender: { id: 1 } }, { id: 7, request: asked })
		await vi.waitFor(() =>
			expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:agent-reply', 7, answer),
		)
		expect(handler).toHaveBeenCalledExactlyOnceWith(asked)
		// A handler that is not a function registers nothing.
		const count = fake.on.length
		expect(() => onAgentRequest('no')()).not.toThrow()
		expect(fake.on.length).toBe(count)
	})
})

describe('The menus use the clipboard of the system in the desktop app', () => {
	beforeAll(async () => {
		await import('./preload')
	})

	it('The preload exposes the clipboard functions', async () => {
		expect(Object.isFrozen(fake.exposed)).toBe(true)
		const call = (name: string) => fake.exposed[name] as (...args: unknown[]) => Promise<unknown>
		expect(typeof fake.exposed.readClipboard).toBe('function')
		expect(typeof fake.exposed.writeClipboardText).toBe('function')
		// The calls go as they come: the shell checks the sender and the arguments.
		await call('readClipboard')()
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:read-clipboard')
		await call('writeClipboardText')('copy')
		expect(ipcRenderer.invoke).toHaveBeenLastCalledWith('ttufx:write-clipboard-text', 'copy')
	})
})
