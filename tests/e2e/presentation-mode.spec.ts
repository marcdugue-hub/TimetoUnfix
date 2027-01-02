import { expect, type Page, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	BOARD,
	bar,
	boardBackground,
	chooseLanguage,
	click,
	currentPage,
	drag,
	editingId,
	expectShown,
	frame,
	frameNameCenter,
	frameOnScreen,
	fullScreenCalls,
	installHostCommands,
	leaveFullScreen,
	modifier,
	openCards,
	openEditor,
	paged,
	pagedWithBackgrounds,
	pixelAt,
	postIt,
	presentationAnnounce,
	presentationIndicator,
	presentationNumber,
	presentationProgress,
	presentationStrokes,
	presentButton,
	presentShortcut,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	readTtufx,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	setWasFullScreen,
	shownSlide,
	startPresentation,
	switchPage,
	toScreen,
	undo,
} from './helpers'

/**
 * Spec `presentation` (change `presentation-mode`): the presentation of the sequence, full screen.
 * Each `test.describe` is a requirement, each test one of its scenarios. The stub host of
 * `installHostCommands` delivers the commands of the View menu and records the full screen calls.
 */

test.use({ locale: 'en-US' })

/** Guides off: a drag lands where the pointer says. */
const FREE = { nonOverlap: true, guides: false }

/** A frame of 1280 by 720 named after its id. */
function slide(id: string, x: number, y = 0, w = 1280, h = 720): Shape {
	return frame({ id, x, y, w, h, name: id })
}

/** One page of frames, with the transition cut unless said. */
function oneDeck(
	ids: string[],
	transition: 'cut' | 'animated' = 'cut',
	extra: Shape[] = [],
): Document {
	return {
		nextId: 100,
		settings: { ...FREE, transition },
		shapes: [...ids.map((id, i) => slide(id, i * 2000)), ...extra],
	}
}

/** Opens the editor with the stub host of the shell. */
async function openWithHost(page: Page): Promise<void> {
	await installHostCommands(page)
	await openEditor(page)
}

/** Focuses the board with a press on an empty place of it. */
async function focusBoard(page: Page): Promise<void> {
	await page.getByTestId('board').focus()
}

test.describe('The presentation starts from the panel, the keyboard and the menu', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('The shortcut starts at the first slide', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0), slide('B', 2000)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('C', 0)] }],
				{
					settings: FREE,
				},
			),
		)
		await switchPage(page, 'page-5')
		await focusBoard(page)
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect(await currentPage(page)).toBe('page-0')
	})

	test('Present from here starts at the selected frame', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C']))
		await setCamera(page, { x: 1900, y: -400, zoom: 0.5 })
		const name = await frameNameCenter(page, 'B')
		await page.mouse.click(name.x, name.y)
		expect(await selectedIds(page)).toEqual(['B'])
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here starts at the frame in view', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		// The board shows the document from x 1100 to x 3404: the whole of "B", a corner of "A".
		await setCamera(page, { x: 1100, y: -100, zoom: 0.5 })
		expect(await selectedIds(page)).toEqual([])
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here on a page without a visible frame', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 0), slide('C', 2000)] }],
				{
					settings: FREE,
				},
			),
		)
		await switchPage(page, 'page-5')
		await setCamera(page, { x: 50000, y: 50000, zoom: 1 })
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('B')
	})

	test('Present from here on a page without frames starts at the first slide', async ({ page }) => {
		await seed(
			page,
			paged([slide('A', 0)], [{ id: 'page-5', name: 'Page 2', shapes: [] }], { settings: FREE }),
		)
		await switchPage(page, 'page-5')
		await startPresentation(page, 'here')
		await expect.poll(() => shownSlide(page)).toBe('A')
	})

	test('Nothing starts without a frame', async ({ page }) => {
		await seed(page, { nextId: 100, settings: FREE, shapes: [postIt('P', 100, 100)] })
		await focusBoard(page)
		await presentShortcut(page)
		await startPresentation(page, 'first')
		await startPresentation(page, 'here')
		expect((await readPresentation(page)).running).toBe(false)
		await expect(page.getByTestId('palette')).toBeVisible()
		await expect(page.getByTestId('toolbar')).toBeVisible()
		await expect(page.getByTestId('board-page')).not.toHaveAttribute('data-presenting', /.*/)
	})

	test('The shortcut belongs to an open text', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [postIt('P', 300, 200)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const center = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBe('P')
		await presentShortcut(page)
		expect((await readPresentation(page)).running).toBe(false)
		expect(await editingId(page)).toBe('P')
	})

	test('Starting ends an open text', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [postIt('P', 300, 200)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const center = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(center.x, center.y)
		expect(await editingId(page)).toBe('P')
		await page.keyboard.type('Plan')
		await startPresentation(page, 'first')
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
	})

	test('The shortcut does nothing under a modal dialog', async ({ page }) => {
		await seed(page, oneDeck(['A']))
		await focusBoard(page)
		await page.keyboard.press('?')
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await presentShortcut(page)
		await startPresentation(page, 'first')
		expect((await readPresentation(page)).running).toBe(false)
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})
})

/**
 * The box the body of a shape is drawn in, in client pixels: the body alone, since the icon disc
 * of a Crew bar reaches beyond it.
 */
async function drawnBox(page: Page, id: string) {
	const box = await page
		.getByTestId(`shape-${id}`)
		.locator('[data-part="body"]')
		.first()
		.boundingBox()
	if (!box) throw new Error(`${id} is not drawn`)
	return box
}

/** Expects a box within `tolerance` pixels of the expected one. */
function expectBox(
	actual: { x: number; y: number; width: number; height: number },
	expected: { x: number; y: number; w: number; h: number },
	tolerance = 1,
): void {
	expect(Math.abs(actual.x - expected.x), 'left').toBeLessThanOrEqual(tolerance)
	expect(Math.abs(actual.y - expected.y), 'top').toBeLessThanOrEqual(tolerance)
	expect(Math.abs(actual.width - expected.w), 'width').toBeLessThanOrEqual(tolerance)
	expect(Math.abs(actual.height - expected.h), 'height').toBeLessThanOrEqual(tolerance)
}

/** The frame box under the presentation view, as `{ x, y, width, height }`. */
async function frameDrawn(page: Page, id: string) {
	const f = await frameOnScreen(page, id)
	return { x: f.left, y: f.top, width: f.w, height: f.h }
}

test.describe('The presentation shows the slide alone, full screen', () => {
	test.use({ viewport: { width: 1280, height: 800 } })

	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('No interface element is visible', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { ...FREE, grid: true, transition: 'cut' },
			shapes: [slide('A', 0), bar('K', undefined, 200, 300, 300, 44)],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 0.5 })
		await click(page, { x: 350, y: 322 })
		expect(await selectedIds(page)).toEqual(['K'])
		await expect(page.getByTestId('grid-layer')).toBeVisible()
		await openCards(page)
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		for (const id of [
			'palette',
			'toolbar',
			'page-control',
			'presentation-panel',
			'cards-dialog',
			'zoom-controls',
		])
			await expect(page.getByTestId(id), id).toBeHidden()
		await expect(page.locator('[data-outline-for]')).toBeHidden()
		for (const handle of await page.locator('[data-testid^="handle-"]').all())
			await expect(handle).toBeHidden()
		await expect(page.getByTestId('grid-layer')).toBeHidden()
		await expect(page.locator('[data-part="frame"]')).toBeHidden()
		await expect(page.getByTestId('shape-K')).toBeVisible()
	})

	test('The slide fills the screen', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [bar('K', undefined, 100, 100, 300, 44)]))
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expectBox(await frameDrawn(page, 'A'), { x: 0, y: 40, w: 1280, h: 720 })
		// The shapes are drawn under that view: the bar at (100, 100) of the frame.
		expectBox(await drawnBox(page, 'K'), { x: 100, y: 140, w: 300, h: 44 }, 2)
	})

	test('The outside of the frame is hidden', async ({ page }) => {
		// "A" fills the screen at 100 %, from y 40 to y 760. "K1" lies below it, at y 770 to 790
		// of the screen; "K2" crosses its bottom edge, from y 740 to y 780.
		await seed(
			page,
			oneDeck(['A'], 'cut', [
				bar('K1', undefined, 100, 730, 300, 20),
				bar('K2', undefined, 600, 700, 300, 40),
			]),
		)
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		const k1 = await drawnBox(page, 'K1')
		expectBox(k1, { x: 100, y: 770, w: 300, h: 20 }, 2)
		expect(await pixelAt(page, { x: 250, y: 780 })).toEqual(BOARD)
		expect(await pixelAt(page, { x: 750, y: 750 })).not.toEqual(BOARD)
		expect(await pixelAt(page, { x: 750, y: 770 })).toEqual(BOARD)
	})

	test('The zoom of a slide is not bound by the editor', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { ...FREE, transition: 'cut' },
			shapes: [slide('A', 500, 300, 80, 45), bar('K', undefined, 510, 310, 20, 5)],
		})
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect((await readPresentation(page)).view?.zoom).toBeCloseTo(16, 6)
		expectBox(await frameDrawn(page, 'A'), { x: 0, y: 40, w: 1280, h: 720 })
		expectBox(await drawnBox(page, 'K'), { x: 160, y: 200, w: 320, h: 80 }, 2)
	})

	test('The slide follows a resize of the window', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [bar('K', undefined, 0, 0, 640, 360)]))
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		await page.setViewportSize({ width: 1000, height: 800 })
		// 1000 / 1280 = 0.78125: the frame is 562.5 high, from y 118.75.
		await expect.poll(async () => Math.round((await frameDrawn(page, 'A')).width)).toBe(1000)
		expectBox(await frameDrawn(page, 'A'), { x: 0, y: 118.75, w: 1000, h: 562.5 })
		expectBox(await drawnBox(page, 'K'), { x: 0, y: 118.75, w: 500, h: 281.25 }, 2)
	})

	test('Presenting leaves the camera of the editor as it was', async ({ page }) => {
		await seed(page, oneDeck(['A'], 'cut', [bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expect(await readCamera(page)).toEqual({ x: 10, y: 20, zoom: 0.5 })
		expect((await readPresentation(page)).view?.zoom).toBeCloseTo(1, 6)
		expectBox(await drawnBox(page, 'K'), { x: 100, y: 140, w: 300, h: 44 }, 2)
	})
})

test.describe('The presentation shows the slide alone, full screen (web build)', () => {
	test.use({ viewport: { width: 1280, height: 800 } })

	test('A refused full screen leaves the presentation running', async ({ page }) => {
		await page.addInitScript(() => {
			Element.prototype.requestFullscreen = () =>
				Promise.reject(new TypeError('Permissions check failed'))
		})
		await openEditor(page)
		await seed(page, oneDeck(['A'], 'cut', [bar('K', undefined, 100, 100, 300, 44)]))
		await presentShortcut(page)
		await expect.poll(() => shownSlide(page)).toBe('A')
		expectBox(await frameDrawn(page, 'A'), { x: 0, y: 40, w: 1280, h: 720 })
		expectBox(await drawnBox(page, 'K'), { x: 100, y: 140, w: 300, h: 44 }, 2)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})
})

/** Selects the frame `id` with a press on its name, and starts the presentation from here. */
async function presentFrom(page: Page, id: string): Promise<void> {
	await setCamera(page, { x: 0, y: -2000, zoom: 0.1 })
	const name = await frameNameCenter(page, id)
	await page.mouse.click(name.x, name.y)
	expect(await selectedIds(page)).toEqual([id])
	await startPresentation(page, 'here')
	await expectShown(page, id)
}

test.describe('The keys and the click move through the slides', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('Right, Down, Page Down and Space go to the next slide', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C', 'D', 'E']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		const seen: (string | null)[] = []
		for (const key of ['ArrowRight', 'ArrowDown', 'PageDown', 'Space']) {
			await page.keyboard.press(key)
			seen.push(await shownSlide(page))
		}
		expect(seen).toEqual(['B', 'C', 'D', 'E'])
	})

	test('Left, Up, Page Up and Backspace go to the previous slide', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C', 'D', 'E']))
		await presentFrom(page, 'E')
		const seen: (string | null)[] = []
		for (const key of ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']) {
			await page.keyboard.press(key)
			seen.push(await shownSlide(page))
		}
		expect(seen).toEqual(['D', 'C', 'B', 'A'])
	})

	test('A click goes to the next slide', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.mouse.click(640, 360)
		expect(await shownSlide(page)).toBe('B')
	})

	test('Home and End go to the first and the last slide', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C']))
		await presentFrom(page, 'B')
		await page.keyboard.press('End')
		expect(await shownSlide(page)).toBe('C')
		await page.keyboard.press('Home')
		expect(await shownSlide(page)).toBe('A')
	})

	test('The ends do not wrap', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowLeft')
		expect(await shownSlide(page)).toBe('A')
		await page.keyboard.press('End')
		expect(await shownSlide(page)).toBe('B')
		await page.keyboard.press('ArrowRight')
		expect(await shownSlide(page)).toBe('B')
		expect((await readPresentation(page)).running).toBe(true)
	})

	test('A slide on another page switches the page', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0)],
				[
					{
						id: 'page-5',
						name: 'Page 2',
						shapes: [slide('B', 0), bar('K', undefined, 100, 100, 300, 44)],
					},
				],
				{ settings: { ...FREE, transition: 'cut' } },
			),
		)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await expect(page.getByTestId('shape-K')).toHaveCount(0)
		await page.keyboard.press('ArrowRight')
		expect(await shownSlide(page)).toBe('B')
		expect(await currentPage(page)).toBe('page-5')
		await expect(page.getByTestId('shape-K')).toBeVisible()
	})

	test('Other keys do nothing', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B'], 'cut', [bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 0, y: 0, zoom: 0.5 })
		await click(page, { x: 250, y: 122 })
		expect(await selectedIds(page)).toEqual(['K'])
		const before = { doc: await readDocument(page), history: await readHistory(page) }
		await presentShortcut(page)
		await expectShown(page, 'A')
		let chooser = false
		page.on('filechooser', () => {
			chooser = true
		})
		const mod = await modifier(page)
		for (const key of ['Delete', `${mod}+A`, `${mod}+S`, 'Tab', '?']) await page.keyboard.press(key)
		expect(await shownSlide(page)).toBe('A')
		await expect(page.getByTestId('help-dialog')).toBeHidden()
		expect(chooser).toBe(false)
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await readHistory(page)).toEqual(before.history)
		expect(await selectedIds(page)).toEqual(['K'])
	})
})

/** The view that fits a frame to a screen, centred (spec "The slide fills the screen"). */
function fitted(f: { x: number; y: number; w: number; h: number }, screen = { w: 1280, h: 720 }) {
	const zoom = Math.min(screen.w / f.w, screen.h / f.h)
	return {
		x: f.x + f.w / 2 - screen.w / 2 / zoom,
		y: f.y + f.h / 2 - screen.h / 2 / zoom,
		zoom,
	}
}

/** Expects the view of the presentation to be `expected`, within a hundredth of a unit. */
async function expectView(
	page: Page,
	expected: { x: number; y: number; zoom: number },
): Promise<void> {
	const view = (await readPresentation(page)).view
	expect(view?.x).toBeCloseTo(expected.x, 2)
	expect(view?.y).toBeCloseTo(expected.y, 2)
	expect(view?.zoom).toBeCloseTo(expected.zoom, 4)
}

test.describe('The transition follows the setting of the document', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.install()
		await openWithHost(page)
		// The time stands still between two steps of a test, so that "350 milliseconds later" is
		// exactly that, whatever the machine takes to send a key.
		const now = await page.evaluate(() => Date.now())
		await page.clock.pauseAt(now + 1000)
	})

	test('An animated transition glides to the next frame', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B'], 'animated'))
		await presentShortcut(page)
		await expectShown(page, 'A')
		const a = fitted({ x: 0, y: 0, w: 1280, h: 720 })
		const b = fitted({ x: 2000, y: 0, w: 1280, h: 720 })
		await expectView(page, a)
		await page.keyboard.press('ArrowRight')
		await page.clock.runFor(350)
		const middle = (await readPresentation(page)).view
		expect(middle?.x).toBeGreaterThan(a.x + 1)
		expect(middle?.x).toBeLessThan(b.x - 1)
		expect((await readPresentation(page)).transitioning).toBe(true)
		await page.clock.runFor(400)
		await expectView(page, b)
		expect((await readPresentation(page)).transitioning).toBe(false)
	})

	test('The zoom of a transition is even', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { ...FREE, transition: 'animated' },
			shapes: [slide('A', 0), slide('B', 2000, 0, 320, 180)],
		})
		await presentShortcut(page)
		await expectShown(page, 'A')
		expect((await readPresentation(page)).view?.zoom).toBeCloseTo(1, 6)
		await page.keyboard.press('ArrowRight')
		await page.clock.runFor(350)
		const zoom = (await readPresentation(page)).view?.zoom ?? 0
		expect(Math.abs(zoom - 2) / 2).toBeLessThan(0.01)
	})

	test('A key during a transition jumps to its end', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C'], 'animated'))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await page.clock.runFor(200)
		await page.keyboard.press('ArrowRight')
		await expectView(page, fitted({ x: 2000, y: 0, w: 1280, h: 720 }))
		expect(await shownSlide(page)).toBe('C')
		await page.clock.runFor(750)
		await expectView(page, fitted({ x: 4000, y: 0, w: 1280, h: 720 }))
	})

	test('A cut transition is immediate', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B'], 'cut'))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await expectView(page, fitted({ x: 2000, y: 0, w: 1280, h: 720 }))
		expect((await readPresentation(page)).transitioning).toBe(false)
	})

	test('Reduced motion cuts', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await seed(page, oneDeck(['A', 'B'], 'animated'))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await expectView(page, fitted({ x: 2000, y: 0, w: 1280, h: 720 }))
		expect((await readPresentation(page)).transitioning).toBe(false)
	})

	test('Another page is reached with a cut', async ({ page }) => {
		await seed(
			page,
			paged([slide('A', 0)], [{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 3000, 500)] }], {
				settings: { ...FREE, transition: 'animated' },
			}),
		)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		expect(await currentPage(page)).toBe('page-5')
		await expectView(page, fitted({ x: 3000, y: 500, w: 1280, h: 720 }))
		expect((await readPresentation(page)).transitioning).toBe(false)
	})
})

/** The box of an element, which must be drawn. */
async function boxOf(locator: import('@playwright/test').Locator) {
	const box = await locator.boundingBox()
	if (!box) throw new Error('not drawn')
	return box
}

test.describe('The slide number and the progress bar show the position', () => {
	test.use({ viewport: { width: 1200, height: 800 } })

	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('The number and the bar show the position', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C', 'D']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await expect(presentationNumber(page)).toHaveText('1 / 4')
		const number = await boxOf(presentationNumber(page))
		expect(Math.abs(number.x + number.width - (1200 - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(number.y + number.height - (800 - 12))).toBeLessThanOrEqual(1)
		const bar = await boxOf(presentationProgress(page))
		expect(bar).toEqual({ x: 0, y: 797, width: 300, height: 3 })
		const style = await presentationNumber(page).evaluate((n) => {
			const c = getComputedStyle(n)
			return { size: c.fontSize, color: c.color, opacity: c.opacity, events: c.pointerEvents }
		})
		expect(style).toEqual({
			size: '13px',
			color: 'rgb(31, 31, 31)',
			opacity: '0.7',
			events: 'none',
		})
		const barStyle = await presentationProgress(page).evaluate((n) => {
			const c = getComputedStyle(n)
			return { color: c.backgroundColor, opacity: c.opacity, events: c.pointerEvents }
		})
		expect(barStyle).toEqual({ color: 'rgb(47, 128, 237)', opacity: '0.6', events: 'none' })
	})

	test('The number and the bar follow the navigation', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C', 'D']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('End')
		await expect(presentationNumber(page)).toHaveText('4 / 4')
		expect((await boxOf(presentationProgress(page))).width).toBe(1200)
	})

	test('The number and the bar stay visible', async ({ page }) => {
		await page.clock.install()
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.clock.runFor(10_000)
		await expect(presentationNumber(page)).toBeVisible()
		await expect(presentationProgress(page)).toBeVisible()
	})
})

/** The interface of the editor is shown: the palette, the top bar and the zoom controls. */
async function expectInterface(page: Page): Promise<void> {
	for (const id of ['palette', 'toolbar', 'zoom-controls'])
		await expect(page.getByTestId(id), id).toBeVisible()
	await expect(page.getByTestId('board-page')).not.toHaveAttribute('data-presenting', /.*/)
}

test.describe('Escape ends the presentation and gives the session back', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('Escape gives back the camera, the selection and the tool', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B', 'C'], 'cut', [bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: -200, zoom: 0.5 })
		await click(page, { x: 250, y: 122 })
		expect(await selectedIds(page)).toEqual(['K'])
		await armTool(page, 'crewBar')
		const before = { camera: await readCamera(page), history: await readHistory(page) }
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'C')
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await selectedIds(page)).toEqual(['K'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
		expect(await readHistory(page)).toEqual(before.history)
		// The board is drawn under the camera of the editor again.
		const k = await toScreen(page, { x: 100, y: 100 })
		expectBox(await drawnBox(page, 'K'), { x: k.x, y: k.y, w: 150, h: 22 }, 2)
	})

	test('Escape gives back the page', async ({ page }) => {
		await seed(
			page,
			paged(
				[slide('A', 0), bar('K', undefined, 100, 1000, 300, 44)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 0)] }],
				{ settings: { ...FREE, transition: 'cut' } },
			),
		)
		await setCamera(page, { x: 10, y: 600, zoom: 0.5 })
		await click(page, { x: 250, y: 1022 })
		expect(await selectedIds(page)).toEqual(['K'])
		const camera = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'B')
		expect(await currentPage(page)).toBe('page-5')
		await page.keyboard.press('Escape')
		expect(await currentPage(page)).toBe('page-0')
		expect(await readCamera(page)).toEqual(camera)
		expect(await selectedIds(page)).toEqual(['K'])
	})

	test('Escape gives back the interface', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await startPresentation(page, 'button')
		await expectShown(page, 'A')
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		await expectInterface(page)
		await expect(page.getByTestId('presentation-panel')).toBeVisible()
		await expect(presentButton(page)).toBeFocused()
	})

	test('Escape during a transition ends at once', async ({ page }) => {
		await page.clock.install()
		await seed(page, oneDeck(['A', 'B'], 'animated', [bar('K', undefined, 100, 100, 300, 44)]))
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const now = await page.evaluate(() => Date.now())
		await page.clock.pauseAt(now + 1000)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('ArrowRight')
		await page.clock.runFor(200)
		expect((await readPresentation(page)).transitioning).toBe(true)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		await page.clock.runFor(700)
		const k = await toScreen(page, { x: 100, y: 100 })
		expectBox(await drawnBox(page, 'K'), { x: k.x, y: k.y, w: 150, h: 22 }, 2)
		expect(await readCamera(page)).toEqual({ x: 10, y: 20, zoom: 0.5 })
	})

	test('Leaving full screen ends the presentation', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await leaveFullScreen(page)
		expect((await readPresentation(page)).running).toBe(false)
		await expectInterface(page)
	})
})

test.describe('The window goes full screen for a presentation', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('Presenting asks the host for full screen and Escape gives it back', async ({ page }) => {
		await seed(page, oneDeck(['A']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		expect(await fullScreenCalls(page)).toEqual([true])
		await page.keyboard.press('Escape')
		await expect.poll(() => fullScreenCalls(page)).toEqual([true, false])
	})

	test('A window already full screen stays full screen', async ({ page }) => {
		await setWasFullScreen(page, true)
		await seed(page, oneDeck(['A']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await fullScreenCalls(page)).toEqual([true])
	})

	test('The host tells the page that the window left full screen', async ({ page }) => {
		await seed(page, oneDeck(['A']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await leaveFullScreen(page)
		expect((await readPresentation(page)).running).toBe(false)
		await expectInterface(page)
		expect(await fullScreenCalls(page)).toEqual([true])
	})
})

/** Draws with the pointer from `from` to `to`, in client pixels, in ten steps. */
async function stroke(
	page: Page,
	from: { x: number; y: number },
	to: { x: number; y: number },
): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.mouse.down()
	await page.mouse.move(to.x, to.y, { steps: 10 })
	await page.mouse.up()
}

/** The paths of the strokes drawn now. */
const strokePaths = (page: Page) => presentationStrokes(page).locator('path')

test.describe('The highlighter draws over the slides until the end', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('H turns the highlighter on and off', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await expect(presentationIndicator(page)).toHaveCount(0)
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		expect((await readPresentation(page)).highlighter).toBe(true)
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toHaveCount(0)
		expect((await readPresentation(page)).highlighter).toBe(false)
		expect(await shownSlide(page)).toBe('A')
	})

	test('A drag draws a yellow stroke', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 400, y: 360 }, { x: 600, y: 360 })
		expect(await shownSlide(page)).toBe('A')
		expect((await readPresentation(page)).strokes).toBe(1)
		await expect(strokePaths(page)).toHaveCount(1)
		await expect(presentationStrokes(page)).toHaveAttribute('opacity', '0.45')
		const zoom = (await readPresentation(page)).view?.zoom ?? 0
		const path = await strokePaths(page)
			.first()
			.evaluate((n) => ({
				stroke: n.getAttribute('stroke'),
				width: Number(n.getAttribute('stroke-width')),
				cap: n.getAttribute('stroke-linecap'),
				join: n.getAttribute('stroke-linejoin'),
				fill: n.getAttribute('fill'),
			}))
		expect(path).toEqual({
			stroke: '#ffe14d',
			width: 18 / zoom,
			cap: 'round',
			join: 'round',
			fill: 'none',
		})
		const box = await strokePaths(page).first().boundingBox()
		expect(Math.round(box?.width ?? 0)).toBe(200 + 18)
		expect(
			await page.getByTestId('presentation-view').evaluate((n) => getComputedStyle(n).cursor),
		).toBe('crosshair')
	})

	test('Overlapping strokes do not darken', async ({ page }) => {
		await seed(page, oneDeck(['A']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 300, y: 360 }, { x: 700, y: 360 })
		await stroke(page, { x: 500, y: 200 }, { x: 500, y: 520 })
		const alone = await pixelAt(page, { x: 350, y: 360 })
		expect(alone).not.toEqual(BOARD)
		expect(await pixelAt(page, { x: 500, y: 360 })).toEqual(alone)
	})

	test('A stroke stays with its slide', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 400, y: 360 }, { x: 600, y: 400 })
		const drawn = await strokePaths(page).first().boundingBox()
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'B')
		await page.keyboard.press('ArrowLeft')
		await expectShown(page, 'A')
		await expect(strokePaths(page)).toHaveCount(1)
		expect(await strokePaths(page).first().boundingBox()).toEqual(drawn)
	})

	test('E erases every stroke', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 400, y: 360 }, { x: 600, y: 360 })
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'B')
		await stroke(page, { x: 400, y: 300 }, { x: 600, y: 300 })
		expect((await readPresentation(page)).strokes).toBe(2)
		await page.keyboard.press('e')
		expect((await readPresentation(page)).strokes).toBe(0)
		await expect(strokePaths(page)).toHaveCount(0)
		await page.keyboard.press('ArrowLeft')
		await expectShown(page, 'A')
		await expect(strokePaths(page)).toHaveCount(0)
		expect((await readPresentation(page)).running).toBe(true)
	})

	test('The strokes go with the presentation', async ({ page }) => {
		await seed(page, oneDeck(['A', 'B']))
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 400, y: 360 }, { x: 600, y: 360 })
		await expect(strokePaths(page)).toHaveCount(1)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		await expect(strokePaths(page)).toHaveCount(0)
		await presentShortcut(page)
		await expectShown(page, 'A')
		expect((await readPresentation(page)).strokes).toBe(0)
		await expect(strokePaths(page)).toHaveCount(0)
	})
})

test.describe('The highlighter draws over the slides until the end (saved file)', () => {
	test('The strokes are never saved', async ({ page }) => {
		await openEditor(page)
		await seed(page, oneDeck(['A'], 'cut', [bar('K', undefined, 100, 300, 300, 44)]))
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await drag(page, { x: 250, y: 322 }, { x: 250, y: 422 })
		const moved = await readShape(page, 'K')
		expect(moved.y).toBe(400)
		const before = await readDocument(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(presentationIndicator(page)).toBeVisible()
		await stroke(page, { x: 400, y: 360 }, { x: 600, y: 360 })
		expect((await readPresentation(page)).strokes).toBe(1)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		const saved = readTtufx((await saveFile(page)).bytes)
		// The file writes an absent parent as null, the page reads it as undefined: both are none.
		const plain = (shapes: Shape[]) =>
			shapes.map(({ parent, ...rest }) => ({ ...rest, parent: parent ?? null }))
		expect(plain(saved.document.shapes)).toEqual(plain(before.shapes))
		expect(JSON.stringify(saved.document)).not.toContain('ffe14d')
		await undo(page)
		expect((await readShape(page, 'K')).y).toBe(300)
	})
})

/** Two frames named "Intro" and "Plan", the transition cut. */
function introAndPlan(): Document {
	return {
		nextId: 100,
		settings: { ...FREE, transition: 'cut' },
		shapes: [
			frame({ id: 'A', x: 0, y: 0, name: 'Intro' }),
			frame({ id: 'B', x: 2000, y: 0, name: 'Plan' }),
		],
	}
}

test.describe('The presentation is accessible and speaks both languages', () => {
	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	test('The slide is announced', async ({ page }) => {
		await seed(page, introAndPlan())
		await presentShortcut(page)
		await expectShown(page, 'A')
		const region = page.getByRole('region', { name: 'Presentation', exact: true })
		await expect(region).toBeVisible()
		await expect(presentationAnnounce(page)).toHaveAttribute('aria-live', 'polite')
		await expect(region.getByTestId('presentation-announce')).toHaveText('Slide 1 of 2: Intro')
		await page.keyboard.press('ArrowRight')
		await expect(presentationAnnounce(page)).toHaveText('Slide 2 of 2: Plan')
	})

	test('The presentation speaks French', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await seed(page, introAndPlan())
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		await expect(page.getByRole('region', { name: 'Présentation', exact: true })).toBeVisible()
		await expect(presentationAnnounce(page)).toHaveText('Diapositive 1 sur 2 : Intro')
		await expect(page.getByRole('img', { name: 'Surligneur', exact: true })).toBeVisible()
	})
})

test.describe('A slide shows the background color of its page', () => {
	test.use({ viewport: { width: 1280, height: 800 } })

	test.beforeEach(async ({ page }) => {
		await openWithHost(page)
	})

	const rgb = (hex: string) => ({
		r: Number.parseInt(hex.slice(1, 3), 16),
		g: Number.parseInt(hex.slice(3, 5), 16),
		b: Number.parseInt(hex.slice(5, 7), 16),
	})

	test('The slide is drawn on the color of its page', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[slide('A', 0), bar('K', undefined, 100, 300, 300, 44)],
				[],
				['#d6edfe'],
				{
					settings: { ...FREE, transition: 'cut' },
				},
			),
		)
		await presentShortcut(page)
		await expectShown(page, 'A')
		// "A" fills the screen at 100 %, from y 40 to y 760: the middle of its right half.
		expect(await pixelAt(page, { x: 960, y: 400 })).toEqual(rgb('#d6edfe'))
	})

	test('The cover around the slide stays the board grey', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds([slide('A', 0)], [], ['#000000'], {
				settings: { ...FREE, transition: 'cut' },
			}),
		)
		await presentShortcut(page)
		await expectShown(page, 'A')
		for (const at of [
			{ x: 5, y: 5 },
			{ x: 640, y: 20 },
			{ x: 1275, y: 35 },
		])
			expect(await pixelAt(page, at)).toEqual(BOARD)
		expect(await pixelAt(page, { x: 640, y: 400 })).toEqual(rgb('#000000'))
	})

	test('Each slide takes the color of its own page', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[slide('A', 0)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 0)] }],
				['#ffe2df'],
				{ settings: { ...FREE, transition: 'cut' } },
			),
		)
		await presentShortcut(page)
		await expectShown(page, 'A')
		expect(await pixelAt(page, { x: 640, y: 400 })).toEqual(rgb('#ffe2df'))
		await page.keyboard.press('ArrowRight')
		await expectShown(page, 'B')
		await expect.poll(() => pixelAt(page, { x: 640, y: 400 })).toEqual(BOARD)
	})

	test('Escape gives back the board on the color of its page', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[bar('K', undefined, 100, 100, 300, 44)],
				[{ id: 'page-5', name: 'Page 2', shapes: [slide('B', 0)] }],
				['#ffe2df'],
				{ settings: { ...FREE, transition: 'cut' } },
			),
		)
		await focusBoard(page)
		await presentShortcut(page)
		await expectShown(page, 'B')
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		await expect.poll(() => currentPage(page)).toBe('page-0')
		await expect.poll(() => boardBackground(page)).toBe('#ffe2df')
	})
})
