import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	ALL_GROUPS,
	armTool,
	cardsButton,
	cardsDialog,
	click,
	closeToolsAndList,
	createPage,
	createShape,
	currentPage,
	dragShapeBy,
	groupButtons,
	openEditor,
	openPageList,
	openToolsDialog,
	pageActions,
	pageAt,
	pageControl,
	pageCreateRow,
	pageListMenu,
	pageNameField,
	pageNames,
	pageRow,
	pagesNamed,
	paletteGroupIds,
	paletteTiles,
	pressEscape,
	pressedTools,
	readDocument,
	renamePage,
	seed,
	type ToolColumnName,
	type ToolFamilyName,
	toolSwitch,
} from './helpers'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { joinAs, linkAddress, makeLink, OWNER, openLink, ownerOn } from './helpers/links'
import { addOwner, openShare, signedInOn } from './helpers/owners'
import { boardAddress, placesOf, uniqueBoard } from './helpers/participants'
import { phonePage } from './helpers/touch'

/**
 * Change `page-tool-sets` online (specs `sharing`, `pages`, `icon-toolbar`): the column of the
 * role of each page, the tool set relayed between the owners and to the participants of a link,
 * and page management offered only for a confirmed capability. The fake provider and a signed-in
 * server of their own for each worker, the page served by it; every participant in a fresh
 * browser.
 */
let fake: Fake
let server: SignedInServer

/** The second owner of the board of a test, a co-owner. */
const CY = { email: 'cy@example.test', name: 'Cy' }

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [OWNER, CY.email])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** A signed-in owner on a new board of the pages named `names` (the first one renamed). */
async function boardOfPages(browser: Browser, title: string, names: string[]) {
	const board = uniqueBoard(title)
	const { page } = await ownerOn(browser, server, board)
	await renamePage(page, await pageAt(page, 0), names[0] as string)
	for (const name of names.slice(1)) await createPage(page, name)
	await expect.poll(() => pageNames(page)).toEqual(names)
	return { owner: page, board }
}

/** A visitor of the link `kind` of `board`, sharing every page (a guest joins as Bo). */
async function visitorOf(browser: Browser, owner: Page, board: string, kind: 'guest' | 'reader') {
	const token = await makeLink(owner, board, kind)
	const { page, roles } = await openLink(browser, linkAddress(server, board, kind, token))
	if (kind === 'guest') await joinAs(page, 'Bo')
	await expect.poll(() => roles).toEqual([kind])
	await page.waitForFunction(() => window.__e2e?.ready === true)
	return page
}

/** Turns the switches `switches` of the Tools dialog of `name` off on the owner's page. */
async function hide(
	owner: Page,
	name: string,
	switches: [ToolFamilyName, ToolColumnName][],
): Promise<void> {
	await openToolsDialog(owner, name)
	for (const [family, column] of switches) {
		await toolSwitch(owner, family, column).click()
		await expect(toolSwitch(owner, family, column)).toHaveAttribute('aria-checked', 'false')
	}
	await closeToolsAndList(owner)
}

test.describe('A guest is offered the Participants column of its page', () => {
	test("A guest's palette follows the Participants column", async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest palette follows', ['Today'])
		const guest = await visitorOf(browser, owner, board, 'guest')
		await expect.poll(() => paletteGroupIds(guest)).toEqual(ALL_GROUPS)
		await hide(owner, 'Today', [
			['diagram', 'participants'],
			['unfix', 'participants'],
		])
		await expect.poll(() => paletteGroupIds(guest)).toEqual(['palette-group-facilitation'])
		expect(await paletteGroupIds(owner)).toEqual(ALL_GROUPS)
		await guest.context().close()
		await owner.context().close()
	})

	test('A guest joins with the Participants column of its page', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest joins with column', ['Today'])
		await hide(owner, 'Today', [['common', 'participants']])
		const guest = await visitorOf(browser, owner, board, 'guest')
		await expect(guest.getByTestId('palette-group-shapes')).toBeVisible()
		await expect(guest.getByTestId('palette-postIt')).toHaveCount(0)
		await expect(guest.getByTestId('palette-text')).toHaveCount(0)
		await expect(guest.getByTestId('palette-import-image')).toHaveCount(0)
		await guest.context().close()
		await owner.context().close()
	})

	test('The armed tool of a guest is disarmed by the owner', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest disarmed', ['Today'])
		const guest = await visitorOf(browser, owner, board, 'guest')
		await armTool(guest, 'shapeRect')
		expect(await pressedTools(guest)).toEqual(['shapeRect'])
		await hide(owner, 'Today', [['diagram', 'participants']])
		await expect.poll(() => guest.getByTestId('palette-group-shapes').count()).toBe(0)
		expect(await pressedTools(guest)).toEqual([])
		await click(guest, { x: 600, y: 400 })
		await guest.waitForTimeout(500)
		expect(await placesOf(guest)).toEqual([])
		expect(await placesOf(owner)).toEqual([])
		await guest.context().close()
		await owner.context().close()
	})
})

test.describe('A reader is offered no creation tool', () => {
	test('A reader sees no creation tool', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'reader no tool', ['Today'])
		await createShape(owner, 'shapeRect', { x: 400, y: 300 })
		await pressEscape(owner)
		await expect.poll(async () => (await placesOf(owner)).length).toBe(1)
		const reader = await visitorOf(browser, owner, board, 'reader')
		await expect.poll(async () => (await placesOf(reader)).length).toBe(1)
		const [rectangle] = await placesOf(reader)
		if (!rectangle) throw new Error('no rectangle')
		await click(reader, { x: rectangle.x + rectangle.w / 2, y: rectangle.y + rectangle.h / 2 })
		await expect(paletteTiles(reader)).toHaveCount(0)
		await expect(reader.getByTestId('palette-import-image')).toHaveCount(0)
		await expect(reader.locator('[data-part="connection-handle"]')).toHaveCount(0)
		await reader.context().close()
		await owner.context().close()
	})

	test('A reader keeps the Legend and Cards buttons', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'reader legend cards', ['Today'])
		await hide(owner, 'Today', [
			['unfix', 'owner'],
			['unfix', 'participants'],
		])
		const reader = await visitorOf(browser, owner, board, 'reader')
		await expect.poll(() => paletteGroupIds(reader)).toEqual(['palette-group-facilitation'])
		expect(await groupButtons(reader, 'palette-group-facilitation')).toEqual([
			'palette-legend',
			'palette-cards',
		])
		await cardsButton(reader).click()
		await expect(cardsDialog(reader)).toBeVisible()
		await reader.context().close()
		await owner.context().close()
	})
})

test.describe('A guest is offered the Participants column of its page', () => {
	test('A guest still edits an element of a hidden family', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest edits hidden', ['Today'])
		await createShape(owner, 'shapeRect', { x: 400, y: 300 })
		await pressEscape(owner)
		await hide(owner, 'Today', [['diagram', 'participants']])
		const guest = await visitorOf(browser, owner, board, 'guest')
		await expect.poll(async () => (await placesOf(guest)).length).toBe(1)
		const [before] = await placesOf(guest)
		if (!before) throw new Error('no rectangle')
		await dragShapeBy(guest, before.id, { x: 100, y: 0 })
		await expect.poll(async () => (await placesOf(guest))[0]?.x).toBeCloseTo(before.x + 100, 0)
		await expect.poll(async () => (await placesOf(owner))[0]?.x).toBeCloseTo(before.x + 100, 0)
		await guest.context().close()
		await owner.context().close()
	})
})

/** Ada on a new board of one page "Today", and Cy, added as a co-owner, signed in on it. */
async function twoOwners(browser: Browser, title: string) {
	const { owner: ada, board } = await boardOfPages(browser, title, ['Today'])
	await openShare(ada)
	await addOwner(ada, CY.email)
	await ada.keyboard.press('Escape')
	const { page: cy } = await signedInOn(browser, server, board, CY)
	await expect.poll(() => pageNames(cy)).toEqual(['Today'])
	return { ada, cy, board }
}

test.describe('Page operations travel as patch operations', () => {
	test('A remote change of the tool set of the current page applies at once', async ({
		browser,
	}) => {
		const { ada, cy } = await twoOwners(browser, 'remote tool set')
		await expect(cy.getByTestId('palette-group-shapes')).toBeVisible()
		const current = await currentPage(cy)
		await hide(ada, 'Today', [['diagram', 'owner']])
		await expect(cy.getByTestId('palette-group-shapes')).toHaveCount(0)
		expect(await currentPage(cy)).toBe(current)
		await cy.context().close()
		await ada.context().close()
	})
})

test.describe('Only an owner changes the tool set of a page', () => {
	test('A co-owner changes the tool set', async ({ browser }) => {
		const { ada, cy, board } = await twoOwners(browser, 'co-owner tool set')
		await expect(ada.getByTestId('palette-postIt')).toBeVisible()
		await hide(cy, 'Today', [['common', 'owner']])
		await expect(ada.getByTestId('palette-postIt')).toHaveCount(0)
		// The stored document: a page that joins afterwards receives the tool set in its welcome.
		const { page: later } = await signedInOn(browser, server, board, CY)
		await expect
			.poll(async () => (await readDocument(later)).pages?.map((p) => p.hiddenTools))
			.toEqual([{ owner: ['common'] }])
		await later.context().close()
		await cy.context().close()
		await ada.context().close()
	})
})

test.describe('Page management is offered only for a confirmed capability', () => {
	test('A page awaiting its role offers no page management', async ({ page }) => {
		// The server's messages are held back until the list is checked: no welcome, no role.
		let release: () => void = () => {}
		const released = new Promise<void>((resolve) => {
			release = resolve
		})
		await page.routeWebSocket(/\/board\//, (socket) => {
			const toServer = socket.connectToServer()
			socket.onMessage((message) => toServer.send(message))
			toServer.onMessage((message) => {
				void released.then(() => socket.send(message))
			})
		})
		const board = uniqueBoard('awaiting role')
		await page.goto(`/?e2e=1&board=${encodeURIComponent(boardAddress(board))}`)
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await openPageList(page)
		await expect(pageListMenu(page).getByTestId('page-actions')).toHaveCount(0)
		await expect(pageCreateRow(page)).toHaveCount(0)
		release()
		await expect(pageListMenu(page).getByTestId('page-actions')).toHaveCount(1)
		await expect(pageCreateRow(page)).toBeVisible()
	})

	test('A phone offers no page management', async ({ browser }) => {
		const phone = await phonePage(browser)
		await seed(phone, pagesNamed(['Today', 'Target']))
		await openPageList(phone)
		await expect(pageListMenu(phone).getByRole('menuitemradio')).toHaveCount(2)
		await expect(pageListMenu(phone).getByTestId('page-actions')).toHaveCount(0)
		await expect(pageCreateRow(phone)).toHaveCount(0)
		await pageRow(phone, 'Target').click()
		await expect(pageControl(phone)).toHaveText('Target')
		await phone.context().close()
	})
})

test.describe('Page management is offered only for a confirmed capability', () => {
	test('The page list of a local document offers page management', async ({ page }) => {
		await openEditor(page)
		await seed(page, pagesNamed(['Today', 'Target']))
		await openPageList(page)
		await expect(pageActions(page, 'Today')).toBeVisible()
		await expect(pageActions(page, 'Target')).toBeVisible()
		const last = pageListMenu(page).locator('[data-row]:not([data-part])').last()
		await expect(last).toHaveAttribute('data-testid', 'page-create')
		await expect(last).toHaveText('Create a new page')
	})

	test('A reader switches pages without managing them', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'reader switches', ['Today', 'Target'])
		const reader = await visitorOf(browser, owner, board, 'reader')
		await expect.poll(() => pageNames(reader)).toEqual(['Today', 'Target'])
		await openPageList(reader)
		await pageRow(reader, 'Target').click()
		await expect(pageListMenu(reader).getByRole('menuitemradio')).toHaveCount(2)
		await expect(pageListMenu(reader).getByTestId('page-actions')).toHaveCount(0)
		await expect(pageCreateRow(reader)).toHaveCount(0)
		await expect(pageControl(reader)).toHaveText('Target')
		await reader.context().close()
		await owner.context().close()
	})

	test('A guest cannot rename a page by a double click', async ({ browser }) => {
		const { owner, board } = await boardOfPages(browser, 'guest no rename', ['Today', 'Detail'])
		const guest = await visitorOf(browser, owner, board, 'guest')
		await expect.poll(() => pageNames(guest)).toEqual(['Today', 'Detail'])
		await openPageList(guest)
		await pageRow(guest, 'Detail').dblclick()
		await expect(pageNameField(guest)).toHaveCount(0)
		await guest.waitForTimeout(300)
		expect(await pageNames(owner)).toEqual(['Today', 'Detail'])
		await guest.context().close()
		await owner.context().close()
	})
})
