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
import { joinAs, linkAddress, makeLink, openLink } from './helpers/links'
import { addOwner, openShare } from './helpers/owners'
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
import { uniqueBoard } from './helpers/participants'

/**
 * The facilitation of an online board (change `facilitation`): the fake provider and a signed-in
 * server of their own for each worker, the owners "Ada" and "Cleo" signed in with their display
 * names, the guests by link in fresh browsers.
 */
let fake: Fake
let server: SignedInServer

const ADA = { email: 'ada@example.test', name: 'Ada' }
const CLEO = { email: 'cleo@example.test', name: 'Cleo' }

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [ADA.email, CLEO.email])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** The owner `owner` signed in on `board` in a browser of its own. */
async function ownerNamed(
	browser: Browser,
	board: string,
	owner: { email: string; name: string },
): Promise<Page> {
	const context = await browser.newContext({ locale: 'en-US' })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', owner.email, { name: owner.name })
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

/** Cleo, made a co-owner of `board` by Ada, signed in on it. */
async function cleoOn(browser: Browser, ada: Page, board: string): Promise<Page> {
	await openShare(ada)
	await addOwner(ada, CLEO.email)
	await ada.keyboard.press('Escape')
	return ownerNamed(browser, board, CLEO)
}

/** The names of the participants `page` lists, once it lists `count` of them. */
async function listed(page: Page, count: number): Promise<void> {
	await expect(page.getByRole('list', { name: 'Participants' }).getByRole('listitem')).toHaveCount(
		count,
		{ timeout: 10_000 },
	)
}

/** The Lead button of `page`. */
function leadButton(page: Page) {
	return page.getByRole('button', { name: 'Lead the workshop' })
}

/** The follow status of `page`. */
function following(page: Page) {
	return page.getByRole('status').filter({ hasText: /^Following / })
}

/** Ada on a new board and Bob, a guest of it, both listed. */
async function adaAndBob(browser: Browser, title: string) {
	const board = uniqueBoard(title)
	const ada = await ownerNamed(browser, board, ADA)
	const token = await makeLink(ada, board, 'guest')
	const bob = await guestNamed(browser, board, token, 'Bob')
	await listed(ada, 2)
	await listed(bob, 2)
	return { board, ada, bob, token }
}

test.describe('An owner leads the workshop', () => {
	test('An owner turns leading on', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'lead on')
		await leadButton(ada).click()
		await expect(leadButton(ada)).toHaveAttribute('aria-pressed', 'true')
		await expect(following(bob)).toHaveText('Following Ada', { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('A guest has no Lead button', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'no lead for a guest')
		await expect(leadButton(ada)).toBeVisible()
		await expect(leadButton(bob)).toHaveCount(0)
		await ada.context().close()
		await bob.context().close()
	})

	test('A second owner takes the lead over', async ({ browser }) => {
		const { board, ada, bob } = await adaAndBob(browser, 'lead taken over')
		const cleo = await cleoOn(browser, ada, board)
		await listed(bob, 3)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada', { timeout: 1_000 })
		await leadButton(cleo).click()
		await expect(leadButton(ada)).toHaveAttribute('aria-pressed', 'false', { timeout: 1_000 })
		await expect(leadButton(cleo)).toHaveAttribute('aria-pressed', 'true', { timeout: 1_000 })
		await expect(following(bob)).toHaveText('Following Cleo', { timeout: 1_000 })
		for (const page of [ada, bob, cleo]) await page.context().close()
	})

	test('The leading ends when the facilitator leaves', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'lead ends')
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada', { timeout: 1_000 })
		await ada.context().close()
		await expect(following(bob)).toHaveCount(0, { timeout: 2_000 })
		await bob.context().close()
	})
})

/**
 * Ada on a new board of the pages `names`, shown on the first, and Bob, a guest of the guest link
 * sharing the pages at the places `shared` (every page by default), both listed.
 */
async function workshop(browser: Browser, title: string, names: string[], shared?: number[]) {
	const board = uniqueBoard(title)
	const ada = await ownerNamed(browser, board, ADA)
	await renamePage(ada, await pageAt(ada, 0), names[0] as string)
	for (const name of names.slice(1)) await createPage(ada, name)
	await expect.poll(() => pageNames(ada)).toEqual(names)
	const ids = await Promise.all((shared ?? names.map((_, i) => i)).map((i) => pageAt(ada, i)))
	await switchPage(ada, ids[0] as string)
	const token = await makeLink(ada, board, 'guest', ids)
	const bob = await guestNamed(browser, board, token, 'Bob')
	await listed(ada, 2)
	await listed(bob, 2)
	return { board, ada, bob, token }
}

/** `page` chooses the page `name` in its page list. */
async function choosePage(page: Page, name: string): Promise<void> {
	await openPageList(page)
	await pageRow(page, name).click()
	await expect(pageControl(page)).toContainText(name)
}

test.describe("Every participant follows the facilitator's page", () => {
	test("The participants are taken to the facilitator's page", async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'taken along', ['Today', 'Target'])
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await expect(pageControl(bob)).toContainText('Today')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('Starting to lead takes the participants along', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'start leading', ['Today', 'Target'])
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Today')
		await leadButton(ada).click()
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('Another owner follows too', async ({ browser }) => {
		const { board, ada, bob } = await workshop(browser, 'owner follows', ['Today', 'Target'])
		const cleo = await cleoOn(browser, ada, board)
		await listed(cleo, 3)
		await leadButton(ada).click()
		await expect(following(cleo)).toHaveText('Following Ada')
		await expect(pageControl(cleo)).toContainText('Today')
		await choosePage(ada, 'Target')
		await expect(pageControl(cleo)).toContainText('Target', { timeout: 1_000 })
		for (const page of [ada, bob, cleo]) await page.context().close()
	})

	test('A participant who is not led stays on its page', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'not led', ['Today', 'Target'])
		await expect(pageControl(bob)).toContainText('Today')
		await choosePage(ada, 'Target')
		await bob.waitForTimeout(1_000)
		await expect(pageControl(bob)).toContainText('Today')
		await ada.context().close()
		await bob.context().close()
	})
})
