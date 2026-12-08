import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	boardPage,
	type Fake,
	keepLoopbackCookies,
	type SignedInServer,
	signIn,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { readShape, selectedIds } from './helpers/editor'
import { click, dragShapeBy, make, pressEscape, redo, undo } from './helpers/gestures'
import { installLink, type Link } from './helpers/link'
import { joinAs, linkAddress, makeLink } from './helpers/links'
import { idsOf, uniqueBoard } from './helpers/participants'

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
})
