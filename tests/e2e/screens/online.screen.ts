import { resolve } from 'node:path'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { make, pressEscape, toScreen } from '../helpers'
import {
	boardPage,
	type Fake,
	type SignedInServer,
	signIn,
	signInWith,
	startFake,
	startSignedIn,
} from '../helpers/auth'
import { boardTitled, callServer, onDocuments, row, rowAction } from '../helpers/documents'
import { ADA, openShare, signedInOn } from '../helpers/owners'
import { uniqueBoard } from '../helpers/participants'
import { chooseLanguage } from '../helpers/properties'
import { capture, type Look } from './capture'

/**
 * The online screens of `npm run screenshots` (change `provider-assets-and-screenshots`, design
 * D5): the fake provider and two signed-in servers, the second with the example theme of
 * `deploy/theme/`; one test per screen and look, titled `<name> [default]` or `<name> [themed]`.
 */

/** The second owner, for the board of another owner. */
const GRACE = { email: 'grace@example.test', name: 'Grace' }

/**
 * The owners of the screens of the More menu (change `documents-row-more-menu`): two for each of
 * the four screens (the second one makes the board that the first one is added to), so that no
 * screen shows the boards of another.
 */
const MENU_OWNERS = Array.from({ length: 6 }, (_, i) => ({
	email: `screen-menu-${i + 1}@example.test`,
	name: `Menu ${i + 1}`,
}))

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = [ADA.email, GRACE.email, ...MENU_OWNERS.map((owner) => owner.email)]
	plain = await startSignedIn(fake, owners)
	themed = await startSignedIn(fake, owners, [
		`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`,
	])
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})

/** The server of `look`. */
function serverOf(look: Look): SignedInServer {
	return look === 'themed' ? themed : plain
}

/**
 * The open hand that the board shows while Space is held (Lucide `hand`, ISC, lucide-static
 * 1.55.0): a screenshot never shows the system cursor, so the capture draws it at the pointer.
 */
const OPEN_HAND =
	'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" /><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" /><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" /></svg>'

/**
 * The closed hand that the board shows during a Hand pan (Lucide `hand-grab`, ISC, lucide-static
 * 1.55.0), drawn by the capture like `OPEN_HAND`.
 */
const CLOSED_HAND =
	'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11.5V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1.4" /><path d="M14 10V8a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" /><path d="M10 9.9V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v5" /><path d="M6 14a2 2 0 0 0-2-2a2 2 0 0 0-2 2" /><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0" /></svg>'

/** The cursor at a client point: the computed cursor of the element under it. */
async function cursorAt(page: Page, at: { x: number; y: number }): Promise<string> {
	return page.evaluate(({ x, y }) => {
		const element = document.elementFromPoint(x, y)
		return element ? getComputedStyle(element).cursor : ''
	}, at)
}

/** Draws a cursor at a client point: a screenshot never shows the system cursor. */
async function drawCursor(page: Page, at: { x: number; y: number }, svg: string): Promise<void> {
	await page.evaluate(
		({ x, y, svg }) => {
			const hand = document.createElement('div')
			hand.setAttribute('data-screen-cursor', '')
			hand.style.cssText = `position:fixed;left:${x - 8}px;top:${y - 4}px;width:24px;height:24px;pointer-events:none;z-index:2147483647`
			hand.innerHTML = svg
			document.body.append(hand)
		},
		{ ...at, svg },
	)
}

/** The client point at the middle of the visible board area. */
async function areaCentre(page: Page): Promise<{ x: number; y: number }> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	return { x: area.x + area.width / 2, y: area.y + area.height / 2 }
}

/** Rests the pointer on the button `testId` until its tooltip shows `text`. */
async function restOn(page: Page, testId: string, text: string): Promise<void> {
	await page.getByTestId(testId).hover()
	await expect(page.getByRole('tooltip')).toHaveText(text)
}

/** A new page in a context of its own (the viewport and locale of the screens config). */
async function freshPage(browser: Browser): Promise<Page> {
	const context = await browser.newContext()
	return context.newPage()
}

for (const look of ['default', 'themed'] as const) {
	test(`sign-in [${look}]`, async ({ browser }) => {
		const page = await freshPage(browser)
		await page.goto(boardPage(serverOf(look), uniqueBoard('screen sign-in')))
		await expect(signInWith(page, 'Google')).toBeVisible()
		await expect(signInWith(page, 'Microsoft')).toBeVisible()
		await capture(page, 'sign-in', look)
		await page.context().close()
	})

	test(`owner-screen [${look}]`, async ({ browser }) => {
		const server = serverOf(look)
		const board = uniqueBoard('screen owner')
		const first = await signedInOn(browser, server, board, ADA)
		await first.page.context().close()
		const page = await freshPage(browser)
		await page.goto(boardPage(server, board))
		await signIn(page, 'Google', GRACE.email, { name: GRACE.name })
		await expect(page.getByText('This board belongs to another owner.')).toBeVisible()
		await capture(page, 'owner-screen', look)
		await page.context().close()
	})

	test(`documents [${look}]`, async ({ browser }) => {
		const page = await onDocuments(browser, serverOf(look), ADA)
		await capture(page, 'documents', look)
		await page.context().close()
	})

	test(`share-dialog [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen share'), ADA)
		await openShare(page)
		await capture(page, 'share-dialog', look)
		await page.context().close()
	})

	test(`account-menu [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen menu'), ADA)
		await page
			.getByRole('list', { name: 'Participants' })
			.getByRole('listitem', { name: 'Ada (you)' })
			.getByRole('button', { name: 'Account: Ada' })
			.click()
		await expect(page.getByRole('textbox', { name: 'Display name' })).toBeVisible()
		await capture(page, 'account-menu', look)
		await page.context().close()
	})

	test(`privacy [${look}]`, async ({ browser }) => {
		const page = await freshPage(browser)
		await page.goto(`${serverOf(look).origin}/privacy`)
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
		await capture(page, 'privacy', look)
		await page.context().close()
	})

	test(`navigation-trackpad [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen trackpad'), ADA)
		await expect(page.getByTestId('navigation-trackpad')).toHaveAttribute('aria-pressed', 'true')
		await restOn(page, 'navigation-mouse', 'Switch to mouse navigation')
		await capture(page, 'navigation-trackpad', look)
		await page.context().close()
	})

	test(`navigation-mouse [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen mouse'), ADA)
		await page.getByTestId('navigation-mouse').click()
		await expect(page.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')
		await restOn(page, 'navigation-trackpad', 'Switch to trackpad navigation')
		await capture(page, 'navigation-mouse', look)
		await page.context().close()
	})

	test(`navigation-mouse-fr [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen mouse fr'), ADA)
		await chooseLanguage(page, 'fr')
		await page.getByTestId('navigation-mouse').click()
		await expect(page.getByTestId('navigation-mouse')).toHaveAttribute('aria-pressed', 'true')
		await restOn(page, 'navigation-trackpad', 'Passer à la navigation au pavé tactile')
		await capture(page, 'navigation-mouse-fr', look)
		await page.context().close()
	})

	test(`navigation-hand [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen hand'), ADA)
		const area = await page.getByTestId('board-area').boundingBox()
		if (!area) throw new Error('the board area is not drawn')
		const at = { x: area.x + area.width / 2, y: area.y + area.height / 2 }
		await page.mouse.move(at.x, at.y)
		await page.keyboard.down('Space')
		const cursor = await page.evaluate(({ x, y }) => {
			const element = document.elementFromPoint(x, y)
			return element ? getComputedStyle(element).cursor : ''
		}, at)
		expect(cursor).toBe('grab')
		// The capture draws the cursor of the board: a screenshot never shows the system cursor.
		await page.evaluate(
			({ x, y, svg }) => {
				const hand = document.createElement('div')
				hand.setAttribute('data-screen-cursor', '')
				hand.style.cssText = `position:fixed;left:${x - 8}px;top:${y - 4}px;width:24px;height:24px;pointer-events:none;z-index:2147483647`
				hand.innerHTML = svg
				document.body.append(hand)
			},
			{ ...at, svg: OPEN_HAND },
		)
		await capture(page, 'navigation-hand', look)
		await page.keyboard.up('Space')
		await page.context().close()
	})

	test(`hand-tool-off [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen hand off'), ADA)
		await expect(page.getByTestId('hand-tool')).toHaveAttribute('aria-pressed', 'false')
		await restOn(page, 'hand-tool', 'Hand (H)')
		await capture(page, 'hand-tool-off', look)
		await page.context().close()
	})

	for (const language of ['en', 'fr'] as const) {
		const name = language === 'fr' ? 'laser-tooltip-fr' : 'laser-tooltip'
		test(`${name} [${look}]`, async ({ browser }) => {
			const { page } = await signedInOn(browser, serverOf(look), uniqueBoard(`screen ${name}`), ADA)
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await restOn(page, 'laser-tile', language === 'fr' ? 'Pointeur laser' : 'Laser pointer')
			await capture(page, name, look)
			await page.context().close()
		})
	}

	test(`hand-tool-on [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen hand on'), ADA)
		await page.getByTestId('hand-tool').click()
		await expect(page.getByTestId('hand-tool')).toHaveAttribute('aria-pressed', 'true')
		const at = await areaCentre(page)
		await page.mouse.move(at.x, at.y)
		expect(await cursorAt(page, at)).toBe('grab')
		await drawCursor(page, at, OPEN_HAND)
		await capture(page, 'hand-tool-on', look)
		await page.context().close()
	})

	test(`hand-tool-drag [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen hand drag'), ADA)
		await page.getByTestId('hand-tool').click()
		await expect(page.getByTestId('hand-tool')).toHaveAttribute('aria-pressed', 'true')
		const from = await areaCentre(page)
		const at = { x: from.x + 60, y: from.y + 20 }
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y, { steps: 6 })
		expect(await cursorAt(page, at)).toBe('grabbing')
		await drawCursor(page, at, CLOSED_HAND)
		await capture(page, 'hand-tool-drag', look)
		await page.mouse.up()
		await page.context().close()
	})

	test(`zoom-menu-fit [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen zoom'), ADA)
		await shapesForZoomMenu(page)
		await page.getByTestId('zoom-level').click()
		await expect(page.getByTestId('zoom-fit')).toHaveText(/Fit to content/)
		await capture(page, 'zoom-menu-fit', look)
		await page.context().close()
	})

	test(`zoom-menu-fit-fr [${look}]`, async ({ browser }) => {
		const { page } = await signedInOn(browser, serverOf(look), uniqueBoard('screen zoom fr'), ADA)
		await chooseLanguage(page, 'fr')
		await shapesForZoomMenu(page)
		await page.getByTestId('zoom-level').click()
		await expect(page.getByTestId('zoom-fit')).toHaveText(/Ajuster au contenu/)
		await capture(page, 'zoom-menu-fit-fr', look)
		await page.context().close()
	})

	for (const [name, language] of [
		['context-menu-selection', 'en'],
		['context-menu-selection-fr', 'fr'],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const { page } = await signedInOn(browser, serverOf(look), uniqueBoard(`screen ${name}`), ADA)
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await shapesForZoomMenu(page)
			await rightClickAt(page, { x: 300, y: 260 })
			await expect(page.getByTestId('context-menu-delete')).toBeVisible()
			await capture(page, name, look)
			await page.context().close()
		})
	}

	for (const [name, language] of [
		['context-menu-board', 'en'],
		['context-menu-board-fr', 'fr'],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const { page } = await signedInOn(browser, serverOf(look), uniqueBoard(`screen ${name}`), ADA)
			if (language === 'fr') await chooseLanguage(page, 'fr')
			await shapesForZoomMenu(page)
			await rightClickAt(page, { x: 300, y: 560 })
			await expect(page.getByTestId('context-menu-zoomReset')).toBeVisible()
			await capture(page, name, look)
			await page.context().close()
		})
	}

	// The More menu of a board row, under My boards and under Shared with me, in both languages
	// (change `documents-row-more-menu`, design D9).
	for (const [name, shared, locale, first] of [
		['documents-more-menu', false, 'en-US', 0],
		['documents-more-menu-fr', false, 'fr-FR', 1],
		['documents-more-menu-shared', true, 'en-US', 2],
		['documents-more-menu-shared-fr', true, 'fr-FR', 4],
	] as const) {
		test(`${name} [${look}]`, async ({ browser }) => {
			const server = serverOf(look)
			const mine = MENU_OWNERS[first] as (typeof MENU_OWNERS)[number]
			const page = await onDocuments(browser, server, mine, locale)
			const section = shared
				? locale === 'fr-FR'
					? 'Partagés avec moi'
					: 'Shared with me'
				: locale === 'fr-FR'
					? 'Mes tableaux'
					: 'My boards'
			if (shared) {
				// A board of the second owner, with the first added as co-owner.
				const other = await onDocuments(
					browser,
					server,
					MENU_OWNERS[first + 1] as (typeof MENU_OWNERS)[number],
					locale,
				)
				const target = await boardTitled(other, 'Quarterly plan')
				await boardTitled(other, 'Workshop notes')
				expect(
					(await callServer(other, 'POST', `/board/${target}/owners`, { email: mine.email }))
						.status,
				).toBe(200)
				await other.context().close()
			} else {
				await boardTitled(page, 'Quarterly plan')
				await boardTitled(page, 'Workshop notes')
				await boardTitled(page, 'Team map')
			}
			await page.reload()
			await expect(row(page, section, 'Quarterly plan')).toBeVisible()
			const rename = await rowAction(
				page,
				row(page, section, 'Quarterly plan'),
				locale === 'fr-FR' ? 'Renommer' : 'Rename',
			)
			await expect(rename).toBeFocused()
			await capture(page, name, look)
			await page.context().close()
		})
	}
}

/** A right click at a document point. */
async function rightClickAt(page: Page, at: { x: number; y: number }): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.click(s.x, s.y, { button: 'right' })
}

/** A few shapes on the board, so that the menu is shown over a drawing. */
async function shapesForZoomMenu(page: Page): Promise<void> {
	for (const at of [
		{ x: 300, y: 260 },
		{ x: 560, y: 380 },
		{ x: 820, y: 300 },
	]) {
		await make(page, 'postIt', at)
		await pressEscape(page)
	}
}
