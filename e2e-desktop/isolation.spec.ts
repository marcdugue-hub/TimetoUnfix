import { expect, test } from '@playwright/test'
import { launch } from './helpers/app'

/** The functions the preload hands the page (`window.ttufx`), and nothing else. */
const API = ['onMenuCommand', 'platform']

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
			// The subscription is a function that returns its own unsubscribe, and the object is frozen.
			const shape = await page.evaluate(() => {
				const api = window.ttufx
				const off = api?.onMenuCommand(() => {})
				const frozen = Object.isFrozen(api)
				off?.()
				return { off: typeof off, frozen, platform: api?.platform }
			})
			expect(shape).toEqual({ off: 'function', frozen: true, platform: process.platform })
		} finally {
			await app.close()
		}
	})

	test('The preload hands the page commands and nothing of the IPC', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await page.evaluate(() => {
				const got: unknown[] = []
				;(window as unknown as { __got: unknown[] }).__got = got
				window.ttufx?.onMenuCommand((...args: unknown[]) => got.push(args))
			})
			// Main sends a listed command, an unlisted command, and a message on another channel.
			await app.evaluate(({ BrowserWindow }) => {
				const wc = BrowserWindow.getAllWindows()[0]?.webContents
				wc?.send('menu-command', 'undo')
				wc?.send('menu-command', 'format-disk')
				wc?.send('menu-command', { name: 'undo' })
				wc?.send('somewhere-else', 'undo')
			})
			await expect
				.poll(() => page.evaluate(() => (window as unknown as { __got: unknown[] }).__got.length))
				.toBe(1)
			const got = await page.evaluate(() => (window as unknown as { __got: unknown[] }).__got)
			// One argument, a plain string: no event, no sender.
			expect(got).toEqual([['undo']])
		} finally {
			await app.close()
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
