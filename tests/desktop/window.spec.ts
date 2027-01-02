import { expect, test } from '@playwright/test'
import { dragShapeBy, readShape, seed, WORLD } from '../e2e/helpers'
import { launch } from './helpers/app'

/** The left extreme of the Base B of WORLD, on its outline: the Base is pressed there. */
const B_OUTLINE = { x: 500, y: 200 }

test.describe('The editor runs in a desktop window', () => {
	test('The built editor starts with its core', async () => {
		const { app, page, problems } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			expect(app.windows()).toHaveLength(1)
			// The board is drawn and the core answers.
			await expect(page.locator('svg').first()).toBeVisible()
			const doc = await page.evaluate(() => window.__e2e?.readDocument())
			expect(doc?.shapes).toBeDefined()
			expect(problems).toEqual([])
		} finally {
			await app.close()
		}
	})

	test('A drag works in the window', async () => {
		const { app, page } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, WORLD)
			const before = await readShape(page, 'B')
			await dragShapeBy(page, 'B', { x: 120, y: 60 }, B_OUTLINE)
			const after = await readShape(page, 'B')
			expect(after.x - before.x).toBe(120)
			expect(after.y - before.y).toBe(60)
		} finally {
			await app.close()
		}
	})

	test('Nothing is loaded from the network', async () => {
		const { app, page, requests } = await launch()
		try {
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, WORLD)
			await dragShapeBy(page, 'B', { x: 50, y: 0 }, B_OUTLINE)
			expect(requests.length).toBeGreaterThan(0)
			expect(requests.filter((u) => !u.startsWith('app://ttufx/'))).toEqual([])
			// The core itself came through the application protocol.
			expect(requests.some((u) => u.endsWith('.wasm'))).toBe(true)
		} finally {
			await app.close()
		}
	})
})
