import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	attachmentOf,
	avatar,
	BASES_ONLY,
	bar,
	base,
	brushRectBox,
	click,
	connector,
	connectorIds,
	copyShortcut,
	cutShortcut,
	drag,
	dragRect,
	drawFrom,
	drawLasso,
	drawnBrush,
	duplicateShortcut,
	editingId,
	editorSelection,
	frame,
	freeText,
	keyCanceled,
	leftOf,
	moveTo,
	openEditor,
	outlineDistance,
	outlineOf,
	type Pt,
	pasteShortcut,
	postIt,
	presentShortcut,
	press,
	pressBehaviorSwitch,
	pressEscape,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	rotateTo,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	toScreen,
	turf,
	turnedCenterOf,
	undo,
	WORLD,
	watchClipboard,
	wheel,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

/**
 * WORLD with the alignment guides off: the two tests below are about the drag threshold and about
 * selecting an unselected shape, not about the alignment lines (`alignment-guides`, design D8).
 */
const WORLD_WITHOUT_GUIDES: Document = {
	...WORLD,
	settings: { nonOverlap: true, guides: false },
}

/** WORLD and two free Crew bars, `f1` and `f2`, far to the right of the Bases. */
const WITH_BARS: Document = {
	...WORLD,
	shapes: [
		...WORLD.shapes,
		bar('f1', undefined, 700, 500, 100, 40),
		bar('f2', undefined, 900, 500, 100, 40),
	],
}

/** A loop that encloses `f1` and not `f2`. */
const AROUND_F1 = [
	{ x: 680, y: 480 },
	{ x: 680, y: 560 },
	{ x: 820, y: 560 },
	{ x: 820, y: 480 },
]

/** A Crew bar `C` at (300, 300, 300, 44) holding the two avatars `V1` and `V2`. */
const BAR_WITH_AVATARS: Document = {
	shapes: [
		bar('C', undefined, 300, 300, 300, 44),
		avatar('V1', 400, 302, { parent: 'C' }),
		avatar('V2', 500, 302, { parent: 'C' }),
	],
}

/** The shapes the document gained since `before`, in paint order. */
async function addedSince(page: Page, before: Shape[]): Promise<Shape[]> {
	const known = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !known.has(s.id))
}

/**
 * True when the "+" of an additive region is drawn within 30 pixels of the pointer at a document
 * point (brief #67, the marker of an additive rectangle or lasso).
 */
async function plusNear(page: Page, at: { x: number; y: number }): Promise<boolean> {
	const marker = page.getByTestId('brush-add')
	if ((await marker.count()) === 0) return false
	const box = await marker.boundingBox()
	if (!box) return false
	const p = await toScreen(page, at)
	const dx = Math.max(box.x - p.x, 0, p.x - (box.x + box.width))
	const dy = Math.max(box.y - p.y, 0, p.y - (box.y + box.height))
	return Math.hypot(dx, dy) <= 30
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, WORLD)
})

test.describe('Selecting shapes with a click', () => {
	test('Click on a Base outline selects it', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(page.getByTestId('selection-A')).toBeVisible()
	})

	test('Click inside an empty Base selects the Base', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, { x: 200, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(page.getByTestId('selection-A')).toBeVisible()
	})

	test('Shift-click inside a Base removes it from the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, B_OUTLINE, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		// Away from the outline and from the members of A.
		await click(page, { x: 200, y: 150 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['B'])
	})

	test('A point of the box outside the ellipse is not inside the Base', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		// A point of the box of A outside its ellipse, more than 3 screen pixels from the outline
		// and clear of the handles of the selected Base.
		await click(page, { x: 115, y: 140 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('The inside of a Base in front of another shape selects the Base', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 50, 50, 400, 400), ...WORLD.shapes],
			settings: { nonOverlap: true },
		})
		// Inside the ellipse of A, over the Turf that lies behind it.
		await click(page, { x: 200, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A shape behind a Base is hit outside it', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 50, 50, 400, 400), ...WORLD.shapes],
			settings: { nonOverlap: true },
		})
		// A point of the Turf outside the ellipse of A.
		await click(page, { x: 60, y: 60 })
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('Click on a member selects the member', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['m1'])
	})

	test('Overhanging part of a member is hit', async ({ page }) => {
		await click(page, { x: 80, y: 245 })
		expect(await selectedIds(page)).toEqual(['o1'])
	})

	test('Click on empty canvas clears the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, { x: 800, y: 650 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('Shift-click extends the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, B_OUTLINE, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
	})

	test('Shift-click removes from the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, B_OUTLINE, { shift: true })
		await click(page, A_OUTLINE, { shift: true })
		expect(await selectedIds(page)).toEqual(['B'])
	})

	// The order of the selection is the order of the clicks: it is the reference of the
	// composition palette (`selection-composition`).
	test('Shift-click appends the shape at the end of the selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 200, 100, 100, 40),
				bar('B', undefined, 400, 100, 100, 40),
				bar('C', undefined, 600, 100, 100, 40),
			],
		})
		await click(page, { x: 250, y: 120 })
		await click(page, { x: 450, y: 120 }, { shift: true })
		await click(page, { x: 650, y: 120 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])
	})

	test('Removing a shape keeps the order of the others', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 200, 100, 100, 40),
				bar('B', undefined, 400, 100, 100, 40),
				bar('C', undefined, 600, 100, 100, 40),
			],
		})
		await click(page, { x: 250, y: 120 })
		await click(page, { x: 450, y: 120 }, { shift: true })
		await click(page, { x: 650, y: 120 }, { shift: true })
		await click(page, { x: 450, y: 120 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'C'])
	})

	test('A click on the corner area of a turned Post-it hits it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		await rotateTo(page, 'P', 45)
		// A point of the turned box that lies outside the box of the Post-it upright: the turned
		// square is a diamond, so its bottom point is below the box.
		const s = await readShape(page, 'P')
		const centre = await turnedCenterOf(page, 'P')
		const at = { x: centre.x, y: centre.y + 90 }
		expect(at.y).toBeGreaterThan(s.y + s.h)
		await click(page, { x: 20, y: 650 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, at)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A click on the empty corner of the bounding box takes nothing', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		await rotateTo(page, 'P', 45)
		// The top left corner of the bounding box of the turned outline is empty.
		await click(page, { x: 70, y: 70 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click without Shift starts a new selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 200, 100, 100, 40),
				bar('B', undefined, 400, 100, 100, 40),
				bar('C', undefined, 600, 100, 100, 40),
				bar('D', undefined, 800, 100, 100, 40),
			],
		})
		await click(page, { x: 250, y: 120 })
		await click(page, { x: 450, y: 120 }, { shift: true })
		await click(page, { x: 650, y: 120 }, { shift: true })
		await click(page, { x: 850, y: 120 })
		expect(await selectedIds(page)).toEqual(['D'])
	})

	test('A Shift drag does not toggle the pressed shape', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 200, 100, 100, 40), bar('B', undefined, 400, 100, 100, 40)],
		})
		await click(page, { x: 250, y: 120 })
		await click(page, { x: 450, y: 120 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		const before = await readShapes(page)
		// Shift on one of the two selected bars, then a drag over no other shape.
		await dragRect(
			page,
			{ x: 250, y: 120 },
			{ x: 250, y: 300 },
			{ hold: ['Shift'], release: false },
		)
		expect(await drawnBrush(page)).toBe('rectangle')
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		await release(page)
		await page.keyboard.up('Shift')
		expect(await readShapes(page)).toEqual(before)
	})
})

test.describe('Pointing before dragging', () => {
	test('Small movement is a click', async ({ page }) => {
		const at = await toScreen(page, A_OUTLINE)
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Movement past the threshold starts a drag', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 140, y: 200 })
		const a = await readShape(page, 'A')
		expect(a.x).toBeCloseTo(140, 6)
		expect(a.y).toBeCloseTo(100, 6)
	})

	test('Threshold does not depend on zoom', async ({ page }) => {
		await seed(page, WORLD_WITHOUT_GUIDES)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		expect((await readCamera(page)).zoom).toBe(2)
		// The outline point is away from the handles the Base offers once the first press selects
		// it, so both presses move it instead of resizing it.
		const at = await toScreen(page, outlineOf(await readShape(page, 'A')))
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		await page.mouse.up()
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		// 5 screen pixels are 2.5 document units, below a threshold counted in document units.
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 5, at.y)
		await page.mouse.up()
		expect((await readShape(page, 'A')).x).toBeCloseTo(102.5, 6)
	})

	test('Press on an unselected shape selects it then drags it', async ({ page }) => {
		await seed(page, WORLD_WITHOUT_GUIDES)
		await click(page, A_OUTLINE)
		await drag(page, B_OUTLINE, { x: 500, y: 250 })
		expect(await selectedIds(page)).toEqual(['B'])
		expect((await readShape(page, 'B')).y).toBeCloseTo(150, 6)
		expect((await readShape(page, 'A')).y).toBe(100)
	})
})

test.describe('Moving a Base with its members', () => {
	test('Members follow their Base', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 170 })
		const [a, m1, o1] = await Promise.all(['A', 'm1', 'o1'].map((id) => readShape(page, id)))
		expect([a?.x, a?.y]).toEqual([130, 70])
		expect([m1?.x, m1?.y]).toEqual([180, 150])
		expect([o1?.x, o1?.y]).toEqual([90, 200])
	})

	test('A drag from inside a Base moves it with its members', async ({ page }) => {
		// A point inside the ellipse of A covered by no member.
		await drag(page, { x: 200, y: 150 }, { x: 240, y: 150 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(140, 6)
		expect((await readShape(page, 'm1')).x).toBeCloseTo(190, 6)
		expect((await readShape(page, 'o1')).x).toBeCloseTo(100, 6)
	})

	test('A member moves alone', async ({ page }) => {
		await drag(page, { x: 200, y: 200 }, { x: 230, y: 210 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 180, y: 190 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'o1')).toMatchObject({ x: 60, y: 230 })
	})

	test('A Base moves its whole tree', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ ...turf('T', 130, 140, 300, 120), parent: 'A' },
				bar('C', 'T', 180, 170, 200, 40),
				{ id: 'V', kind: 'avatar', parent: 'C', x: 260, y: 160, w: 20, h: 20 },
			],
			settings: { nonOverlap: false },
		})
		// The left of the outline of the Base, away from the Turf.
		await drag(page, { x: 100, y: 300 }, { x: 160, y: 330 })
		for (const [id, x, y] of [
			['A', 160, 130],
			['T', 190, 170],
			['C', 240, 200],
			['V', 320, 190],
		] as const) {
			expect(await readShape(page, id)).toMatchObject({ x, y })
		}
	})

	test('A Turf moves its Crews and their avatars but not its Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 500, 400),
				{ ...turf('T', 130, 140, 300, 120), parent: 'A' },
				bar('C', 'T', 180, 170, 200, 40),
				{ id: 'V', kind: 'avatar', parent: 'C', x: 260, y: 160, w: 20, h: 20 },
			],
			settings: { nonOverlap: false },
		})
		// The right end of the Turf, away from the Crew bar.
		await drag(page, { x: 420, y: 150 }, { x: 480, y: 180 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 190, y: 170 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 240, y: 200 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 320, y: 190 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('A shape selected with its ancestor moves once', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), bar('C', 'A', 150, 200, 300, 40)],
			settings: { nonOverlap: false },
		})
		await click(page, { x: 100, y: 300 })
		await click(page, { x: 300, y: 220 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'C'])
		await drag(page, { x: 100, y: 300 }, { x: 140, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 140, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 190, y: 200 })
	})

	test('A selection moves as a whole', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, C_OUTLINE, { shift: true })
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(130, 6)
		expect((await readShape(page, 'C')).x).toBeCloseTo(130, 6)
		expect((await readShape(page, 'm1')).x).toBeCloseTo(180, 6)
		expect((await readShape(page, 'o1')).x).toBeCloseTo(90, 6)
	})

	const onGrid = (value: number) => Math.abs(value - Math.round(value / 20) * 20) < 1e-6

	test('The magnet lands a moved shape on the grid', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 150, y: 120 }, { x: 163, y: 127 })
		const f = await readShape(page, 'f')
		expect(f).toMatchObject({ x: 120, y: 100 })
		expect(onGrid(f.x) && onGrid(f.y)).toBe(true)
	})

	test('The magnet uses the top-left of a Base and its members', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 107, 107, 200, 200),
				// It overhangs the top left of the Base: the box of the two is what snaps.
				bar('o', 'A', 67, 97, 100, 40),
			],
		})
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 207, y: 207 }, { x: 220, y: 214 })
		const [a, o] = await Promise.all([readShape(page, 'A'), readShape(page, 'o')])
		expect(onGrid(Math.min(a.x, o.x)) && onGrid(Math.min(a.y, o.y))).toBe(true)
		expect(a.x - 107).toBeCloseTo(o.x - 67, 6)
		expect(a.y - 107).toBeCloseTo(o.y - 97, 6)
		expect(onGrid(a.y)).toBe(false)
	})

	test('A selection snaps as one block', async ({ page }) => {
		await seed(page, {
			shapes: [bar('a', undefined, 303, 303, 100, 40), bar('b', undefined, 403, 403, 100, 40)],
		})
		await click(page, { x: 353, y: 323 })
		await click(page, { x: 453, y: 423 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['a', 'b'])
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 353, y: 323 }, { x: 366, y: 330 })
		expect(await readShape(page, 'a')).toMatchObject({ x: 320, y: 320 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 420, y: 420 })
	})

	test('A group snaps as one block', async ({ page }) => {
		const grouped: Document = {
			shapes: [
				{ ...bar('a', undefined, 303, 303, 100, 40), group: 'g' },
				{ ...bar('b', undefined, 403, 403, 100, 40), group: 'g' },
			],
			groups: [{ id: 'g' }],
		}
		await seed(page, grouped)
		await click(page, { x: 353, y: 323 })
		expect(await selectedIds(page)).toEqual(['a', 'b'])
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 353, y: 323 }, { x: 366, y: 330 })
		expect(await readShape(page, 'a')).toMatchObject({ x: 320, y: 320 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 420, y: 420 })
	})
})

test.describe('Canceling a gesture', () => {
	test('Escape restores positions', async ({ page }) => {
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 200, y: 260 })
		expect((await readShape(page, 'A')).x).not.toBe(100)
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180 })
	})

	test('Pointer moves after Escape do nothing', async ({ page }) => {
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 200, y: 260 })
		await pressEscape(page)
		await moveTo(page, { x: 300, y: 300 })
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Escape cancels a rectangle', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await press(page, { x: 680, y: 480 })
		await moveTo(page, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
		await pressEscape(page)
		await release(page)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('Escape cancels a lasso', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await drawLasso(page, AROUND_F1, { release: false })
		expect(await selectedIds(page)).toEqual(['f1'])
		await pressEscape(page)
		await release(page)
		await page.keyboard.up('Control')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('Pointer moves after Escape do not select', async ({ page }) => {
		await seed(page, WITH_BARS)
		await press(page, { x: 680, y: 480 })
		await moveTo(page, { x: 700, y: 500 })
		await pressEscape(page)
		await moveTo(page, { x: 820, y: 560 })
		await release(page)
		expect(await selectedIds(page)).toEqual([])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('Escape cancels a Shift rectangle started on a shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				bar('C', undefined, 400, 100, 100, 40),
				turf('T', 400, 200, 200, 100),
			],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		await page.keyboard.down('Shift')
		await press(page, { x: 450, y: 120 })
		await moveTo(page, { x: 620, y: 320 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await pressEscape(page)
		await release(page)
		await page.keyboard.up('Shift')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('Escape cancels a duplicate drag', async ({ page }) => {
		await seed(page, BAR_WITH_AVATARS)
		const before = await readShapes(page)
		await page.keyboard.down('Alt')
		await press(page, { x: 320, y: 320 })
		await moveTo(page, { x: 520, y: 320 })
		expect((await readShapes(page)).length).toBe(before.length + 3)
		await pressEscape(page)
		await release(page)
		await page.keyboard.up('Alt')
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([])
	})
})

test.describe('Selecting with a rectangle', () => {
	test('A drag from the background draws a rectangle', async ({ page }) => {
		const from = { x: 700, y: 400 }
		await press(page, from)
		await moveTo(page, { x: 800, y: 460 })
		expect(await drawnBrush(page)).toBe('rectangle')
		const box = await brushRectBox(page)
		const at = await toScreen(page, from)
		// Within the stroke: an engine may or may not count it in the box of a shape.
		expect(Math.abs((box?.x ?? 0) - at.x)).toBeLessThan(2)
		expect(Math.abs((box?.y ?? 0) - at.y)).toBeLessThan(2)
		expect(Math.abs((box?.width ?? 0) - 100)).toBeLessThan(3)
		expect(Math.abs((box?.height ?? 0) - 60)).toBeLessThan(3)
		await release(page)
	})

	test('The rectangle selects the shapes it crosses', async ({ page }) => {
		await seed(page, {
			...BASES_ONLY,
			shapes: [...BASES_ONLY.shapes, turf('T', 100, 650, 300, 100)],
		})
		// From the background above both Bases, across their outlines only (below the toolbar of
		// the page, which overlays the top left of the board).
		await dragRect(page, { x: 150, y: 80 }, { x: 550, y: 205 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
	})

	test('A rectangle that wraps a shape selects it', async ({ page }) => {
		await seed(page, {
			...BASES_ONLY,
			shapes: [...BASES_ONLY.shapes, bar('f1', undefined, 350, 150, 100, 40)],
		})
		// Drawn from the bottom right: the page control (change `pages-ui`) covers the top left of
		// the board, where the press would land; the rectangle is the same.
		await dragRect(page, { x: 480, y: 320 }, { x: 80, y: 80 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'f1'])
	})

	test('A press inside a Base starts no rectangle', async ({ page }) => {
		// A point inside the ellipse of A covered by no member.
		await press(page, { x: 200, y: 150 })
		await moveTo(page, { x: 300, y: 250 })
		expect(await drawnBrush(page)).toBeNull()
		await release(page)
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await readShape(page, 'A')).x).toBeCloseTo(200, 6)
	})

	test('A rectangle inside a Base selects its members and not the Base', async ({ page }) => {
		// The rectangle from inside a Base is the Shift one: it starts on the Base and adds its
		// members (brief #67; it was Alt with the removed Alt rectangle).
		await dragRect(page, { x: 140, y: 130 }, { x: 260, y: 245 }, { hold: ['Shift'] })
		expect((await selectedIds(page)).sort()).toEqual(['m1', 'o1'])
	})

	test('A rectangle that touches only the inside of a Base does not select it', async ({
		page,
	}) => {
		// The press is outside the ellipse of A but in a corner of its box; the rectangle stays in
		// that gap, so it touches no part of the outline (A is an ellipse, not its box).
		await press(page, { x: 105, y: 105 })
		await moveTo(page, { x: 120, y: 120 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await release(page)
		expect(await selectedIds(page)).toEqual([])
	})

	test('A rectangle reaches the overhanging part of a member', async ({ page }) => {
		await dragRect(page, { x: 50, y: 270 }, { x: 80, y: 245 })
		expect(await selectedIds(page)).toEqual(['o1'])
	})

	test('The selection is live', async ({ page }) => {
		await seed(page, WITH_BARS)
		await press(page, { x: 680, y: 480 })
		await moveTo(page, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
		await release(page)
	})

	test('A shape leaves the selection when the rectangle retreats', async ({ page }) => {
		await seed(page, WITH_BARS)
		await press(page, { x: 680, y: 480 })
		await moveTo(page, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
		await moveTo(page, { x: 690, y: 490 })
		expect(await selectedIds(page)).toEqual([])
		await release(page)
	})

	test('The selection stays after the release', async ({ page }) => {
		await seed(page, WITH_BARS)
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('A rectangle replaces the selection', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
	})

	test('Shift keeps the previous selection', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 }, { hold: ['Shift'] })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'f1'])
	})

	test('Shift-drag from a shape draws a rectangle and adds', async ({ page }) => {
		const onShape: Document = {
			shapes: [
				base('A', 100, 100, 200, 200),
				bar('C', undefined, 400, 100, 100, 40),
				turf('T', 400, 200, 200, 100),
			],
			settings: { nonOverlap: true },
		}
		await seed(page, onShape)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		// The press lands on the bar C: a rectangle starts there and adds what it reaches.
		await dragRect(
			page,
			{ x: 450, y: 120 },
			{ x: 620, y: 320 },
			{ hold: ['Shift'], release: false },
		)
		expect(await drawnBrush(page)).toBe('rectangle')
		expect((await selectedIds(page)).sort()).toEqual(['A', 'C', 'T'])
		await release(page)
	})

	test('Shift-drag inside a Base draws a rectangle and adds', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				base('B', 500, 100, 200, 200),
				bar('m', 'B', 550, 180, 100, 40),
			],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		// Inside B, covered by no member: the rectangle is drawn and B is not selected by its inside.
		await dragRect(page, { x: 560, y: 150 }, { x: 650, y: 220 }, { hold: ['Shift'] })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'm'])
	})

	test('The pressed shape is selected only if the region reaches it', async ({ page }) => {
		// The press lands 2 screen pixels to the left of the bar, inside the hit margin, so it
		// presses the bar; the rectangle grows away from it and touches no shape.
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 100, 40)] })
		await dragRect(page, { x: 298, y: 320 }, { x: 200, y: 200 }, { hold: ['Shift'] })
		expect(await selectedIds(page)).toEqual([])
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('The pressed shape is selected when the region reaches it', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 100, 40)] })
		await dragRect(page, { x: 298, y: 320 }, { x: 420, y: 360 }, { hold: ['Shift'] })
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('A press with Alt on the background draws a rectangle', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 }, { hold: ['Alt'] })
		expect(await selectedIds(page)).toEqual(['f1'])
		expect((await readShapes(page)).length).toBe(WITH_BARS.shapes.length)
	})

	test('A rectangle over nothing clears the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		// Empty board left of and above the zoom cluster, which now holds the corner.
		await dragRect(page, { x: 900, y: 600 }, { x: 1000, y: 660 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A small movement is a click', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const at = await toScreen(page, { x: 800, y: 650 })
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual([])
	})

	test('The rectangle follows the pointer at any zoom', async ({ page }) => {
		await seed(page, WITH_BARS)
		await setCamera(page, { x: 600, y: 400, zoom: 2 })
		// On the screen the rectangle covers f1 and stops short of f2.
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
	})

	test('Selecting with a rectangle moves nothing', async ({ page }) => {
		const before = await readShapes(page)
		await dragRect(page, { x: 310, y: 310 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'm1', 'o1'])
		expect(await readShapes(page)).toEqual(before)
	})
})

test.describe('Selecting with a lasso from anywhere', () => {
	test('A Control drag on the background draws a lasso', async ({ page }) => {
		await seed(page, WITH_BARS)
		await drawLasso(page, [...AROUND_F1, { x: 760, y: 470 }], { release: false })
		expect(await drawnBrush(page)).toBe('lasso')
		expect(await page.getByTestId('brush-rectangle').count()).toBe(0)
		await release(page)
		await page.keyboard.up('Control')
	})

	test('The lasso selects the shapes it encloses', async ({ page }) => {
		await seed(page, WITH_BARS)
		await drawLasso(page, AROUND_F1)
		expect(await selectedIds(page)).toEqual(['f1'])
	})

	test('The lasso selects the shapes it crosses', async ({ page }) => {
		await drawLasso(page, [
			{ x: 40, y: 150 },
			{ x: 150, y: 90 },
			{ x: 200, y: 150 },
		])
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('The loop decides and not its bounding box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'b1', kind: 'crewBar', x: 700, y: 500, w: 50, h: 50 },
				{ id: 'b2', kind: 'crewBar', x: 800, y: 560, w: 50, h: 50 },
			],
			settings: { nonOverlap: true },
		})
		await drawLasso(page, [
			{ x: 680, y: 480 },
			{ x: 780, y: 480 },
			{ x: 780, y: 520 },
			{ x: 720, y: 520 },
			{ x: 720, y: 680 },
			{ x: 900, y: 680 },
			{ x: 900, y: 700 },
			{ x: 680, y: 700 },
		])
		expect(await selectedIds(page)).toEqual(['b1'])
	})

	test('A lasso inside a Base selects its members and not the Base', async ({ page }) => {
		await drawLasso(page, [
			{ x: 140, y: 130 },
			{ x: 260, y: 130 },
			{ x: 260, y: 215 },
			{ x: 140, y: 215 },
		])
		expect(await selectedIds(page)).toEqual(['m1'])
	})

	test('The lasso selection is live', async ({ page }) => {
		await seed(page, WITH_BARS)
		await drawLasso(page, AROUND_F1, { release: false })
		expect(await selectedIds(page)).toEqual(['f1'])
		await release(page)
		await page.keyboard.up('Control')
	})

	test('A lasso replaces the selection', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await drawLasso(page, AROUND_F1)
		expect(await selectedIds(page)).toEqual(['f1'])
	})

	test('Shift keeps the previous selection with a lasso', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		await drawLasso(page, AROUND_F1, { hold: ['Shift', 'Control'] })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'f1'])
	})

	test('A Control press on a shape starts a lasso', async ({ page }) => {
		await page.keyboard.down('Control')
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 140, y: 200 })
		expect(await drawnBrush(page)).toBe('lasso')
		await release(page)
		await page.keyboard.up('Control')
		expect((await readShape(page, 'A')).x).toBeCloseTo(100, 6)
	})

	test('A Control press inside a Base starts a lasso', async ({ page }) => {
		await page.keyboard.down('Control')
		await press(page, { x: 200, y: 150 })
		await moveTo(page, { x: 260, y: 180 })
		await moveTo(page, { x: 220, y: 260 })
		expect(await drawnBrush(page)).toBe('lasso')
		await release(page)
		await page.keyboard.up('Control')
		expect((await readShape(page, 'A')).x).toBeCloseTo(100, 6)
	})

	test('Alt and Control together start a lasso', async ({ page }) => {
		await page.keyboard.down('Alt')
		await page.keyboard.down('Control')
		await press(page, { x: 200, y: 200 })
		await moveTo(page, { x: 300, y: 300 })
		expect(await drawnBrush(page)).toBe('lasso')
		await expect(page.getByTestId('brush-rectangle')).toHaveCount(0)
		await release(page)
		await page.keyboard.up('Control')
		await page.keyboard.up('Alt')
	})

	test('Releasing Control during the gesture changes nothing', async ({ page }) => {
		await seed(page, WITH_BARS)
		await page.keyboard.down('Control')
		await press(page, { x: 680, y: 480 })
		await moveTo(page, { x: 680, y: 560 })
		await page.keyboard.up('Control')
		await moveTo(page, { x: 820, y: 560 })
		await moveTo(page, { x: 820, y: 480 })
		expect(await drawnBrush(page)).toBe('lasso')
		await release(page)
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await drawnBrush(page)).toBeNull()
	})

	test('A Control click on the background clears the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		const at = await toScreen(page, { x: 800, y: 650 })
		await page.keyboard.down('Control')
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up()
		await page.keyboard.up('Control')
		expect(await selectedIds(page)).toEqual([])
	})

	test('A Control press does not open the browser menu', async ({ page }) => {
		// Every event is caught at the capture phase, the first listener of its dispatch, and read
		// once the dispatches have ended: off macOS a Control press opens the application's menu,
		// which swallows the next press outside it before the event bubbles.
		await page.evaluate(() => {
			const seen: Event[] = []
			;(window as unknown as { __menus: Event[] }).__menus = seen
			window.addEventListener('contextmenu', (e) => seen.push(e), true)
		})
		// Wherever the press lands: the background, a shape, the inside of a Base.
		const presses = [
			await toScreen(page, { x: 800, y: 650 }),
			await toScreen(page, A_OUTLINE),
			await toScreen(page, { x: 200, y: 150 }),
		]
		await page.keyboard.down('Control')
		for (const at of presses) await page.mouse.click(at.x, at.y, { button: 'right' })
		await page.keyboard.up('Control')
		const seen = await page.evaluate(() =>
			(window as unknown as { __menus: Event[] }).__menus.map((e) => e.defaultPrevented),
		)
		expect(seen).toEqual([true, true, true])
	})
})

test.describe('Alt and a drag duplicate a shape', () => {
	test('An Alt drag on a shape duplicates it', async ({ page }) => {
		await seed(page, BAR_WITH_AVATARS)
		const before = await readShapes(page)
		await dragRect(page, { x: 320, y: 320 }, { x: 520, y: 320 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const copy = added.find((s) => s.kind === 'crewBar')
		expect(copy).toBeDefined()
		expect(copy?.x).toBeCloseTo(500, 3)
		expect(copy?.y).toBeCloseTo(300, 3)
		const people = added.filter((s) => s.kind === 'avatar')
		expect(people).toHaveLength(2)
		for (const person of people) expect(person.parent).toBe(copy?.id)
		// The original bar and its avatars are where they were and have not changed.
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
	})

	test('The copies are selected and the original is not', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 300, 44)] })
		const before = await readShapes(page)
		await dragRect(page, { x: 320, y: 320 }, { x: 520, y: 320 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([added[0]?.id])
		expect(await readShape(page, 'C')).toEqual(before[0])
	})

	test('An Alt drag on a selected shape duplicates the selection', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 300, 300, 100, 40), bar('B', undefined, 300, 400, 100, 40)],
		})
		await click(page, { x: 350, y: 320 })
		await click(page, { x: 350, y: 420 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		const before = await readShapes(page)
		await dragRect(page, { x: 350, y: 320 }, { x: 450, y: 320 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(2)
		expect((await selectedIds(page)).sort()).toEqual(added.map((s) => s.id).sort())
		expect(await readShape(page, 'A')).toEqual(before[0])
		expect(await readShape(page, 'B')).toEqual(before[1])
	})

	test('An Alt drag on a shape of a group duplicates the shape alone', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...bar('A', undefined, 300, 300, 120, 40), group: 'g' },
				{ ...bar('B', undefined, 300, 420, 120, 40), group: 'g' },
			],
			groups: [{ id: 'g' }],
		})
		const before = await readShapes(page)
		await dragRect(page, { x: 350, y: 320 }, { x: 450, y: 320 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(1)
		expect(added[0]?.group).toBeUndefined()
		expect((await readDocument(page)).groups).toHaveLength(1)
		expect(await readShape(page, 'A')).toEqual(before[0])
		expect(await readShape(page, 'B')).toEqual(before[1])
	})

	test('An Alt drag inside a Base duplicates the Base', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200), bar('m', 'A', 150, 180, 100, 40)],
			settings: { nonOverlap: true },
		})
		const before = await readShapes(page)
		await dragRect(page, { x: 200, y: 150 }, { x: 320, y: 150 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(2)
		const copy = added.find((s) => s.kind === 'base')
		expect(copy).toBeDefined()
		const member = added.find((s) => s.kind === 'crewBar')
		expect(member?.parent).toBe(copy?.id)
		expect(await selectedIds(page)).toEqual([copy?.id])
		// The non-overlap rule places the copy beside the Base it would overlap.
		expect(await outlineDistance(copy as Shape, before[0] as Shape)).toBeGreaterThan(0)
		expect(await readShape(page, 'A')).toEqual(before[0])
		expect(await readShape(page, 'm')).toEqual(before[1])
	})

	test('An Alt drag on the background draws a rectangle', async ({ page }) => {
		await seed(page, WITH_BARS)
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 }, { hold: ['Alt'] })
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await readShapes(page)).toEqual(before)
	})

	test('A copied Base starts beside the Bases it would overlap', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200), bar('m', 'A', 150, 180, 100, 40)],
			settings: { nonOverlap: true },
		})
		const before = await readShapes(page)
		// A few pixels: with the rule off the copy would start exactly on its original.
		await dragRect(page, { x: 100, y: 200 }, { x: 108, y: 200 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		const copy = added.find((s) => s.kind === 'base') as Shape
		const member = added.find((s) => s.kind === 'crewBar') as Shape
		expect(await outlineDistance(copy, before[0] as Shape)).toBeGreaterThan(1)
		// The copy keeps the same offset from its member as the original.
		const a = before[0] as Shape
		const m = before[1] as Shape
		expect(member.x - copy.x).toBeCloseTo(m.x - a.x, 6)
		expect(member.y - copy.y).toBeCloseTo(m.y - a.y, 6)
	})

	test('An Alt click selects the shape and adds no copy', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200), turf('T', 400, 100, 200, 100)] })
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await dragRect(page, { x: 450, y: 120 }, { x: 453, y: 120 }, { hold: ['Alt'] })
		expect(await drawnBrush(page)).toBeNull()
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('Alt and Shift together duplicate', async ({ page }) => {
		await seed(page, BAR_WITH_AVATARS)
		const before = await readShapes(page)
		await dragRect(
			page,
			{ x: 320, y: 320 },
			{ x: 420, y: 320 },
			{ hold: ['Alt', 'Shift'], release: false },
		)
		expect(await drawnBrush(page)).toBeNull()
		await release(page)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		expect(await selectedIds(page)).toEqual([added.find((s) => s.kind === 'crewBar')?.id])
	})

	test('An Alt press on a resize handle still resizes', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.down('Alt')
		// The bottom right handle of A.
		await drag(page, { x: 300, y: 300 }, { x: 350, y: 350 })
		expect(await drawnBrush(page)).toBeNull()
		await page.keyboard.up('Alt')
		// Alt on a handle is the existing "resize about the center" rule: the box takes 100 more
		// pixels on each side instead of starting a rectangle.
		expect(await readShape(page, 'A')).toMatchObject({ x: 50, y: 50, w: 300, h: 300 })
	})

	test('A modifier changes nothing with a creation tool armed', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewGovernance')
		await page.keyboard.down('Alt')
		await click(page, { x: 700, y: 600 })
		await page.keyboard.up('Alt')
		expect(await drawnBrush(page)).toBeNull()
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewGovernance'])
	})

	test('An Alt drag is one undo step', async ({ page }) => {
		await seed(page, BAR_WITH_AVATARS)
		const before = await readShapes(page)
		await dragRect(page, { x: 320, y: 320 }, { x: 520, y: 320 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		await redo(page)
		const back = await addedSince(page, before)
		expect(back.map((s) => s.id).sort()).toEqual(added.map((s) => s.id).sort())
		const copy = back.find((s) => s.kind === 'crewBar')
		expect(copy?.x).toBeCloseTo(500, 3)
		expect(copy?.y).toBeCloseTo(300, 3)
	})

	test('An Alt drag on a connector moves it and adds no copy', async ({ page }) => {
		await seed(page, {
			shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })],
			settings: { nonOverlap: false, guides: false, snap: false },
		} as Document)
		const before = await readShapes(page)
		const history = await readHistory(page)
		await dragRect(page, { x: 400, y: 300 }, { x: 500, y: 300 }, { hold: ['Alt'] })
		expect(await addedSince(page, before)).toHaveLength(0)
		expect(await selectedIds(page)).toEqual(['k'])
		const ends = (s: Shape) => {
			const c = (s as { connector?: { from: Pt; to: Pt } }).connector
			return [c?.from.x, c?.from.y, c?.to.x, c?.to.y]
		}
		expect(ends(await readShape(page, 'k'))).toEqual([400, 300, 600, 400])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await undo(page)
		expect(ends(await readShape(page, 'k'))).toEqual([300, 300, 500, 400])
	})

	test('An Alt drag on a selected right-angle connector moves it and adds no copy', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })],
			settings: { nonOverlap: false, guides: false, snap: false },
		} as Document)
		await click(page, { x: 340, y: 300 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="path-segment"]')).toHaveCount(2)
		const before = await readShapes(page)
		const history = await readHistory(page)
		await dragRect(page, { x: 340, y: 300 }, { x: 440, y: 300 }, { hold: ['Alt'] })
		expect(await addedSince(page, before)).toHaveLength(0)
		const k = (await readShape(page, 'k')) as {
			connector?: { from: Pt; to: Pt; waypoints?: unknown }
		}
		expect(k.connector).not.toHaveProperty('waypoints')
		expect([
			k.connector?.from.x,
			k.connector?.from.y,
			k.connector?.to.x,
			k.connector?.to.y,
		]).toEqual([400, 300, 600, 400])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await undo(page)
		const back = (await readShape(page, 'k')) as { connector?: { from: Pt; to: Pt } }
		expect([
			back.connector?.from.x,
			back.connector?.from.y,
			back.connector?.to.x,
			back.connector?.to.y,
		]).toEqual([300, 300, 500, 400])
	})

	test('An Alt drag on a selected connector moves the selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }),
				bar('C', undefined, 300, 600, 200, 44),
			],
			settings: { nonOverlap: false, guides: false, snap: false },
		} as Document)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 620 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['k', 'C'])
		const before = await readShapes(page)
		await dragRect(page, { x: 400, y: 300 }, { x: 500, y: 300 }, { hold: ['Alt'] })
		expect(await addedSince(page, before)).toHaveLength(0)
		const k = (await readShape(page, 'k')) as { connector?: { from: Pt; to: Pt } }
		expect([k.connector?.from.x, k.connector?.to.x]).toEqual([400, 600])
		expect((await readShape(page, 'C')).x).toBe(400)
	})

	test('An Alt drag on another shape still duplicates the selected connector', async ({ page }) => {
		await seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 180, y: 150 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		await click(page, { x: 330, y: 250 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
		const before = await readShapes(page)
		await dragRect(page, { x: 180, y: 150 }, { x: 380, y: 150 }, { hold: ['Alt'] })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const rects = added.filter((s) => s.kind === 'shapeRect').map((s) => s.id)
		const copy = added.find((s) => s.kind === 'connector') as
			| (Shape & { connector?: { from: { shape?: string }; to: { shape?: string } } })
			| undefined
		expect(rects).toHaveLength(2)
		expect([copy?.connector?.from.shape, copy?.connector?.to.shape].sort()).toEqual(rects.sort())
		expect((await selectedIds(page)).sort()).toEqual(added.map((s) => s.id).sort())
	})
})

test.describe('An additive region shows a plus next to the pointer', () => {
	test('The plus shows during an additive rectangle', async ({ page }) => {
		await seed(page, WITH_BARS)
		await dragRect(
			page,
			{ x: 900, y: 300 },
			{ x: 1000, y: 400 },
			{ hold: ['Shift'], release: false },
		)
		expect(await drawnBrush(page)).toBe('rectangle')
		expect(await page.getByTestId('brush-add').count()).toBe(1)
		expect(await plusNear(page, { x: 1000, y: 400 })).toBe(true)
		await release(page)
	})

	test('The plus shows during an additive lasso', async ({ page }) => {
		await seed(page, WITH_BARS)
		await drawLasso(page, AROUND_F1, { hold: ['Shift', 'Control'], release: false })
		expect(await drawnBrush(page)).toBe('lasso')
		expect(await page.getByTestId('brush-add').count()).toBe(1)
		const last = AROUND_F1[AROUND_F1.length - 1] ?? { x: 0, y: 0 }
		expect(await plusNear(page, last)).toBe(true)
		await release(page)
	})

	test('The plus does not show for a replacing region', async ({ page }) => {
		await seed(page, WITH_BARS)
		await dragRect(page, { x: 900, y: 300 }, { x: 1000, y: 400 }, { release: false })
		expect(await drawnBrush(page)).toBe('rectangle')
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		await release(page)
		await drawLasso(page, AROUND_F1, { release: false })
		expect(await drawnBrush(page)).toBe('lasso')
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		await release(page)
	})

	test('The plus is not shown before the press', async ({ page }) => {
		await seed(page, WITH_BARS)
		await page.keyboard.down('Shift')
		const at = await toScreen(page, { x: 900, y: 300 })
		await page.mouse.move(at.x, at.y)
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		await page.keyboard.up('Shift')
	})

	test('The plus goes away at the end of the region', async ({ page }) => {
		await seed(page, WITH_BARS)
		await dragRect(page, { x: 900, y: 300 }, { x: 1000, y: 400 }, { hold: ['Shift'] })
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		await dragRect(
			page,
			{ x: 900, y: 300 },
			{ x: 1000, y: 400 },
			{ hold: ['Shift'], release: false },
		)
		expect(await page.getByTestId('brush-add').count()).toBe(1)
		await pressEscape(page)
		expect(await page.getByTestId('brush-add').count()).toBe(0)
		await release(page)
	})
})

test.describe('Camera', () => {
	test('Wheel pans the canvas', async ({ page }) => {
		const before = await toScreen(page, { x: 100, y: 100 })
		await wheel(page, { x: 400, y: 300 }, { y: 100 })
		const after = await toScreen(page, { x: 100, y: 100 })
		expect(after.x).toBeCloseTo(before.x, 6)
		expect(after.y).toBeCloseTo(before.y - 100, 6)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Ctrl and wheel zoom around the pointer', async ({ page }) => {
		const point = { x: 200, y: 200 }
		const pointer = await toScreen(page, point)
		await wheel(page, point, { y: -100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBeGreaterThan(1)
		const after = await toScreen(page, point)
		expect(after.x).toBeCloseTo(pointer.x, 6)
		expect(after.y).toBeCloseTo(pointer.y, 6)
	})

	test('Zoom is bounded', async ({ page }) => {
		for (let i = 0; i < 40; i++) await wheel(page, { x: 200, y: 200 }, { y: 100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBe(0.05)
		for (let i = 0; i < 60; i++) await wheel(page, { x: 200, y: 200 }, { y: -100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBe(8)
	})
})

// ------------------------------------------- the keyboard editing commands (keyboard-edit)

/** A Base `A` holding the Crew bar `C`, and the free Turf `T`. */
const SELECT_ALL_WORLD: Document = {
	shapes: [
		base('A', 100, 100, 400, 400),
		bar('C', 'A', 150, 180, 200, 40),
		turf('T', 700, 500, 200, 100),
	],
	settings: { nonOverlap: true },
}

/** The group `g` holds the two Crew bars `ga` and `gb`. */
const GROUPED_BARS: Document = {
	shapes: [
		{ ...bar('ga', undefined, 300, 200, 120, 40), group: 'g' },
		{ ...bar('gb', undefined, 300, 300, 120, 40), group: 'g' },
	],
	groups: [{ id: 'g' }],
}

/** A Crew bar `C` at (100, 100, 100, 40) alone on the board. */
const ONE_BAR: Document = { shapes: [bar('C', undefined, 100, 100, 100, 40)] }

test.describe('Selecting every shape with the keyboard', () => {
	test('Select all selects every shape', async ({ page }) => {
		await seed(page, SELECT_ALL_WORLD)
		await selectAllShortcut(page)
		const selected = await selectedIds(page)
		expect(selected).toHaveLength(3)
		expect(selected.sort()).toEqual(['A', 'C', 'T'])
	})

	test('Delete after select all removes every shape in one step', async ({ page }) => {
		await seed(page, SELECT_ALL_WORLD)
		await selectAllShortcut(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toHaveLength(0)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', 'T'])
		await redo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('Select all makes every group a selected group', async ({ page }) => {
		await seed(page, GROUPED_BARS)
		await selectAllShortcut(page)
		expect((await selectedIds(page)).sort()).toEqual(['ga', 'gb'])
		await expect(page.getByTestId('group-outline-g')).toHaveCount(1)
	})

	test("Select all cancels the browser's own select all", async ({ page }) => {
		await watchClipboard(page)
		await selectAllShortcut(page)
		expect(await keyCanceled(page, 'a')).toBe(true)
	})

	test('Select all while a text is open selects the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan the quarter')] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await selectAllShortcut(page)
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('Plan the quarter')
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Select all in a text field leaves the board alone', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		// Selects the whole word, which the link button needs.
		for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowLeft')
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('Alpha')
		await page.getByTestId('toolbar-link').click()
		const field = page.getByTestId('toolbar-link-input')
		await expect(field).toBeVisible()
		await field.fill('https://unfix.com')
		await selectAllShortcut(page)
		const read = await field.evaluate((el) => {
			const input = el as HTMLInputElement
			return [input.selectionStart, input.selectionEnd, input.value]
		})
		expect(read).toEqual([0, 'https://unfix.com'.length, 'https://unfix.com'])
		expect(await selectedIds(page)).toEqual(['P'])
		expect((await editorSelection(page))?.text).toBe('Alpha')
	})

	test('Select all in laser mode changes nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.getByTestId('laser-tile').click()
		await expect(page.getByTestId('laser-tile')).toHaveAttribute('aria-pressed', 'true')
		const document = await readDocument(page)
		await selectAllShortcut(page)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})
})

/** A Base `A` (100, 100, 500, 400) holding the wide bar `M` (150, 250, 600, 44), and the Base
 * `B` (800, 100, 200, 200) beside it. The bar reaches `B` before its centre leaves `A`. */
const MEMBER_CONTACT: Document = {
	shapes: [
		base('A', 100, 100, 500, 400),
		bar('M', 'A', 150, 250, 600, 44),
		base('B', 800, 100, 200, 200),
	],
	settings: { nonOverlap: true },
}

const NO_RULES = { nonOverlap: false, guides: false }

test.describe('A Crew or a Forum leaves the Crews and Forums it holds in place', () => {
	test('A Crew bar carries its avatar and its free text but leaves its inner Crew', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 600, 200),
				avatar('V', 120, 110, { parent: 'X' }),
				{ ...freeText('F', 200, 120), parent: 'X' },
				bar('C', 'X', 400, 200, 200, 40),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 150, y: 280 }, { x: 210, y: 280 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 180, y: 110 })
		expect(await readShape(page, 'F')).toMatchObject({ x: 260, y: 120 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 400, y: 200 })
	})

	test('A Forum leaves its inner Forum and its inner Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'O', kind: 'forumMarket', x: 100, y: 100, w: 600, h: 400 },
				avatar('V', 120, 110, { parent: 'O' }),
				{ id: 'I', kind: 'forumRegional', parent: 'O', x: 150, y: 200, w: 200, h: 200 },
				bar('C', 'O', 400, 200, 200, 40),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 650, y: 450 }, { x: 710, y: 450 })
		expect(await readShape(page, 'O')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 180, y: 110 })
		expect(await readShape(page, 'I')).toMatchObject({ x: 150, y: 200 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 400, y: 200 })
	})

	test('What is inside a Crew that stays is not carried', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 600, 300),
				bar('C', 'X', 200, 200, 300, 100),
				avatar('V', 220, 210, { parent: 'C' }),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 150, y: 350 }, { x: 210, y: 350 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 200, y: 200 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 220, y: 210 })
	})

	test('A Crew under a Turf held by a Forum stays', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'O', kind: 'forumMarket', x: 100, y: 100, w: 600, h: 400 },
				{ ...turf('T', 120, 120, 500, 300), parent: 'O' },
				bar('C', 'T', 200, 200, 200, 40),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 660, y: 460 }, { x: 720, y: 460 })
		expect(await readShape(page, 'O')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 180, y: 120 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 200, y: 200 })
	})

	test('A Turf still carries its Crews', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 600, 300),
				bar('C', 'T', 150, 150, 400, 100),
				bar('D', 'C', 200, 180, 100, 40),
				avatar('V', 350, 170, { parent: 'C' }),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 650, y: 350 }, { x: 710, y: 380 })
		for (const [id, x, y] of [
			['T', 160, 130],
			['C', 210, 180],
			['D', 260, 210],
			['V', 410, 200],
		] as const) {
			expect(await readShape(page, id)).toMatchObject({ x, y })
		}
	})

	test('A Base still carries its Turf, Crews and Forums', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 500),
				{ id: 'O', kind: 'forumMarket', parent: 'A', x: 550, y: 250, w: 100, h: 200 },
				{ ...turf('T', 200, 200, 300, 120), parent: 'A' },
				bar('C', 'A', 200, 380, 300, 100),
				bar('D', 'C', 250, 400, 100, 40),
			],
			settings: NO_RULES,
		})
		await drag(page, { x: 100, y: 350 }, { x: 160, y: 380 })
		for (const [id, x, y] of [
			['A', 160, 130],
			['O', 610, 280],
			['T', 260, 230],
			['C', 260, 410],
			['D', 310, 430],
		] as const) {
			expect(await readShape(page, id)).toMatchObject({ x, y })
		}
	})

	test('A Crew selected with its inner Crew moves it too', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 600, 300),
				bar('C', 'X', 200, 200, 300, 100),
				avatar('V', 220, 210, { parent: 'C' }),
			],
			settings: NO_RULES,
		})
		await click(page, { x: 150, y: 350 })
		await click(page, { x: 450, y: 280 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['X', 'C'])
		await drag(page, { x: 150, y: 350 }, { x: 210, y: 350 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 260, y: 200, parent: 'X' })
		expect(await readShape(page, 'V')).toMatchObject({ x: 280, y: 210, parent: 'C' })
	})

	test('A Crew selected with its Base carries the inner Crew with the Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 500),
				bar('X', 'A', 200, 300, 300, 100),
				bar('C', 'X', 250, 320, 100, 40),
			],
			settings: NO_RULES,
		})
		await click(page, { x: 100, y: 350 })
		await click(page, { x: 450, y: 380 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'X'])
		await drag(page, { x: 100, y: 350 }, { x: 160, y: 350 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 260, y: 300 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 310, y: 320 })
	})

	test('A group of Crews moves its shapes and leaves the inner Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...bar('X1', undefined, 100, 100, 300, 200), group: 'g' },
				{ ...bar('X2', undefined, 100, 350, 300, 100), group: 'g' },
				bar('C', 'X1', 150, 150, 100, 40),
			],
			groups: [{ id: 'g' }],
			settings: NO_RULES,
		})
		await drag(page, { x: 350, y: 250 }, { x: 410, y: 250 })
		expect(await readShape(page, 'X1')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'X2')).toMatchObject({ x: 160, y: 350 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 150 })
	})

	test('Escape during the drag leaves every link as it was', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 600, 300), bar('C', 'X', 200, 200, 300, 100)],
			settings: NO_RULES,
		})
		await press(page, { x: 150, y: 350 })
		await moveTo(page, { x: 210, y: 350 })
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 200, y: 200, parent: 'X' })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('A Post-it on a Crew bar stays where it is', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 600, 300), postIt('P', 400, 150, 100, 100)],
			settings: NO_RULES,
		})
		await drag(page, { x: 150, y: 350 }, { x: 210, y: 350 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 160, y: 100 })
		expect(await readShape(page, 'P')).toMatchObject({ x: 400, y: 150 })
	})

	// A regression of a behavior that does not change: it may already pass.
	test('An Alt drag duplicates the whole subtree', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 600, 300),
				bar('C', 'X', 200, 200, 300, 100),
				avatar('V', 120, 110, { parent: 'X' }),
			],
			settings: NO_RULES,
		})
		const before = await readShapes(page)
		await dragRect(page, { x: 150, y: 350 }, { x: 150, y: 750 }, { hold: ['Alt'] })
		const known = new Set(before.map((s) => s.id))
		const added = (await readShapes(page)).filter((s) => !known.has(s.id))
		expect(added).toHaveLength(3)
		const outer = added.find((s) => s.kind === 'crewBar' && s.w === 600)
		const inner = added.find((s) => s.kind === 'crewBar' && s.w === 300)
		const person = added.find((s) => s.kind === 'avatar')
		expect(inner?.parent).toBe(outer?.id)
		expect(person?.parent).toBe(outer?.id)
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
	})

	// A regression of a behavior that does not change: it may already pass.
	test('A pasted Crew bar keeps its inner Crew', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 600, 300), bar('C', 'X', 200, 200, 300, 100)],
			settings: NO_RULES,
		})
		await watchClipboard(page)
		await click(page, { x: 150, y: 350 })
		await copyShortcut(page)
		const at = await toScreen(page, { x: 400, y: 700 })
		await page.mouse.move(at.x, at.y)
		const before = await readShapes(page)
		await pasteShortcut(page)
		const known = new Set(before.map((s) => s.id))
		const added = (await readShapes(page)).filter((s) => !known.has(s.id))
		expect(added).toHaveLength(2)
		const outer = added.find((s) => s.w === 600)
		const inner = added.find((s) => s.w === 300)
		expect(inner?.parent).toBe(outer?.id)
	})
})

test.describe('The arrow keys move the selection', () => {
	test('An arrow press moves the shape by one document unit', async ({ page }) => {
		await seed(page, ONE_BAR)
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'C')).toMatchObject({ x: 101, y: 100 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Shift and an arrow press move the shape by ten document units', async ({ page }) => {
		await seed(page, ONE_BAR)
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('Shift+ArrowDown')
		expect(await readShape(page, 'C')).toMatchObject({ x: 100, y: 110 })
	})

	test('A container carries its subtree with the arrow keys', async ({ page }) => {
		await seed(page, BAR_WITH_AVATARS)
		await click(page, { x: 350, y: 320 })
		expect(await selectedIds(page)).toEqual(['C'])
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'C')).toMatchObject({ x: 303, y: 300 })
		expect(await readShape(page, 'V1')).toMatchObject({ x: 403, y: 302 })
		expect(await readShape(page, 'V2')).toMatchObject({ x: 503, y: 302 })
	})

	test('A Base stops at contact with another Base', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200), base('B', 301, 100, 200, 200)],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		const [a, b] = await Promise.all([readShape(page, 'A'), readShape(page, 'B')])
		expect(a.x).toBeCloseTo(101, 6)
		expect(a.x + a.w).toBeLessThanOrEqual(b.x + 1e-6)
		expect(b).toMatchObject({ x: 301, y: 100 })
	})

	test('A member stops at contact with another Base', async ({ page }) => {
		await seed(page, MEMBER_CONTACT)
		await click(page, { x: 300, y: 270 })
		expect(await selectedIds(page)).toEqual(['M'])
		// Seven steps of ten units: the bar stops at the outline of B.
		for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+ArrowRight')
		const [m, b] = await Promise.all([readShape(page, 'M'), readShape(page, 'B')])
		expect(m.x).toBeGreaterThan(200)
		expect(m.x).toBeLessThan(220)
		expect(m.x + m.w).toBeLessThanOrEqual(813.5)
		expect(b).toMatchObject({ x: 800, y: 100 })
	})

	test('A shape selected with its container moves once', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 200, 100), bar('C', 'T', 150, 120, 80, 40)],
			settings: { nonOverlap: false },
		})
		await click(page, { x: 280, y: 110 })
		await click(page, { x: 200, y: 140 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'T'])
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'T')).toMatchObject({ x: 101, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 151, y: 120 })
	})

	test('An arrow press with nothing selected does nothing', async ({ page }) => {
		const before = await readDocument(page)
		await page.keyboard.press('ArrowRight')
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('An arrow press while a text is open moves no shape', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Plan')] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		const caret = (await editorSelection(page))?.from ?? 0
		await page.keyboard.press('ArrowLeft')
		// The caret moved in the text, not a shape.
		await expect.poll(async () => (await editorSelection(page))?.from).toBe(caret - 1)
		expect(await readShape(page, 'P')).toMatchObject({ x: 100, y: 100 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('An arrow press in laser mode moves nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.getByTestId('laser-tile').click()
		await expect(page.getByTestId('laser-tile')).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('An arrow press with a menu open leaves the board alone', async ({ page }) => {
		await seed(page, ONE_BAR)
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.getByTestId('zoom-level').click()
		await expect(page.getByTestId('zoom-menu')).toBeVisible()
		const focused = () =>
			page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
		const first = await focused()
		expect(first).toMatch(/^zoom-option-/)
		await page.keyboard.press('ArrowDown')
		expect(await focused()).not.toBe(first)
		expect(await focused()).toMatch(/^zoom-option-/)
		expect(await readShape(page, 'C')).toMatchObject({ x: 100, y: 100 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('An arrow press is canceled by the page', async ({ page }) => {
		await seed(page, ONE_BAR)
		await click(page, { x: 150, y: 120 })
		await watchClipboard(page)
		await page.keyboard.press('ArrowDown')
		expect(await keyCanceled(page, 'ArrowDown')).toBe(true)
	})

	test('A Crew with the arrow keys leaves its inner Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 600, 300),
				avatar('V', 120, 110, { parent: 'X' }),
				bar('C', 'X', 300, 200, 200, 40),
			],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 150, y: 350 })
		expect(await selectedIds(page)).toEqual(['X'])
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'X')).toMatchObject({ x: 103, y: 100 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 123, y: 110 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 200 })
		expect(await readHistory(page)).toEqual({ undo: 3, redo: 0 })
	})

	test('Two selected Crews move together with the arrow keys', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 600, 300), bar('C', 'X', 300, 200, 200, 40)],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 150, y: 350 })
		await click(page, { x: 400, y: 220 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['X', 'C'])
		await page.keyboard.press('ArrowDown')
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 101 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 201 })
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'X' })
	})
})

// Keeps the imports honest for scenarios that need only the bases.
void BASES_ONLY
void leftOf
void readShapes

test.describe('A connector is selected by its line or by both of its ends', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	const flat = () => connector('k', { x: 300, y: 300 }, { x: 500, y: 300 })
	const slanted = () => connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })

	test('A click on the line selects the connector', async ({ page }) => {
		await seed(page, { shapes: [flat()] })
		await click(page, { x: 400, y: 303 })
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('A click beside the band takes nothing', async ({ page }) => {
		await seed(page, { shapes: [flat()] })
		await click(page, { x: 400, y: 307 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('The band does not follow the zoom', async ({ page }) => {
		await seed(page, { shapes: [flat()] })
		await setCamera(page, { x: 200, y: 200, zoom: 2 })
		// Away from the middle of the line, where the selected connector shows a segment handle.
		const on = await toScreen(page, { x: 350, y: 300 })
		await page.mouse.click(on.x, on.y + 3)
		expect(await selectedIds(page)).toEqual(['k'])
		await page.mouse.click(on.x, on.y + 7)
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click inside the box of a connector away from its line reaches the shape behind', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 300),
				postIt('P', 200, 250, 100, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
		})
		await click(page, { x: 280, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A rectangle that holds both ends takes the connector', async ({ page }) => {
		await seed(page, { shapes: [slanted()] })
		await drag(page, { x: 280, y: 280 }, { x: 520, y: 420 })
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('A rectangle that holds one end does not take the connector', async ({ page }) => {
		await seed(page, { shapes: [slanted()] })
		await drag(page, { x: 280, y: 280 }, { x: 450, y: 420 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A lasso that holds both ends takes the connector', async ({ page }) => {
		await seed(page, { shapes: [slanted()] })
		await drawLasso(page, [
			{ x: 280, y: 280 },
			{ x: 520, y: 280 },
			{ x: 520, y: 420 },
			{ x: 280, y: 420 },
			{ x: 280, y: 285 },
		])
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('Shift-click adds a connector to the selection', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 500, 200, 44), flat()] })
		await click(page, { x: 200, y: 522 })
		await click(page, { x: 400, y: 302 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'k'])
	})
})

/**
 * Spec `board-interaction` (change `connectors-draw`): a press on a connection handle draws a
 * connector; hovering a shape shows no handle.
 */
test.describe('A press on a connection handle draws a connector', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Hovering an element shows no connection handle', async ({ page }) => {
		await seed(page, { shapes: [rect('A', 100, 100)], settings: NO_RULES })
		const at = await toScreen(page, { x: 180, y: 150 })
		await page.mouse.move(at.x, at.y, { steps: 4 })
		expect(await selectedIds(page)).toEqual([])
		await expect(page.locator('[data-part="connection-handle"]')).toHaveCount(0)
		// The handles appear on selection only.
		await page.mouse.click(at.x, at.y)
		await expect(page.locator('[data-part="connection-handle"]')).toHaveCount(4)
	})
})

test.describe('A press on a connection handle draws a connector', () => {
	const A_RIGHT = { x: 274, y: 150 }

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A press on a connection handle over another shape draws', async ({ page }) => {
		await seed(page, { shapes: [rect('A', 100, 100), postIt('P', 265, 100)], settings: NO_RULES })
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drawFrom(page, A_RIGHT, { x: 374, y: 150 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		expect(await selectedIds(page)).not.toContain('P')
		const p = await readShape(page, 'P')
		expect([p.x, p.y]).toEqual([265, 100])
	})

	test('A small movement on a connection handle draws nothing', async ({ page }) => {
		await seed(page, { shapes: [rect('A', 100, 100)], settings: NO_RULES })
		await click(page, { x: 180, y: 150 })
		const before = await readHistory(page)
		await drawFrom(page, A_RIGHT, { x: A_RIGHT.x + 3, y: A_RIGHT.y }, { steps: 3 })
		expect(await connectorIds(page)).toEqual([])
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readHistory(page)).toEqual(before)
	})

	test('A modifier does not change a press on a connection handle', async ({ page }) => {
		await seed(page, { shapes: [rect('A', 100, 100)], settings: NO_RULES })
		for (const [i, held] of (['Alt', 'Shift', 'Control'] as const).entries()) {
			await page.waitForTimeout(600)
			await click(page, { x: 180, y: 150 })
			expect(await selectedIds(page), held).toEqual(['A'])
			await page.keyboard.down(held)
			try {
				await drawFrom(page, A_RIGHT, { x: 500, y: 400 + 50 * i }, { release: false })
				expect(await drawnBrush(page), held).toBeNull()
				await release(page)
			} finally {
				await page.keyboard.up(held)
			}
		}
		const ks = await connectorIds(page)
		expect(ks).toHaveLength(3)
		for (const k of ks) expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		const rects = (await readShapes(page)).filter((s) => s.kind === 'shapeRect')
		expect(rects.map((s) => [s.id, s.x, s.y])).toEqual([['A', 100, 100]])
	})

	test('Escape cancels the drawing of a connector', async ({ page }) => {
		await seed(page, { shapes: [rect('A', 100, 100)], settings: NO_RULES })
		await click(page, { x: 180, y: 150 })
		await drawFrom(page, A_RIGHT, { x: 374, y: 150 }, { release: false })
		expect(await connectorIds(page)).toHaveLength(1)
		await page.keyboard.press('Escape')
		const far = await toScreen(page, { x: 450, y: 300 })
		await page.mouse.move(far.x, far.y, { steps: 4 })
		await release(page)
		expect(await connectorIds(page)).toEqual([])
		expect(await selectedIds(page)).toEqual(['A'])
	})
})

test.describe('A press on a connection handle draws a connector', () => {
	test('Drawing between two Bases moves no Base', async ({ page }) => {
		await openEditor(page)
		const b1 = base('B1', 100, 100, 400, 300, { kind: 'baseStronglyAligned' })
		const b2 = base('B2', 520, 100, 400, 300, { kind: 'baseStronglyAligned' })
		await seed(page, { shapes: [b1, b2], settings: { nonOverlap: true, guides: false } })
		await click(page, { x: 300, y: 250 })
		expect(await selectedIds(page)).toEqual(['B1'])
		// From the right handle of B1 across B2 and back onto the left handle of B2.
		await drawFrom(page, { x: 514, y: 250 }, { x: 800, y: 250 }, { release: false })
		await moveTo(page, { x: 506, y: 250 }, 10)
		await release(page)
		for (const b of [b1, b2]) {
			const s = await readShape(page, b.id)
			expect([s.x, s.y, s.w, s.h], b.id).toEqual([b.x, b.y, b.w, b.h])
		}
		const [k] = await connectorIds(page)
		if (!k) throw new Error('no connector')
		expect(await attachmentOf(page, k, 'from')).toBe('B1:right')
		expect(await attachmentOf(page, k, 'to')).toBe('B2:left')
	})
})

/** One frame "A" of 1280 by 720 at the origin, which fills the window at 100 %, and its content. */
function slideWith(shapes: Shape[]): Document {
	return {
		nextId: 100,
		settings: { nonOverlap: true, guides: false, transition: 'cut' },
		shapes: [frame({ id: 'A', x: 0, y: 0, name: 'A' }), ...shapes],
	}
}

/** Starts the presentation with its shortcut and waits until it shows "A". */
async function presentA(page: Page): Promise<void> {
	await presentShortcut(page)
	await expect.poll(async () => (await readPresentation(page)).slideId).toBe('A')
}

/**
 * Records, for each event of the given types that reaches the window, whether its default action
 * was prevented once its dispatch ended: a wheel with Control whose default is not prevented zooms
 * the browser, a right press whose default is not prevented opens the menu of the browser.
 */
async function watchDefaults(page: Page, types: string[]): Promise<void> {
	await page.evaluate((names) => {
		const w = window as unknown as { __defaults?: [string, boolean][] }
		w.__defaults = []
		for (const name of names)
			window.addEventListener(
				name,
				(e) => {
					setTimeout(() => w.__defaults?.push([e.type, e.defaultPrevented]))
				},
				{ capture: true, passive: true },
			)
	}, types)
}

async function readDefaults(page: Page): Promise<[string, boolean][]> {
	return page.evaluate(
		() => (window as unknown as { __defaults?: [string, boolean][] }).__defaults ?? [],
	)
}

test.describe('The board is read-only during a presentation', () => {
	test('A drag on a shape moves nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 100, 300, 44)]))
		const before = { shape: await readShape(page, 'K'), history: await readHistory(page) }
		const selection = await selectedIds(page)
		await presentA(page)
		// "A" fills the window at 100 %: the bar is drawn at (100, 100) of the window.
		await page.mouse.move(250, 122)
		await page.mouse.down()
		await page.mouse.move(350, 122, { steps: 5 })
		await page.mouse.up()
		await page.keyboard.press('Escape')
		expect(await readShape(page, 'K')).toEqual(before.shape)
		expect(await selectedIds(page)).toEqual(selection)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('A double press opens nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([postIt('P', 300, 200)]))
		await presentA(page)
		await page.mouse.dblclick(400, 300)
		expect(await editingId(page)).toBeNull()
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await editingId(page)).toBeNull()
	})

	test('A right press opens no menu during a presentation', async ({ page }) => {
		await seed(page, {
			...slideWith([bar('K', undefined, 100, 100, 300, 44)]),
			shapes: [
				frame({ id: 'A', x: 0, y: 0, name: 'A' }),
				frame({ id: 'B', x: 2000, y: 0, name: 'B' }),
				bar('K', undefined, 100, 100, 300, 44),
			],
		})
		await presentA(page)
		await watchDefaults(page, ['contextmenu'])
		await page.mouse.click(250, 122, { button: 'right' })
		await expect(page.getByTestId('context-menu')).toHaveCount(0)
		expect((await readPresentation(page)).slideId).toBe('A')
		// Nor the menu of the browser.
		await expect.poll(() => readDefaults(page)).toEqual([['contextmenu', true]])
	})

	test('The clipboard does nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 300, 300, 44)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await click(page, { x: 250, y: 322 })
		expect(await selectedIds(page)).toEqual(['K'])
		await copyShortcut(page)
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await presentA(page)
		await pasteShortcut(page)
		await cutShortcut(page)
		await duplicateShortcut(page)
		await page.keyboard.press('Escape')
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The wheel does nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const camera = await readCamera(page)
		await presentA(page)
		const view = (await readPresentation(page)).view
		await watchDefaults(page, ['wheel'])
		await page.mouse.move(640, 360)
		await page.mouse.wheel(0, 300)
		await page.keyboard.down('Control')
		await page.mouse.wheel(0, 300)
		await page.keyboard.up('Control')
		expect((await readPresentation(page)).view).toEqual(view)
		// The browser does not zoom or scroll either.
		await expect
			.poll(() => readDefaults(page))
			.toEqual([
				['wheel', true],
				['wheel', true],
			])
		await page.keyboard.press('Escape')
		expect(await readCamera(page)).toEqual(camera)
	})

	test('The Mouse mode wheel does nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		await page.getByTestId('navigation-mouse').click()
		await expect(page.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')
		const camera = await readCamera(page)
		await presentA(page)
		const view = (await readPresentation(page)).view
		await page.mouse.move(640, 360)
		await page.mouse.wheel(0, -300)
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		expect(await readCamera(page)).toEqual(camera)
	})

	test('Space and a middle drag pan nothing during a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const camera = await readCamera(page)
		await presentA(page)
		const view = (await readPresentation(page)).view
		const cursor = () =>
			page.evaluate(() => {
				const element = document.elementFromPoint(640, 360)
				return element ? getComputedStyle(element).cursor : ''
			})
		await page.mouse.move(640, 360)
		await page.keyboard.down('Space')
		expect(['grab', 'grabbing']).not.toContain(await cursor())
		await page.mouse.down()
		await page.mouse.move(740, 360, { steps: 5 })
		expect(['grab', 'grabbing']).not.toContain(await cursor())
		await page.mouse.up()
		await page.keyboard.up('Space')
		await page.mouse.move(640, 360)
		await page.mouse.down({ button: 'middle' })
		await page.mouse.move(740, 360, { steps: 5 })
		expect(['grab', 'grabbing']).not.toContain(await cursor())
		await page.mouse.up({ button: 'middle' })
		expect((await readPresentation(page)).slideId).toBe('A')
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		expect(await readCamera(page)).toEqual(camera)
	})

	test('The board reacts again after a presentation', async ({ page }) => {
		await seed(page, slideWith([bar('K', undefined, 100, 300, 300, 44)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await presentA(page)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		await click(page, { x: 250, y: 322 })
		expect(await selectedIds(page)).toEqual(['K'])
	})
})

test.describe('Escape clears the selection', () => {
	test('Escape clears the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await pressEscape(page)
		await expect.poll(() => selectedIds(page)).toEqual([])
	})

	test('Escape records no undo step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'postIt')
		await click(page, { x: 400, y: 300 })
		const created = (await readShapes(page))[0]?.id ?? ''
		// A new Post-it opens its text editor: the first Escape closes it and keeps the selection.
		await pressEscape(page)
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await selectedIds(page)).toEqual([created])
		await pressEscape(page)
		await expect.poll(() => selectedIds(page)).toEqual([])
		await undo(page)
		await expect.poll(async () => (await readShapes(page)).map((s) => s.id)).toEqual([])
		await redo(page)
		await expect.poll(async () => (await readShapes(page)).map((s) => s.id)).toEqual([created])
	})

	test('Escape disarms an armed tool before it clears the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await selectedIds(page)).toEqual(['P'])
		await pressEscape(page)
		await expect.poll(() => pressedTools(page)).toEqual([])
		expect(await selectedIds(page)).toEqual(['P'])
		await pressEscape(page)
		await expect.poll(() => selectedIds(page)).toEqual([])
	})

	test('Escape leaves the Hand before it clears the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		const hand = page.getByTestId('hand-tool')
		await hand.click()
		await expect(hand).toHaveAttribute('aria-pressed', 'true')
		expect(await selectedIds(page)).toEqual(['P'])
		await pressEscape(page)
		await expect(hand).toHaveAttribute('aria-pressed', 'false')
		expect(await selectedIds(page)).toEqual(['P'])
		await pressEscape(page)
		await expect.poll(() => selectedIds(page)).toEqual([])
	})

	test('Escape that closes the context menu keeps the selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.click(at.x, at.y, { button: 'right' })
		await expect(page.getByTestId('context-menu')).toBeVisible()
		await pressEscape(page)
		await expect(page.getByTestId('context-menu')).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Escape that closes the text editor keeps the shape selected', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)] })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('P')
		await pressEscape(page)
		await expect.poll(() => editingId(page)).toBeNull()
		expect(await selectedIds(page)).toEqual(['P'])
	})
})
