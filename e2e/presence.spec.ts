import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	cameraRested,
	centerOf,
	click,
	dragShapeBy,
	make,
	pressEscape,
	readCamera,
	readShape,
	redo,
	selectAllShortcut,
	selectedIds,
	toScreen,
	undo,
} from './helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	startFake,
	startSignedIn,
	welcomeRoles,
} from './helpers/auth'
import { installLink, type Link } from './helpers/link'
import { joinAs, linkAddress, makeLink, OWNER, openLink } from './helpers/links'
import { createPage, pageIds, switchPage } from './helpers/pages'
import { idsOf, uniqueBoard } from './helpers/participants'
import { chooseLanguage } from './helpers/properties'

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

	test("Another participant's avatar does nothing on a press", async ({ browser }) => {
		const board = uniqueBoard('presence avatar press')
		const ada = await ownerNamed(browser, board, 'Ada')
		const token = await makeLink(ada, board, 'guest')
		const bob = await guestNamed(browser, board, token, 'Bob')
		await expect.poll(() => names(ada), { timeout: 10_000 }).toEqual(['Ada (you)', 'Bob'])
		await expect.poll(() => names(bob), { timeout: 10_000 }).toEqual(['Bob (you)', 'Ada'])
		const bobInAda = participantList(ada).getByRole('listitem', { name: 'Bob', exact: true })
		await bobInAda.click()
		await expect(bobInAda.getByRole('button')).toHaveCount(0)
		for (const item of await participantList(bob).getByRole('listitem').all()) await item.click()
		await expect(participantList(bob).getByRole('button')).toHaveCount(0)
		for (const page of [ada, bob]) {
			await expect(page.getByRole('textbox', { name: 'Display name' })).toBeHidden()
			await expect(page.getByRole('menu')).toHaveCount(0)
		}
		await ada.context().close()
		await bob.context().close()
	})

	test('A local document shows no list', async ({ page }) => {
		await page.goto('/?e2e=1')
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(page.getByTestId('board')).toBeVisible()
		await expect(participantList(page)).toHaveCount(0)
	})
})

/** The pointer labelled `name` on `page`. */
function pointer(page: Page, name: string) {
	return page.locator(`[data-testid="presence-cursor"][aria-label="${name}"]`)
}

/** The board position of the pointer labelled `name` on `page`, or null when none is shown. */
async function pointerAt(page: Page, name: string): Promise<{ x: number; y: number } | null> {
	const found = pointer(page, name)
	if ((await found.count()) !== 1) return null
	return {
		x: Number(await found.getAttribute('data-x')),
		y: Number(await found.getAttribute('data-y')),
	}
}

/** True when `at` is within 2 board units of `to`. */
function near(at: { x: number; y: number } | null, to: { x: number; y: number }): boolean {
	return at !== null && Math.abs(at.x - to.x) <= 2 && Math.abs(at.y - to.y) <= 2
}

/** Moves the pointer of `page` over the board point `at`. */
async function pointTo(page: Page, at: { x: number; y: number }): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x - 5, s.y - 5)
	await page.mouse.move(s.x, s.y, { steps: 3 })
}

/** Ada (an owner named "Ada") on a new board holding one Post-it, and Bob a guest of it. */
async function adaAndBob(browser: Browser, title: string, pages = 1) {
	const board = uniqueBoard(title)
	const ada = await ownerNamed(browser, board, 'Ada')
	const id = await make(ada, 'postIt', { x: 400, y: 300 })
	await pressEscape(ada)
	await deselect(ada)
	for (let i = 1; i < pages; i += 1) await createPage(ada)
	const first = (await pageIds(ada))[0] as string
	if (pages > 1) await switchPage(ada, first)
	const token = await makeLink(ada, board, 'guest')
	const bob = await guestNamed(browser, board, token, 'Bob')
	await expect.poll(() => names(ada), { timeout: 10_000 }).toEqual(['Ada (you)', 'Bob'])
	return { board, ada, bob, id, token }
}

/** Ada points at the centre of the Post-it until Bob's page shows her pointer there. */
async function bobSeesAda(ada: Page, bob: Page, id: string): Promise<void> {
	const centre = await centerOf(ada, id)
	await pointTo(ada, centre)
	await expect
		.poll(() => pointerAt(bob, 'Ada').then((at) => near(at, centre)), { timeout: 1_000 })
		.toBe(true)
}

test.describe("Each participant's pointer is shown with their name and colour", () => {
	test('A participant sees the pointer of another', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pointer seen')
		await bobSeesAda(ada, bob, id)
		await ada.context().close()
		await bob.context().close()
	})

	test('A pointer on another page is not shown', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pointer other page', 2)
		await bobSeesAda(ada, bob, id)
		const second = (await pageIds(ada))[1] as string
		await switchPage(ada, second)
		await pointTo(ada, { x: 200, y: 200 })
		await expect(pointer(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('A pointer that leaves the board disappears', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pointer leaves board')
		await bobSeesAda(ada, bob, id)
		await participantList(ada).hover()
		await expect(pointer(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('A participant who leaves takes its pointer away', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pointer participant leaves')
		await bobSeesAda(ada, bob, id)
		await ada.context().close()
		await expect(pointer(bob, 'Ada')).toHaveCount(0, { timeout: 2_000 })
		await bob.context().close()
	})

	test('Two participants have two colours', async ({ browser }) => {
		const { board, ada, bob, token } = await adaAndBob(browser, 'pointer colours')
		const cleo = await guestNamed(browser, board, token, 'Cleo')
		await expect.poll(() => names(cleo), { timeout: 10_000 }).toEqual(['Cleo (you)', 'Ada', 'Bob'])
		await pointTo(ada, { x: 300, y: 200 })
		await pointTo(bob, { x: 600, y: 200 })
		await expect(pointer(cleo, 'Ada')).toHaveCount(1, { timeout: 2_000 })
		await expect(pointer(cleo, 'Bob')).toHaveCount(1, { timeout: 2_000 })
		const colorOf = (name: string) =>
			pointer(cleo, name)
				.locator('[data-part="arrow"]')
				.evaluate((e) => getComputedStyle(e).fill)
		const avatarOf = (name: string) =>
			participantList(cleo)
				.getByRole('listitem', { name, exact: true })
				.evaluate((e) => getComputedStyle(e).backgroundColor)
		const [adaColor, bobColor] = [await colorOf('Ada'), await colorOf('Bob')]
		expect(adaColor).not.toBe(bobColor)
		expect(await avatarOf('Ada')).toBe(adaColor)
		expect(await avatarOf('Bob')).toBe(bobColor)
		for (const page of [ada, bob, cleo]) await page.context().close()
	})
})

/** The lock over an element held by `name`, on `page`. */
function lock(page: Page, name: string) {
	return page.getByRole('img', { name: `Selected by ${name}` })
}

/** The position of shape `id` on `page`. */
async function positionOf(page: Page, id: string): Promise<{ x: number; y: number }> {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y }
}

/** Ada selects the Post-it `id` until Bob's page shows the lock. */
async function adaHolds(ada: Page, bob: Page, id: string): Promise<void> {
	await click(ada, await centerOf(ada, id))
	await expect.poll(() => selectedIds(ada)).toEqual([id])
	await expect(lock(bob, 'Ada')).toBeVisible({ timeout: 1_000 })
}

/** Deselects by a click on the empty board (Escape keeps the selection in this editor). */
async function deselect(page: Page): Promise<void> {
	await click(page, { x: 100, y: 700 })
	await expect.poll(() => selectedIds(page)).toEqual([])
}

/** Lets the pages exchange what a refused gesture could have sent. */
async function settle(page: Page): Promise<void> {
	await page.waitForTimeout(500)
}

test.describe('A selected element is held by its selector', () => {
	test("Another participant's selection shows a lock with their name", async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock shown')
		await adaHolds(ada, bob, id)
		expect((await readShape(ada, id)).locked ?? false).toBe(false)
		expect((await readShape(bob, id)).locked ?? false).toBe(false)
		await ada.context().close()
		await bob.context().close()
	})

	test('Another participant cannot move a held element', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock no move')
		const before = await positionOf(ada, id)
		await adaHolds(ada, bob, id)
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		await settle(bob)
		expect(await positionOf(bob, id)).toEqual(before)
		expect(await positionOf(ada, id)).toEqual(before)
		expect(await selectedIds(bob)).toEqual([])
		await ada.context().close()
		await bob.context().close()
	})

	test('Another participant cannot delete a held element', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock no delete')
		const other = await make(ada, 'postIt', { x: 800, y: 300 })
		await pressEscape(ada)
		await deselect(ada)
		await expect.poll(() => idsOf(bob), { timeout: 5_000 }).toEqual([id, other])
		await adaHolds(ada, bob, id)
		await bob.getByTestId('board').focus()
		await selectAllShortcut(bob)
		await bob.keyboard.press('Delete')
		await expect.poll(() => idsOf(ada), { timeout: 2_000 }).toEqual([id])
		await expect.poll(() => idsOf(bob), { timeout: 2_000 }).toEqual([id])
		await ada.context().close()
		await bob.context().close()
	})

	test('Undo does not change a held element', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock undo')
		const start = await positionOf(bob, id)
		const moved = { x: start.x + 200, y: start.y }
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		await deselect(bob)
		await expect.poll(() => positionOf(ada, id), { timeout: 2_000 }).toEqual(moved)
		await adaHolds(ada, bob, id)
		await undo(bob)
		await settle(bob)
		expect(await positionOf(bob, id)).toEqual(moved)
		expect(await positionOf(ada, id)).toEqual(moved)
		await deselect(ada)
		await expect(lock(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		await undo(bob)
		await expect.poll(() => positionOf(bob, id), { timeout: 2_000 }).toEqual(start)
		await expect.poll(() => positionOf(ada, id), { timeout: 2_000 }).toEqual(start)
		await ada.context().close()
		await bob.context().close()
	})

	test('Deselecting releases the element', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock deselect')
		const before = await positionOf(ada, id)
		await adaHolds(ada, bob, id)
		await deselect(ada)
		await expect(lock(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		const moved = { x: before.x + 200, y: before.y }
		await expect.poll(() => positionOf(bob, id), { timeout: 2_000 }).toEqual(moved)
		await expect.poll(() => positionOf(ada, id), { timeout: 2_000 }).toEqual(moved)
		await ada.context().close()
		await bob.context().close()
	})

	test('Escape releases the element', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock escape')
		const before = await positionOf(ada, id)
		await adaHolds(ada, bob, id)
		await pressEscape(ada)
		await expect(lock(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		expect(await selectedIds(ada)).toEqual([])
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		const moved = { x: before.x + 200, y: before.y }
		await expect.poll(() => positionOf(bob, id), { timeout: 2_000 }).toEqual(moved)
		await expect.poll(() => positionOf(ada, id), { timeout: 2_000 }).toEqual(moved)
		await ada.context().close()
		await bob.context().close()
	})

	test('A participant who leaves releases its elements', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'lock leave')
		const before = await positionOf(bob, id)
		await adaHolds(ada, bob, id)
		await ada.context().close()
		await expect(lock(bob, 'Ada')).toHaveCount(0, { timeout: 2_000 })
		await dragShapeBy(bob, id, { x: 200, y: 0 })
		await expect
			.poll(() => positionOf(bob, id), { timeout: 2_000 })
			.toEqual({ x: before.x + 200, y: before.y })
		await bob.context().close()
	})
})

test.describe('Presence is not an undo step', () => {
	test('Undo after selecting undoes the gesture before', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'presence undo')
		const created = await make(ada, 'postIt', { x: 800, y: 300 })
		await pressEscape(ada)
		await deselect(ada)
		await expect.poll(() => idsOf(bob), { timeout: 2_000 }).toEqual([id, created])
		await click(ada, await centerOf(ada, id))
		await expect(lock(bob, 'Ada')).toBeVisible({ timeout: 1_000 })
		await deselect(ada)
		await expect(lock(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		await pointTo(ada, { x: 200, y: 600 })
		await undo(ada)
		await expect.poll(() => idsOf(ada), { timeout: 2_000 }).toEqual([id])
		await expect.poll(() => idsOf(bob), { timeout: 2_000 }).toEqual([id])
		await redo(ada)
		await expect.poll(() => idsOf(ada), { timeout: 2_000 }).toEqual([id, created])
		await expect.poll(() => idsOf(bob), { timeout: 2_000 }).toEqual([id, created])
		await ada.context().close()
		await bob.context().close()
	})
})

/** Bob, a guest of `token` whose connection the test controls, and the roles of his welcomes. */
async function bobWithLink(
	browser: Browser,
	board: string,
	token: string,
): Promise<{ bob: Page; link: Link; welcomes: string[] }> {
	const context = await browser.newContext({ locale: 'en-US' })
	const bob = await context.newPage()
	const link = await installLink(bob)
	const welcomes = welcomeRoles(bob)
	await bob.goto(linkAddress(server, board, 'guest', token))
	await joinAs(bob, 'Bob')
	await expect.poll(() => names(bob), { timeout: 10_000 }).toEqual(['Bob (you)', 'Ada'])
	return { bob, link, welcomes }
}

/** Ada on a board with one Post-it, and Bob whose connection the test controls. */
async function adaAndLinkedBob(browser: Browser, title: string) {
	const board = uniqueBoard(title)
	const ada = await ownerNamed(browser, board, 'Ada')
	const id = await make(ada, 'postIt', { x: 400, y: 300 })
	await pressEscape(ada)
	await deselect(ada)
	const token = await makeLink(ada, board, 'guest')
	const { bob, link, welcomes } = await bobWithLink(browser, board, token)
	await expect.poll(() => idsOf(bob), { timeout: 5_000 }).toEqual([id])
	return { ada, bob, link, id, welcomes }
}

test.describe('The presence comes back after a reconnection', () => {
	test('The participants come back after a reconnection', async ({ browser }) => {
		const { ada, bob, link, id, welcomes } = await adaAndLinkedBob(browser, 'presence reconnection')
		await link.cut()
		// Bob's connection comes back: the server welcomes him a second time.
		await expect.poll(() => welcomes, { timeout: 10_000 }).toEqual(['guest', 'guest'])
		await expect.poll(() => names(bob), { timeout: 10_000 }).toEqual(['Bob (you)', 'Ada'])
		await expect(bob.getByTestId('board')).toBeVisible()
		await bobSeesAda(ada, bob, id)
		await ada.context().close()
		await bob.context().close()
	})

	test('A lost connection hides the pointers of the others', async ({ browser }) => {
		const { ada, bob, link, id } = await adaAndLinkedBob(browser, 'presence lost pointers')
		await bobSeesAda(ada, bob, id)
		link.refuse(1000)
		await link.cut()
		await expect(pointer(bob, 'Ada')).toHaveCount(0, { timeout: 1_000 })
		expect(await names(bob)).toEqual(['Bob (you)', 'Ada'])
		await ada.context().close()
		await bob.context().close()
	})

	test('A lost connection releases the holds of its page', async ({ browser }) => {
		const { ada, bob, link, id } = await adaAndLinkedBob(browser, 'presence lost holds')
		await click(bob, await centerOf(bob, id))
		await expect(lock(ada, 'Bob')).toBeVisible({ timeout: 1_000 })
		link.refuse(1000)
		await link.cut()
		await expect(lock(ada, 'Bob')).toHaveCount(0, { timeout: 2_000 })
		const before = await positionOf(ada, id)
		await dragShapeBy(ada, id, { x: 200, y: 0 })
		await expect
			.poll(() => positionOf(ada, id), { timeout: 2_000 })
			.toEqual({ x: before.x + 200, y: before.y })
		await ada.context().close()
		await bob.context().close()
	})
})

/** Ada and a reader on a board in `language` holding one Post-it; Ada selects it. */
async function presenceIn(browser: Browser, language: 'en' | 'fr') {
	const board = uniqueBoard(`presence ${language}`)
	const ada = await ownerNamed(browser, board, 'Ada')
	const id = await make(ada, 'postIt', { x: 400, y: 300 })
	await pressEscape(ada)
	await deselect(ada)
	// The language is the document's, chosen by the owner and shared with the reader.
	if (language === 'fr') await chooseLanguage(ada, 'fr')
	const token = await makeLink(ada, board, 'reader')
	const { page: reader, roles } = await openLink(
		browser,
		linkAddress(server, board, 'reader', token),
	)
	await expect.poll(() => roles).toEqual(['reader'])
	await expect.poll(() => idsOf(reader), { timeout: 5_000 }).toEqual([id])
	await click(ada, await centerOf(ada, id))
	return { ada, reader }
}

test.describe('The presence is named in both languages', () => {
	test('The presence is written in English', async ({ browser }) => {
		const { ada, reader } = await presenceIn(browser, 'en')
		await expect.poll(() => names(ada), { timeout: 10_000 }).toEqual(['Ada (you)', 'Reader'])
		await expect(reader.getByRole('img', { name: 'Selected by Ada' })).toBeVisible({
			timeout: 2_000,
		})
		await ada.context().close()
		await reader.context().close()
	})

	test('The presence is written in French', async ({ browser }) => {
		const { ada, reader } = await presenceIn(browser, 'fr')
		await expect.poll(() => names(ada), { timeout: 10_000 }).toEqual(['Ada (vous)', 'Lecteur'])
		await expect(reader.getByRole('img', { name: 'Sélectionné par Ada' })).toBeVisible({
			timeout: 2_000,
		})
		await ada.context().close()
		await reader.context().close()
	})
})

/**
 * The renders of the board page of `page` so far (change `online-pan-fluidity`, design D5), read
 * through a cast so that a hook without the reader fails the assertion, not the compiler.
 */
function renders(page: Page): Promise<number | undefined> {
	return page.evaluate(() =>
		(window.__e2e as unknown as { renders?: () => number } | undefined)?.renders?.(),
	)
}

test.describe('Presence does not redraw the board page', () => {
	test('A received pointer does not render the board page', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pointer no render')
		const start = { x: 150, y: 150 }
		await pointTo(ada, start)
		await expect
			.poll(() => pointerAt(bob, 'Ada').then((at) => near(at, start)), { timeout: 2_000 })
			.toBe(true)
		await bob.waitForTimeout(300)
		const before = await renders(bob)
		expect(typeof before).toBe('number')
		// 20 steps over two seconds, ending over the centre of the Post-it.
		const centre = await centerOf(ada, id)
		const from = await toScreen(ada, start)
		const to = await toScreen(ada, centre)
		for (let i = 1; i <= 20; i += 1) {
			await ada.mouse.move(from.x + ((to.x - from.x) * i) / 20, from.y + ((to.y - from.y) * i) / 20)
			await ada.waitForTimeout(100)
		}
		await expect
			.poll(() => pointerAt(bob, 'Ada').then((at) => near(at, centre)), { timeout: 1_000 })
			.toBe(true)
		expect(await renders(bob)).toBe(before)
		await ada.context().close()
		await bob.context().close()
	})

	test('A camera step online does not render the board page', async ({ browser }) => {
		const { ada, bob, id } = await adaAndBob(browser, 'pan no render')
		await adaHolds(ada, bob, id)
		await bobSeesAda(ada, bob, id)
		// Bob's pointer comes over the board before the pan: its first position tells the others his
		// page, a change of the participants that renders the page once, outside the pan.
		const board = await bob.getByTestId('board').boundingBox()
		if (!board) throw new Error('no board')
		await bob.mouse.move(board.x + board.width / 2, board.y + board.height - 40)
		await bob.waitForTimeout(300)
		const camera0 = await readCamera(bob)
		const pointer0 = await pointerAt(bob, 'Ada')
		const pointerBox0 = await pointer(bob, 'Ada').boundingBox()
		const lockBox0 = await lock(bob, 'Ada').boundingBox()
		const before = await renders(bob)
		expect(typeof before).toBe('number')
		for (let i = 0; i < 20; i += 1) {
			await bob.mouse.wheel(10, 6)
			await bob.waitForTimeout(16)
		}
		expect(await renders(bob)).toBe(before)
		await cameraRested(bob)
		const camera1 = await readCamera(bob)
		expect(camera1.x).not.toBe(camera0.x)
		// Same board positions, moved on the screen by the pan.
		const dx = (camera0.x - camera1.x) * camera0.zoom
		const dy = (camera0.y - camera1.y) * camera0.zoom
		await expect.poll(() => pointerAt(bob, 'Ada')).toEqual(pointer0)
		const pointerBox1 = await pointer(bob, 'Ada').boundingBox()
		const lockBox1 = await lock(bob, 'Ada').boundingBox()
		expect(Math.abs((pointerBox1?.x ?? 0) - (pointerBox0?.x ?? 0) - dx)).toBeLessThanOrEqual(1)
		expect(Math.abs((pointerBox1?.y ?? 0) - (pointerBox0?.y ?? 0) - dy)).toBeLessThanOrEqual(1)
		expect(Math.abs((lockBox1?.x ?? 0) - (lockBox0?.x ?? 0) - dx)).toBeLessThanOrEqual(1)
		expect(Math.abs((lockBox1?.y ?? 0) - (lockBox0?.y ?? 0) - dy)).toBeLessThanOrEqual(1)
		await ada.context().close()
		await bob.context().close()
	})

	test('A change of the participants still renders the board page', async ({ browser }) => {
		const { board, ada, bob, id, token } = await adaAndBob(browser, 'participants render')
		const before = await renders(bob)
		const cleo = await guestNamed(browser, board, token, 'Cleo')
		await expect.poll(() => names(bob), { timeout: 1_000 }).toEqual(['Bob (you)', 'Ada', 'Cleo'])
		await click(ada, await centerOf(ada, id))
		await expect(lock(bob, 'Ada')).toBeVisible({ timeout: 1_000 })
		expect(await renders(bob)).toBeGreaterThan(before ?? Number.POSITIVE_INFINITY)
		for (const page of [ada, bob, cleo]) await page.context().close()
	})
})
