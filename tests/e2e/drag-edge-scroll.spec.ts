import { expect, type Page, test } from '@playwright/test'
import type { Camera, Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	attachmentOf,
	bar,
	base,
	centerOf,
	click,
	connectionPoint,
	connector,
	connectorIds,
	drawnBrush,
	eventLog,
	expectShown,
	frame,
	handleBox,
	leftOf,
	make,
	openEditor,
	postIt,
	presentShortcut,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	readShapes,
	rect,
	redo,
	rotationHandle,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
} from './helpers'
import { endTouches, swipe, tabletPage, tap } from './helpers/touch'

/**
 * Spec `board-interaction` (change `drag-edge-scroll`): a mouse or pen drag near the edge of the
 * board area scrolls the board, the gesture follows, and the scroll is camera state inside the one
 * undo step of the gesture. Each `test.describe` is a requirement, each test one of its scenarios.
 * Timing is asserted by directions, "moved / did not move" and ratios over half a second, never by
 * an exact number of frames (design, Risks).
 */

test.use({ locale: 'en-US' })

interface Box {
	x: number
	y: number
	width: number
	height: number
}

interface Pt {
	x: number
	y: number
}

/** The rules on, the guides off: a drag lands where the pointer says. */
const FREE = { nonOverlap: true, guides: false }

/** A document of the shapes given, the camera at 100 % on the origin. */
async function start(page: Page, shapes: Shape[], settings: Document['settings'] = FREE) {
	await openEditor(page)
	await seed(page, { nextId: 100, settings, shapes })
	await setCamera(page, { x: 0, y: 0, zoom: 1 })
}

/** The visible board area, in client pixels. */
async function areaOf(page: Page): Promise<Box> {
	const box = await page.getByTestId('board-area').boundingBox()
	if (!box) throw new Error('the board area is not drawn')
	return box
}

/** The client point `d` pixels inside the right edge of the area, at the height `y` (client). */
function nearRight(area: Box, y: number, d = 10): Pt {
	return { x: area.x + area.width - d, y }
}

/** Presses the button at a client point. */
async function pressAt(page: Page, at: Pt): Promise<void> {
	await page.mouse.move(at.x, at.y)
	await page.mouse.down()
}

/** Moves the pointer to a client point, the button held or not. */
async function moveClient(page: Page, to: Pt, steps = 10): Promise<void> {
	await page.mouse.move(to.x, to.y, { steps })
}

/** Waits without moving the pointer. */
async function rest(page: Page, ms = 500): Promise<void> {
	await page.waitForTimeout(ms)
}

/** Presses on the centre of a shape and returns that client point. */
async function grab(page: Page, id: string): Promise<Pt> {
	const at = await toScreen(page, await centerOf(page, id))
	await pressAt(page, at)
	return at
}

/**
 * The steps of the camera along x between consecutive displayed frames during `ms` milliseconds,
 * sampled in `requestAnimationFrame`, in screen pixels at the zoom of the camera.
 */
async function framesSteps(page: Page, ms: number): Promise<number[]> {
	return page.evaluate(
		(duration) =>
			new Promise<number[]>((resolve) => {
				const hook = window.__e2e
				if (!hook) throw new Error('hook not ready')
				const xs: number[] = []
				const begin = performance.now()
				const tick = (now: number) => {
					const c = hook.readCamera()
					xs.push(c.x * c.zoom)
					if (now - begin < duration) requestAnimationFrame(tick)
					else resolve(xs.slice(1).map((x, i) => x - (xs[i] ?? x)))
				}
				requestAnimationFrame(tick)
			}),
		ms,
	)
}

function mean(values: number[]): number {
	return values.reduce((a, b) => a + b, 0) / Math.max(1, values.length)
}

/** The board scrolled right since `before`: the camera moved right, not up or down, same zoom. */
function expectScrolledRight(before: Camera, now: Camera): void {
	expect(now.x, 'the board scrolled right').toBeGreaterThan(before.x)
	expect(now.y).toBe(before.y)
	expect(now.zoom).toBe(before.zoom)
}

/**
 * Waits, frame by frame, until the document point `doc` is drawn left of the client abscissa
 * `x`: the board scrolled far enough to the right.
 */
async function waitDrawnLeftOf(page: Page, doc: Pt, x: number): Promise<void> {
	await page.waitForFunction(
		([p, limit]) => {
			const hook = window.__e2e
			return hook !== undefined && hook.toScreen(p).x < limit
		},
		[doc, x] as const,
		{ polling: 'raf', timeout: 15_000 },
	)
}

/** Expects two client points to be within a pixel and a half. */
function expectNear(got: Pt, want: Pt, what: string): void {
	expect(Math.abs(got.x - want.x), `${what} x`).toBeLessThan(1.5)
	expect(Math.abs(got.y - want.y), `${what} y`).toBeLessThan(1.5)
}

/** A Crew bar "K" at (300, 300), 300 by 44. */
const K = bar('K', undefined, 300, 300, 300, 44)

test.describe('Dragging near the edge of the board area scrolls the board', () => {
	test('A press near the edge without a drag does not scroll', async ({ page }) => {
		// The bar runs past the right edge of the area: its part 10 pixels inside the edge is
		// pressed.
		await start(page, [bar('K', undefined, 900, 300, 400, 44)])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const at = await toScreen(page, { x: 0, y: 322 })
		const near = nearRight(area, at.y)
		await pressAt(page, near)
		await moveClient(page, { x: near.x - 3, y: near.y }, 3)
		await rest(page)
		expect(await readCamera(page)).toEqual(before)
		await page.mouse.up()
	})

	test('A rotation near the edge does not scroll', async ({ page }) => {
		await start(page, [postIt('P', 400, 200)])
		await click(page, await centerOf(page, 'P'))
		const handle = await rotationHandle(page)
		if (!handle) throw new Error('no rotation handle')
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await toScreen(page, handle)
		await pressAt(page, from)
		await moveClient(page, nearRight(area, from.y + 100))
		await rest(page)
		expect(await readCamera(page)).toEqual(before)
		await page.mouse.up()
		expect((await readShape(page, 'P')).angle ?? 0, 'the Post-it turned').not.toBe(0)
	})

	test('A Hand pan near the edge does not scroll', async ({ page }) => {
		await start(page, [K])
		await page.getByTestId('hand-tool').click()
		await expect(page.getByTestId('hand-tool')).toHaveAttribute('aria-pressed', 'true')
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = { x: area.x + area.width / 2, y: area.y + 500 }
		const to = nearRight(area, from.y)
		await pressAt(page, from)
		await moveClient(page, to)
		const panned = await readCamera(page)
		expect(panned.x).toBeCloseTo(before.x - (to.x - from.x), 6)
		await rest(page)
		expect(await readCamera(page)).toEqual(panned)
		await page.mouse.up()
	})

	test('A drag during a presentation does not scroll', async ({ page }) => {
		await start(
			page,
			[
				frame({ id: 'A', x: 0, y: 0, w: 1280, h: 720, name: 'A' }),
				bar('K', undefined, 100, 100, 300, 44),
			],
			{ ...FREE, transition: 'cut' },
		)
		const camera = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		const view = (await readPresentation(page)).view
		const drawn = await page.getByTestId('shape-K').boundingBox()
		if (!drawn) throw new Error('the bar is not drawn')
		const size = page.viewportSize()
		if (!size) throw new Error('no viewport')
		const from = { x: drawn.x + drawn.width / 2, y: drawn.y + drawn.height / 2 }
		await pressAt(page, from)
		await moveClient(page, { x: size.width - 10, y: from.y })
		await rest(page)
		expect((await readPresentation(page)).view).toEqual(view)
		await page.mouse.up()
		await page.keyboard.press('Escape')
		await expect.poll(async () => (await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(camera)
	})

	test('A finger drag near the edge does not scroll', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { nextId: 100, settings: FREE, shapes: [postIt('P', 200, 200)] })
		const from = await toScreen(page, await centerOf(page, 'P'))
		await tap(page, from)
		const area = await areaOf(page)
		const before = await readCamera(page)
		await swipe(page, from, nearRight(area, from.y), { lift: false })
		await rest(page)
		expect(await readCamera(page)).toEqual(before)
		expect((await readShape(page, 'P')).x, 'the finger moved the Post-it').toBeGreaterThan(200)
		await endTouches(page)
		await page.context().close()
	})
	test('A shape dragged near the right edge scrolls the board', async ({ page }) => {
		await start(page, [K, bar('O', undefined, 300, 500, 200, 44)])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const other = await toScreen(page, { x: 300, y: 500 })
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page)
		expectScrolledRight(before, await readCamera(page))
		expect((await toScreen(page, { x: 300, y: 500 })).x).toBeLessThan(other.x)
		await page.mouse.up()
	})

	test('The scroll is faster deeper in the band', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y, 24))
		const shallow = mean(await framesSteps(page, 500))
		expect(shallow, 'the board scrolled').toBeGreaterThan(0)
		await moveClient(page, nearRight(area, from.y, 4), 1)
		const deep = mean(await framesSteps(page, 500))
		expect(deep).toBeGreaterThan(shallow)
		await page.mouse.up()
	})

	test('The scroll is capped at 20 pixels per frame', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const from = await grab(page, 'K')
		await moveClient(page, { x: area.x + area.width + 100, y: from.y })
		const steps = await framesSteps(page, 500)
		expect(mean(steps), 'the board scrolled').toBeGreaterThan(0)
		for (const step of steps) {
			expect(step).toBeLessThanOrEqual(20 + 1e-9)
			expect(step).toBeGreaterThan(0)
		}
		await page.mouse.up()
	})

	test('Each edge scrolls its own way', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		await grab(page, 'K')
		await moveClient(page, { x: area.x + 10, y: area.y + area.height - 10 })
		await rest(page)
		const now = await readCamera(page)
		expect(now.x, 'the board scrolled left').toBeLessThan(before.x)
		expect(now.y, 'the board scrolled down').toBeGreaterThan(before.y)
		await page.mouse.up()
	})

	test('The band is measured from the board area and not the window', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		// The palette column lies left of the area: its left edge is not the edge of the window.
		expect(area.x).toBeGreaterThan(40)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, { x: area.x + 40, y: from.y })
		await rest(page)
		expect(await readCamera(page)).toEqual(before)
		await moveClient(page, { x: area.x + 10, y: from.y }, 2)
		await rest(page)
		expect((await readCamera(page)).x, 'the board scrolled left').toBeLessThan(before.x)
		await page.mouse.up()
	})

	test('The scroll stops when the pointer leaves the band', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await moveClient(page, { x: area.x + area.width / 2, y: from.y })
		const left = await readCamera(page)
		await rest(page)
		expect(await readCamera(page)).toEqual(left)
		await page.mouse.up()
	})

	test('The scroll stops at the release', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await page.mouse.up()
		const released = await readCamera(page)
		await rest(page)
		expect(await readCamera(page)).toEqual(released)
	})

	test('The scroll stops when the window loses focus', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await page.evaluate(() => window.dispatchEvent(new Event('blur')))
		const blurred = await readCamera(page)
		await rest(page)
		expect(await readCamera(page), 'the camera after the focus loss').toEqual(blurred)
		await page.mouse.up()
	})

	test('The scroll stops when the page is hidden', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await page.evaluate(() => {
			Object.defineProperty(document, 'visibilityState', {
				configurable: true,
				get: () => 'hidden',
			})
			document.dispatchEvent(new Event('visibilitychange'))
		})
		const hidden = await readCamera(page)
		await rest(page)
		expect(await readCamera(page), 'the camera after the page was hidden').toEqual(hidden)
		await page.mouse.up()
	})

	test('Escape stops the scroll and gives back the shapes', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await page.keyboard.press('Escape')
		const canceled = await readCamera(page)
		await rest(page)
		expect(await readCamera(page)).toEqual(canceled)
		expect(canceled.x, 'the scroll made before Escape stays').toBeGreaterThan(before.x)
		await page.mouse.up()
		const k = await readShape(page, 'K')
		expect({ x: k.x, y: k.y }).toEqual({ x: 300, y: 300 })
	})
})

/** A Crew bar "far" lying outside the first view, to the right, at the height of "K". */
const FAR = bar('far', undefined, 1500, 300, 200, 44)

/** Draws a connector from the right handle of the selected rectangle "A" (300, 300) to the left
 * handle of the rectangle "B" (1500, 300), lying outside the first view, scrolling on the way. */
async function connectAcross(page: Page, area: Box, before: Camera): Promise<void> {
	await click(page, await centerOf(page, 'A'))
	const from = await toScreen(page, connectionPoint({ x: 300, y: 300, w: 160, h: 100 }, 'right'))
	await pressAt(page, from)
	await moveClient(page, nearRight(area, from.y))
	await rest(page, 300)
	expectScrolledRight(before, await readCamera(page))
	const target = connectionPoint({ x: 1500, y: 300, w: 160, h: 100 }, 'left')
	await waitDrawnLeftOf(page, target, area.x + area.width - 300)
	// Back out of the band, then onto the handle of B.
	await moveClient(page, { x: area.x + area.width - 200, y: from.y }, 2)
	await moveClient(page, await toScreen(page, target), 5)
	await page.mouse.up()
}

test.describe('The gesture follows the pointer while the board scrolls', () => {
	test('A dragged shape stays under the pointer while the board scrolls', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		const to = nearRight(area, from.y)
		await moveClient(page, to)
		await rest(page)
		expectScrolledRight(before, await readCamera(page))
		await page.mouse.up()
		const after = await readCamera(page)
		const k = await readShape(page, 'K')
		expectNear(await toScreen(page, await centerOf(page, 'K')), to, 'the bar under the pointer')
		expect(k.x - 300).toBeCloseTo(to.x - from.x + (after.x - before.x), 0)
	})

	test('A Base carries its members while the board scrolls', async ({ page }) => {
		const b = base('B', 300, 100, 300, 300)
		await start(page, [b, bar('m1', 'B', 350, 150, 100, 40), bar('m2', 'B', 350, 250, 100, 40)])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await toScreen(page, leftOf(b))
		await pressAt(page, from)
		await moveClient(page, { x: from.x, y: area.y + area.height - 10 })
		await rest(page)
		const now = await readCamera(page)
		expect(now.y, 'the board scrolled down').toBeGreaterThan(before.y)
		await page.mouse.up()
		const shapes = await readShapes(page)
		const start0 = { B: [300, 100], m1: [350, 150], m2: [350, 250] } as const
		const offsets = (['B', 'm1', 'm2'] as const).map((id) => {
			const s = shapes.find((x) => x.id === id)
			if (!s) throw new Error(`no ${id}`)
			return { dx: s.x - start0[id][0], dy: s.y - start0[id][1] }
		})
		expect(offsets[1]).toEqual(offsets[0])
		expect(offsets[2]).toEqual(offsets[0])
		expect(offsets[0]?.dy ?? 0).toBeGreaterThan(area.y + area.height - 10 - from.y)
	})

	test('The copies of an Alt drag follow the scroll', async ({ page }) => {
		await start(page, [K])
		const area = await areaOf(page)
		const before = await readCamera(page)
		await page.keyboard.down('Alt')
		const from = await grab(page, 'K')
		const to = nearRight(area, from.y)
		await moveClient(page, to)
		await rest(page)
		expectScrolledRight(before, await readCamera(page))
		await page.mouse.up()
		await page.keyboard.up('Alt')
		const shapes = await readShapes(page)
		const copy = shapes.find((s) => s.id !== 'K')
		if (!copy) throw new Error('no copy')
		const k = shapes.find((s) => s.id === 'K')
		expect({ x: k?.x, y: k?.y }).toEqual({ x: 300, y: 300 })
		expectNear(
			await toScreen(page, { x: copy.x + copy.w / 2, y: copy.y + copy.h / 2 }),
			to,
			'the copy under the pointer',
		)
		expect(copy.x).toBeGreaterThan(300 + (to.x - from.x))
	})

	test('A rectangle grows while the board scrolls', async ({ page }) => {
		// "J" lies just right of the press: the rectangle holds it only if it starts at the
		// document point of the press.
		await start(page, [FAR, bar('J', undefined, 420, 260, 60, 30)])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await toScreen(page, { x: 400, y: 200 })
		await pressAt(page, from)
		await moveClient(page, nearRight(area, area.y + 420))
		expect(await drawnBrush(page)).toBe('rectangle')
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await waitDrawnLeftOf(page, { x: 1720, y: 322 }, area.x + area.width - 10)
		await page.mouse.up()
		expect((await selectedIds(page)).sort()).toEqual(['J', 'far'])
	})

	test('A lasso grows while the board scrolls', async ({ page }) => {
		await start(page, [FAR])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await toScreen(page, { x: 400, y: 200 })
		await page.keyboard.down('Control')
		await pressAt(page, from)
		await moveClient(page, nearRight(area, area.y + 420))
		expect(await drawnBrush(page)).toBe('lasso')
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		// The press point of the screen has passed the far bar in the document.
		await waitDrawnLeftOf(page, { x: 1720, y: 322 }, from.x)
		await moveClient(page, from)
		await page.mouse.up()
		await page.keyboard.up('Control')
		expect(await selectedIds(page)).toEqual(['far'])
	})

	test('A connector drawn from a handle follows the scroll', async ({ page }) => {
		await start(page, [rect('A', 300, 300), rect('B', 1500, 300)])
		const area = await areaOf(page)
		const before = await readCamera(page)
		await connectAcross(page, area, before)
		const [id] = await connectorIds(page)
		if (!id) throw new Error('no connector')
		expect(await attachmentOf(page, id, 'from')).toBe('A:right')
		expect(await attachmentOf(page, id, 'to')).toBe('B:left')
	})

	test('A connector end follows the scroll', async ({ page }) => {
		await start(page, [
			rect('A', 300, 200),
			connector('k', { shape: 'A', anchor: 'right' }, { x: 700, y: 250 }, 'straight'),
		])
		const area = await areaOf(page)
		await click(page, { x: 580, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		const before = await readCamera(page)
		const from = await toScreen(page, { x: 700, y: 250 })
		await pressAt(page, from)
		const to = { x: from.x, y: area.y + area.height - 10 }
		await moveClient(page, to)
		await rest(page)
		expect((await readCamera(page)).y, 'the board scrolled down').toBeGreaterThan(before.y)
		await page.mouse.up()
		const k = (await readShape(page, 'k')) as Shape & { connector: { to: Pt } }
		expectNear(await toScreen(page, k.connector.to), to, 'the end under the pointer')
		expect(k.connector.to.y).toBeGreaterThan(before.y + area.height)
	})

	test('A resize follows the scroll', async ({ page }) => {
		const b = base('B', 300, 100, 300, 300)
		await start(page, [b])
		await click(page, leftOf(b))
		expect(await selectedIds(page)).toEqual(['B'])
		const area = await areaOf(page)
		const before = await readCamera(page)
		const handle = await handleBox(page, 'br')
		if (!handle) throw new Error('no handle')
		await pressAt(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 })
		const to = { x: area.x + area.width - 10, y: area.y + area.height - 10 }
		await moveClient(page, to)
		await rest(page)
		const now = await readCamera(page)
		expect(now.x, 'the board scrolled right').toBeGreaterThan(before.x)
		expect(now.y, 'the board scrolled down').toBeGreaterThan(before.y)
		await page.mouse.up()
		const s = await readShape(page, 'B')
		expectNear(await toScreen(page, { x: s.x + s.w, y: s.y + s.h }), to, 'the corner')
		expect(s.x + s.w).toBeGreaterThan(before.x + area.width)
		expect(s.y + s.h).toBeGreaterThan(before.y + area.height)
	})

	test('The magnet still snaps a shape moved by the scroll', async ({ page }) => {
		await start(page, [K], { ...FREE, snap: true })
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await grab(page, 'K')
		await moveClient(page, nearRight(area, from.y))
		await rest(page)
		expectScrolledRight(before, await readCamera(page))
		await page.mouse.up()
		const k = await readShape(page, 'K')
		expect(k.x % 20).toBe(0)
		expect(k.y % 20).toBe(0)
	})
})

/** Drags "K" near the right edge, rests until the board scrolled, and releases there. */
async function dragKAndScroll(page: Page, ms = 500): Promise<void> {
	const area = await areaOf(page)
	const before = await readCamera(page)
	const from = await grab(page, 'K')
	await moveClient(page, nearRight(area, from.y))
	await rest(page, ms)
	expectScrolledRight(before, await readCamera(page))
	await page.mouse.up()
}

/** Resizes the selected Base "B" by its bottom right handle near the bottom right corner. */
async function resizeAcross(page: Page): Promise<void> {
	const area = await areaOf(page)
	const before = await readCamera(page)
	const handle = await handleBox(page, 'br')
	if (!handle) throw new Error('no handle')
	await pressAt(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 })
	await moveClient(page, { x: area.x + area.width - 10, y: area.y + area.height - 10 })
	await rest(page)
	const now = await readCamera(page)
	expect(now.x, 'the board scrolled right').toBeGreaterThan(before.x)
	expect(now.y, 'the board scrolled down').toBeGreaterThan(before.y)
	await page.mouse.up()
}

async function endState(page: Page) {
	return {
		document: await readDocument(page),
		history: await readHistory(page),
		selection: await selectedIds(page),
		camera: await readCamera(page),
	}
}

test.describe('An edge scroll is camera state inside the one undo step of its gesture', () => {
	test('A move that scrolled the board is one undo step', async ({ page }) => {
		await start(page, [K])
		await dragKAndScroll(page)
		const dropped = await readShape(page, 'K')
		await undo(page)
		const undone = await readShape(page, 'K')
		expect({ x: undone.x, y: undone.y }).toEqual({ x: 300, y: 300 })
		await redo(page)
		const redone = await readShape(page, 'K')
		expect({ x: redone.x, y: redone.y }).toEqual({ x: dropped.x, y: dropped.y })
	})

	test('Undo after a scrolled gesture leaves the camera', async ({ page }) => {
		await start(page, [K])
		await dragKAndScroll(page, 300)
		const left = await readCamera(page)
		await undo(page)
		expect(await readCamera(page)).toEqual(left)
		await redo(page)
		expect(await readCamera(page)).toEqual(left)
	})

	test('A resize that scrolled the board is one undo step', async ({ page }) => {
		const b = base('B', 300, 100, 300, 300)
		await start(page, [b])
		await click(page, leftOf(b))
		expect(await selectedIds(page)).toEqual(['B'])
		await resizeAcross(page)
		await undo(page)
		const s = await readShape(page, 'B')
		expect({ x: s.x, y: s.y, w: s.w, h: s.h }).toEqual({ x: 300, y: 100, w: 300, h: 300 })
	})

	test('A rectangle selection that scrolled the board adds no undo step', async ({ page }) => {
		await start(page, [FAR])
		const note = await make(page, 'postIt', { x: 300, y: 550 })
		await page.keyboard.press('Escape')
		const area = await areaOf(page)
		const before = await readCamera(page)
		const from = await toScreen(page, { x: 400, y: 200 })
		await pressAt(page, from)
		await moveClient(page, nearRight(area, area.y + 420))
		await rest(page, 300)
		expectScrolledRight(before, await readCamera(page))
		await waitDrawnLeftOf(page, { x: 1720, y: 322 }, area.x + area.width - 10)
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['far'])
		const left = await readCamera(page)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain(note)
		expect(await readCamera(page)).toEqual(left)
	})

	test('A connector drawn while the board scrolled is one undo step', async ({ page }) => {
		const shapes = [rect('A', 300, 300), rect('B', 1500, 300)]
		await start(page, shapes)
		const area = await areaOf(page)
		const before = await readCamera(page)
		await connectAcross(page, area, before)
		expect(await connectorIds(page)).toHaveLength(1)
		const left = await readCamera(page)
		await undo(page)
		expect(await connectorIds(page)).toEqual([])
		const after = await readShapes(page)
		for (const s of shapes) {
			const now = after.find((x) => x.id === s.id)
			expect({ x: now?.x, y: now?.y, w: now?.w, h: now?.h }).toEqual({
				x: s.x,
				y: s.y,
				w: s.w,
				h: s.h,
			})
		}
		expect(await readCamera(page)).toEqual(left)
		await redo(page)
		const [id] = await connectorIds(page)
		if (!id) throw new Error('no connector after redo')
		expect(await attachmentOf(page, id, 'from')).toBe('A:right')
		expect(await attachmentOf(page, id, 'to')).toBe('B:left')
	})

	test('A gesture that scrolled the board replays from its log', async ({ page }) => {
		const document: Document = { nextId: 100, settings: FREE, shapes: [K] }
		await openEditor(page)
		await seed(page, document)
		await dragKAndScroll(page)
		const log = await eventLog(page)
		expect(log.some((input) => input.type === 'setCamera')).toBe(true)
		const expected = await endState(page)
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await seed(page, document)
		await page.evaluate((l) => window.__e2e?.replay(l), log)
		expect(await endState(page)).toEqual(expected)
	})
})
