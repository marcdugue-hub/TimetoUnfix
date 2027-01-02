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
import { setCamera } from './helpers/editor'
import { make, pressEscape, redo, undo } from './helpers/gestures'
import { installLink, linkOf } from './helpers/link'
import { joinAs, linkAddress, makeLink, openLink, shareDialog } from './helpers/links'
import { addOwner, openShare } from './helpers/owners'
import {
	createPage,
	openPageList,
	pageAt,
	pageControl,
	pageListMenu,
	pageNames,
	pageRow,
	renamePage,
	switchPage,
} from './helpers/pages'
import { idsOf, uniqueBoard } from './helpers/participants'
import { presentButton } from './helpers/presentation'
import {
	presentationNumber,
	presentationRegion,
	presentShortcut,
	shownSlide,
} from './helpers/presentation-mode'
import { chooseLanguage } from './helpers/properties'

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

	test('The Lead button shows its pressed state as an icon', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'lead icon')
		const lead = leadButton(ada)
		const presentation = ada.getByRole('button', { name: 'Presentation' })
		/** The visible text, the pictogram and the look of `button`, the pointer away from it. */
		const look = async (button: typeof lead) => {
			await ada.mouse.move(640, 600)
			return button.evaluate((node) => {
				const style = getComputedStyle(node)
				return {
					text: node.textContent?.trim() ?? '',
					icon: node.querySelector('svg') !== null,
					background: style.backgroundColor,
					border: style.borderColor,
				}
			})
		}
		const idle = await look(presentation)
		expect(await look(lead)).toEqual(idle)
		await lead.click()
		await expect(lead).toHaveAttribute('aria-pressed', 'true')
		await expect(following(bob)).toHaveText('Following Ada', { timeout: 1_000 })
		const pressed = await look(lead)
		expect(pressed.text).toBe('')
		expect(pressed.icon).toBe(true)
		expect(pressed.background).not.toBe(idle.background)
		await lead.click()
		await expect(lead).toHaveAttribute('aria-pressed', 'false')
		await expect(following(bob)).toHaveCount(0, { timeout: 1_000 })
		expect(await look(lead)).toEqual(idle)
		await ada.context().close()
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

/** The names of the rows of the page list of `page`, once opened. */
async function listedPages(page: Page): Promise<string[]> {
	await openPageList(page)
	return pageListMenu(page)
		.getByRole('menuitemradio')
		.evaluateAll((rows) => rows.map((row) => row.textContent?.trim() ?? ''))
}

test.describe("The facilitator's page becomes shared with the participants present", () => {
	test('A guest is led to a page that was not shared', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'led unshared', ['Today', 'Target', 'Detail'], [0])
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		expect(await listedPages(bob)).toEqual(['Today', 'Target'])
		await ada.context().close()
		await bob.context().close()
	})

	test('The shared page stays shared after the workshop', async ({ browser }) => {
		const { board, ada, bob, token } = await workshop(
			browser,
			'stays shared',
			['Today', 'Target', 'Detail'],
			[0],
		)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await leadButton(ada).click()
		await expect(leadButton(ada)).toHaveAttribute('aria-pressed', 'false')
		const dan = await guestNamed(browser, board, token, 'Dan')
		expect(await listedPages(dan)).toEqual(['Today', 'Target'])
		await openShare(ada)
		const dialog = shareDialog(ada)
		await expect(dialog.getByRole('radio', { name: 'Guest (can edit)' })).toBeChecked()
		await expect(dialog.getByRole('checkbox', { name: 'Target' })).toBeChecked()
		for (const page of [ada, bob, dan]) await page.context().close()
	})
})

test.describe('A page the facilitator leads to joins the page list of a guest', () => {
	test("The led page takes its place in the guest's page list", async ({ browser }) => {
		const { ada, bob } = await workshop(
			browser,
			'led page in list',
			['Today', 'Target', 'Detail'],
			[0, 2],
		)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		expect(await listedPages(bob)).toEqual(['Today', 'Target', 'Detail'])
		await expect(pageListMenu(bob).getByTestId('page-actions')).toHaveCount(0)
		await ada.context().close()
		await bob.context().close()
	})

	test('Page Down reaches the led page', async ({ browser }) => {
		const { ada, bob } = await workshop(
			browser,
			'page down led',
			['Today', 'Target', 'Detail'],
			[0, 2],
		)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await choosePage(bob, 'Today')
		await bob.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await bob.keyboard.press('PageDown')
		await expect(pageControl(bob)).toContainText('Target')
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('A guest moves freely between its shared pages outside a presentation', () => {
	test('A led guest goes back to an earlier page', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'goes back', ['Today', 'Target'])
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await choosePage(bob, 'Today')
		await expect(pageControl(bob)).toContainText('Today')
		await expect(pageControl(ada)).toContainText('Target')
		await ada.context().close()
		await bob.context().close()
	})

	test('A led guest never sees the names of the other pages', async ({ browser }) => {
		const board = uniqueBoard('never sees names')
		const ada = await ownerNamed(browser, board, ADA)
		await renamePage(ada, await pageAt(ada, 0), 'Today')
		await createPage(ada, 'Target')
		await createPage(ada, 'Secret plan')
		await expect.poll(() => pageNames(ada)).toEqual(['Today', 'Target', 'Secret plan'])
		const today = await pageAt(ada, 0)
		await switchPage(ada, today)
		const token = await makeLink(ada, board, 'guest', [today])
		const { page: bob, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
		const frames: string[] = []
		bob.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				frames.push(String(frame.payload))
			}),
		)
		await joinAs(bob, 'Bob')
		await expect.poll(() => roles).toEqual(['guest'])
		await listed(bob, 2)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await choosePage(ada, 'Today')
		await expect(pageControl(bob)).toContainText('Today', { timeout: 1_000 })
		expect(frames.length).toBeGreaterThan(0)
		expect(frames.filter((f) => f.includes('Secret plan'))).toEqual([])
		await ada.context().close()
		await bob.context().close()
	})
})

/**
 * `count` frames made by `page` on its current page from the palette, side by side, in the order
 * of the sequence: their ids.
 */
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
	const ada = await ownerNamed(browser, board, ADA)
	const frames = await makeFrames(ada, count)
	const token = await makeLink(ada, board, 'guest')
	const bob = await guestNamed(browser, board, token, 'Bob')
	await listed(ada, 2)
	await listed(bob, 2)
	return { board, ada, bob, token, frames }
}

test.describe('Online, only an owner starts the presentation', () => {
	test('A guest cannot present', async ({ browser }) => {
		// The Presentation panel is not offered to a guest at all (spec `sharing`, "A guest or a
		// reader has no Properties, settings or presentation panel button"): its Present button is
		// out of reach, which the shortcut, the only way left, must not get around (design D5).
		const { ada, bob } = await presentationBoard(browser, 'guest cannot present', 1)
		await expect(bob.getByTestId('presentation-button')).toHaveCount(0)
		await expect(presentButton(bob)).toBeHidden()
		await bob.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await presentShortcut(bob)
		await bob.waitForTimeout(500)
		await expect(presentationRegion(bob)).toHaveCount(0)
		await expect(presentationRegion(ada)).toHaveCount(0)
		await ada.context().close()
		await bob.context().close()
	})

	test("A reader's shortcut starts nothing", async ({ browser }) => {
		const board = uniqueBoard('reader cannot present')
		const ada = await ownerNamed(browser, board, ADA)
		await makeFrames(ada, 1)
		const token = await makeLink(ada, board, 'reader')
		const { page: reader, roles } = await openLink(
			browser,
			linkAddress(server, board, 'reader', token),
		)
		await expect.poll(() => roles).toEqual(['reader'])
		await listed(ada, 2)
		await reader.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await presentShortcut(reader)
		await reader.waitForTimeout(500)
		await expect(presentationRegion(reader)).toHaveCount(0)
		await expect(presentationRegion(ada)).toHaveCount(0)
		await ada.context().close()
		await reader.context().close()
	})

	test('An owner presents online', async ({ browser }) => {
		const board = uniqueBoard('owner presents')
		const ada = await ownerNamed(browser, board, ADA)
		await makeFrames(ada, 1)
		await ada.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await presentShortcut(ada)
		await expect(presentationRegion(ada)).toBeVisible()
		await ada.context().close()
	})
})

/** `page` starts the presentation by its shortcut, the focus on the board. */
async function presentFrom(page: Page): Promise<void> {
	await page.getByTestId('board').click({ position: { x: 600, y: 500 } })
	await presentShortcut(page)
	await expect(presentationRegion(page)).toBeVisible()
}

/** Waits until `page` shows the presentation on the slide of the frame `id`, numbered `number`. */
async function showsSlide(page: Page, id: string, number: string, timeout = 1_000): Promise<void> {
	await expect(presentationRegion(page)).toBeVisible({ timeout })
	await expect.poll(() => shownSlide(page), { timeout }).toBe(id)
	await expect(presentationNumber(page)).toHaveText(number, { timeout })
}

test.describe('The presentation of an owner is followed by every participant', () => {
	test("A guest follows the presenter's slides", async ({ browser }) => {
		const { ada, bob, frames } = await presentationBoard(browser, 'follows slides', 3)
		await presentFrom(ada)
		await ada.keyboard.press('ArrowRight')
		await showsSlide(ada, frames[1] as string, '2 / 3')
		await showsSlide(bob, frames[1] as string, '2 / 3')
		await ada.context().close()
		await bob.context().close()
	})

	test('A follower cannot change the slide', async ({ browser }) => {
		const { ada, bob, frames } = await presentationBoard(browser, 'cannot change slide', 3)
		await presentFrom(ada)
		await ada.keyboard.press('ArrowRight')
		await showsSlide(bob, frames[1] as string, '2 / 3')
		await bob.keyboard.press('ArrowRight')
		await bob.keyboard.press('Escape')
		await bob.waitForTimeout(500)
		await showsSlide(bob, frames[1] as string, '2 / 3')
		await showsSlide(ada, frames[1] as string, '2 / 3')
		await ada.context().close()
		await bob.context().close()
	})

	test('The presentation ends for everyone', async ({ browser }) => {
		const { ada, bob } = await presentationBoard(browser, 'ends for everyone', 3)
		const before = await pageControl(bob).textContent()
		await presentFrom(ada)
		await expect(presentationRegion(bob)).toBeVisible({ timeout: 1_000 })
		await ada.keyboard.press('Escape')
		await expect(presentationRegion(ada)).toHaveCount(0)
		await expect(presentationRegion(bob)).toHaveCount(0, { timeout: 1_000 })
		await expect(pageControl(bob)).toHaveText(before ?? '')
		await ada.context().close()
		await bob.context().close()
	})

	test('The presentation ends when the presenter leaves', async ({ browser }) => {
		const { ada, bob } = await presentationBoard(browser, 'ends when presenter leaves', 3)
		await presentFrom(ada)
		await expect(presentationRegion(bob)).toBeVisible({ timeout: 1_000 })
		await ada.context().close()
		await expect(presentationRegion(bob)).toHaveCount(0, { timeout: 2_000 })
		await bob.context().close()
	})

	test('A participant who joins during the presentation follows it', async ({ browser }) => {
		const { board, ada, bob, token, frames } = await presentationBoard(browser, 'joins during', 3)
		await presentFrom(ada)
		await ada.keyboard.press('ArrowRight')
		await showsSlide(bob, frames[1] as string, '2 / 3')
		const dan = await guestNamed(browser, board, token, 'Dan')
		await showsSlide(dan, frames[1] as string, '2 / 3', 2_000)
		for (const page of [ada, bob, dan]) await page.context().close()
	})
})

test.describe('The slides of a presentation do not share their pages', () => {
	test('A guest sees a slide of a page it does not share', async ({ browser }) => {
		const board = uniqueBoard('slide not shared')
		const ada = await ownerNamed(browser, board, ADA)
		const today = await pageAt(ada, 0)
		await renamePage(ada, today, 'Today')
		await createPage(ada, 'Target')
		await expect.poll(() => pageNames(ada)).toEqual(['Today', 'Target'])
		const target = await pageAt(ada, 1)
		await switchPage(ada, today)
		const [a] = await makeFrames(ada, 1)
		await switchPage(ada, target)
		const [b] = await makeFrames(ada, 1)
		const postIt = await make(ada, 'postIt', { x: 640, y: 360 })
		await pressEscape(ada)
		await switchPage(ada, today)
		const token = await makeLink(ada, board, 'guest', [today])
		const bob = await guestNamed(browser, board, token, 'Bob')
		await listed(ada, 2)
		await listed(bob, 2)
		await presentFrom(ada)
		await showsSlide(bob, a as string, '1 / 2')
		await ada.keyboard.press('ArrowRight')
		await showsSlide(bob, b as string, '2 / 2')
		await expect(bob.locator(`[data-shape-id="${postIt}"]`)).toBeVisible()
		await ada.keyboard.press('Escape')
		await expect(presentationRegion(bob)).toHaveCount(0, { timeout: 1_000 })
		expect(await listedPages(bob)).toEqual(['Today'])
		await ada.context().close()
		await bob.context().close()
	})
})

/** `page` makes a Post-it at the document point `at` and types `text` in it: its id. */
async function postItWith(page: Page, at: { x: number; y: number }, text: string): Promise<string> {
	const id = await make(page, 'postIt', at)
	await page.keyboard.type(text)
	await pressEscape(page)
	await pressEscape(page)
	return id
}

test.describe('A lent slide page holds only what the slide shows', () => {
	test('A follower receives nothing of the slide page outside the slide', async ({ browser }) => {
		const board = uniqueBoard('masked slide page')
		const ada = await ownerNamed(browser, board, ADA)
		const today = await pageAt(ada, 0)
		await renamePage(ada, today, 'Today')
		await createPage(ada, 'Secret plan')
		await expect.poll(() => pageNames(ada)).toEqual(['Today', 'Secret plan'])
		const secret = await pageAt(ada, 1)
		await switchPage(ada, today)
		const [a] = await makeFrames(ada, 1)
		await switchPage(ada, secret)
		const [b] = await makeFrames(ada, 1)
		const inside = await postItWith(ada, { x: 640, y: 360 }, 'Inside note')
		await postItWith(ada, { x: 2400, y: 360 }, 'Outside note')
		await switchPage(ada, today)
		const token = await makeLink(ada, board, 'guest', [today])
		const { page: bob, roles } = await openLink(browser, linkAddress(server, board, 'guest', token))
		const frames: string[] = []
		bob.on('websocket', (socket) =>
			socket.on('framereceived', (frame) => {
				frames.push(String(frame.payload))
			}),
		)
		await joinAs(bob, 'Bob')
		await expect.poll(() => roles).toEqual(['guest'])
		await listed(ada, 2)
		await listed(bob, 2)
		await presentFrom(ada)
		await showsSlide(bob, a as string, '1 / 2')
		await ada.keyboard.press('ArrowRight')
		await showsSlide(bob, b as string, '2 / 2')
		await expect(bob.locator(`[data-shape-id="${inside}"]`)).toBeVisible()
		await expect(bob.locator(`[data-shape-id="${inside}"]`)).toContainText('Inside note')
		expect(frames.length).toBeGreaterThan(0)
		expect(frames.filter((f) => f.includes('Secret plan') || f.includes('Outside note'))).toEqual(
			[],
		)
		await ada.context().close()
		await bob.context().close()
	})
})

/**
 * Ada on a new board holding `count` frames, and Bob, a guest of it whose connection is under the
 * test's control (`tests/e2e/helpers/link.ts`), both listed.
 */
async function withCuttableBob(browser: Browser, title: string, count: number) {
	const board = uniqueBoard(title)
	const ada = await ownerNamed(browser, board, ADA)
	const frames = await makeFrames(ada, count)
	const token = await makeLink(ada, board, 'guest')
	const context = await browser.newContext({ locale: 'en-US' })
	const bob = await context.newPage()
	await installLink(bob)
	await bob.goto(linkAddress(server, board, 'guest', token))
	await joinAs(bob, 'Bob')
	await listed(ada, 2)
	await listed(bob, 2)
	return { ada, bob, frames }
}

/** Loses the connection of `page` and keeps it lost until `restore`. */
async function loseConnection(page: Page): Promise<void> {
	const link = linkOf(page)
	link.refuse(1_000)
	await link.cut()
	// Attached, not visible: a presentation hides the interface, the banner included.
	await expect(page.getByTestId('reconnect-banner')).toBeAttached()
}

/** Gives `page` its connection back and waits until it joined again (the backoff is at most 10 s). */
async function restoreConnection(page: Page): Promise<void> {
	linkOf(page).refuse(0)
	await expect(page.getByTestId('reconnect-banner')).toHaveCount(0, { timeout: 15_000 })
}

test.describe('A follower who reconnects comes back to the facilitation', () => {
	test('A follower comes back to the current slide', async ({ browser }) => {
		const { ada, bob, frames } = await withCuttableBob(browser, 'reconnects to slide', 3)
		await presentFrom(ada)
		await showsSlide(bob, frames[0] as string, '1 / 3')
		await loseConnection(bob)
		await ada.keyboard.press('ArrowRight')
		await showsSlide(ada, frames[1] as string, '2 / 3')
		await showsSlide(bob, frames[0] as string, '1 / 3')
		await restoreConnection(bob)
		await showsSlide(bob, frames[1] as string, '2 / 3', 2_000)
		await ada.context().close()
		await bob.context().close()
	})

	test('A follower comes back after the end of the presentation', async ({ browser }) => {
		const { ada, bob, frames } = await withCuttableBob(browser, 'reconnects after end', 3)
		await presentFrom(ada)
		await showsSlide(bob, frames[0] as string, '1 / 3')
		await loseConnection(bob)
		await ada.keyboard.press('Escape')
		await expect(presentationRegion(ada)).toHaveCount(0)
		await restoreConnection(bob)
		await expect(presentationRegion(bob)).toHaveCount(0, { timeout: 2_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('The follow status comes back after a reconnection', async ({ browser }) => {
		const { ada, bob } = await withCuttableBob(browser, 'reconnects status', 0)
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await loseConnection(bob)
		await restoreConnection(bob)
		await expect(following(bob)).toHaveText('Following Ada', { timeout: 2_000 })
		await ada.context().close()
		await bob.context().close()
	})
})

/** Waits until both pages hold exactly the shapes `ids` on their current page. */
async function bothHold(a: Page, b: Page, ids: string[]): Promise<void> {
	await expect.poll(() => idsOf(a)).toEqual(ids)
	await expect.poll(() => idsOf(b)).toEqual(ids)
}

test.describe('Facilitation is not an undo step', () => {
	test('Undo after being led undoes the gesture before', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'undo led', ['Today', 'Target'])
		const postIt = await make(bob, 'postIt', { x: 400, y: 300 })
		await pressEscape(bob)
		await bothHold(ada, bob, [postIt])
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await choosePage(ada, 'Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await choosePage(ada, 'Today')
		await expect(pageControl(bob)).toContainText('Today', { timeout: 1_000 })
		await bob.getByTestId('board').focus()
		await undo(bob)
		await bothHold(ada, bob, [])
		await redo(bob)
		await bothHold(ada, bob, [postIt])
		await ada.context().close()
		await bob.context().close()
	})

	test('Undo after leading undoes the gesture before', async ({ browser }) => {
		const { ada, bob } = await workshop(browser, 'undo leading', ['Today', 'Target'])
		const postIt = await make(ada, 'postIt', { x: 400, y: 300 })
		await pressEscape(ada)
		await bothHold(ada, bob, [postIt])
		await leadButton(ada).click()
		await expect(following(bob)).toHaveText('Following Ada')
		await leadButton(ada).click()
		await expect(following(bob)).toHaveCount(0)
		await ada.getByTestId('board').focus()
		await undo(ada)
		await bothHold(ada, bob, [])
		await redo(ada)
		await bothHold(ada, bob, [postIt])
		await ada.context().close()
		await bob.context().close()
	})
})

test.describe('The facilitation is named in both languages', () => {
	test('The facilitation is written in English', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'facilitation en')
		await ada.getByRole('button', { name: 'Lead the workshop' }).click()
		await expect(bob.getByRole('status').filter({ hasText: 'Following Ada' })).toBeVisible({
			timeout: 2_000,
		})
		await ada.context().close()
		await bob.context().close()
	})

	test('The facilitation is written in French', async ({ browser }) => {
		const { ada, bob } = await adaAndBob(browser, 'facilitation fr')
		// The language is the document's, chosen by the owner and shared with the guest.
		await chooseLanguage(ada, 'fr')
		await ada.getByRole('button', { name: "Animer l'atelier" }).click()
		await expect(bob.getByRole('status').filter({ hasText: 'Vous suivez Ada' })).toBeVisible({
			timeout: 2_000,
		})
		await ada.context().close()
		await bob.context().close()
	})
})
