import { expect, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	armTool,
	BASES_ONLY,
	bar,
	base,
	brushRectBox,
	click,
	drag,
	dragRect,
	drawLasso,
	drawnBrush,
	leftOf,
	moveTo,
	openEditor,
	outlineOf,
	press,
	pressEscape,
	readCamera,
	readShape,
	readShapes,
	release,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turf,
	WORLD,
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
		await page.getByTestId('snap-toggle').click()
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
		await page.getByTestId('snap-toggle').click()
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
		await page.getByTestId('snap-toggle').click()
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
		await page.getByTestId('snap-toggle').click()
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
		await dragRect(page, { x: 80, y: 80 }, { x: 480, y: 320 })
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
		await dragRect(page, { x: 140, y: 130 }, { x: 260, y: 245 }, { hold: ['Alt'] })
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
		await dragRect(page, { x: 90, y: 90 }, { x: 310, y: 310 })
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
		await page.evaluate(() => {
			const seen: boolean[] = []
			;(window as unknown as { __menus: boolean[] }).__menus = seen
			window.addEventListener('contextmenu', (e) => seen.push(e.defaultPrevented))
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
		const seen = await page.evaluate(() => (window as unknown as { __menus: boolean[] }).__menus)
		expect(seen).toEqual([true, true, true])
	})
})

test.describe('Modifiers force a region selection', () => {
	test('An Alt press on a shape starts a rectangle', async ({ page }) => {
		const before = await readShapes(page)
		await page.keyboard.down('Alt')
		await press(page, { x: 200, y: 200 })
		await moveTo(page, { x: 400, y: 300 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await release(page)
		await page.keyboard.up('Alt')
		expect(await readShapes(page)).toEqual(before)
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

	test('An Alt press inside a Base starts a rectangle', async ({ page }) => {
		await page.keyboard.down('Alt')
		await press(page, { x: 200, y: 150 })
		await moveTo(page, { x: 300, y: 250 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await release(page)
		await page.keyboard.up('Alt')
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

	test('The pressed shape is selected only if the region reaches it', async ({ page }) => {
		// The press lands 2 screen pixels to the left of the bar, inside the hit margin, so it
		// presses the bar; the rectangle grows away from it and touches no shape.
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 100, 40)] })
		await page.keyboard.down('Alt')
		await dragRect(page, { x: 298, y: 320 }, { x: 200, y: 200 })
		await page.keyboard.up('Alt')
		expect(await selectedIds(page)).toEqual([])
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('The pressed shape is selected when the region reaches it', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 100, 40)] })
		await page.keyboard.down('Alt')
		await dragRect(page, { x: 298, y: 320 }, { x: 420, y: 360 })
		await page.keyboard.up('Alt')
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('An Alt press released on the spot clears the selection', async ({ page }) => {
		await seed(page, {
			shapes: [...WORLD.shapes, turf('T', 700, 500, 200, 100)],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await dragRect(page, { x: 750, y: 540 }, { x: 753, y: 540 }, { hold: ['Alt'] })
		expect(await drawnBrush(page)).toBeNull()
		expect(await selectedIds(page)).toEqual([])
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

	test('Shift keeps the previous selection with a modifier', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				bar('C', undefined, 400, 100, 100, 40),
				turf('T', 400, 200, 200, 100),
			],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		await dragRect(page, { x: 398, y: 98 }, { x: 620, y: 320 }, { hold: ['Shift', 'Alt'] })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'C', 'T'])
	})

	test('Escape cancels a rectangle started with Alt', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				bar('C', undefined, 400, 100, 100, 40),
				turf('T', 400, 200, 200, 100),
			],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		await page.keyboard.down('Alt')
		await press(page, { x: 450, y: 120 })
		await moveTo(page, { x: 620, y: 320 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await pressEscape(page)
		await release(page)
		await page.keyboard.up('Alt')
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await drawnBrush(page)).toBeNull()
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

// Keeps the imports honest for scenarios that need only the bases.
void BASES_ONLY
void leftOf
void readShapes
