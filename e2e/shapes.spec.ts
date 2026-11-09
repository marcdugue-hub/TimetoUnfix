import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../src/core-pkg/board'
import {
	armTool,
	bar,
	buildTtufx,
	click,
	drag,
	editingId,
	openEditor,
	openFile,
	part,
	pressedTools,
	readShapes,
	readTtufx,
	saveFile,
	seed,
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

/** A free shape of `kind` in the box given, for a seed. */
function free(id: string, kind: string, x: number, y: number, w: number, h: number): Shape {
	return { id, kind, x, y, w, h } as Shape
}

/** The points of the polygon a shape is drawn with, in document units. */
async function polygonOf(page: Page, id: string, origin: { x: number; y: number }) {
	const body = part(page, id, 'body')
	expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('polygon')
	const points = (await body.getAttribute('points')) ?? ''
	return points
		.trim()
		.split(/\s+/)
		.map((pair) => pair.split(',').map(Number))
		.map(([x, y]) => ({ x: (x ?? 0) + origin.x, y: (y ?? 0) + origin.y }))
}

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

test.describe('The four free shapes are four kinds of one table', () => {
	test('The oval is an ellipse inscribed in its box', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		const body = part(page, 'O', 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		const [cx, cy, rx, ry] = await Promise.all(
			['cx', 'cy', 'rx', 'ry'].map(async (a) => Number(await body.getAttribute(a))),
		)
		expect({ cx: (cx ?? 0) + 300, cy: (cy ?? 0) + 300, rx, ry }).toEqual({
			cx: 380,
			cy: 350,
			rx: 80,
			ry: 50,
		})
	})

	test('The diamond has its vertices on the middles of its sides', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		expect(await polygonOf(page, 'D', { x: 300, y: 300 })).toEqual([
			{ x: 370, y: 300 },
			{ x: 440, y: 350 },
			{ x: 370, y: 400 },
			{ x: 300, y: 350 },
		])
	})

	test('The triangle points up', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		expect(await polygonOf(page, 'T', { x: 300, y: 300 })).toEqual([
			{ x: 360, y: 300 },
			{ x: 420, y: 404 },
			{ x: 300, y: 404 },
		])
	})

	test('The rectangle is its box', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		const body = part(page, 'R', 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('rect')
		await expect(body).toHaveAttribute('width', '160')
		await expect(body).toHaveAttribute('height', '100')
		expect(Number((await body.getAttribute('x')) ?? 0)).toBe(0)
		expect(Number((await body.getAttribute('y')) ?? 0)).toBe(0)
		// Square corners.
		expect(Number((await body.getAttribute('rx')) ?? 0)).toBe(0)
	})
})

test.describe('A free shape is hit on its whole filled figure', () => {
	test('A click in the middle of a diamond selects it', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		expect(await selectedIds(page)).toEqual(['D'])
	})

	test('A click in the empty corner of a diamond takes nothing', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 306, y: 306 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click in the empty corner of a triangle reaches the shape behind', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 250, 280, 452, 44),
				free('T', 'shapeTriangle', 300, 300, 120, 104),
			],
		})
		await click(page, { x: 306, y: 310 })
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('A click in the empty corner of an oval takes nothing', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 305, y: 305 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A rectangle over the empty corner of an oval leaves it out', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await drag(page, { x: 280, y: 280 }, { x: 310, y: 310 })
		expect(await selectedIds(page)).toEqual([])
	})
})

/** A `.ttufx` file of version 1 holding the shapes given, fields the type may not know included. */
function fileOf(shapes: Record<string, unknown>[]): Uint8Array {
	return buildTtufx({ document: { shapes } as unknown as Document })
}

test.describe('A free shape is drawn black on white by default', () => {
	test('A new free shape is black on white and solid', async ({ page }) => {
		await armTool(page, 'shapeRect')
		await click(page, { x: 500, y: 400 })
		const [shape] = await readShapes(page)
		const body = part(page, shape?.id ?? '', 'body')
		await expect(body).toHaveAttribute('stroke', '#000000')
		await expect(body).toHaveAttribute('fill', '#ffffff')
		await expect(body).toHaveAttribute('stroke-width', '2')
		await expect(body).not.toHaveAttribute('stroke-dasharray', /./)
		for (const key of ['stroke', 'fill', 'strokeWidth', 'dash', 'radius'])
			expect(shape, key).not.toHaveProperty(key)
	})

	test('A style read from a file is drawn', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([
				{
					id: 'R',
					kind: 'shapeRect',
					x: 300,
					y: 300,
					w: 160,
					h: 100,
					stroke: '#bf3a39',
					fill: '#d6edfe',
					strokeWidth: 4,
					dash: 'dashed',
					radius: 12,
				},
			]),
		)
		const body = part(opened, 'R', 'body')
		await expect(body).toHaveAttribute('stroke', '#bf3a39')
		await expect(body).toHaveAttribute('stroke-width', '4')
		await expect(body).toHaveAttribute('stroke-dasharray', /\d/)
		await expect(body).toHaveAttribute('fill', '#d6edfe')
		await expect(body).toHaveAttribute('rx', '12')
		await expect(body).toHaveAttribute('ry', '12')
	})

	test('The dotted style draws dots', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([
				{ id: 'O', kind: 'shapeOval', x: 300, y: 300, w: 160, h: 100, dash: 'dotted' },
				{ id: 'R', kind: 'shapeRect', x: 600, y: 300, w: 160, h: 100, dash: 'dashed' },
			]),
		)
		const dots = await part(opened, 'O', 'body').getAttribute('stroke-dasharray')
		const dashes = await part(opened, 'R', 'body').getAttribute('stroke-dasharray')
		expect(dots).toMatch(/\d/)
		expect(dashes).toMatch(/\d/)
		expect(dots).not.toBe(dashes)
		await expect(part(opened, 'O', 'body')).toHaveAttribute('stroke-linecap', 'round')
	})

	test('A radius on another free shape is ignored', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([{ id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100, radius: 12 }]),
		)
		const body = part(opened, 'D', 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('polygon')
		await expect(body).not.toHaveAttribute('rx', /./)
		const file = await saveFile(opened)
		expect(readTtufx(file.bytes).document.shapes[0]?.radius).toBe(12)
	})

	test('The fill does not change the stroke', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([{ id: 'T', kind: 'shapeTriangle', x: 300, y: 300, w: 120, h: 104, fill: '#ffe2df' }]),
		)
		const body = part(opened, 'T', 'body')
		await expect(body).toHaveAttribute('fill', '#ffe2df')
		await expect(body).toHaveAttribute('stroke', '#000000')
	})
})
