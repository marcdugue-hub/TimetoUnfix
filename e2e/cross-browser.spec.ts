import { type Browser, chromium, expect, type Page, test } from '@playwright/test'
import {
	boardPage,
	type Fake,
	keepLoopbackCookies,
	type SignedInServer,
	signIn,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { pasteText } from './helpers/clipboard'
import {
	brokenWords,
	centerOf,
	openEditor,
	readShape,
	readShapes,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	toScreen,
} from './helpers/editor'
import { postIt } from './helpers/fixtures'
import { click, dragShapeBy, make, pressEscape, redo, undo } from './helpers/gestures'
import { installLink, type Link } from './helpers/link'
import { joinAs, linkAddress, makeLink } from './helpers/links'
import {
	createPage,
	openPageList,
	pageAt,
	pageControl,
	pageNames,
	pageRow,
	renamePage,
	switchPage,
} from './helpers/pages'
import { idsOf, uniqueBoard } from './helpers/participants'
import {
	presentationNumber,
	presentationRegion,
	presentShortcut,
	shownSlide,
} from './helpers/presentation-mode'

/**
 * The online board works the same in Firefox and Safari (change `cross-browser-smoke`, spec
 * `online-client`): the smoke of the guest's main path. It runs in the project's browser (the
 * `firefox` and `webkit` projects under `TTUFX_CROSS_BROWSER=1`, and `chromium` as the reference),
 * every participant of a scenario in that browser (design D3). The owner "Ada" signs in through the
 * fake provider of a signed-in server of the worker, the guest "Bob" joins by the guest link
 * (design D5).
 */
let fake: Fake
let server: SignedInServer

const ADA = { email: 'ada@example.test', name: 'Ada' }

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** Ada signed in on `board`, in a context of the project's browser. */
async function adaOn(browser: Browser, board: string): Promise<Page> {
	const context = await browser.newContext({ locale: 'en-US' })
	if (browser.browserType().name() === 'webkit') await keepLoopbackCookies(context, server.origin)
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', ADA.email, { name: ADA.name })
	await expect.poll(() => roles).toEqual(['owner'])
	return page
}

/**
 * Bob, who opens the guest link `token` of `board` in a context of the project's browser and
 * joins under his name; with `link`, his connection is under the test's control.
 */
async function bobOn(
	browser: Browser,
	board: string,
	token: string,
	opts: { link?: boolean } = {},
): Promise<{ bob: Page; link: Link | null }> {
	const context = await browser.newContext({ locale: 'en-US' })
	const bob = await context.newPage()
	const link = opts.link ? await installLink(bob) : null
	const roles = welcomeRoles(bob)
	await bob.goto(linkAddress(server, board, 'guest', token))
	await joinAs(bob, 'Bob')
	await expect.poll(() => roles).toEqual(['guest'])
	return { bob, link }
}

/** The names of the avatars of the list of participants of `page`, in order. */
async function names(page: Page): Promise<string[]> {
	const items = page.getByRole('list', { name: 'Participants' }).getByRole('listitem')
	return Promise.all(
		(await items.all()).map(async (i) => (await i.getAttribute('aria-label')) ?? ''),
	)
}

/** The place of a shape on a page: its position and size in the document. */
async function placeOf(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y, w: s.w, h: s.h }
}

/** Ada on a new board and the guest Bob joined by its link; with `postIt`, Ada first made one. */
async function adaAndBob(
	browser: Browser,
	title: string,
	opts: { postIt?: boolean; link?: boolean } = {},
): Promise<{ ada: Page; bob: Page; link: Link | null; id: string | null }> {
	const board = uniqueBoard(title)
	const ada = await adaOn(browser, board)
	let id: string | null = null
	if (opts.postIt) {
		id = await make(ada, 'postIt', { x: 400, y: 300 })
		await pressEscape(ada)
		await deselect(ada)
	}
	const token = await makeLink(ada, board, 'guest')
	const { bob, link } = await bobOn(browser, board, token, { link: opts.link })
	await expect.poll(() => idsOf(bob)).toEqual(id ? [id] : [])
	return { ada, bob, link, id }
}

/** Deselects by a click on the empty board (Escape keeps the selection, which holds a lock). */
async function deselect(page: Page): Promise<void> {
	await click(page, { x: 100, y: 700 })
	await expect.poll(() => selectedIds(page)).toEqual([])
}

/** What a page drew for the text of a Post-it: font size, lines, and whether all fit inside. */
interface FitReadout {
	size: number
	lines: number
	inside: boolean
	broken: string[]
}

/**
 * The fit of the text of the shape `id` as `page` drew it: the fitted font size, the number of
 * rendered lines (the line boxes of its text merged by their top), whether every line box lies
 * inside the shape on the screen, and the words cut across two lines.
 */
async function fitOf(page: Page, id: string): Promise<FitReadout> {
	const shape = await screenBox(page, id)
	const drawn = await page.evaluate((shapeId) => {
		const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!root) return null
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		const boxes: { left: number; top: number; right: number; bottom: number }[] = []
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (!(node.textContent ?? '').trim()) continue
			const range = document.createRange()
			range.selectNodeContents(node)
			for (const r of range.getClientRects()) {
				if (r.width > 0) boxes.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
			}
		}
		return { size: Number(root.getAttribute('data-fontsize')), boxes }
	}, id)
	if (!drawn) throw new Error(`no text is drawn for ${id}`)
	const tops: number[] = []
	for (const b of drawn.boxes) if (!tops.some((t) => Math.abs(t - b.top) <= 2)) tops.push(b.top)
	const inside = drawn.boxes.every(
		(b) =>
			b.left >= shape.x - 0.5 &&
			b.top >= shape.y - 0.5 &&
			b.right <= shape.x + shape.w + 0.5 &&
			b.bottom <= shape.y + shape.h + 0.5,
	)
	return {
		size: drawn.size,
		lines: tops.length,
		inside,
		broken: await brokenWords(page, `[data-testid="text-${id}"]`),
	}
}

/** The fit of `id` once the fonts are loaded and two reads agree (no fixed sleep). */
async function settledFit(page: Page, id: string): Promise<FitReadout> {
	await page.evaluate(() => document.fonts.ready.then(() => undefined))
	let last = JSON.stringify(await fitOf(page, id))
	for (let i = 0; i < 50; i++) {
		await page.waitForTimeout(100)
		const next = JSON.stringify(await fitOf(page, id))
		if (next === last) return JSON.parse(next) as FitReadout
		last = next
	}
	throw new Error(`the fit of ${id} never settled`)
}

/** A text of twenty words, for a Post-it of the default size. */
const TWENTY_WORDS =
	'Our customers reach the team through one shared backlog, and every crew picks the next valuable item together each week'

async function closeAll(pages: Page[]): Promise<void> {
	for (const page of pages) await page.context().close()
}

test.describe('The online board works the same in Firefox and Safari', () => {
	test('A guest joins by its link in every browser', async ({ browser }) => {
		const board = uniqueBoard('cross join')
		const ada = await adaOn(browser, board)
		const id = await make(ada, 'postIt', { x: 400, y: 300 })
		await pressEscape(ada)
		const token = await makeLink(ada, board, 'guest')
		const { bob } = await bobOn(browser, board, token)
		await expect.poll(() => idsOf(bob)).toEqual([id])
		expect(await placeOf(bob, id)).toEqual(await placeOf(ada, id))
		await expect.poll(() => names(bob), { timeout: 10_000 }).toEqual(['Bob (you)', 'Ada'])
		await closeAll([ada, bob])
	})

	test('A guest creates a Post-it in every browser', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'cross create')
		const id = await make(bob, 'postIt', { x: 600, y: 300 })
		await pressEscape(bob)
		await expect.poll(() => idsOf(ada)).toEqual([id])
		expect(await placeOf(ada, id)).toEqual(await placeOf(bob, id))
		await closeAll([ada, bob])
	})

	test('A guest moves a Post-it in every browser', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'cross move', { postIt: true })
		if (!id) throw new Error('no Post-it')
		const before = await placeOf(ada, id)
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		await expect.poll(async () => (await placeOf(ada, id)).x).toBe(before.x + 200)
		expect(await placeOf(ada, id)).toEqual({ ...before, x: before.x + 200 })
		expect(await placeOf(bob, id)).toEqual(await placeOf(ada, id))
		await closeAll([ada, bob])
	})

	test('Undo and Redo of a guest work in every browser', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'cross undo', { postIt: true })
		if (!id) throw new Error('no Post-it')
		const before = await placeOf(ada, id)
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		await expect.poll(async () => (await placeOf(ada, id)).x).toBe(before.x + 200)
		await undo(bob)
		await expect.poll(() => placeOf(bob, id)).toEqual(before)
		await expect.poll(() => placeOf(ada, id)).toEqual(before)
		await redo(bob)
		await expect.poll(() => placeOf(bob, id)).toEqual({ ...before, x: before.x + 200 })
		await expect.poll(() => placeOf(ada, id)).toEqual({ ...before, x: before.x + 200 })
		await closeAll([ada, bob])
	})

	test('A guest edits the text of a Post-it in every browser', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'cross edit', { postIt: true })
		if (!id) throw new Error('no Post-it')
		const at = await toScreen(bob, await centerOf(bob, id))
		await bob.mouse.dblclick(at.x, at.y)
		await bob.keyboard.type('Customer journey')
		await click(bob, { x: 100, y: 700 })
		await expect.poll(async () => (await readShape(bob, id)).text).toBe('Customer journey')
		await expect.poll(async () => (await readShape(ada, id)).text).toBe('Customer journey')
		await closeAll([ada, bob])
	})

	test('The text of a Post-it fits and wraps as in Chromium', async ({ browser }, info) => {
		const baseURL = info.project.use.baseURL
		const reference = await chromium.launch()
		try {
			for (const font of [undefined, 'inter']) {
				const shape = {
					...postIt('P', 200, 200, 200, 200, TWENTY_WORDS),
					...(font ? { font } : {}),
				}
				const fits: FitReadout[] = []
				for (const b of [browser, reference]) {
					const page = await (await b.newContext({ baseURL, locale: 'en-US' })).newPage()
					await openEditor(page)
					await seed(page, { shapes: [shape] })
					fits.push(await settledFit(page, 'P'))
					await page.context().close()
				}
				const [tested, chromed] = fits as [FitReadout, FitReadout]
				expect(Math.abs(tested.size - chromed.size)).toBeLessThanOrEqual(chromed.size * 0.1)
				if (tested.size === chromed.size) expect(tested.lines).toBe(chromed.lines)
				else expect(Math.abs(tested.lines - chromed.lines)).toBeLessThanOrEqual(1)
				expect(tested.inside).toBe(true)
				expect(tested.broken).toEqual([])
			}
		} finally {
			await reference.close()
		}
	})

	test('A guest pastes a text in every browser', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'cross paste')
		const board = await bob.getByTestId('board').boundingBox()
		if (!board) throw new Error('the board is not drawn')
		await bob.mouse.move(board.x + 500, board.y + 300)
		await pasteText(bob, 'Team of teams')
		await expect.poll(async () => (await readShapes(bob)).length).toBe(1)
		const [pasted] = await readShapes(bob)
		expect(pasted).toMatchObject({ kind: 'text', text: 'Team of teams' })
		const id = pasted?.id as string
		await expect.poll(() => idsOf(ada)).toEqual([id])
		expect(await readShape(ada, id)).toMatchObject({ kind: 'text', text: 'Team of teams' })
		expect(await placeOf(ada, id)).toEqual(await placeOf(bob, id))
		await closeAll([ada, bob])
	})

	test("A guest follows the facilitator's page change in every browser", async ({ browser }) => {
		const board = uniqueBoard('cross follow page')
		const ada = await adaOn(browser, board)
		await renamePage(ada, await pageAt(ada, 0), 'Today')
		await createPage(ada, 'Target')
		await expect.poll(() => pageNames(ada)).toEqual(['Today', 'Target'])
		await switchPage(ada, await pageAt(ada, 0))
		const token = await makeLink(ada, board, 'guest')
		const { bob } = await bobOn(browser, board, token)
		await expect(pageControl(bob)).toContainText('Today')
		await ada.getByRole('button', { name: 'Lead the workshop' }).click()
		await openPageList(ada)
		await pageRow(ada, 'Target').click()
		await expect(pageControl(ada)).toContainText('Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await expect(bob.getByRole('status').filter({ hasText: /^Following / })).toHaveText(
			'Following Ada',
		)
		await closeAll([ada, bob])
	})

	test('A guest follows the presentation in every browser', async ({ browser }) => {
		const board = uniqueBoard('cross presentation')
		const ada = await adaOn(browser, board)
		await setCamera(ada, { x: -1200, y: -1000, zoom: 0.2 })
		// The slides "A" and "B": two frames, in the order of the sequence.
		const frames: string[] = []
		for (const i of [0, 1]) {
			frames.push(await make(ada, 'frame', { x: 640 + 1600 * i, y: 360 }))
			await pressEscape(ada)
		}
		const token = await makeLink(ada, board, 'guest')
		const { bob } = await bobOn(browser, board, token)
		await expect.poll(() => idsOf(bob)).toEqual(expect.arrayContaining(frames))
		await ada.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await presentShortcut(ada)
		await expect(presentationRegion(ada)).toBeVisible()
		await ada.keyboard.press('ArrowRight')
		await expect(presentationRegion(bob)).toBeVisible({ timeout: 2_000 })
		await expect.poll(() => shownSlide(bob), { timeout: 2_000 }).toBe(frames[1])
		await expect(presentationNumber(bob)).toHaveText('2 / 2', { timeout: 2_000 })
		await closeAll([ada, bob])
	})

	test('The reconnection banner shows and goes in every browser', async ({ browser }) => {
		const { ada, bob, link, id } = await adaAndBob(browser, 'cross reconnect', {
			postIt: true,
			link: true,
		})
		if (!link || !id) throw new Error('no link or no Post-it')
		const banner = bob.getByTestId('reconnect-banner')
		await expect(banner).toHaveCount(0)
		// The connection is lost and stays lost: every attempt to join again is refused.
		link.refuse(1_000)
		await link.cut()
		await expect(banner).toHaveText('Reconnecting…', { timeout: 1_000 })
		const created = await make(ada, 'postIt', { x: 900, y: 300 })
		await pressEscape(ada)
		// The connection comes back: the next attempt reaches the server (the backoff is at most 10 s).
		link.refuse(0)
		await expect(banner).toHaveCount(0, { timeout: 15_000 })
		await expect.poll(() => idsOf(bob)).toEqual([id, created])
		expect(await placeOf(bob, created)).toEqual(await placeOf(ada, created))
		await closeAll([ada, bob])
	})
})

/**
 * A fresh context of the project's browser that opens `address`: the page, and the number of
 * connections it opened to a board so far (change `firefox-smoke-signin`, design D2).
 */
async function freshOn(
	browser: Browser,
	address: string,
): Promise<{ page: Page; boards: () => number }> {
	const context = await browser.newContext({ locale: 'en-US' })
	const page = await context.newPage()
	let opened = 0
	page.on('websocket', (socket) => {
		if (socket.url().includes('/board/')) opened += 1
	})
	await page.goto(address)
	return { page, boards: () => opened }
}

/** How many fresh pages each refusal scenario draws (design D2). */
const DRAWS = 20
/** How many of them run at once, so that the twenty fit the budget of a test in Firefox. */
const AT_ONCE = 5

/** Runs `draw` for each of the `DRAWS` pages, `AT_ONCE` at a time. */
async function drawAll(draw: (i: number) => Promise<void>): Promise<void> {
	for (let start = 0; start < DRAWS; start += AT_ONCE) {
		const batch = Array.from({ length: Math.min(AT_ONCE, DRAWS - start) }, (_, k) => start + k)
		await Promise.all(batch.map(draw))
	}
}

test.describe('A refusal of the server reaches the page at its first connection', () => {
	test('An owner without a session sees the sign-in screen at once in every browser', async ({
		browser,
	}) => {
		await drawAll(async (i) => {
			const { page, boards } = await freshOn(browser, boardPage(server, uniqueBoard('refused')))
			await expect(signInWith(page, 'Google')).toBeVisible()
			expect(boards(), `page ${i + 1} of ${DRAWS}`).toBe(1)
			await page.context().close()
		})
	})

	test('A link that does not work is explained at once in every browser', async ({ browser }) => {
		const board = uniqueBoard('refused link')
		const ada = await adaOn(browser, board)
		// A token of the shape of a real one that the server never issued.
		const unknown = 'Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE'
		await drawAll(async (i) => {
			const { page, boards } = await freshOn(browser, linkAddress(server, board, 'guest', unknown))
			await joinAs(page, 'Bob')
			await expect(
				page.getByText('This link no longer works. Ask the owner of the board for a new one.'),
			).toBeVisible()
			expect(boards(), `page ${i + 1} of ${DRAWS}`).toBe(1)
			await page.context().close()
		})
		await closeAll([ada])
	})
})
