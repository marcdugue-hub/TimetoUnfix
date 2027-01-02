import { type Browser, expect, type Locator, type Page, test } from '@playwright/test'
import {
	centerOf,
	dragShapeBy,
	drawnBrush,
	editingId,
	editorText,
	eventLog,
	make,
	openEditor,
	pagesNamed,
	postIt,
	pressEscape,
	readCamera,
	readShape,
	readShapes,
	seed,
	selectedIds,
	toScreen,
	undo,
	withHiddenTools,
} from './helpers'
import { linkOf } from './helpers/link'
import { joinBoard, leave, placesOf, uniqueBoard } from './helpers/participants'
import {
	doubleTap,
	endTouches,
	PHONE,
	phonePage,
	pinch,
	secondFinger,
	swipe,
	TABLET,
	tabletPage,
	tap,
} from './helpers/touch'

/**
 * The touch input of the board page (change `mobile-touch`, spec `touch-input`): phone and tablet
 * contexts of Chromium (design D11), fingers through `page.touchscreen` and the DevTools protocol.
 */

const notice = (page: Page) => page.getByText('View only on a phone')
const touchTools = (page: Page) => page.getByRole('toolbar', { name: 'Touch tools' })
const mainToolbar = (page: Page) => page.getByTestId('toolbar')
const palette = (page: Page) => page.getByTestId('palette')
const zoomControls = (page: Page) => page.getByTestId('zoom-controls')

/** A Post-it "P" at (200, 200), 200 by 200. */
const ONE_NOTE = { shapes: [postIt('P', 200, 200)] }

test.describe('The page knows whether it runs on a phone, a tablet or a desktop', () => {
	test('A phone shows the view-only notice and no editing toolbar', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await phonePage(browser)
		await expect(notice(page)).toBeVisible()
		await expect(mainToolbar(page)).toHaveCount(0)
		await expect(palette(page)).toHaveCount(0)
		await expect(zoomControls(page)).toHaveCount(0)
		await expect(touchTools(page)).toHaveCount(0)
		await page.context().close()
	})

	test('A tablet shows the touch toolbar instead of the shape palette', {
		tag: '@tap-only',
	}, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		await tap(page, await toScreen(page, await centerOf(page, 'P')))
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(touchTools(page)).toBeVisible()
		for (const name of ['Post-it', 'Edit text', 'Undo', 'Redo']) {
			await expect(touchTools(page).getByRole('button', { name, exact: true })).toBeVisible()
		}
		await expect(palette(page)).toHaveCount(0)
		await expect(page.getByTestId('post-it-toolbar')).toHaveCount(0)
		await expect(notice(page)).toHaveCount(0)
		await page.context().close()
	})

	test('A desktop keeps its toolbars', { tag: '@tap-only' }, async ({ page }) => {
		await openEditor(page)
		await expect(mainToolbar(page)).toBeVisible()
		await expect(palette(page)).toBeVisible()
		await expect(zoomControls(page)).toBeVisible()
		await expect(touchTools(page)).toHaveCount(0)
		await expect(notice(page)).toHaveCount(0)
	})
})

const undoButton = (page: Page) =>
	touchTools(page).getByRole('button', { name: 'Undo', exact: true })
const redoButton = (page: Page) =>
	touchTools(page).getByRole('button', { name: 'Redo', exact: true })

/** The centre of a button on the screen, for a tap of a finger. */
async function buttonCentre(button: Locator): Promise<{ x: number; y: number }> {
	const box = await button.boundingBox()
	if (!box) throw new Error('the button is not shown')
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A tablet page holding the Post-it "P" at (200, 200), selected by a tap. */
async function tabletWithSelectedNote(browser: Browser): Promise<Page> {
	const page = await tabletPage(browser)
	await seed(page, ONE_NOTE)
	await tap(page, await toScreen(page, await centerOf(page, 'P')))
	expect(await selectedIds(page)).toEqual(['P'])
	return page
}

test.describe('One finger on the background pans the board', () => {
	test('A swipe on the background pans the board', async ({ browser }) => {
		const page = await tabletWithSelectedNote(browser)
		const before = await toScreen(page, { x: 200, y: 200 })
		const from = await toScreen(page, { x: 600, y: 600 })
		await swipe(page, from, { x: from.x - 100, y: from.y })
		const after = await toScreen(page, { x: 200, y: 200 })
		expect(after.x).toBeCloseTo(before.x - 100, 0)
		expect(after.y).toBeCloseTo(before.y, 0)
		const p = await readShape(page, 'P')
		expect({ x: p.x, y: p.y }).toEqual({ x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(undoButton(page)).toBeDisabled()
		await page.context().close()
	})

	test('A tap on the background clears the selection', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await tabletWithSelectedNote(browser)
		await tap(page, await toScreen(page, { x: 600, y: 600 }))
		expect(await selectedIds(page)).toEqual([])
		await page.context().close()
	})
})

test.describe('Two fingers zoom and pan the board', () => {
	test('Spreading two fingers zooms in about their midpoint', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		expect((await readCamera(page)).zoom).toBe(1)
		const point = { x: 300, y: 300 }
		const centre = await toScreen(page, point)
		await pinch(page, centre, 100, 200)
		expect((await readCamera(page)).zoom).toBeCloseTo(2, 2)
		const now = await toScreen(page, point)
		expect(now.x).toBeCloseTo(centre.x, 0)
		expect(now.y).toBeCloseTo(centre.y, 0)
		await expect(undoButton(page)).toBeDisabled()
		await page.context().close()
	})

	test('Moving two fingers together pans the board', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		const before = await toScreen(page, { x: 200, y: 200 })
		const centre = await toScreen(page, { x: 600, y: 500 })
		await pinch(page, centre, 100, 100, { to: { x: centre.x, y: centre.y + 80 } })
		expect((await readCamera(page)).zoom).toBeCloseTo(1, 3)
		const after = await toScreen(page, { x: 200, y: 200 })
		expect(after.x).toBeCloseTo(before.x, 0)
		expect(after.y).toBeCloseTo(before.y + 80, 0)
		await page.context().close()
	})

	test('A pinch stops at the zoom bounds', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [] })
		const box = await page.getByTestId('board').boundingBox()
		if (!box) throw new Error('the board is not drawn')
		const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
		const zooms: number[] = []
		for (let i = 0; i < 4; i++) {
			await pinch(page, centre, 400, 40)
			zooms.push((await readCamera(page)).zoom)
		}
		expect(zooms[0]).toBeCloseTo(0.1, 3)
		expect(zooms.slice(1)).toEqual([0.05, 0.05, 0.05])
		zooms.length = 0
		for (let i = 0; i < 5; i++) {
			await pinch(page, centre, 40, 400)
			zooms.push((await readCamera(page)).zoom)
		}
		expect(zooms[0]).toBeCloseTo(0.5, 3)
		expect(zooms[1]).toBeCloseTo(5, 3)
		expect(zooms.slice(2)).toEqual([8, 8, 8])
		await page.context().close()
	})

	test('Two fingers zoom a phone page', async ({ browser }) => {
		const page = await phonePage(browser)
		await seed(page, ONE_NOTE)
		expect((await readCamera(page)).zoom).toBe(1)
		await pinch(page, await toScreen(page, await centerOf(page, 'P')), 100, 200)
		expect((await readCamera(page)).zoom).toBeCloseTo(2, 2)
		const p = await readShape(page, 'P')
		expect({ x: p.x, y: p.y }).toEqual({ x: 200, y: 200 })
		await page.context().close()
	})

	test('A second finger cancels the drag of a shape', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		const from = await toScreen(page, await centerOf(page, 'P'))
		const to = { x: from.x + 100, y: from.y }
		await swipe(page, from, to, { lift: false })
		await secondFinger(page, to, { x: to.x + 150, y: to.y + 150 })
		const p = await readShape(page, 'P')
		expect({ x: p.x, y: p.y }).toEqual({ x: 200, y: 200 })
		await expect(undoButton(page)).toBeDisabled()
		await page.context().close()
	})
})

test.describe('A finger shows no pointer to the others', () => {
	test('A swipe of a guest shows no pointer', async ({ browser }) => {
		const board = uniqueBoard('swipe shows no pointer')
		const ada = await joinBoard(browser, board, { role: 'owner' })
		const bob = await joinBoard(browser, board, { role: 'guest', device: TABLET })
		const from = await toScreen(bob, { x: 600, y: 600 })
		// The finger stays down: the release of a finger also leaves the board, which takes a
		// pointer away, so a pointer sent by the swipe shows while the finger is down.
		await swipe(bob, from, { x: from.x - 100, y: from.y + 50 }, { lift: false })
		// The guest of an address has no name: its pointer would be labelled "Guest". Ada's page
		// must show no pointer at all, a moment after the swipe.
		await ada.waitForTimeout(1_000)
		await expect(ada.getByTestId('presence-cursor')).toHaveCount(0)
		await endTouches(bob)
		await leave([ada, bob])
	})
})

/**
 * An owner on a desktop who made a Post-it, and a guest on a phone that holds it, on one online
 * board. Returns both pages and the id of the Post-it.
 */
async function ownerAndPhone(
	browser: Browser,
	title: string,
	opts: { link?: boolean } = {},
): Promise<{ ada: Page; bob: Page; id: string }> {
	const board = uniqueBoard(title)
	const ada = await joinBoard(browser, board, { role: 'owner' })
	const bob = await joinBoard(browser, board, { role: 'guest', device: PHONE, link: opts.link })
	// Within the 390 pixels of the phone's width.
	const id = await make(ada, 'postIt', { x: 150, y: 300 })
	// The first Escape closes the text, the second clears the selection: Ada holds nothing.
	await pressEscape(ada)
	await pressEscape(ada)
	expect(await selectedIds(ada)).toEqual([])
	await expect.poll(async () => (await placesOf(bob)).map((s) => s.id)).toEqual([id])
	return { ada, bob, id }
}

/** Any lock badge "Selected by …" on a page. */
const anyLock = (page: Page) => page.getByRole('img', { name: /^Selected by/ })

test.describe('A phone is view only', () => {
	test('A tap on a phone selects nothing', { tag: '@tap-only' }, async ({ browser }) => {
		const { ada, bob, id } = await ownerAndPhone(browser, 'tap on a phone')
		await tap(bob, await toScreen(bob, await centerOf(bob, id)))
		await bob.waitForTimeout(1_000)
		expect(await selectedIds(bob)).toEqual([])
		await expect(anyLock(ada)).toHaveCount(0)
		await leave([ada, bob])
	})

	test('A swipe from a shape on a phone pans the board', async ({ browser }) => {
		const { ada, bob, id } = await ownerAndPhone(browser, 'swipe on a phone')
		const before = await readShape(bob, id)
		const corner = await toScreen(bob, { x: before.x, y: before.y })
		const from = await toScreen(bob, await centerOf(bob, id))
		await swipe(bob, from, { x: from.x + 100, y: from.y })
		const now = await toScreen(bob, { x: before.x, y: before.y })
		expect(now.x).toBeCloseTo(corner.x + 100, 0)
		expect(now.y).toBeCloseTo(corner.y, 0)
		const after = await readShape(bob, id)
		expect({ x: after.x, y: after.y }).toEqual({ x: before.x, y: before.y })
		await ada.waitForTimeout(1_000)
		const seen = await readShape(ada, id)
		expect({ x: seen.x, y: seen.y }).toEqual({ x: before.x, y: before.y })
		await leave([ada, bob])
	})

	test('A double tap on a phone opens no text', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await phonePage(browser)
		await seed(page, ONE_NOTE)
		await doubleTap(page, await toScreen(page, await centerOf(page, 'P')))
		await page.waitForTimeout(300)
		expect(await editingId(page)).toBeNull()
		expect(await selectedIds(page)).toEqual([])
		await page.context().close()
	})

	test('A phone stays view only after a reconnection', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const { ada, bob, id } = await ownerAndPhone(browser, 'phone reconnects', { link: true })
		const link = linkOf(bob)
		link.refuse(1_000)
		await link.cut()
		await expect(bob.getByTestId('reconnect-banner')).toBeVisible()
		link.refuse(0)
		await expect(bob.getByTestId('reconnect-banner')).toHaveCount(0, { timeout: 15_000 })
		const before = await readShape(bob, id)
		// A mouse paired with the phone: a finger never reaches the core on a phone.
		const from = await toScreen(bob, await centerOf(bob, id))
		await bob.mouse.move(from.x, from.y)
		await bob.mouse.down()
		await bob.mouse.move(from.x + 50, from.y, { steps: 5 })
		await bob.mouse.move(from.x + 100, from.y, { steps: 5 })
		await bob.mouse.up()
		const after = await readShape(bob, id)
		expect({ x: after.x, y: after.y }).toEqual({ x: before.x, y: before.y })
		await ada.waitForTimeout(1_000)
		const seen = await readShape(ada, id)
		expect({ x: seen.x, y: seen.y }).toEqual({ x: before.x, y: before.y })
		await leave([ada, bob])
	})
})

test.describe('A finger edits on a tablet', () => {
	test('A tap on a shape selects it on a tablet', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		await tap(page, await toScreen(page, await centerOf(page, 'P')))
		expect(await selectedIds(page)).toEqual(['P'])
		await page.context().close()
	})

	test('A finger drags a shape on a tablet', async ({ browser }) => {
		const board = uniqueBoard('finger drags on a tablet')
		const ada = await joinBoard(browser, board, { role: 'owner' })
		const bob = await joinBoard(browser, board, { role: 'guest', device: TABLET })
		const id = await make(ada, 'postIt', { x: 400, y: 300 })
		await pressEscape(ada)
		await pressEscape(ada)
		await expect.poll(async () => (await placesOf(bob)).map((s) => s.id)).toEqual([id])
		const before = await readShape(bob, id)
		const corner = await toScreen(bob, { x: before.x, y: before.y })
		const from = await toScreen(bob, await centerOf(bob, id))
		await swipe(bob, from, { x: from.x + 150, y: from.y })
		const after = await readShape(bob, id)
		const moved = await toScreen(bob, { x: after.x, y: after.y })
		expect(moved.x).toBeCloseTo(corner.x + 150, 0)
		expect(moved.y).toBeCloseTo(corner.y, 0)
		await expect
			.poll(async () => {
				const seen = await readShape(ada, id)
				return { x: seen.x, y: seen.y }
			})
			.toEqual({ x: after.x, y: after.y })
		await leave([ada, bob])
	})

	test('Undo and Redo take back and replay the drag of a finger', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		const corner = await toScreen(page, { x: 200, y: 200 })
		const from = await toScreen(page, await centerOf(page, 'P'))
		await swipe(page, from, { x: from.x + 150, y: from.y })
		const dragged = await readShape(page, 'P')
		expect((await toScreen(page, { x: dragged.x, y: dragged.y })).x).toBeCloseTo(corner.x + 150, 0)
		await expect(undoButton(page)).toBeEnabled()
		await tap(page, await buttonCentre(undoButton(page)))
		const undone = await readShape(page, 'P')
		expect({ x: undone.x, y: undone.y }).toEqual({ x: 200, y: 200 })
		await expect(redoButton(page)).toBeEnabled()
		await tap(page, await buttonCentre(redoButton(page)))
		const redone = await readShape(page, 'P')
		expect((await toScreen(page, { x: redone.x, y: redone.y })).x).toBeCloseTo(corner.x + 150, 0)
		await page.context().close()
	})

	test('A double tap opens the text of a Post-it', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [postIt('P', 200, 200, 200, 200, 'A')] })
		await doubleTap(page, await toScreen(page, await centerOf(page, 'P')))
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		await page.keyboard.type('B')
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		await tap(page, await toScreen(page, { x: 700, y: 700 }))
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('AB')
		await page.context().close()
	})

	test('Undo takes back a text typed on a tablet', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [postIt('P', 200, 200, 200, 200, 'A')] })
		await doubleTap(page, await toScreen(page, await centerOf(page, 'P')))
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		await page.keyboard.type('B')
		await tap(page, await toScreen(page, { x: 700, y: 700 }))
		expect((await readShape(page, 'P')).text).toBe('AB')
		await tap(page, await buttonCentre(undoButton(page)))
		expect((await readShape(page, 'P')).text).toBe('A')
		await tap(page, await buttonCentre(redoButton(page)))
		expect((await readShape(page, 'P')).text).toBe('AB')
		await page.context().close()
	})
})

const editTextButton = (page: Page) =>
	touchTools(page).getByRole('button', { name: 'Edit text', exact: true })
const postItButton = (page: Page) =>
	touchTools(page).getByRole('button', { name: 'Post-it', exact: true })

test.describe('A tablet has a minimal touch toolbar', () => {
	test('The Post-it button creates a Post-it at the next tap', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [] })
		await tap(page, await buttonCentre(postItButton(page)))
		await expect(postItButton(page)).toHaveAttribute('aria-pressed', 'true')
		await tap(page, await toScreen(page, { x: 500, y: 500 }))
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['postIt'])
		const [created] = shapes
		if (!created) throw new Error('no Post-it')
		expect(created.x + created.w / 2).toBeCloseTo(500, 0)
		expect(created.y + created.h / 2).toBeCloseTo(500, 0)
		expect(await selectedIds(page)).toEqual([created.id])
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		await page.keyboard.type('Idea')
		await expect(postItButton(page)).toHaveAttribute('aria-pressed', 'false')
		await tap(page, await toScreen(page, { x: 800, y: 800 }))
		expect((await readShape(page, created.id)).text).toBe('Idea')
		await page.context().close()
	})

	test('Undo removes the created Post-it and Redo brings it back', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [] })
		await tap(page, await buttonCentre(postItButton(page)))
		await tap(page, await toScreen(page, { x: 500, y: 500 }))
		await tap(page, await toScreen(page, { x: 800, y: 800 }))
		expect(await editingId(page)).toBeNull()
		const created = await readShapes(page)
		expect(created.map((s) => s.kind)).toEqual(['postIt'])
		await tap(page, await buttonCentre(undoButton(page)))
		expect(await readShapes(page)).toEqual([])
		await tap(page, await buttonCentre(redoButton(page)))
		const back = await readShapes(page)
		expect(back.map(({ id, x, y }) => ({ id, x, y }))).toEqual(
			created.map(({ id, x, y }) => ({ id, x, y })),
		)
		await page.context().close()
	})

	test('Edit text opens the text of the selected shape', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		await tap(page, await toScreen(page, await centerOf(page, 'P')))
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(editTextButton(page)).toBeEnabled()
		await tap(page, await buttonCentre(editTextButton(page)))
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		await page.keyboard.type('B')
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
		expect(await editorText(page)).toBe('B')
		await page.context().close()
	})

	test('Edit text is disabled with no selection', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		expect(await selectedIds(page)).toEqual([])
		await expect(editTextButton(page)).toBeDisabled()
		await page.context().close()
	})

	test('Undo and Redo are disabled with nothing to take back', { tag: '@tap-only' }, async ({
		browser,
	}) => {
		const page = await tabletPage(browser)
		await expect(undoButton(page)).toBeDisabled()
		await expect(redoButton(page)).toBeDisabled()
		await page.context().close()
	})

	test('Undo on a tablet takes back only its own gesture', async ({ browser }) => {
		const board = uniqueBoard('tablet undo own gesture')
		const ada = await joinBoard(browser, board, { role: 'owner' })
		const bob = await joinBoard(browser, board, { role: 'guest', device: TABLET })
		const x = await make(ada, 'postIt', { x: 250, y: 300 })
		await pressEscape(ada)
		const y = await make(ada, 'postIt', { x: 600, y: 300 })
		await pressEscape(ada)
		await pressEscape(ada)
		await expect.poll(async () => (await placesOf(bob)).length).toBe(2)
		const place = async (page: Page, id: string) => {
			const s = await readShape(page, id)
			return { x: s.x, y: s.y }
		}
		const x0 = await place(ada, x)
		const y0 = await place(ada, y)
		await dragShapeBy(ada, x, { x: 0, y: 100 })
		const x1 = { x: x0.x, y: x0.y + 100 }
		expect(await place(ada, x)).toEqual(x1)
		await expect.poll(() => place(bob, x)).toEqual(x1)
		const from = await toScreen(bob, await centerOf(bob, y))
		await swipe(bob, from, { x: from.x + 150, y: from.y })
		await expect.poll(() => place(ada, y)).toEqual({ x: y0.x + 150, y: y0.y })
		await bob.evaluate(() => window.__e2e?.clearLog())
		await tap(bob, await buttonCentre(undoButton(bob)))
		await expect
			.poll(async () => (await eventLog(bob)).filter((i) => i.type === 'undo').length)
			.toBe(1)
		await expect.poll(() => place(bob, y)).toEqual(y0)
		await expect.poll(() => place(ada, y)).toEqual(y0)
		expect(await place(bob, x)).toEqual(x1)
		expect(await place(ada, x)).toEqual(x1)
		await expect(undoButton(bob)).toBeDisabled()
		await leave([ada, bob])
	})

	test("A reader's tablet shows no touch toolbar", async ({ browser }) => {
		const board = uniqueBoard('reader tablet')
		const ada = await joinBoard(browser, board, { role: 'owner' })
		const reader = await joinBoard(browser, board, { role: 'reader', device: TABLET })
		await expect(touchTools(reader)).toHaveCount(0)
		const before = await toScreen(reader, { x: 0, y: 0 })
		const from = await toScreen(reader, { x: 600, y: 600 })
		await swipe(reader, from, { x: from.x - 100, y: from.y })
		const after = await toScreen(reader, { x: 0, y: 0 })
		expect(after.x).toBeCloseTo(before.x - 100, 0)
		await leave([ada, reader])
	})
})

test.describe('The mouse and pen gestures stay the same on every device', () => {
	test('A mouse drag on the background of a tablet page draws a rectangle', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		const camera = await readCamera(page)
		const from = await toScreen(page, { x: 100, y: 100 })
		const to = await toScreen(page, { x: 500, y: 500 })
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(to.x, to.y, { steps: 10 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readCamera(page)).toEqual(camera)
		await page.context().close()
	})

	test('A mouse drag on a shape of a tablet page moves it', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, ONE_NOTE)
		const corner = await toScreen(page, { x: 200, y: 200 })
		await dragShapeBy(page, 'P', { x: 40, y: 0 })
		const p = await readShape(page, 'P')
		expect((await toScreen(page, { x: p.x, y: p.y })).x).toBeCloseTo(corner.x + 40, 0)
		await undo(page)
		const back = await readShape(page, 'P')
		expect({ x: back.x, y: back.y }).toEqual({ x: 200, y: 200 })
		await page.context().close()
	})
})

test.describe('The touch input is named in both languages', () => {
	const buttonsOf = (page: Page, toolbar: string) =>
		page
			.getByRole('toolbar', { name: toolbar })
			.getByRole('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))

	test('The touch toolbar is written in English', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser, { locale: 'en-US' })
		await expect(page.getByRole('toolbar', { name: 'Touch tools' })).toBeVisible()
		expect(await buttonsOf(page, 'Touch tools')).toEqual(['Post-it', 'Edit text', 'Undo', 'Redo'])
		await page.context().close()
	})

	// The window speaks the language its document records, English by default whatever the locale
	// (spec `i18n`): the French pages hold a French document, as a French user's board does.
	test('The touch toolbar is written in French', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser, { locale: 'fr-FR' })
		await seed(page, { shapes: [], language: 'fr' })
		await expect(page.getByRole('toolbar', { name: 'Outils tactiles' })).toBeVisible()
		expect(await buttonsOf(page, 'Outils tactiles')).toEqual([
			'Post-it',
			'Modifier le texte',
			'Annuler',
			'Rétablir',
		])
		await page.context().close()
	})

	test('The phone notice is written in French', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await phonePage(browser, { locale: 'fr-FR' })
		await seed(page, { shapes: [], language: 'fr' })
		await expect(page.getByText('Lecture seule sur un téléphone')).toBeVisible()
		await page.context().close()
	})
})

test.describe('A reminder of the path shortcuts is shown while a path is edited', () => {
	test('A tablet shows no reminder', { tag: '@tap-only' }, async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'shapeRect', x: 100, y: 100, w: 160, h: 100 },
				{ id: 'B', kind: 'shapeRect', x: 380, y: 260, w: 160, h: 100 },
				{
					id: 'k',
					kind: 'connector',
					x: 0,
					y: 0,
					w: 0,
					h: 0,
					connector: {
						from: { x: 260, y: 150, shape: 'A', anchor: 'right' },
						to: { x: 380, y: 310, shape: 'B', anchor: 'left' },
						route: 'curve',
						points: [],
					},
				},
			],
			settings: { nonOverlap: false, guides: false },
		} as unknown as Parameters<typeof seed>[1])
		await tap(page, await toScreen(page, { x: 320, y: 230 }))
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.getByTestId('path-hint')).toHaveCount(0)
		await page.context().close()
	})
})

test.describe("A tablet's Post-it button follows the Common family", () => {
	test('The Post-it button goes with the Common family', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [] })
		await expect(postItButton(page)).toBeVisible()
		await seed(page, withHiddenTools(pagesNamed(['Page 1']), 0, { owner: ['common'] }))
		await expect(editTextButton(page)).toBeVisible()
		await expect(touchTools(page).getByRole('button', { name: 'Undo', exact: true })).toBeVisible()
		await expect(touchTools(page).getByRole('button', { name: 'Redo', exact: true })).toBeVisible()
		await expect(postItButton(page)).toHaveCount(0)
		await page.context().close()
	})
})
