import { expect, type Page, test } from '@playwright/test'
import { make, pressEscape } from './helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	signInWith,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { placesOf, uniqueBoard } from './helpers/participants'

/**
 * Owners sign in with Google or Microsoft (change `owner-auth`): the fake provider and a server
 * of their own for each worker, the page served by it under its policy, no address trusted.
 */
const ADA = 'ada@example.test'
const GRACE = 'grace@example.test'

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA, GRACE])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** A page of a new browser (no cookie) on board `board`, with the roles of its welcomes. */
async function visitor(
	browser: import('@playwright/test').Browser,
	board: string,
	locale = 'en-US',
): Promise<{ page: Page; roles: string[] }> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	return { page, roles }
}

test.describe('Owners sign in with Google or Microsoft', () => {
	test('An owner without a session sees the sign-in screen', async ({ browser }) => {
		const { page } = await visitor(browser, uniqueBoard('sign-in screen'))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await expect(page.getByTestId('board')).toBeHidden()
		await page.context().close()
	})

	test('Signing in with Google brings the owner back to the board', async ({ browser }) => {
		const board = uniqueBoard('google sign-in')
		const { page, roles } = await visitor(browser, board)
		await signIn(page, 'Google', ADA)
		await expect(page).toHaveURL(boardPage(server, board))
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		// A second owner tab, signed in by the same cookie.
		const second = await page.context().newPage()
		const secondRoles = welcomeRoles(second)
		await second.goto(boardPage(server, board))
		await second.waitForFunction(() => window.__e2e?.ready === true)
		await expect.poll(() => secondRoles).toEqual(['owner'])
		const id = await make(page, 'postIt', { x: 400, y: 300 })
		await pressEscape(page)
		await expect.poll(async () => (await placesOf(second)).map((s) => s.id)).toEqual([id])
		await page.context().close()
	})

	test('Signing in with Microsoft brings the owner back to the board', async ({ browser }) => {
		const board = uniqueBoard('microsoft sign-in')
		const { page, roles } = await visitor(browser, board)
		await signIn(page, 'Microsoft', GRACE)
		await expect(page).toHaveURL(boardPage(server, board))
		await expect(page.getByTestId('board')).toBeVisible()
		await expect.poll(() => roles).toEqual(['owner'])
		await page.context().close()
	})
})
