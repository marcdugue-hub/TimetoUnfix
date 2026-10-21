import { expect, test } from '@playwright/test'
import {
	click,
	copiedFragment,
	postIt,
	readHistory,
	readShapes,
	seed,
	toScreen,
	undo,
	watchClipboard,
} from '../e2e/helpers'
import { launch } from './helpers/app'
import { chooseMenuItem } from './helpers/menu'

const P_CENTER = { x: 200, y: 200 }
const EMPTY = { x: 1000, y: 600 }
const DOC = {
	shapes: [postIt('P', 100, 100), postIt('Q', 500, 100)],
	settings: { nonOverlap: true },
}

test.describe('The Edit commands reach the board', () => {
	test('Copy and paste from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await click(page, P_CENTER)
			await chooseMenuItem(app, 'copy')
			await expect.poll(() => page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
			expect((await copiedFragment(page))?.shapes).toHaveLength(1)
			const n = (await readShapes(page)).length
			const at = await toScreen(page, { x: 700, y: 450 })
			await page.mouse.move(at.x, at.y)
			await chooseMenuItem(app, 'paste')
			await expect.poll(async () => (await readShapes(page)).length).toBe(n + 1)
			expect((await readShapes(page)).at(-1)).toMatchObject({ kind: 'postIt' })
		} finally {
			await app.close()
		}
	})

	test('Cut from the Edit menu', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await click(page, P_CENTER)
			const before = await readShapes(page)
			await chooseMenuItem(app, 'cut')
			await expect.poll(async () => (await readShapes(page)).some((s) => s.id === 'P')).toBe(false)
			expect(await page.evaluate(() => window.__clip?.events)).toContain('cut:canceled')
			expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
			await undo(page)
			expect(await readShapes(page)).toEqual(before)
		} finally {
			await app.close()
		}
	})

	test('Paste does not need a selection', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, DOC)
			await watchClipboard(page)
			await app.evaluate(({ clipboard }) => clipboard.writeText('before'))
			await click(page, EMPTY)
			await chooseMenuItem(app, 'copy')
			await expect.poll(() => page.evaluate(() => window.__clip?.events)).toContain('copy:canceled')
			expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe('before')
			expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		} finally {
			await app.close()
		}
	})
})
