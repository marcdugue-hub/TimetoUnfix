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
import { readShape } from './helpers/editor'
import { make, pressEscape } from './helpers/gestures'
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
})
