import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	moveTo,
	openEditor,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	readDocument,
	readGuides,
	readHistory,
	readShape,
	release,
	rotateTo,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turnedBounds,
} from './helpers'

const guidesSwitch = (page: Page) => page.getByTestId('guides-toggle')

/** A free bar A at (100, 100, 100, 40) and a narrower reference B at (500, 300, 60, 40). */
const TWO_BARS = () => ({
	shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 60, 40)],
})

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The guides are a document setting that is on by default', () => {
	test('The guides are on in a new document', async ({ page }) => {
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'true')
		expect((await readDocument(page)).settings?.guides).not.toBe(false)
		await seed(page, TWO_BARS())
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(500)
		expect((await readGuides(page)).lines).toHaveLength(1)
		await release(page)
	})

	test('The guides switch off stops the snapping and the guides', async ({ page }) => {
		await seed(page, TWO_BARS())
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(504)
		expect((await readGuides(page)).lines).toEqual([])
		expect((await readGuides(page)).sizes).toEqual([])
		await release(page)
	})

	test('Turning the guides switch moves nothing', async ({ page }) => {
		await seed(page, TWO_BARS())
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['A'])
		const shapes = (await readDocument(page)).shapes
		const history = await readHistory(page)
		await pressBehaviorSwitch(page, 'guides-toggle')
		await pressBehaviorSwitch(page, 'guides-toggle')
		expect((await readDocument(page)).shapes).toEqual(shapes)
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readHistory(page)).toEqual(history)
	})

	test('The guides switch changes no other setting', async ({ page }) => {
		await seed(page, TWO_BARS())
		const switches = [
			'non-overlap-switch',
			'member-resize-switch',
			'scale-members-switch',
			'shadows-switch',
			'grid-toggle',
			'snap-toggle',
		]
		const before = await Promise.all(
			switches.map((id) => page.getByTestId(id).getAttribute('aria-checked')),
		)
		await pressBehaviorSwitch(page, 'guides-toggle')
		await expect(guidesSwitch(page)).toHaveAttribute('aria-checked', 'false')
		const after = await Promise.all(
			switches.map((id) => page.getByTestId(id).getAttribute('aria-checked')),
		)
		expect(after).toEqual(before)
		const settings = (await readDocument(page)).settings
		expect(settings?.nonOverlap).toBe(true)
		expect(settings?.grid).toBe(false)
		expect(settings?.snap).toBe(false)
		expect(settings?.guides).toBe(false)
	})
})

test.describe('A move snaps to the alignment lines of the other shapes', () => {
	test('A left edge snaps to the left edge of another shape', async ({ page }) => {
		await seed(page, TWO_BARS())
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(500)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 500 })
		await release(page)
	})

	test('A center snaps to the center of another shape', async ({ page }) => {
		await seed(page, TWO_BARS())
		// A's centre lands 5 to the left of B's centre, which is at 530.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 525, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(480)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 530 })
		await release(page)
	})

	test('A middle snaps to the middle of another shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 100, 100, 100, 40),
				// A taller bar whose top and bottom are far from A's lines, its middle 4 below.
				bar('B', undefined, 300, 280, 100, 80),
			],
		})
		// A's middle would land 4 above B's middle, at 320.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 150, y: 316 })
		expect((await readShape(page, 'A')).y).toBe(300)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'horizontal', at: 320 })
		await release(page)
	})

	test('A turned Post-it aligns on the box of its turned outline', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200), bar('R', undefined, 500, 100, 200, 40)],
		})
		await click(page, { x: 200, y: 200 })
		await rotateTo(page, 'P', 30)
		const before = await turnedBounds(page, 'P')
		// The left edge of the turned box would land 4 units to the right of the bar's left edge.
		const dx = 500 + 4 - before.x
		await press(page, { x: 200, y: 200 })
		await moveTo(page, { x: 200 + dx, y: 200 })
		const { lines } = await readGuides(page)
		const vertical = lines.filter((l) => l.axis === 'vertical' && Math.abs(l.at - 500) < 0.01)
		expect(vertical.length).toBeGreaterThanOrEqual(1)
		await release(page)
		expect((await turnedBounds(page, 'P')).x).toBeCloseTo(500, 1)
	})

	test('A dragged shape snaps to its parent Base', async ({ page }) => {
		await seed(page, {
			shapes: [base('B', 100, 100, 300, 300), bar('M', 'B', 150, 150, 40, 40)],
		})
		// The member's top edge would land 4 below the top edge of the box of its Base.
		await press(page, { x: 170, y: 170 })
		await moveTo(page, { x: 170, y: 124 })
		expect((await readShape(page, 'M')).y).toBe(100)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'horizontal', at: 100 })
		await release(page)
	})

	test('A Base and its members snap as one block', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B1', 100, 100, 200, 200),
				// Overhanging its Base on the left: the box of the two starts at 60.
				bar('M', 'B1', 60, 150, 100, 40),
				base('B2', 500, 700, 200, 200),
			],
		})
		// A press inside the Base, where no member covers it.
		await press(page, { x: 250, y: 180 })
		await moveTo(page, { x: 694, y: 180 })
		const [b1, m] = await Promise.all([readShape(page, 'B1'), readShape(page, 'M')])
		expect(b1.x).toBe(540)
		expect(m.x).toBe(500)
		expect(b1.x - 100).toBe(m.x - 60)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 500 })
		await release(page)
	})

	test('Two guides are drawn at once', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 100, 100, 100, 40),
				bar('B', undefined, 500, 300, 60, 40),
				bar('C', undefined, 300, 200, 100, 100),
			],
		})
		// A's left edge and its top edge each land 4 from a line of another bar.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 224 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 500, y: 200 })
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(2)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 500 })
		expect(lines[1]).toMatchObject({ axis: 'horizontal', at: 200 })
		await release(page)
	})

	test('No guide beyond the threshold', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 100, 100, 100, 40),
				// A wide bar, whose lines are far from A's centre and right edge.
				bar('B', undefined, 500, 300, 200, 40),
			],
		})
		// 7 screen pixels to the right of the other's left edge.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 557, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(507)
		expect((await readGuides(page)).lines).toEqual([])
		await release(page)
	})

	test('The threshold follows the zoom', async ({ page }) => {
		await seed(page, TWO_BARS())
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		// 4 document units are 8 screen pixels at 200 %: beyond the threshold.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(504)
		expect((await readGuides(page)).lines).toEqual([])
		await release(page)

		await seed(page, TWO_BARS())
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		// 4 document units are 4 screen pixels at 100 %: within it.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(500)
		expect((await readGuides(page)).lines).toHaveLength(1)
		await release(page)
	})
})

test.describe('A resize snaps the dragged edges and the sizes to the other shapes', () => {
	/** A bar A whose right edge is at 200, and a reference B whose left edge is at 400. */
	const RESIZE_BARS = () => ({
		shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 400, 300, 60, 40)],
	})

	test('A dragged edge snaps to the aligned edge of another shape', async ({ page }) => {
		await seed(page, RESIZE_BARS())
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await moveTo(page, { x: 404, y: 120 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, w: 300 })
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 400 })
		await release(page)
	})

	test('A width snaps to the width of another shape', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 220, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await moveTo(page, { x: 316, y: 120 })
		expect((await readShape(page, 'A')).w).toBe(220)
		const { lines, sizes } = await readGuides(page)
		expect(lines).toEqual([])
		expect(sizes).toHaveLength(1)
		expect(sizes[0]).toMatchObject({ axis: 'vertical', value: 220, ticks: 4 })
		// One marker along the top edge of each of the two bars.
		expect(sizes[0]?.lines).toEqual([
			{ box: 0, at: 100, from: 100, to: 320 },
			{ box: 1, at: 300, from: 500, to: 720 },
		])
		await release(page)
	})

	test('A height snaps to the height of another shape', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 100, 80)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 150, y: 140 })
		await moveTo(page, { x: 150, y: 176 })
		expect((await readShape(page, 'A')).h).toBe(80)
		const { lines, sizes } = await readGuides(page)
		expect(lines).toEqual([])
		expect(sizes).toHaveLength(1)
		expect(sizes[0]).toMatchObject({ axis: 'horizontal', value: 80, ticks: 4 })
		expect(sizes[0]?.lines).toEqual([
			{ box: 0, at: 100, from: 100, to: 180 },
			{ box: 1, at: 500, from: 300, to: 380 },
		])
		await release(page)
	})

	test('The smaller distance wins on an axis', async ({ page }) => {
		// An alignment 2 away and a size 5 away: the edge.
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 300, 300, 207, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await moveTo(page, { x: 302, y: 120 })
		expect((await readShape(page, 'A')).w).toBe(200)
		const edge = await readGuides(page)
		expect(edge.lines).toHaveLength(1)
		expect(edge.sizes).toEqual([])
		await release(page)

		// Swapped: an alignment 5 away and a size 2 away.
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 300, 300, 203, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await moveTo(page, { x: 305, y: 120 })
		expect((await readShape(page, 'A')).w).toBe(203)
		const size = await readGuides(page)
		expect(size.lines).toEqual([])
		expect(size.sizes).toHaveLength(1)
		expect(size.sizes[0]?.value).toBe(203)
		await release(page)
	})

	test('An edge alignment wins at a tie', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 300, 300, 208, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await moveTo(page, { x: 304, y: 120 })
		expect((await readShape(page, 'A')).w).toBe(200)
		const { lines, sizes } = await readGuides(page)
		expect(sizes).toEqual([])
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 300 })
		await release(page)
		expect((await readShape(page, 'A')).x + (await readShape(page, 'A')).w).toBe(300)
	})

	test('With Alt the dragged edge still snaps', async ({ page }) => {
		await seed(page, RESIZE_BARS())
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await page.keyboard.down('Alt')
		await moveTo(page, { x: 404, y: 120 })
		const a = await readShape(page, 'A')
		expect(a.w).toBe(500)
		expect(a.x + a.w / 2).toBe(150)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 400 })
		await page.keyboard.up('Alt')
		await release(page)
	})

	test('With Alt no size is matched', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 300, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 120 })
		await page.keyboard.down('Alt')
		await moveTo(page, { x: 302, y: 120 })
		expect((await readShape(page, 'A')).w).toBe(304)
		const { lines, sizes } = await readGuides(page)
		expect(sizes).toEqual([])
		expect(lines).toEqual([])
		await page.keyboard.up('Alt')
		await release(page)
	})

	test('With Shift no size is matched', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 800, 300, 208, 40)],
		})
		await click(page, { x: 150, y: 120 })
		await press(page, { x: 200, y: 140 })
		await page.keyboard.down('Shift')
		await moveTo(page, { x: 320.64, y: 140 })
		const a = await readShape(page, 'A')
		expect(a.w).toBeCloseTo(204, 3)
		expect(a.h).toBeCloseTo(81.6, 3)
		expect(a.w / a.h).toBeCloseTo(2.5, 6)
		expect((await readGuides(page)).sizes).toEqual([])
		await page.keyboard.up('Shift')
		await release(page)
	})

	test('The minimum size wins over the guides', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100, 200, 200), bar('B', undefined, 500, 300, 100, 40)],
		})
		await click(page, { x: 200, y: 200 })
		await press(page, { x: 200, y: 300 })
		await moveTo(page, { x: 200, y: 144 })
		expect((await readShape(page, 'P')).h).toBe(60)
		expect((await readGuides(page)).sizes).toEqual([])
		await release(page)
	})
})

test.describe('The guides are drawn while the gesture runs', () => {
	/** The one line of a move that snapped its left edge, with its attributes. */
	async function drawOneGuide(page: Page) {
		await seed(page, TWO_BARS())
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		return page.getByTestId('guide-line-0')
	}

	test('A guide is one magenta screen pixel', async ({ page }) => {
		const line = await drawOneGuide(page)
		await expect(line).toHaveAttribute('stroke', '#ff2d95')
		await expect(line).toHaveAttribute('stroke-width', '1')
		await expect(line).toHaveAttribute('vector-effect', 'non-scaling-stroke')
		await release(page)
	})

	test('A guide is one screen pixel wide at every zoom', async ({ page }) => {
		// The drag ends inside the board area and out of the band of its edge, where the board
		// would scroll by itself (spec `board-interaction`).
		await page.setViewportSize({ width: 1700, height: 720 })
		await seed(page, TWO_BARS())
		await setCamera(page, { x: 130, y: 0, zoom: 4 })
		// One document unit is 4 screen pixels at 400 %: still within the threshold.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 501, y: 120 })
		const line = page.getByTestId('guide-line-0')
		await expect(line).toHaveAttribute('stroke-width', '1')
		await expect(line).toHaveAttribute('vector-effect', 'non-scaling-stroke')
		await release(page)
	})

	test('A guide spans the two shapes and a margin of 8 pixels', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 200, 60, 40)],
		})
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 554, y: 120 })
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		// The boxes span 100 to 240 on the vertical axis: the guide runs from 92 to 248.
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 500, from: 92, to: 248 })
		await release(page)
	})

	test('The guides are drawn above the shapes and below the selection outline', async ({
		page,
	}) => {
		await drawOneGuide(page)
		const order = await page.getByTestId('board').evaluate(() => {
			const shape = document.querySelector('[data-testid="shape-A"]')
			const guides = document.querySelector('[data-testid="guides"]')
			const outline = document.querySelector('[data-outline-for="A"]')
			const comesBefore = (a: Element | null, b: Element | null) =>
				!!a && !!b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
			return {
				shapeBeforeGuides: comesBefore(shape, guides),
				guidesBeforeOutline: comesBefore(guides, outline),
			}
		})
		expect(order).toEqual({ shapeBeforeGuides: true, guidesBeforeOutline: true })
		await release(page)
	})

	test('The guides are not hit by the pointer', async ({ page }) => {
		await drawOneGuide(page)
		await expect(page.getByTestId('guides')).toHaveAttribute('pointer-events', 'none')
		// A point of the line, between the two bars, is under no part of the guides layer.
		const at = await toScreen(page, { x: 500, y: 220 })
		const hit = await page.evaluate(
			([x, y]) => {
				const el = document.elementFromPoint(x as number, y as number)
				return !el || el.closest('[data-testid="guides"]') === null
			},
			[at.x, at.y] as const,
		)
		expect(hit).toBe(true)
		await release(page)
	})

	test('Guides vanish on release', async ({ page }) => {
		await drawOneGuide(page)
		expect((await readGuides(page)).lines).toHaveLength(1)
		await release(page)
		expect((await readGuides(page)).lines).toEqual([])
		expect((await readShape(page, 'A')).x).toBe(500)
	})

	test('Escape removes the guides', async ({ page }) => {
		await drawOneGuide(page)
		expect((await readGuides(page)).lines).toHaveLength(1)
		await pressEscape(page)
		expect((await readGuides(page)).lines).toEqual([])
		expect((await readShape(page, 'A')).x).toBe(100)
		await release(page)
	})
})
