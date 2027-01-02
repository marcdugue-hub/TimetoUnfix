import { expect, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import { click, postIt, readShapes, seed, selectedIds, toScreen, undo } from '../e2e/helpers'
import { launch } from './helpers/app'

/** A Post-it P under an image I that overlaps it; (110, 110) hits P alone. */
const UNDER: Document = {
	shapes: [postIt('P', 100, 100), { id: 'I', kind: 'image', x: 150, y: 150, w: 200, h: 200 }],
}
const ON_P = { x: 110, y: 110 }

const order = async (page: import('@playwright/test').Page) =>
	(await readShapes(page)).map((s) => s.id)

test.describe('The context menu and the stacking keys work in the desktop app', () => {
	test("A right click opens the page's context menu in the desktop app", async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, UNDER)
			await click(page, ON_P)
			expect(await selectedIds(page)).toEqual(['P'])
			const at = await toScreen(page, ON_P)
			await page.mouse.click(at.x, at.y, { button: 'right' })
			const menu = page.getByTestId('context-menu')
			await expect(menu).toBeVisible()
			// The clipboard items, the four stacking items, the lock item of `shape-lock` and Delete
			// (change `board-context-menu`).
			await expect(menu.getByRole('menuitem')).toHaveCount(10)
			const ids = [
				'cut',
				'copy',
				'paste',
				'duplicate',
				'bringToFront',
				'bringForward',
				'sendBackward',
				'sendToBack',
				'lock',
				'delete',
			]
			for (const [i, id] of ids.entries()) {
				await expect(menu.getByRole('menuitem').nth(i)).toHaveAttribute(
					'data-testid',
					`context-menu-${id}`,
				)
			}
			// The shell shows no native menu: no handler of the window listens for one.
			const listeners = await (await app.browserWindow(page)).evaluate((w) =>
				w.webContents.listenerCount('context-menu'),
			)
			expect(listeners).toBe(0)
		} finally {
			await app.close()
		}
	})

	test('The bracket key reorders in the desktop app', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, UNDER)
			await click(page, ON_P)
			await page.keyboard.press(']')
			expect(await order(page)).toEqual(['I', 'P'])
			await undo(page)
			expect(await order(page)).toEqual(['P', 'I'])
		} finally {
			await app.close()
		}
	})
})

test.describe('The menus use the clipboard of the system in the desktop app', () => {
	/** The text the system clipboard held before a test, put back after it. */
	let kept = ''
	type App = Awaited<ReturnType<typeof launch>>['app']
	const keep = async (app: App) => {
		kept = await app.evaluate(({ clipboard }) => clipboard.readText())
	}
	const restore = async (app: App) => {
		await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), kept)
	}
	const menu = (page: import('@playwright/test').Page) => page.getByTestId('context-menu')
	const rightClick = async (
		page: import('@playwright/test').Page,
		at: { x: number; y: number },
	) => {
		const s = await toScreen(page, at)
		await page.mouse.click(s.x, s.y, { button: 'right' })
	}

	test('Paste from the menu pastes the clipboard of the system in the desktop app', async () => {
		const { app, page } = await launch()
		await keep(app)
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await app.evaluate(({ clipboard }) => clipboard.writeText('Plan'))
			const at = { x: 700, y: 400 }
			await rightClick(page, at)
			await page.getByTestId('context-menu-paste').click()
			await expect.poll(async () => (await readShapes(page)).length).toBe(1)
			const [text] = await readShapes(page)
			expect(text).toMatchObject({ kind: 'text', text: 'Plan' })
			expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(at.x, 2)
			expect((text?.y ?? 0) + (text?.h ?? 0) / 2).toBeCloseTo(at.y, 2)
			expect(await selectedIds(page)).toEqual([text?.id])
		} finally {
			await restore(app)
			await app.close()
		}
	})

	test('Copy from the menu fills the clipboard of the system in the desktop app', async () => {
		const { app, page } = await launch()
		await keep(app)
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await app.evaluate(({ clipboard }) => clipboard.writeText('before'))
			await seed(page, { shapes: [postIt('P', 100, 100)] })
			await click(page, { x: 200, y: 200 })
			await rightClick(page, { x: 200, y: 200 })
			await page.getByTestId('context-menu-copy').click()
			await expect
				.poll(async () => {
					const text = await app.evaluate(({ clipboard }) => clipboard.readText())
					try {
						return (JSON.parse(text) as { shapes?: { kind: string }[] }).shapes?.map((s) => s.kind)
					} catch {
						return null
					}
				})
				.toEqual(['postIt'])
		} finally {
			await restore(app)
			await app.close()
		}
	})

	test('Paste is disabled on an empty clipboard in the desktop app', async () => {
		const { app, page } = await launch()
		await keep(app)
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await app.evaluate(({ clipboard }) => clipboard.clear())
			await rightClick(page, { x: 700, y: 400 })
			await expect(page.getByTestId('context-menu-paste')).toHaveAttribute('aria-disabled', 'true')
			// Playwright waits for an aria-disabled element to be enabled: the press is forced.
			await page.getByTestId('context-menu-paste').click({ force: true })
			await expect(menu(page)).toBeVisible()
		} finally {
			await restore(app)
			await app.close()
		}
	})

	test('The preload exposes the clipboard functions', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			const seen = await page.evaluate(() => ({
				frozen: Object.isFrozen(window.ttufx),
				read: typeof (window.ttufx as unknown as Record<string, unknown>)?.readClipboard,
				write: typeof (window.ttufx as unknown as Record<string, unknown>)?.writeClipboardText,
			}))
			expect(seen).toEqual({ frozen: true, read: 'function', write: 'function' })
		} finally {
			await app.close()
		}
	})
})
