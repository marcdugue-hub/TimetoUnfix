import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	base,
	buildTtufx,
	click,
	copyShortcut,
	drag,
	dragShapeBy,
	duplicateShortcut,
	editingId,
	fontSizeOf,
	labelFrame,
	labelGaps,
	letterBox,
	lettersOf,
	moveTo,
	openEditor,
	openFile,
	outlineOf,
	part,
	pasteShortcut,
	press,
	pressBehaviorSwitch,
	pressEscape,
	pressedTools,
	pressedValigns,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	rect,
	redo,
	release,
	saveFile,
	screenBoxOf,
	seed,
	selectedIds,
	setCamera,
	textBoxOf,
	textClipped,
	textColorOf,
	textPoint,
	toScreen,
	undo,
	valignGroup,
	watchClipboard,
	words,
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
		// Corners of the default radius 4 (spec `shapes` changed by shape-style: the rectangle has
		// rounded corners by default).
		await expect(body).toHaveAttribute('rx', '4')
		await expect(body).toHaveAttribute('ry', '4')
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
		await expect(body).toHaveAttribute('stroke-width', '3')
		await expect(body).not.toHaveAttribute('stroke-dasharray', /./)
		await expect(body).toHaveAttribute('rx', '4')
		for (const key of ['stroke', 'fill', 'strokeWidth', 'dash', 'radius', 'noFill'])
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
					strokeWidth: 5,
					dash: 'dashed',
					radius: 12,
				},
			]),
		)
		const body = part(opened, 'R', 'body')
		await expect(body).toHaveAttribute('stroke', '#bf3a39')
		await expect(body).toHaveAttribute('stroke-width', '5')
		await expect(body).toHaveAttribute('stroke-dasharray', '50 30')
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
		// The patterns of the one constant at the medium width 3 (spec `shapes` changed by
		// shape-style).
		expect(dots).toBe('3 12')
		expect(dashes).toBe('30 18')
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

	test('The outline of a free shape follows the zoom', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 300, 44), free('R', 'shapeRect', 300, 300, 160, 100)],
		})
		/** The width of the outline on the screen, in pixels. */
		const drawnWidth = (id: string) =>
			part(page, id, 'body').evaluate((n) => {
				const el = n as SVGGraphicsElement
				const width = Number(el.getAttribute('stroke-width'))
				if (getComputedStyle(el).vectorEffect === 'non-scaling-stroke') return width
				return width * (el.getScreenCTM()?.a ?? 1)
			})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		expect(await drawnWidth('R')).toBeCloseTo(3, 1)
		const bar1 = await drawnWidth('C')
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		expect(await drawnWidth('R')).toBeCloseTo(6, 1)
		expect(await drawnWidth('C')).toBeCloseTo(bar1, 1)
	})
})

/** The shapes of a kind, in paint order. */
async function ofKind(page: Page, kind: string): Promise<Shape[]> {
	return (await readShapes(page)).filter((s) => s.kind === kind)
}

/** Arms the tile of `kind` and draws from one document point to another. */
async function drawShape(
	page: Page,
	kind: string,
	from: { x: number; y: number },
	to: { x: number; y: number },
): Promise<void> {
	await armTool(page, kind)
	await drag(page, from, to)
}

test.describe('A drag with a shape tool draws the shape', () => {
	test('A drag draws the box between the press and the pointer', async ({ page }) => {
		await drawShape(page, 'shapeRect', { x: 300, y: 300 }, { x: 460, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	test('A drag up and to the left draws the same kind of box', async ({ page }) => {
		await drawShape(page, 'shapeOval', { x: 500, y: 400 }, { x: 380, y: 300 })
		const [oval] = await ofKind(page, 'shapeOval')
		expect(oval).toMatchObject({ x: 380, y: 300, w: 120, h: 100 })
	})

	test('The shape follows the pointer during the drag', async ({ page }) => {
		await armTool(page, 'shapeDiamond')
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 400, y: 380 })
		const [diamond] = await ofKind(page, 'shapeDiamond')
		expect(diamond).toMatchObject({ x: 300, y: 300, w: 100, h: 80 })
		await expect(part(page, diamond?.id ?? '', 'body')).toHaveCount(1)
		expect((await readHistory(page)).undo).toBe(0)
		await release(page)
	})

	test('A tiny drag gives the minimum size', async ({ page }) => {
		await drawShape(page, 'shapeTriangle', { x: 300, y: 300 }, { x: 306, y: 305 })
		const [triangle] = await ofKind(page, 'shapeTriangle')
		expect(triangle).toMatchObject({ x: 300, y: 300, w: 20, h: 20 })
	})

	test('A drag over a shape draws over it', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 150, 300, 452, 44)] })
		await drawShape(page, 'shapeRect', { x: 200, y: 320 }, { x: 320, y: 400 })
		const [rect] = await ofKind(page, 'shapeRect')
		expect(rect).toMatchObject({ x: 200, y: 320, w: 120, h: 80 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 300 })
		expect(await selectedIds(page)).toEqual([rect?.id])
	})

	test('The drawing is exact at another zoom', async ({ page }) => {
		await setCamera(page, { x: -100, y: -50, zoom: 2 })
		await armTool(page, 'shapeRect')
		const start = await toScreen(page, { x: 300, y: 250 })
		await page.mouse.move(start.x, start.y)
		await page.mouse.down()
		await page.mouse.move(start.x + 200, start.y + 100, { steps: 10 })
		await page.mouse.up()
		const [rect] = await ofKind(page, 'shapeRect')
		expect(rect?.w).toBeCloseTo(100, 6)
		expect(rect?.h).toBeCloseTo(50, 6)
		expect(rect?.x).toBeCloseTo(300, 6)
		expect(rect?.y).toBeCloseTo(250, 6)
	})

	test('The magnet puts both corners on the grid', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drawShape(page, 'shapeOval', { x: 303, y: 297 }, { x: 471, y: 389 })
		const [oval] = await ofKind(page, 'shapeOval')
		expect(oval).toMatchObject({ x: 300, y: 300, w: 180, h: 80 })
	})

	test('The drawn shape goes on top of the free stack', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'P', kind: 'postIt', x: 300, y: 300, w: 200, h: 200 } as Shape],
		})
		await drawShape(page, 'shapeRect', { x: 350, y: 350 }, { x: 550, y: 450 })
		const [rect] = await ofKind(page, 'shapeRect')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P', rect?.id])
		await click(page, { x: 900, y: 650 })
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual([rect?.id])
	})
})

test.describe('A drag with a shape tool draws the shape', () => {
	test('Escape cancels the drawing', async ({ page }) => {
		await armTool(page, 'shapeRect')
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 420, y: 380 })
		await pressEscape(page)
		await moveTo(page, { x: 460, y: 400 })
		await release(page)
		expect(await readShapes(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(0)
		expect(await pressedTools(page)).toEqual([])
	})

	test('Drawing a shape is one undo step', async ({ page }) => {
		await drawShape(page, 'shapeDiamond', { x: 300, y: 300 }, { x: 440, y: 400 })
		expect((await readHistory(page)).undo).toBe(1)
		const [drawn] = await ofKind(page, 'shapeDiamond')
		await undo(page)
		expect(await ofKind(page, 'shapeDiamond')).toEqual([])
		await redo(page)
		expect(await ofKind(page, 'shapeDiamond')).toEqual([drawn])
		expect((await readHistory(page)).undo).toBe(1)
	})
})

test.describe('A click with a shape tool places the shape at its default size', () => {
	test('A click with a shape tool is one undo step', async ({ page }) => {
		await armTool(page, 'shapeRect')
		expect((await readHistory(page)).undo).toBe(0)
		await click(page, { x: 500, y: 400 })
		const [rect] = await readShapes(page)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await redo(page)
		expect(await readShapes(page)).toEqual([rect])
	})
})

/** Draws with Shift held from the press to the release. */
async function shiftDraw(
	page: Page,
	kind: string,
	from: { x: number; y: number },
	to: { x: number; y: number },
): Promise<void> {
	await armTool(page, kind)
	await page.keyboard.down('Shift')
	await drag(page, from, to)
	await page.keyboard.up('Shift')
}

test.describe('Shift forces the canonical proportion while drawing', () => {
	test('Shift draws a circle', async ({ page }) => {
		await shiftDraw(page, 'shapeOval', { x: 300, y: 300 }, { x: 380, y: 420 })
		expect((await ofKind(page, 'shapeOval'))[0]).toMatchObject({ x: 300, y: 300, w: 120, h: 120 })
	})

	test('Shift draws a square', async ({ page }) => {
		await shiftDraw(page, 'shapeRect', { x: 300, y: 300 }, { x: 400, y: 360 })
		expect((await ofKind(page, 'shapeRect'))[0]).toMatchObject({ x: 300, y: 300, w: 100, h: 100 })
	})

	test('Shift draws a square diamond', async ({ page }) => {
		await shiftDraw(page, 'shapeDiamond', { x: 300, y: 300 }, { x: 400, y: 340 })
		expect((await ofKind(page, 'shapeDiamond'))[0]).toMatchObject({ w: 100, h: 100 })
	})

	test('Shift draws an equilateral triangle', async ({ page }) => {
		await shiftDraw(page, 'shapeTriangle', { x: 300, y: 300 }, { x: 420, y: 360 })
		const [t] = await ofKind(page, 'shapeTriangle')
		expect(t?.w).toBe(120)
		expect(t?.h).toBeCloseTo(103.92, 2)
	})

	test('Shift towards the top left keeps the press corner', async ({ page }) => {
		await shiftDraw(page, 'shapeRect', { x: 500, y: 500 }, { x: 440, y: 380 })
		const [r] = await ofKind(page, 'shapeRect')
		expect(r).toMatchObject({ w: 120, h: 120 })
		expect([(r?.x ?? 0) + (r?.w ?? 0), (r?.y ?? 0) + (r?.h ?? 0)]).toEqual([500, 500])
	})

	test('Shift pressed during the drag applies from then on', async ({ page }) => {
		await armTool(page, 'shapeOval')
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 460, y: 360 })
		expect((await ofKind(page, 'shapeOval'))[0]).toMatchObject({ w: 160, h: 60 })
		await page.keyboard.down('Shift')
		await moveTo(page, { x: 460, y: 361 }, 1)
		await moveTo(page, { x: 460, y: 360 }, 1)
		await release(page)
		await page.keyboard.up('Shift')
		expect((await ofKind(page, 'shapeOval'))[0]).toMatchObject({ x: 300, y: 300, w: 160, h: 160 })
	})
})

/** Seeds one free shape, selects it with a click at its centre and drags `from` by `by`, Shift held. */
async function shiftResize(
	page: Page,
	shape: Shape,
	from: { x: number; y: number },
	by: { x: number; y: number },
): Promise<Shape> {
	await seed(page, { shapes: [shape], settings: { nonOverlap: true, guides: false } })
	await click(page, { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 })
	expect(await selectedIds(page)).toEqual([shape.id])
	await page.keyboard.down('Shift')
	await drag(page, from, { x: from.x + by.x, y: from.y + by.y })
	await page.keyboard.up('Shift')
	return readShape(page, shape.id)
}

test.describe('Shift forces the canonical proportion on a corner while resizing', () => {
	test('Shift on a corner makes an oval a circle', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('O', 'shapeOval', 300, 300, 160, 100),
			{ x: 460, y: 400 },
			{ x: 40, y: 10 },
		)
		expect(s).toMatchObject({ x: 300, y: 300, w: 200, h: 200 })
	})

	test('Shift on a corner makes a rectangle a square', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('R', 'shapeRect', 300, 300, 160, 100),
			{ x: 460, y: 400 },
			{ x: -10, y: 30 },
		)
		expect(s).toMatchObject({ x: 300, y: 300, w: 150, h: 150 })
	})

	test('Shift on a corner makes a diamond a square box', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('D', 'shapeDiamond', 300, 300, 140, 100),
			{ x: 300, y: 300 },
			{ x: -20, y: 0 },
		)
		expect(s).toMatchObject({ w: 160, h: 160 })
		expect([s.x + s.w, s.y + s.h]).toEqual([440, 400])
	})

	test('Shift on a corner makes a triangle equilateral', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('T', 'shapeTriangle', 300, 300, 120, 60),
			{ x: 420, y: 360 },
			{ x: 80, y: 0 },
		)
		expect(s).toMatchObject({ x: 300, y: 300, w: 200 })
		expect(s.h).toBeCloseTo(173.21, 2)
	})

	test('Shift on an edge of a free shape changes one side', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('R', 'shapeRect', 300, 300, 160, 100),
			{ x: 380, y: 400 },
			{ x: 0, y: 50 },
		)
		expect(s).toMatchObject({ x: 300, y: 300, w: 160, h: 150 })
	})
})

test.describe('Shift forces the canonical proportion on a corner while resizing', () => {
	test('A resize with Shift is one undo step', async ({ page }) => {
		const s = await shiftResize(
			page,
			free('O', 'shapeOval', 300, 300, 160, 100),
			{ x: 460, y: 400 },
			{ x: 40, y: 10 },
		)
		expect(s).toMatchObject({ w: 200, h: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShape(page, 'O')).toMatchObject({ x: 300, y: 300, w: 160, h: 100 })
		await redo(page)
		expect(await readShape(page, 'O')).toMatchObject({ x: 300, y: 300, w: 200, h: 200 })
	})
})

test.describe('Every gesture on a free shape is one undo step', () => {
	test('Resizing a free shape is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 360, y: 380 })
		expect(await selectedIds(page)).toEqual(['T'])
		await drag(page, { x: 420, y: 352 }, { x: 480, y: 352 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, w: 180, h: 104 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, y: 300, w: 120, h: 104 })
		await redo(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, y: 300, w: 180, h: 104 })
	})
})

/** A double click at a document point. */
async function doubleClick(page: Page, at: { x: number; y: number }): Promise<void> {
	const p = await toScreen(page, at)
	await page.mouse.dblclick(p.x, p.y)
}

/** True when the drawn letters of a shape lie inside a document rectangle, within a unit. */
async function lettersInside(
	page: Page,
	id: string,
	box: { x: number; y: number; w: number; h: number },
): Promise<boolean> {
	const l = await lettersOf(page, id)
	if (!l) throw new Error(`no text is drawn for ${id}`)
	return (
		l.x >= box.x - 1 &&
		l.y >= box.y - 1 &&
		l.x + l.w <= box.x + box.w + 1 &&
		l.y + l.h <= box.y + box.h + 1
	)
}

test.describe('A free shape carries a label edited like a Crew label', () => {
	test('A double click opens the text of a free shape', async ({ page }) => {
		await armTool(page, 'shapeRect')
		await click(page, { x: 500, y: 400 })
		const [rect] = await readShapes(page)
		const id = rect?.id ?? ''
		await doubleClick(page, { x: 500, y: 400 })
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Decision')
		await click(page, { x: 1000, y: 650 })
		expect(await editingId(page)).toBeNull()
		const after = await readShape(page, id)
		expect(after.text).toContain('Decision')
		expect(after).toMatchObject({ w: 160, h: 100 })
		// Centred horizontally and vertically, in black.
		const gaps = await labelGaps(page, id)
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		expect(gaps.letters.x + gaps.letters.w / 2).toBeCloseTo(500, 0)
		expect(await textColorOf(page, id)).toBe('rgb(0, 0, 0)')
	})

	test('Enter opens the text of a selected free shape', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		expect(await selectedIds(page)).toEqual(['D'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('D')
		await page.keyboard.type('Go')
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'D')).text).toContain('Go')
	})

	test('The text toolbar offers the vertical alignment with middle pressed', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await doubleClick(page, { x: 360, y: 380 })
		expect(await editingId(page)).toBe('T')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(page.getByTestId('text-font')).toBeVisible()
		await expect(page.getByTestId('text-color')).toBeVisible()
		await expect(valignGroup(page)).toBeVisible()
		expect(await pressedValigns(page)).toEqual(['middle'])
	})

	test('The text of a diamond stays in its inscribed area', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...free('D', 'shapeDiamond', 300, 300, 140, 100), text: `::center:: ${words(12)}` },
			],
		})
		// The drawn letters are the letters inside the frame of the label, which cuts the rest: the
		// frame lies in the inscribed area, it clips, and the letters are inside it across.
		const frame = await labelFrame(page, 'D')
		expect(frame).toEqual({ x: 335, y: 325, w: 70, h: 50 })
		expect(await page.getByTestId('text-D').evaluate((el) => getComputedStyle(el).overflow)).toBe(
			'hidden',
		)
		const l = await lettersOf(page, 'D')
		expect(l?.x ?? 0).toBeGreaterThanOrEqual(335 - 1)
		expect((l?.x ?? 0) + (l?.w ?? 0)).toBeLessThanOrEqual(405 + 1)
		expect(l?.y ?? 0).toBeGreaterThanOrEqual(325 - 1)
	})

	test('The text of a triangle sits in its lower half', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...free('T', 'shapeTriangle', 300, 300, 120, 104), text: '::center:: Risk' }],
		})
		expect(await lettersInside(page, 'T', { x: 330, y: 352, w: 60, h: 52 })).toBe(true)
		const l = await lettersOf(page, 'T')
		expect((l?.x ?? 0) + (l?.w ?? 0) / 2).toBeCloseTo(360, 0)
	})

	test('A long text never grows the shape', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...free('O', 'shapeOval', 300, 300, 160, 100), text: words(200) }],
		})
		expect(await fontSizeOf(page, 'O')).toBe(8)
		// The text is cut at the edge of its box.
		expect(await page.getByTestId('text-O').evaluate((el) => getComputedStyle(el).overflow)).toBe(
			'hidden',
		)
		expect(await readShape(page, 'O')).toMatchObject({ x: 300, y: 300, w: 160, h: 100 })
	})

	test('The text box of a free shape can be moved', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...free('R', 'shapeRect', 300, 300, 160, 100), text: '::center:: Decision' }],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 310, y: 310 })
		expect(await selectedIds(page)).toEqual(['R'])
		await click(page, await textPoint(page, 'R'))
		const before = (await textBoxOf(page)).document
		if (!before) throw new Error('the text box is not selected')
		const at = await textPoint(page, 'R')
		await drag(page, at, { x: at.x, y: at.y - 30 })
		const after = (await textBoxOf(page)).document
		expect(after?.y).toBeCloseTo(before.y - 30, 0)
		expect(await readShape(page, 'R')).toMatchObject({ x: 300, y: 300, w: 160, h: 100 })
		expect((await readShape(page, 'R')).textBox).toBeDefined()
	})
})

test.describe('Every gesture on a free shape is one undo step', () => {
	test('Editing the text of a free shape is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await click(page, { x: 1000, y: 650 })
		expect((await readShape(page, 'R')).text).toContain('Plan')
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readShape(page, 'R')).text ?? '').not.toContain('Plan')
		await redo(page)
		expect((await readShape(page, 'R')).text).toContain('Plan')
		expect(await readShapes(page)).toHaveLength(1)
	})

	test('Moving the text box of a free shape is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...free('O', 'shapeOval', 300, 300, 160, 100), text: '::center:: Plan' }],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 310, y: 350 })
		await click(page, await textPoint(page, 'O'))
		const at = await textPoint(page, 'O')
		await drag(page, at, { x: at.x, y: at.y - 30 })
		const moved = (await readShape(page, 'O')).textBox
		expect(moved).toBeDefined()
		await undo(page)
		expect((await readShape(page, 'O')).textBox).toBeUndefined()
		await redo(page)
		expect((await readShape(page, 'O')).textBox).toEqual(moved)
	})

	test('Deleting a free shape is one undo step', async ({ page }) => {
		const diamond = {
			...free('D', 'shapeDiamond', 330, 320, 140, 100),
			text: '::center:: Go',
			parent: 'C',
		}
		await seed(page, { shapes: [bar('C', undefined, 300, 350, 452, 44), diamond] })
		const before = await readShape(page, 'D')
		await click(page, { x: 400, y: 330 })
		expect(await selectedIds(page)).toEqual(['D'])
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
		await undo(page)
		expect(await readShape(page, 'D')).toEqual(before)
	})
})

/** The ids of the shapes in paint order. */
async function paintOrder(page: Page): Promise<string[]> {
	return (await readShapes(page)).map((s) => s.id)
}

test.describe('A free shape is a free element contained like an image', () => {
	test('A free shape stays above a Crew created later', async ({ page }) => {
		await drawShape(page, 'shapeRect', { x: 400, y: 300 }, { x: 560, y: 400 })
		const [rect] = await ofKind(page, 'shapeRect')
		await armTool(page, 'crewBar')
		await click(page, { x: 480, y: 350 })
		const [crew] = await ofKind(page, 'crewBar')
		const order = await paintOrder(page)
		expect(order.indexOf(crew?.id ?? '')).toBeLessThan(order.indexOf(rect?.id ?? ''))
		await pressEscape(page)
		await click(page, { x: 1000, y: 650 })
		await click(page, { x: 480, y: 350 })
		expect(await selectedIds(page)).toEqual([rect?.id])
	})

	test('Send to back keeps a free shape above the unFIX elements', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 250, 280, 452, 44),
				{ id: 'P', kind: 'postIt', x: 300, y: 250, w: 200, h: 200 } as Shape,
				free('R', 'shapeRect', 350, 300, 160, 100),
			],
		})
		await click(page, { x: 430, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		await page.keyboard.press('[')
		expect(await paintOrder(page)).toEqual(['C', 'R', 'P'])
	})

	test('A free shape drawn on a Crew travels with its Base', async ({ page }) => {
		const a = base('A', 100, 100, 416, 400)
		await seed(page, {
			shapes: [a, bar('C', 'A', 130, 250, 352, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await drawShape(page, 'shapeOval', { x: 260, y: 252 }, { x: 340, y: 292 })
		const [oval] = await ofKind(page, 'shapeOval')
		expect(oval?.parent).toBe('C')
		await click(page, { x: 1000, y: 650 })
		await dragShapeBy(page, 'A', { x: 100, y: 0 }, outlineOf(a))
		expect((await readShape(page, 'A')).x).toBe(200)
		expect((await readShape(page, oval?.id ?? '')).x).toBe((oval?.x ?? 0) + 100)
	})

	test('A free shape dropped on a Turf belongs to it', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'F', kind: 'turfTeamOfTeams', x: 500, y: 100, w: 393, h: 112 } as Shape,
				free('T', 'shapeTriangle', 100, 400, 120, 104),
			],
			settings: { nonOverlap: true, guides: false },
		})
		expect((await readShape(page, 'T')).parent).toBeUndefined()
		await drag(page, { x: 160, y: 470 }, { x: 696, y: 176 })
		expect((await readShape(page, 'T')).parent).toBe('F')
	})

	test('A free shape contains nothing', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 300, 300, 400, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 400 })
		await pressEscape(page)
		await armTool(page, 'starMaintenance')
		await click(page, { x: 600, y: 400 })
		const [note] = await ofKind(page, 'postIt')
		const [star] = await ofKind(page, 'starMaintenance')
		expect(star?.parent).not.toBe('R')
		expect(note?.parent).not.toBe('R')
		await click(page, { x: 1000, y: 650 })
		await dragShapeBy(page, 'R', { x: 60, y: 40 }, { x: 650, y: 550 })
		expect((await readShape(page, 'R')).x).toBe(360)
		expect(await readShape(page, note?.id ?? '')).toMatchObject({ x: note?.x, y: note?.y })
		expect(await readShape(page, star?.id ?? '')).toMatchObject({ x: star?.x, y: star?.y })
	})

	test('A free shape is scaled with its Base', async ({ page }) => {
		const a = base('A', 100, 100, 416, 400)
		await seed(page, {
			shapes: [a, { ...free('R', 'shapeRect', 200, 200, 160, 100), parent: 'A' }],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, outlineOf(a))
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 516, y: 300 }, { x: 932, y: 300 })
		expect((await readShape(page, 'A')).w).toBe(832)
		const r = await readShape(page, 'R')
		expect(r).toMatchObject({ w: 320, h: 100, y: 200 })
		// Its centre has followed the scaling: 180 from the left of the Base before, 360 after.
		expect(r.x + r.w / 2).toBe(100 + 180 * 2)
	})
})

test.describe('A free shape is copied, pasted, duplicated, saved and opened whole', () => {
	test('A duplicate keeps the text, the angle and the style', async ({ page }) => {
		const t = (30 * Math.PI) / 180
		const x = 500 - (80 * Math.cos(t) - 50 * Math.sin(t))
		const y = 300 - (80 * Math.sin(t) + 50 * Math.cos(t))
		await seed(page, {
			shapes: [
				{
					...free('R', 'shapeRect', x, y, 160, 100),
					angle: 30,
					text: '::center:: Plan',
					stroke: '#bf3a39',
				},
			],
		})
		await click(page, { x: 500, y: 330 })
		expect(await selectedIds(page)).toEqual(['R'])
		await duplicateShortcut(page)
		const copies = (await ofKind(page, 'shapeRect')).filter((s) => s.id !== 'R')
		expect(copies).toHaveLength(1)
		expect(copies[0]).toMatchObject({ w: 160, h: 100, angle: 30, stroke: '#bf3a39' })
		expect(copies[0]?.text).toContain('Plan')
	})

	test('Copy and paste keep the kind and the text', async ({ page }) => {
		await watchClipboard(page)
		await seed(page, {
			shapes: [{ ...free('T', 'shapeTriangle', 300, 300, 120, 104), text: '::center:: Risk' }],
		})
		await click(page, { x: 360, y: 320 })
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		await pasteShortcut(page)
		const triangles = await ofKind(page, 'shapeTriangle')
		expect(triangles).toHaveLength(2)
		expect(new Set(triangles.map((s) => s.id)).size).toBe(2)
		for (const t of triangles) expect(t.text).toContain('Risk')
	})

	test('The four free shapes survive a save and an open', async ({ page }) => {
		const shapes = [
			{ ...free('O', 'shapeOval', 100, 100, 160, 100), text: '::center:: A' },
			{ ...free('R', 'shapeRect', 400, 100, 160, 100), angle: 45 },
			{
				...free('D', 'shapeDiamond', 100, 400, 140, 100),
				text: '::center:: Go',
				verticalAlign: 'bottom',
			},
			{
				...free('T', 'shapeTriangle', 400, 400, 120, 104),
				text: '::center:: Risk',
				textBox: { x: 0.1, y: 0.2, w: 0.5, h: 0.3 },
			},
		] as Shape[]
		await seed(page, { shapes })
		const before = await readShapes(page)
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		expect(await readShapes(opened)).toEqual(before)
		for (const s of shapes) await expect(part(opened, s.id, 'body')).toHaveCount(1)
	})

	test('Copy and paste keep the style', async ({ page }) => {
		await watchClipboard(page)
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		for (const [trigger, entry] of [
			['shape-stroke', 'color-bf3a39'],
			['shape-fill', 'color-d9f2d3'],
			['shape-thickness', 'thickness-thick'],
			['shape-dash', 'dash-dotted'],
		]) {
			await page.getByTestId(trigger ?? '').click()
			await page.getByTestId(entry ?? '').click()
		}
		await copyShortcut(page)
		await pasteShortcut(page)
		const ovals = await ofKind(page, 'shapeOval')
		expect(ovals).toHaveLength(2)
		const [first, second] = ovals
		expect(second?.id).not.toBe(first?.id)
		const style = { stroke: '#bf3a39', fill: '#d9f2d3', strokeWidth: 5, dash: 'dotted' }
		for (const oval of ovals) {
			expect(oval).toMatchObject(style)
			const body = part(page, oval.id, 'body')
			await expect(body).toHaveAttribute('stroke', '#bf3a39')
			await expect(body).toHaveAttribute('fill', '#d9f2d3')
			await expect(body).toHaveAttribute('stroke-width', '5')
			await expect(body).toHaveAttribute('stroke-dasharray', '5 20')
		}
	})

	test('Duplicate keeps no fill and the radius', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-no-fill').click()
		await page.getByTestId('shape-radius').fill('20')
		expect(await readShape(page, 'R')).toMatchObject({ noFill: true, radius: 20 })
		await duplicateShortcut(page)
		const copies = (await ofKind(page, 'shapeRect')).filter((s) => s.id !== 'R')
		expect(copies).toHaveLength(1)
		expect(copies[0]).toMatchObject({ noFill: true, radius: 20 })
		const body = part(page, copies[0]?.id ?? '', 'body')
		await expect(body).toHaveAttribute('fill', 'none')
		await expect(body).toHaveAttribute('rx', '20')
	})

	test('The style chosen in the bar survives a save and an open', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('color-6c3faf').click()
		await page.getByTestId('shape-no-fill').click()
		await page.getByTestId('shape-thickness').click()
		await page.getByTestId('thickness-thin').click()
		await page.getByTestId('shape-dash').click()
		await page.getByTestId('dash-dashed').click()
		await page.getByTestId('shape-radius').fill('0')
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		const body = part(opened, 'R', 'body')
		await expect(body).toHaveAttribute('stroke', '#6c3faf')
		await expect(body).toHaveAttribute('stroke-width', '1.5')
		await expect(body).toHaveAttribute('stroke-dasharray', '15 9')
		await expect(body).toHaveAttribute('fill', 'none')
		await expect(body).not.toHaveAttribute('rx', /./)
		// Its bar shows the choices: the outline of the transparent rectangle selects it.
		await click(opened, { x: 301, y: 325 })
		expect(await selectedIds(opened)).toEqual(['R'])
		await expect(opened.getByTestId('shape-stroke')).toHaveAttribute('data-color', '#6c3faf')
		await expect(opened.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'true')
		await expect(opened.getByTestId('shape-radius')).toHaveValue('0')
		await opened.getByTestId('shape-thickness').click()
		await expect(opened.getByTestId('thickness-thin')).toHaveAttribute('aria-pressed', 'true')
		await opened.keyboard.press('Escape')
		await opened.getByTestId('shape-dash').click()
		await expect(opened.getByTestId('dash-dashed')).toHaveAttribute('aria-pressed', 'true')
	})
})

test.describe('The label of a free shape takes an imposed text size', () => {
	test('A free shape label overflows its figure and is not clipped', async ({ page }) => {
		const d = { id: 'D', kind: 'shapeDiamond', x: 300, y: 300, w: 140, h: 100 }
		await seed(page, { shapes: [{ ...d, text: words(12), fontSize: 30 }] })
		expect(await fontSizeOf(page, 'D')).toBe(30)
		expect(await textClipped(page, 'D')).toBe(false)
		const box = await screenBoxOf(page, d)
		const letters = await letterBox(page, 'D')
		if (!letters) throw new Error('no letters')
		expect(letters.y + letters.h).toBeGreaterThan(box.y + box.h)
		const diamond = await readShape(page, 'D')
		expect([diamond.w, diamond.h]).toEqual([140, 100])
	})
})

test.describe('The label of a free shape takes an imposed text size', () => {
	test('A free shape label is drawn at its imposed size', async ({ page }) => {
		await seed(page, { shapes: [{ ...rect('R', 300, 300), text: 'Go' }] })
		const at = await toScreen(page, { x: 380, y: 350 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('R')
		const input = page.getByTestId('text-toolbar').getByTestId('text-size-input')
		await input.fill('40')
		await input.press('Enter')
		await expect.poll(async () => (await readShape(page, 'R')).fontSize).toBe(40)
		await page.getByTestId('text-editor-input').focus()
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await fontSizeOf(page, 'R')).toBe(40)
	})
})
