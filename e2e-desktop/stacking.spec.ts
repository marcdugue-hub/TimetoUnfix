import { expect, test } from '@playwright/test'
import { click, postIt, readShapes, seed, selectedIds, toScreen, undo } from '../e2e/helpers'
import type { Document } from '../src/core-pkg/board'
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
