import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	BASE_TILE_KIND,
	centerOf,
	click,
	connector,
	copyTextOf,
	createShape,
	dragShapeBy,
	drawFrom,
	make,
	openEditor,
	pasteText,
	pressEscape,
	readCamera,
	readShape,
	readShapes,
	rect,
	redo,
	selectedIds,
	toScreen,
	undo,
} from './helpers'
import { createPage, currentPage, pageNames, renamePage, switchPage } from './helpers/pages'
import {
	echoed,
	joinBoard,
	leave,
	openPair,
	placesOf,
	refused,
	shapesOf,
	uniqueBoard,
	welcomeSeed,
} from './helpers/participants'

/**
 * The WebSocket connections a page opens, except the one of the Vite dev server (its hot reload,
 * which only the dev bench has, on the origin of the page).
 */
function boardSockets(page: Page): string[] {
	const opened: string[] = []
	page.on('websocket', (socket) => {
		const origin = new URL(page.url()).host
		if (new URL(socket.url()).host !== origin) opened.push(socket.url())
	})
	return opened
}

test('The board stays local without an online address › A page without an online address opens no connection', async ({
	page,
}) => {
	const opened = boardSockets(page)
	await openEditor(page)
	const id = await make(page, 'postIt', { x: 300, y: 300 })
	await pressEscape(page)
	expect((await readShapes(page)).map((s) => s.id)).toEqual([id])
	expect(id).toMatch(/^postIt-\d+$/)
	// Time for a connection a start-up would have opened.
	await page.waitForTimeout(500)
	expect(opened).toEqual([])
})

test('A participant who joins receives the board › A participant who joins sees the shapes already there', async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const first = await joinBoard(browser, board)
	const base = await make(first, BASE_TILE_KIND, { x: 400, y: 300 })
	const postIt = await make(first, 'postIt', { x: 1000, y: 300 })
	await pressEscape(first)
	const expected = await placesOf(first)
	expect(expected.map((s) => s.id)).toEqual([base, postIt])
	// The second participant opens the board once the server holds both shapes.
	await expect.poll(() => echoed(first, postIt)).toBe(true)
	const second = await joinBoard(browser, board)
	expect(await placesOf(second)).toEqual(expected)
	await leave([first, second])
})

test('The changes of one participant appear for the others › A created shape appears on the other page', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	const base = await make(first, BASE_TILE_KIND, { x: 400, y: 300 })
	const created = (await placesOf(first)).find((s) => s.id === base)
	expect(created?.kind).toBe(BASE_TILE_KIND)
	await expect.poll(() => placesOf(second)).toEqual([created])
	await leave([first, second])
})

/** Two participants on a new board holding one post-it the first created; its id. */
async function pairWithPostIt(
	browser: Browser,
	title: string,
): Promise<{ first: Page; second: Page; id: string }> {
	const [first, second] = await openPair(browser, uniqueBoard(title))
	const id = await make(first, 'postIt', { x: 400, y: 300 })
	await pressEscape(first)
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	return { first, second, id }
}

test('The changes of one participant appear for the others › A moved shape moves on the other page', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	const before = await readShape(first, id)
	await dragShapeBy(first, id, { x: 200, y: 0 })
	const moved = await readShape(first, id)
	expect(moved.x).toBeCloseTo(before.x + 200, 0)
	await expect
		.poll(async () => {
			const seen = await readShape(second, id)
			return { x: seen.x, y: seen.y }
		})
		.toEqual({ x: moved.x, y: moved.y })
	await leave([first, second])
})

test('The changes of one participant appear for the others › A deleted shape disappears from the other page', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	await click(first, await centerOf(first, id))
	expect(await selectedIds(first)).toEqual([id])
	await first.keyboard.press('Delete')
	expect(await placesOf(first)).toEqual([])
	await expect.poll(() => placesOf(second)).toEqual([])
	await leave([first, second])
})

test('Participants never issue the same shape id › Two participants create a shape at the same time', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	// Both create before either receives the other's: the two gestures run at once, within one
	// send interval.
	const [a, b] = await Promise.all([
		make(first, 'postIt', { x: 300, y: 300 }),
		make(second, 'postIt', { x: 900, y: 300 }),
	])
	expect(a).not.toEqual(b)
	for (const page of [first, second]) {
		await expect
			.poll(async () => (await placesOf(page)).map((s) => s.id).sort())
			.toEqual([a, b].sort())
	}
	await leave([first, second])
})

test("Participants never issue the same shape id › A participant's shape carries its seed", async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	const seed = welcomeSeed(first)
	expect(seed).toMatch(/^[a-z][a-z0-9]{3}$/)
	expect(welcomeSeed(second)).not.toBe(seed)
	const id = await make(first, BASE_TILE_KIND, { x: 400, y: 300 })
	expect(id).toMatch(new RegExp(`^${BASE_TILE_KIND}-${seed}-\\d+$`))
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	await leave([first, second])
})

test('A change in flight is not overwritten by an older one › Two participants moving one shape end in the same state', async ({
	browser,
}, info) => {
	// Each participant 50 ms away from the server, so that the operations of the two drags cross.
	const [first, second] = await openPair(browser, uniqueBoard(info.title), { delayMs: 50 })
	const id = await make(first, 'postIt', { x: 400, y: 300 })
	await pressEscape(first)
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	const start = await centerOf(first, id)
	// Both drag the post-it at once, to different places, in many small steps.
	await Promise.all([
		dragShapeBy(first, id, { x: 400, y: 0 }, start, { steps: 40 }),
		dragShapeBy(second, id, { x: 0, y: 300 }, start, { steps: 40 }),
	])
	const where = async (page: Page) => {
		const s = await readShape(page, id)
		return `${s.x},${s.y}`
	}
	// Once every operation is back (well after the last one), both pages show the same place.
	await first.waitForTimeout(1000)
	expect(await where(first)).toBe(await where(second))
	await leave([first, second])
})

test('A remote change is not an undoable step › A received shape cannot be undone by the receiver', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	await undo(second)
	await first.waitForTimeout(300)
	expect((await placesOf(second)).map((s) => s.id)).toEqual([id])
	expect((await placesOf(first)).map((s) => s.id)).toEqual([id])
	await leave([first, second])
})

test('A remote change is not an undoable step › Undo of an own gesture is sent to the others', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	await undo(first)
	expect(await placesOf(first)).toEqual([])
	await expect.poll(() => placesOf(second)).toEqual([])
	await redo(first)
	expect((await placesOf(first)).map((s) => s.id)).toEqual([id])
	await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
	await leave([first, second])
})

test('A participant who joins receives the board › A participant who joins sees every page', async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const first = await joinBoard(browser, board)
	await createPage(first, 'Two')
	const two = await currentPage(first)
	const postIt = await make(first, 'postIt', { x: 400, y: 300 })
	await pressEscape(first)
	await expect.poll(() => echoed(first, postIt)).toBe(true)
	const second = await joinBoard(browser, board)
	await switchPage(second, two)
	expect((await placesOf(second)).map((s) => s.id)).toEqual([postIt])
	await leave([first, second])
})

test('The changes of one participant appear for the others › A renamed page is renamed on the other page', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	await renamePage(first, await currentPage(first), 'Workshop')
	await expect.poll(() => pageNames(second)).toEqual(['Workshop'])
	await leave([first, second])
})

test("A refused patch gives its sender the board back › A reader's post-it disappears", async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const owner = await joinBoard(browser, board)
	// A reader's board is read-only (change guest-links, spec online-client): its page sends nothing.
	const sent: string[] = []
	const reader = await joinBoard(browser, board, {
		role: 'reader',
		before: (page) =>
			page.on('websocket', (socket) =>
				socket.on('framesent', (frame) => {
					sent.push(String(frame.payload))
				}),
			),
	})
	// A reader is offered no creation tool (change `page-tool-sets`): no Post-it tile, so the reader
	// tries a click and a paste of a text on the board instead.
	await expect(reader.getByTestId('palette-postIt')).toHaveCount(0)
	await click(reader, { x: 400, y: 300 })
	await pasteText(reader, 'Idea')
	await pressEscape(reader)
	await reader.waitForTimeout(500)
	expect(await placesOf(reader)).toEqual([])
	expect(sent.filter((text) => text.includes('"t":"patch"'))).toEqual([])
	expect(await placesOf(owner)).toEqual([])
	await leave([owner, reader])
})

test("A refused patch gives its sender the board back › A guest's post-it on a page not shared disappears", async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const owner = await joinBoard(browser, board)
	// A guest of the trusted address whose shared pages hold no page of the board: its page holds
	// the whole document, and the server refuses its change of the first page.
	const guest = await joinBoard(browser, board, { role: 'guest', pages: 'elsewhere' })
	// The post-it is created from the toolbar; the server may refuse it before the gesture's own
	// checks read it, so its creation is proven by the refusal: an error frame for its patch.
	await createShape(guest, 'postIt', { x: 400, y: 300 })
	await pressEscape(guest)
	await expect.poll(() => refused(guest)).toBe(true)
	await expect.poll(() => placesOf(guest)).toEqual([])
	await owner.waitForTimeout(300)
	expect(await placesOf(owner)).toEqual([])
	await leave([owner, guest])
})

test('Undo online leaves the changes of the others › Undo skips a shape another participant moved', async ({
	browser,
}, info) => {
	const { first, second, id } = await pairWithPostIt(browser, info.title)
	// The first deselects its new Post-it, which its selection would hold (change `presence`).
	await click(first, { x: 100, y: 700 })
	await expect.poll(() => selectedIds(first)).toEqual([])
	const before = await readShape(second, id)
	await dragShapeBy(second, id, { x: 200, y: 0 })
	const moved = await readShape(second, id)
	expect(moved.x).toBeCloseTo(before.x + 200, 0)
	await expect.poll(async () => (await readShape(first, id)).x).toBe(moved.x)
	await undo(first)
	await first.waitForTimeout(300)
	for (const page of [first, second]) {
		const seen = await readShape(page, id)
		expect({ x: seen.x, y: seen.y }).toEqual({ x: moved.x, y: moved.y })
	}
	await leave([first, second])
})

/** Moves the pointer over the board without pressing, as the user does before a paste. */
async function hover(page: Page, at: { x: number; y: number }): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
}

/** The route of each connector a page holds, by id. */
async function routesOf(page: Page): Promise<Record<string, [number, number][]>> {
	const routes: Record<string, [number, number][]> = {}
	for (const s of await shapesOf(page)) {
		const c = (s as { connector?: { points: [number, number][] } }).connector
		if (c) routes[s.id] = c.points
	}
	return routes
}

/**
 * `page` pastes rectangles A and B joined by an automatic curve under the pointer at (400, 300)
 * and waits until the server holds them; the id of the pasted curve.
 */
async function pasteCurve(page: Page): Promise<string> {
	await hover(page, { x: 400, y: 300 })
	await pasteText(
		page,
		copyTextOf([
			rect('A', 100, 100),
			rect('B', 380, 260),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, 'curve'),
		]),
	)
	const ids = Object.keys(await routesOf(page))
	expect(ids).toHaveLength(1)
	const id = ids[0] ?? ''
	await expect.poll(() => echoed(page, id)).toBe(true)
	return id
}

/** The middle of an automatic curve of four points, the point at the parameter one half. */
function middleOf(route: [number, number][]): { x: number; y: number } {
	const [a, b, c, d] = route
	if (!a || !b || !c || !d) throw new Error('not an automatic curve')
	return {
		x: (a[0] + 3 * b[0] + 3 * c[0] + d[0]) / 8,
		y: (a[1] + 3 * b[1] + 3 * c[1] + d[1]) / 8,
	}
}

test('An edited path travels with its connector › Another participant sees the reshaped curve', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	const k = await pasteCurve(first)
	await expect.poll(async () => Object.keys(await routesOf(second))).toEqual([k])
	const middle = middleOf((await routesOf(first))[k] ?? [])
	await click(first, middle)
	expect(await selectedIds(first)).toEqual([k])
	await first.keyboard.down('Alt')
	await click(first, middle)
	await first.keyboard.up('Alt')
	await expect(first.locator('[data-part="path-knot"]')).toHaveCount(1)
	const zoom = (await readCamera(first)).zoom
	await drawFrom(first, middle, { x: middle.x + 100 / zoom, y: middle.y })
	const reshaped = (await routesOf(first))[k] ?? []
	expect(reshaped).toHaveLength(7)
	expect(reshaped[3]?.[0]).toBeCloseTo(middle.x + 100 / zoom, 6)
	await expect.poll(async () => (await routesOf(second))[k]).toEqual(reshaped)
	await leave([first, second])
})

test('An edited path travels with its connector › A reader sees no path handle', async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const owner = await joinBoard(browser, board)
	const k = await pasteCurve(owner)
	const reader = await joinBoard(browser, board, { role: 'reader' })
	await expect.poll(async () => Object.keys(await routesOf(reader))).toEqual([k])
	await click(reader, middleOf((await routesOf(reader))[k] ?? []))
	// The time of a redraw that would show them.
	await reader.waitForTimeout(300)
	await expect(reader.locator('[data-part="path-knot"]')).toHaveCount(0)
	await expect(reader.locator('[data-part="path-control"]')).toHaveCount(0)
	await expect(reader.getByTestId('path-hint')).toHaveCount(0)
	await leave([owner, reader])
})

/**
 * `page` pastes rectangles A and B joined by an automatic right-angle connector under the pointer
 * at (400, 300) and waits until the server holds them; the id of the pasted connector.
 */
async function pasteElbow(page: Page): Promise<string> {
	await hover(page, { x: 400, y: 300 })
	await pasteText(
		page,
		copyTextOf([
			rect('A', 100, 100),
			rect('B', 400, 300),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
		]),
	)
	const ids = Object.keys(await routesOf(page))
	expect(ids).toHaveLength(1)
	const id = ids[0] ?? ''
	await expect.poll(() => echoed(page, id)).toBe(true)
	return id
}

/** The middle of the middle segment of an automatic right-angle route of four points. */
function middleSegmentOf(route: [number, number][]): { x: number; y: number } {
	const [, b, c] = route
	if (route.length !== 4 || !b || !c) throw new Error('not an automatic right-angle route')
	return { x: (b[0] + c[0]) / 2, y: (b[1] + c[1]) / 2 }
}

test('An edited right-angle route travels with its connector › Another participant sees the reshaped right-angle route', async ({
	browser,
}, info) => {
	const [first, second] = await openPair(browser, uniqueBoard(info.title))
	const k = await pasteElbow(first)
	await expect.poll(async () => Object.keys(await routesOf(second))).toEqual([k])
	const route = (await routesOf(first))[k] ?? []
	const [, b, c] = route
	if (!b || !c) throw new Error('no route')
	// A point of the middle segment away from its handle selects the connector.
	await click(first, { x: b[0], y: b[1] + (c[1] - b[1]) / 4 })
	expect(await selectedIds(first)).toEqual([k])
	await expect(first.locator('[data-part="path-segment"]').first()).toBeVisible()
	const middle = middleSegmentOf(route)
	const zoom = (await readCamera(first)).zoom
	await drawFrom(first, middle, { x: middle.x + 40 / zoom, y: middle.y })
	const reshaped = (await routesOf(first))[k] ?? []
	expect(reshaped).toHaveLength(4)
	expect(reshaped[1]?.[0]).toBeCloseTo(b[0] + 40 / zoom, 6)
	await expect.poll(async () => (await routesOf(second))[k]).toEqual(reshaped)
	const waypoints = async (page: Page) =>
		(
			(await shapesOf(page)).find((s) => s.id === k) as {
				connector?: { waypoints?: [number, number][] }
			}
		)?.connector?.waypoints
	await expect.poll(() => waypoints(second)).toEqual(reshaped.slice(1, -1))
	await leave([first, second])
})

test('An edited right-angle route travels with its connector › A reader sees no point and no segment handle', async ({
	browser,
}, info) => {
	const board = uniqueBoard(info.title)
	const owner = await joinBoard(browser, board)
	const k = await pasteElbow(owner)
	const reader = await joinBoard(browser, board, { role: 'reader' })
	await expect.poll(async () => Object.keys(await routesOf(reader))).toEqual([k])
	const [, b, c] = (await routesOf(reader))[k] ?? []
	if (!b || !c) throw new Error('no route')
	await click(reader, { x: b[0], y: b[1] + (c[1] - b[1]) / 4 })
	// The time of a redraw that would show them.
	await reader.waitForTimeout(300)
	await expect(reader.locator('[data-part="path-knot"]')).toHaveCount(0)
	await expect(reader.locator('[data-part="path-segment"]')).toHaveCount(0)
	await expect(reader.getByTestId('path-hint')).toHaveCount(0)
	await leave([owner, reader])
})
