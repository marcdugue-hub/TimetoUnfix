import { type Browser, expect, type Page, test } from '@playwright/test'
import { make, pressEscape, readCamera, readDocument, toScreen } from './helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { joinAs, linkAddress, makeLink, OWNER, openLink } from './helpers/links'
import { leave, openPair, uniqueBoard } from './helpers/participants'
import { patches } from './helpers/patches'

/**
 * The permanent Hand tool on an online board (change `hand-tool`): readers, patches and followed
 * presentations. Each `test.describe` is a requirement, each test one of its scenarios.
 */

let fake: Fake
/** The signed-in server of the workshops of this file: Ada owns its boards. */
let shared: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	shared = await startSignedIn(fake, [OWNER])
})

test.afterAll(async () => {
	await shared?.stop()
	await fake?.stop()
})

const handToggle = (page: Page) => page.getByTestId('hand-tool')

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

/** Drags from a client point by `dx` with the primary button. */
async function dragBy(page: Page, from: { x: number; y: number }, dx: number): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.mouse.down()
	await page.mouse.move(from.x + dx, from.y, { steps: 8 })
	await page.mouse.up()
}

test.describe('The Hand tool pans the board with a primary drag', () => {
	test('A reader pans with the Hand tool', async ({ browser }) => {
		const board = uniqueBoard('reader hand tool')
		const ada = await adaOn(browser, board)
		await make(ada, 'postIt', { x: 300, y: 300 })
		await pressEscape(ada)
		const token = await makeLink(ada, board, 'reader')
		const reader = await visitor(browser, board, 'reader', token, 'Rita')
		await listed(ada, 2)
		const adaDocument = await readDocument(ada)
		await handToggle(reader).click()
		await expect(handToggle(reader)).toHaveAttribute('aria-pressed', 'true')
		const mark = await toScreen(reader, { x: 300, y: 300 })
		await dragBy(reader, await toScreen(reader, { x: 700, y: 500 }), 80)
		expect((await toScreen(reader, { x: 300, y: 300 })).x).toBeCloseTo(mark.x + 80, 0)
		await reader.waitForTimeout(200)
		expect(await readDocument(ada)).toEqual(adaDocument)
		await ada.context().close()
		await reader.context().close()
	})
})

test.describe('Navigating is camera state and never an undo step', () => {
	test('A Hand tool pan sends no patch', async ({ browser }) => {
		const [ada, bob] = await openPair(browser, uniqueBoard('hand tool no patch'))
		const adaCamera = await readCamera(ada)
		const adaDocument = await readDocument(ada)
		const sent = (await patches(bob)).length
		await handToggle(bob).click()
		await expect(handToggle(bob)).toHaveAttribute('aria-pressed', 'true')
		const mark = await toScreen(bob, { x: 300, y: 300 })
		await dragBy(bob, await toScreen(bob, { x: 700, y: 500 }), 80)
		expect((await toScreen(bob, { x: 300, y: 300 })).x).toBeCloseTo(mark.x + 80, 0)
		expect((await patches(bob)).length).toBe(sent)
		await bob.waitForTimeout(300)
		expect(await readCamera(ada)).toEqual(adaCamera)
		expect(await readDocument(ada)).toEqual(adaDocument)
		await leave([ada, bob])
	})
})
