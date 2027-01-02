import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildTtufx } from '../e2e/helpers'
import { launch } from './helpers/app'
import { stubDialogs } from './helpers/dialogs'
import { stubOpenExternal } from './helpers/external'

/** The functions the preload hands the page (`window.ttufx`): those of the host adapter, nothing else. */
const API = [
	// The live mode of the agents (change `agent-mcp`, design D6).
	'agentLive',
	'copyAgentText',
	'disconnectAgents',
	// The PDF export (change `presentation-pdf`, design D2).
	'exportPdf',
	// The result of a render window (change `agent-render`, design D5).
	'finishRender',
	'initialFile',
	// The install of the agent skill (change `agent-skill`, design D7).
	'installSkill',
	'newWindow',
	'onAgentLive',
	'onAgentRequest',
	// The menu commands that have no key (change `language-menu`, design D1).
	'onCommand',
	// The full screen of a presentation (change `presentation-mode`, design D11).
	'onFullScreenLeft',
	'openExternal',
	'openFile',
	// The Import image command (change `image-import`, design D6).
	'openImages',
	'openInNewWindow',
	// The clipboard of the menus (change `board-context-menu`, design D5).
	'readClipboard',
	'regenerateAgentToken',
	// The job of a render window (change `agent-render`, design D5).
	'renderJob',
	'saveExport',
	'saveExports',
	'saveFile',
	'setAgentLive',
	// The language of the document (change `document-language`, design D4).
	'setDocumentLanguage',
	// The modified state of the document (change `window-lifecycle`, design D2).
	'setDocumentModified',
	// The title of the document (change `document-properties`, design D6).
	'setDocumentTitle',
	'setFullScreen',
	'writeClipboardText',
]

test.describe('The page is isolated from the system', () => {
	test('The page has no Node.js', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const seen = await page.evaluate(() => ({
				require: typeof (window as unknown as { require?: unknown }).require,
				process: typeof (window as unknown as { process?: unknown }).process,
				module: typeof (window as unknown as { module?: unknown }).module,
				global: typeof (window as unknown as { global?: unknown }).global,
				ipc: typeof (window as unknown as { ipcRenderer?: unknown }).ipcRenderer,
			}))
			expect(seen).toEqual({
				require: 'undefined',
				process: 'undefined',
				module: 'undefined',
				global: 'undefined',
				ipc: 'undefined',
			})
		} finally {
			await app.close()
		}
	})

	test('The preload exposes only its named API', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const keys = await page.evaluate(() => Object.keys(window.ttufx ?? {}).sort())
			expect(keys).toEqual(API)
			const shape = await page.evaluate(() => {
				const api = window.ttufx as unknown as Record<string, unknown>
				return {
					frozen: Object.isFrozen(api),
					functions: Object.values(api).every((v) => typeof v === 'function'),
				}
			})
			expect(shape).toEqual({ frozen: true, functions: true })
		} finally {
			await app.close()
		}
	})

	test('The page never receives a path', async () => {
		const { app, page } = await launch()
		const dialogs = await stubDialogs(app)
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const plan = join(dialogs.dir, 'plan.ttufx')
			await writeFile(plan, buildTtufx())
			const saved = join(dialogs.dir, 'saved.ttufx')
			await dialogs.answerOpen(plan)
			await dialogs.answerSave(saved)
			// Everything the page is given, read through the bridge itself: a file it opened, the
			// answer of a first save, the answer of opening that file in a window.
			const seen = await page.evaluate(async () => {
				const api = window.ttufx
				if (!api) throw new Error('no API')
				const file = await api.openFile()
				if (!file) throw new Error('no file')
				const written = await api.saveFile({ name: file.name, bytes: file.bytes }, 'save')
				const again = await api.saveFile({ name: file.name, bytes: file.bytes }, 'save')
				const opened = await api.openInNewWindow(file)
				return {
					file: { name: file.name, ref: file.ref, keys: Object.keys(file).sort() },
					written,
					again,
					opened,
					exposed: Object.keys(api).sort(),
				}
			})
			const everything = JSON.stringify(seen)
			expect(everything).not.toContain(dialogs.dir)
			expect(everything).not.toMatch(/[\\/]/)
			expect(seen.file.name).toBe('plan.ttufx')
			expect(seen.file.keys).toEqual(['bytes', 'name', 'ref'])
			expect(seen.file.ref).toMatch(/^[0-9a-f]{32}$/)
			expect(seen.written).toEqual({ name: 'saved.ttufx' })
			// The second save is in place: no second dialog, and the same answer.
			expect(seen.again).toEqual({ name: 'saved.ttufx' })
			expect(await dialogs.counts()).toEqual({ open: 1, save: 1 })
			expect(seen.opened).toBe('opened')
			// The host locale chooses nothing, so the page is not even told it (spec `i18n`).
			expect(seen.exposed).not.toContain('locale')
		} finally {
			await app.close()
			await dialogs.dispose()
		}
	})

	test('A malformed call is ignored', async () => {
		const { app, page } = await launch()
		const dialogs = await stubDialogs(app)
		const external = await stubOpenExternal(app)
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const refused = await page.evaluate(
				async (limit) => {
					const api = window.ttufx as unknown as Record<string, (...a: unknown[]) => unknown>
					if (!api) throw new Error('no API')
					const good = { name: 'a.ttufx', bytes: new Uint8Array([1]) }
					const calls: [string, unknown[]][] = [
						['saveFile', [{ name: 'a.ttufx', bytes: 'not bytes' }, 'save']],
						['saveFile', [{ name: 'a.ttufx', bytes: [1, 2, 3] }, 'save']],
						['saveFile', [good, 'delete']],
						['saveFile', [good]],
						['saveFile', [{ name: '../escape.ttufx', bytes: new Uint8Array(1) }, 'save']],
						['saveFile', [{ name: '', bytes: new Uint8Array(1) }, 'save']],
						['saveFile', [{ name: 'a.ttufx', bytes: new Uint8Array(limit + 1) }, 'save']],
						['saveFile', [null, 'save']],
						['openInNewWindow', [{ name: 'a.ttufx', bytes: 'nope' }]],
						[
							'openInNewWindow',
							[{ name: 'a.ttufx', bytes: new Uint8Array(1), ref: '/etc/passwd' }],
						],
						['openInNewWindow', [undefined]],
					]
					const results: string[] = []
					for (const [name, args] of calls) {
						try {
							await api[name]?.(...args)
							results.push('answered')
						} catch {
							results.push('rejected')
						}
					}
					// An address that is not a string does nothing and throws nothing.
					api.openExternal?.(5)
					api.openExternal?.({ href: 'https://unfix.com' })
					return results
				},
				256 * 1024 * 1024,
			)
			expect(refused).toEqual(Array(11).fill('rejected'))
			// No dialog, no file, no window, no address opened.
			await page.waitForTimeout(300)
			expect(await dialogs.counts()).toEqual({ open: 0, save: 0 })
			expect(await readdir(dialogs.dir)).toEqual([])
			expect(app.windows()).toHaveLength(1)
			expect(await external.calls()).toEqual([])
		} finally {
			await app.close()
			await dialogs.dispose()
		}
	})

	test('The window cannot leave the application', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const opened = await page.evaluate(
				() => window.open('https://example.com', '_blank') !== null,
			)
			expect(opened).toBe(false)
			await page.evaluate(() => {
				location.href = 'https://example.com/'
			})
			await page.waitForTimeout(500)
			expect(page.url().startsWith('app://ttufx/')).toBe(true)
			expect(app.windows()).toHaveLength(1)
			// Read the page directly: Playwright's locator waits for a navigation that main cancelled.
			const drawn = await page.evaluate(() => document.querySelectorAll('svg').length)
			expect(drawn).toBeGreaterThan(0)
		} finally {
			await app.close()
		}
	})

	test('The page cannot obtain a permission', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			// A camera is not needed to see the answer: the permission itself is asked for, so a runner
			// with no device gives the same result as a Mac with one.
			const result = await page.evaluate(async () => {
				const notification = await Notification.requestPermission()
				const geolocation = (await navigator.permissions.query({ name: 'geolocation' })).state
				const camera = (await navigator.permissions.query({ name: 'camera' as PermissionName }))
					.state
				return { notification, geolocation, camera }
			})
			expect(result).toEqual({ notification: 'denied', geolocation: 'denied', camera: 'denied' })
		} finally {
			await app.close()
		}
	})
})
