import { expect, test } from '@playwright/test'
import {
	armTool,
	click,
	editingId,
	openEditor,
	pressedTools,
	readShapes,
	selectedIds,
} from './helpers'

/**
 * Spec `shapes` (change `shapes-core`): the four free shapes, their creation by a click and by a
 * drag, Shift and the canonical proportions, their text, their hit area, their containment and
 * their place in the free stack, undo, copy and files.
 */

/** The four free shapes, in the order of the Shapes group, with their default size. */
const SHAPES = [
	{ kind: 'shapeOval', w: 160, h: 100 },
	{ kind: 'shapeRect', w: 160, h: 100 },
	{ kind: 'shapeDiamond', w: 140, h: 100 },
	{ kind: 'shapeTriangle', w: 120, h: 104 },
] as const

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A click with a shape tool places the shape at its default size', () => {
	test('A click places an oval centred on the pointer', async ({ page }) => {
		await armTool(page, 'shapeOval')
		await click(page, { x: 500, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'shapeOval', x: 420, y: 350, w: 160, h: 100 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
		expect(await editingId(page)).toBeNull()
	})

	test('A click places each of the four shapes', async ({ page }) => {
		const centers = [
			{ x: 350, y: 200 },
			{ x: 650, y: 200 },
			{ x: 350, y: 450 },
			{ x: 650, y: 450 },
		]
		for (const [i, { kind }] of SHAPES.entries()) {
			await armTool(page, kind)
			await click(page, centers[i] ?? { x: 0, y: 0 })
		}
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(SHAPES.map((s) => s.kind))
		for (const [i, { w, h }] of SHAPES.entries()) {
			const s = shapes[i]
			expect(s?.w).toBe(w)
			expect(s?.h).toBe(h)
			expect((s?.x ?? 0) + w / 2).toBe(centers[i]?.x)
			expect((s?.y ?? 0) + h / 2).toBe(centers[i]?.y)
		}
	})
})

test.describe('The four free shapes are four kinds of one table', () => {
	test('The table holds the four free shapes', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		for (const { kind } of SHAPES) {
			const d = kinds.find((x) => x.key === kind)
			expect(d, kind).toBeDefined()
			expect(d?.inPalette, kind).toBe(true)
			expect(d?.rotatable, kind).toBe(true)
			expect(d?.layer, kind).toBe(100)
			expect([d?.resize?.minW, d?.resize?.minH], kind).toEqual([20, 20])
		}
		// Each has its tile in the palette.
		for (const { kind } of SHAPES) await expect(page.getByTestId(`palette-${kind}`)).toHaveCount(1)
	})

	test('Each free shape is created at its default size', async ({ page }) => {
		for (const [i, { kind }] of SHAPES.entries()) {
			await armTool(page, kind)
			await click(page, { x: 300 + 220 * i, y: 300 })
		}
		const shapes = await readShapes(page)
		expect(shapes.map((s) => [s.kind, s.w, s.h])).toEqual(SHAPES.map((s) => [s.kind, s.w, s.h]))
	})
})
