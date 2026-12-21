import { expect, type Page, test } from '@playwright/test'
import type { Camera, Document, Shape } from '../src/core-pkg/board'
import {
	bar,
	centerOf,
	click,
	expectShown,
	frame,
	openEditor,
	postIt,
	presentShortcut,
	readCamera,
	readPresentation,
	readShape,
	rotationHandle,
	seed,
	setCamera,
	toScreen,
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
