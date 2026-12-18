import { resolve } from 'node:path'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { make, pressEscape, readCamera, readDocument, setCamera, toScreen } from './helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { joinAs, linkAddress, makeLink, OWNER, openLink, ownerOn } from './helpers/links'
import { leave, openPair, uniqueBoard } from './helpers/participants'
import {
	presentationNumber,
	presentationRegion,
	presentShortcut,
	readPresentation,
	shownSlide,
} from './helpers/presentation-mode'

/**
 * The navigation modes on an online board (change `mouse-wheel-zoom`): the theme of a server, the
 * privacy of the choice, readers, led participants and followed presentations.
 */

let fake: Fake
/** The signed-in server of the workshops of this file: Ada owns its boards. */
let shared: SignedInServer
const servers: SignedInServer[] = []

test.beforeAll(async () => {
	fake = await startFake()
	shared = await startSignedIn(fake, [OWNER])
})

test.afterEach(async () => {
	for (const server of servers.splice(0)) await server.stop()
})

test.afterAll(async () => {
	await shared?.stop()
	await fake?.stop()
})

/** Ada, the owner, signed in on `board` of the shared server in a browser of her own. */
async function adaOn(browser: Browser, board: string): Promise<Page> {
	const context = await browser.newContext({ locale: 'en-US' })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(shared, board))
	await signIn(page, 'Google', OWNER, { name: 'Ada' })
	await expect.poll(() => roles).toEqual(['owner'])
	return page
}

/** A visitor named `name` who joins `board` by its link `kind` of token `token`. */
async function visitor(
	browser: Browser,
	board: string,
	kind: 'guest' | 'reader',
	token: string,
	name: string,
): Promise<Page> {
	const { page, roles } = await openLink(browser, linkAddress(shared, board, kind, token))
	if (kind === 'guest') await joinAs(page, name)
	await expect.poll(() => roles).toEqual([kind])
	await page.waitForFunction(() => window.__e2e?.ready === true)
	return page
}

/** Waits until `page` lists `count` participants. */
async function listed(page: Page, count: number): Promise<void> {
	await expect(page.getByRole('list', { name: 'Participants' }).getByRole('listitem')).toHaveCount(
		count,
		{ timeout: 10_000 },
	)
}

/** `count` frames made by `page` side by side from the palette: their ids. */
async function makeFrames(page: Page, count: number): Promise<string[]> {
	await setCamera(page, { x: -1200, y: -1000, zoom: 0.2 })
	const ids: string[] = []
	for (let i = 0; i < count; i += 1) {
		ids.push(await make(page, 'frame', { x: 640 + 1600 * i, y: 360 }))
		await pressEscape(page)
	}
	return ids
}

/** Ada on a new board holding `count` frames, and Bob, a guest of it, both listed. */
async function presentationBoard(browser: Browser, title: string, count: number) {
	const board = uniqueBoard(title)
	const ada = await adaOn(browser, board)
	const frames = await makeFrames(ada, count)
	const token = await makeLink(ada, board, 'guest')
	const bob = await visitor(browser, board, 'guest', token, 'Bob')
	await listed(ada, 2)
	await listed(bob, 2)
	return { board, ada, bob, frames }
}

/** `page` starts the presentation by its shortcut, the focus on the board. */
async function presentFrom(page: Page): Promise<void> {
	await page.getByTestId('board').click({ position: { x: 600, y: 500 } })
	await presentShortcut(page)
	await expect(presentationRegion(page)).toBeVisible()
}

/** Waits until `page` shows the presentation on the slide of the frame `id`, numbered `number`. */
async function showsSlide(page: Page, id: string, number: string): Promise<void> {
	await expect(presentationRegion(page)).toBeVisible()
	await expect.poll(() => shownSlide(page)).toBe(id)
	await expect(presentationNumber(page)).toHaveText(number)
}

/** Drags from a client point by `dx`, `dy` with the middle button. */
async function middleDrag(
	page: Page,
	from: { x: number; y: number },
	dx: number,
	dy: number,
): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.mouse.down({ button: 'middle' })
	await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 })
	await page.mouse.up({ button: 'middle' })
}

test.describe('The cluster opens with the navigation choice', () => {
	test('The inactive button stays enabled under a server theme', async ({ browser }) => {
		const server = await startSignedIn(
			fake,
			[OWNER],
			[`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`],
		)
		servers.push(server)
		const { page } = await ownerOn(browser, server, uniqueBoard('navigation theme'))
		const mouse = page.getByTestId('navigation-mouse')
		await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'true')
		await expect(mouse).toHaveAttribute('aria-pressed', 'false')
		await expect(mouse).not.toHaveAttribute('disabled', /.*/)
		await expect(mouse).not.toHaveAttribute('aria-disabled', /.*/)
		await mouse.click()
		await expect(mouse).toHaveAttribute('aria-pressed', 'true')
		await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'false')
		await page.context().close()
	})
})

/** The mode the buttons of `page` show, after checking that exactly one is pressed. */
async function shownMode(page: Page): Promise<'trackpad' | 'mouse'> {
	const t = await page.getByTestId('navigation-trackpad').getAttribute('aria-pressed')
	const m = await page.getByTestId('navigation-mouse').getAttribute('aria-pressed')
	expect([t, m].sort()).toEqual(['false', 'true'])
	return t === 'true' ? 'trackpad' : 'mouse'
}

/** Turns the wheel by `dy` over the client point of the document point `at`. */
async function wheelAt(page: Page, at: { x: number; y: number }, dy: number): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	await page.mouse.wheel(0, dy)
}

test.describe('The navigation choice is remembered on the device', () => {
	test('Navigation is private on an online board', async ({ browser }) => {
		const [ada, bob] = await openPair(browser, uniqueBoard('navigation private'))
		expect(await shownMode(ada)).toBe('trackpad')
		expect(await shownMode(bob)).toBe('trackpad')
		await ada.getByTestId('navigation-mouse').click()
		expect(await shownMode(ada)).toBe('mouse')
		// Give a frame of Ada's page the time to reach Bob, if one were sent.
		await ada.waitForTimeout(300)
		expect(await shownMode(bob)).toBe('trackpad')
		const before = await readCamera(bob)
		await wheelAt(bob, { x: 300, y: 300 }, 100)
		const after = await readCamera(bob)
		expect(after.zoom).toBe(before.zoom)
		expect(after.y).toBeCloseTo(before.y + 100 / before.zoom, 5)
		await leave([ada, bob])
	})
})

test.describe('The board is read-only during a presentation', () => {
	test('The wheel does nothing on a followed slide', async ({ browser }) => {
		const { ada, bob, frames } = await presentationBoard(browser, 'followed wheel', 2)
		await bob.getByTestId('navigation-mouse').click()
		expect(await shownMode(bob)).toBe('mouse')
		await presentFrom(ada)
		await showsSlide(bob, frames[0] as string, '1 / 2')
		const view = (await readPresentation(bob)).view
		await bob.mouse.move(400, 300)
		await bob.mouse.wheel(0, -300)
		await middleDrag(bob, { x: 400, y: 300 }, 100, 0)
		await bob.waitForTimeout(200)
		expect((await readPresentation(bob)).view).toEqual(view)
		await showsSlide(bob, frames[0] as string, '1 / 2')
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('The mouse and pen gestures stay the same on every device', () => {
	test('A reader zooms with the wheel and pans with the Hand', async ({ browser }) => {
		const board = uniqueBoard('reader navigates')
		const ada = await adaOn(browser, board)
		await make(ada, 'postIt', { x: 300, y: 300 })
		await pressEscape(ada)
		const token = await makeLink(ada, board, 'reader')
		const reader = await visitor(browser, board, 'reader', token, 'Rita')
		await listed(ada, 2)
		const adaDocument = await readDocument(ada)
		await reader.getByTestId('navigation-mouse').click()
		expect(await shownMode(reader)).toBe('mouse')
		const at = await toScreen(reader, { x: 300, y: 300 })
		await reader.mouse.move(at.x, at.y)
		await reader.mouse.wheel(0, -100)
		const zoomed = await readCamera(reader)
		expect(zoomed.zoom).toBeGreaterThan(1)
		const mark = await toScreen(reader, { x: 300, y: 300 })
		await reader.keyboard.down('Space')
		await reader.mouse.down()
		await reader.mouse.move(at.x + 80, at.y, { steps: 8 })
		await reader.mouse.up()
		await reader.keyboard.up('Space')
		const panned = await toScreen(reader, { x: 300, y: 300 })
		expect(panned.x).toBeCloseTo(mark.x + 80, 0)
		expect((await readCamera(reader)).zoom).toBe(zoomed.zoom)
		await reader.waitForTimeout(200)
		expect(await readDocument(ada)).toEqual(adaDocument)
		await ada.context().close()
		await reader.context().close()
	})
})
