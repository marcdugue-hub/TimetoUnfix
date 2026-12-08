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
import { readDocument, setCamera } from './helpers/editor'
import { make, pressEscape } from './helpers/gestures'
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
	frameOnScreen,
	presentationNumber,
	presentationRegion,
	presentShortcut,
	readPresentation,
	shownSlide,
} from './helpers/presentation-mode'
import { PHONE } from './helpers/touch'

/**
 * A participant follows an online board from a phone (change `mobile-touch`, spec
 * `online-client`): the fake provider and a signed-in server of their own for each worker, the
 * owner "Ada" signed in on a desktop, the guest "Bob" by the guest link on a phone context of
 * Chromium (design D11).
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

/** Ada signed in on `board` in a desktop browser of her own. */
async function adaOn(browser: Browser, board: string): Promise<Page> {
	const context = await browser.newContext({ locale: 'en-US' })
	// WebKit drops the Secure cookie of the loopback test server (change `cross-browser-smoke`).
	if (browser.browserType().name() === 'webkit') await keepLoopbackCookies(context, server.origin)
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(boardPage(server, board))
	await signIn(page, 'Google', ADA.email, { name: ADA.name })
	await expect.poll(() => roles).toEqual(['owner'])
	return page
}

/** Bob, who opens the guest link `token` of `board` on a phone and joins under his name. */
async function bobOnPhone(browser: Browser, board: string, token: string): Promise<Page> {
	const context = await browser.newContext({ ...PHONE, locale: 'en-US' })
	const page = await context.newPage()
	const roles = welcomeRoles(page)
	await page.goto(linkAddress(server, board, 'guest', token))
	await joinAs(page, 'Bob')
	await expect.poll(() => roles).toEqual(['guest'])
	return page
}

test.describe('A participant follows an online board from a phone', () => {
	test('A phone joins a board by its guest link', { tag: '@tap-only' }, async ({ browser }) => {
		const board = uniqueBoard('phone joins')
		const ada = await adaOn(browser, board)
		const id = await make(ada, 'postIt', { x: 400, y: 300 })
		await pressEscape(ada)
		const token = await makeLink(ada, board, 'guest')
		const bob = await bobOnPhone(browser, board, token)
		await expect.poll(() => idsOf(bob)).toContain(id)
		await expect(bob.getByText('View only on a phone')).toBeVisible()
		const fits = await bob.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
		expect(fits).toBe(true)
		await ada.context().close()
		await bob.context().close()
	})

	test('A phone shows the pointers of the others', { tag: '@tap-only' }, async ({ browser }) => {
		const board = uniqueBoard('phone pointers')
		const ada = await adaOn(browser, board)
		const token = await makeLink(ada, board, 'guest')
		const bob = await bobOnPhone(browser, board, token)
		const box = await ada.getByTestId('board').boundingBox()
		if (!box) throw new Error('the board is not drawn')
		await ada.mouse.move(box.x + 200, box.y + 200)
		await ada.mouse.move(box.x + 260, box.y + 240, { steps: 5 })
		await expect(bob.locator('[data-testid="presence-cursor"][aria-label="Ada"]')).toHaveCount(1, {
			timeout: 2_000,
		})
		await ada.context().close()
		await bob.context().close()
	})

	test("A phone follows the facilitator's page", { tag: '@tap-only' }, async ({ browser }) => {
		const board = uniqueBoard('phone follows page')
		const ada = await adaOn(browser, board)
		await renamePage(ada, await pageAt(ada, 0), 'Today')
		await createPage(ada, 'Target')
		await expect.poll(() => pageNames(ada)).toEqual(['Today', 'Target'])
		const today = await pageAt(ada, 0)
		await switchPage(ada, today)
		const token = await makeLink(ada, board, 'guest')
		const bob = await bobOnPhone(browser, board, token)
		await expect(pageControl(bob)).toContainText('Today')
		await ada.getByRole('button', { name: 'Lead the workshop' }).click()
		await expect(bob.getByRole('status').filter({ hasText: /^Following / })).toHaveText(
			'Following Ada',
		)
		await openPageList(ada)
		await pageRow(ada, 'Target').click()
		await expect(pageControl(ada)).toContainText('Target')
		await expect(pageControl(bob)).toContainText('Target', { timeout: 1_000 })
		await ada.context().close()
		await bob.context().close()
	})

	test('A phone follows the presentation', { tag: '@tap-only' }, async ({ browser }) => {
		const board = uniqueBoard('phone follows presentation')
		const ada = await adaOn(browser, board)
		await setCamera(ada, { x: -1200, y: -1000, zoom: 0.2 })
		const frames: string[] = []
		// The slides "A" and "B": two frames, in the order of the sequence (their names are not read).
		for (const i of [0, 1]) {
			frames.push(await make(ada, 'frame', { x: 640 + 1600 * i, y: 360 }))
			await pressEscape(ada)
		}
		const token = await makeLink(ada, board, 'guest')
		const bob = await bobOnPhone(browser, board, token)
		await expect.poll(() => idsOf(bob)).toEqual(expect.arrayContaining(frames))
		const before = await readDocument(bob)
		await ada.getByTestId('board').click({ position: { x: 600, y: 500 } })
		await presentShortcut(ada)
		await expect(presentationRegion(ada)).toBeVisible()
		await ada.keyboard.press('ArrowRight')
		await expect(presentationRegion(bob)).toBeVisible({ timeout: 2_000 })
		await expect.poll(() => shownSlide(bob), { timeout: 2_000 }).toBe(frames[1])
		await expect(presentationNumber(bob)).toHaveText('2 / 2', { timeout: 2_000 })
		// The move from "A" to "B" glides: the slide is measured once the transition is over.
		await expect.poll(async () => (await readPresentation(bob)).transitioning).toBe(false)
		const slide = await frameOnScreen(bob, frames[1] as string)
		const screen = bob.viewportSize()
		if (!screen) throw new Error('no viewport')
		expect(slide.left).toBeGreaterThanOrEqual(-0.5)
		expect(slide.top).toBeGreaterThanOrEqual(-0.5)
		expect(slide.left + slide.w).toBeLessThanOrEqual(screen.width + 0.5)
		expect(slide.top + slide.h).toBeLessThanOrEqual(screen.height + 0.5)
		// Still view only: a mouse drag across the phone changes nothing.
		await bob.mouse.move(100, 300)
		await bob.mouse.down()
		await bob.mouse.move(250, 350, { steps: 5 })
		await bob.mouse.up()
		expect((await readDocument(bob)).shapes).toEqual(before.shapes)
		await ada.context().close()
		await bob.context().close()
	})
})
