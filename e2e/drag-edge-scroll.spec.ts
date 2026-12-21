import { expect, type Page, test } from '@playwright/test'
import type { Document, Shape } from '../src/core-pkg/board'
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
})
