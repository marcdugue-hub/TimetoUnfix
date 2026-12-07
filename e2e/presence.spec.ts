import { type Browser, expect, type Page, test } from '@playwright/test'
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
import { uniqueBoard } from './helpers/participants'

/**
 * The presence of the participants of an online board (change `presence`): the fake provider and
 * a signed-in server of their own for each worker, the owner signed in with a display name, the
 * guests and readers by link in fresh browsers.
 */
let fake: Fake
let server: SignedInServer

/** A second owner of the whitelist, named "Ada" (the first is named "Ada Lovelace"). */
const ADA = 'ada.short@example.test'

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [OWNER, ADA])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** A signed-in owner named `name` on its board `board`, in a browser of its own. */
async function ownerNamed(
	browser: Browser,
	board: string,
	name: 'Ada Lovelace' | 'Ada',
	locale = 'en-US',
): Promise<Page> {
	const context = await browser.newContext({ locale })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', name === 'Ada' ? ADA : OWNER, { name })
	await expect.poll(() => roles).toEqual(['owner'])
	return page
}

/** A guest named `name` who joins `board` by its guest link `token`. */
async function guestNamed(
	browser: Browser,
	board: string,
	token: string,
	name: string,
): Promise<Page> {
	const { page, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
	await joinAs(page, name)
	await expect.poll(() => roles).toEqual(['guest'])
	return page
}

/** The list of the participants `page` shows. */
function participantList(page: Page, name = 'Participants') {
	return page.getByRole('list', { name })
}

/** The avatars of the list of `page`: the name of each and the text it shows. */
async function participants(page: Page): Promise<{ name: string; text: string }[]> {
	const items = participantList(page).getByRole('listitem')
	const found: { name: string; text: string }[] = []
	for (const item of await items.all()) {
		found.push({
			name: (await item.getAttribute('aria-label')) ?? '',
			text: ((await item.textContent()) ?? '').trim(),
		})
	}
	return found
}

/** The names of the avatars of the list of `page`, in order. */
async function names(page: Page): Promise<string[]> {
	return (await participants(page)).map((p) => p.name)
}

test.describe('A participant sees who is present', () => {
	test('The top bar lists the present participants', async ({ browser }) => {
		const board = uniqueBoard('presence list')
		const ada = await ownerNamed(browser, board, 'Ada Lovelace')
		const token = await makeLink(ada, board, 'guest')
		const bob = await guestNamed(browser, board, token, 'Bob')
		await expect
			.poll(() => participants(ada), { timeout: 10_000 })
			.toEqual([
				{ name: 'Ada Lovelace (you)', text: 'AL' },
				{ name: 'Bob', text: 'BO' },
			])
		await expect
			.poll(() => participants(bob), { timeout: 10_000 })
			.toEqual([
				{ name: 'Bob (you)', text: 'BO' },
				{ name: 'Ada Lovelace', text: 'AL' },
			])
		await ada.context().close()
		await bob.context().close()
	})

	test('A participant who leaves leaves the list', async ({ browser }) => {
		const board = uniqueBoard('presence leaves')
		const ada = await ownerNamed(browser, board, 'Ada Lovelace')
		const token = await makeLink(ada, board, 'guest')
		const bob = await guestNamed(browser, board, token, 'Bob')
		await expect.poll(() => names(ada), { timeout: 10_000 }).toEqual(['Ada Lovelace (you)', 'Bob'])
		await expect.poll(() => names(bob), { timeout: 10_000 }).toEqual(['Bob (you)', 'Ada Lovelace'])
		await bob.context().close()
		await expect.poll(() => names(ada), { timeout: 2_000 }).toEqual(['Ada Lovelace (you)'])
		await ada.context().close()
	})

	test('A reader is listed under its role', async ({ browser }) => {
		const board = uniqueBoard('presence reader')
		const ada = await ownerNamed(browser, board, 'Ada Lovelace')
		const token = await makeLink(ada, board, 'reader')
		const { page: reader, roles } = await openLink(
			browser,
			linkAddress(server, board, 'reader', token),
		)
		await expect.poll(() => roles).toEqual(['reader'])
		await expect
			.poll(() => names(ada), { timeout: 10_000 })
			.toEqual(['Ada Lovelace (you)', 'Reader'])
		await ada.context().close()
		await reader.context().close()
	})

	test('Beyond eight participants the list counts the others', async ({ browser }) => {
		const board = uniqueBoard('presence eight')
		const ada = await ownerNamed(browser, board, 'Ada Lovelace')
		const token = await makeLink(ada, board, 'guest')
		// One after the other, so that the join order is G1 to G8.
		const guests: Page[] = []
		for (let i = 1; i <= 8; i += 1) guests.push(await guestNamed(browser, board, token, `G${i}`))
		await expect
			.poll(() => participants(ada), { timeout: 15_000 })
			.toEqual([
				{ name: 'Ada Lovelace (you)', text: 'AL' },
				...Array.from({ length: 6 }, (_, i) => ({ name: `G${i + 1}`, text: `G${i + 1}` })),
				{ name: '2 more participants', text: '+2' },
			])
		for (const guest of guests) await guest.context().close()
		await ada.context().close()
	})

	test('A local document shows no list', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(participantList(page)).toHaveCount(0)
	})
})
