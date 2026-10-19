import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	drag,
	eventLog,
	openEditor,
	readShape,
	readShapes,
	seed,
	toScreen,
} from './helpers'

test.describe('Helpers', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, BASES_ONLY)
	})

	test('Seed and read round trip', async ({ page }) => {
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.id)).toEqual(['A', 'B', 'C'])
		expect(await readShape(page, 'B')).toMatchObject({ x: 500, y: 100, w: 200, h: 200 })
	})

	test('Document points map to client points', async ({ page }) => {
		const origin = await toScreen(page, { x: 0, y: 0 })
		const moved = await toScreen(page, { x: 100, y: 50 })
		expect(moved.x - origin.x).toBeCloseTo(100, 6)
		expect(moved.y - origin.y).toBeCloseTo(50, 6)
		const box = await page.getByTestId('board').boundingBox()
		expect(origin.x).toBeCloseTo(box?.x ?? Number.NaN, 6)
	})

	test('Drag sends real pointer events to the core', async ({ page }) => {
		await drag(page, { x: 100, y: 200 }, { x: 140, y: 200 }, { steps: 5 })
		const types = (await eventLog(page)).map((e) => e.type)
		expect(types[0]).toBe('pointerDown')
		expect(types.filter((t) => t === 'pointerMove')).toHaveLength(5)
		expect(types.at(-1)).toBe('pointerUp')
	})
})
