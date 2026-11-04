import { expect, test } from '@playwright/test'
import { DECKS } from '../src/app/cards/catalog'
import type { Document } from '../src/core-pkg/board'
import {
	armTool,
	bar,
	cards,
	cardsButton,
	cardsClose,
	cardsDialog,
	cardsPanel,
	cardsTab,
	cardsTabs,
	chooseLanguage,
	click,
	closeCards,
	deckButton,
	editingId,
	fileOf,
	make,
	openCards,
	openDeck,
	openEditor,
	pressCard,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	seed,
	selectedIds,
	thumb,
	thumbId,
	undo,
} from './helpers'

/** Guides and the magnet are off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

const palette = (page: import('@playwright/test').Page) => page.getByTestId('palette')

test.describe('The Cards button opens the cards dialog', () => {
	test('The Cards button follows the Legend button', async ({ page }) => {
		const ids = await page
			.getByTestId('palette-group-note')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(['palette-postIt', 'palette-text', 'palette-legend', 'palette-cards'])
		await expect(cardsButton(page)).toHaveText('')
		const shapeTiles = palette(page).locator(
			'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"])',
		)
		await expect(shapeTiles).toHaveCount(28)
	})

	test('The button opens the dialog', async ({ page }) => {
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeVisible()
		await expect(cardsButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await pressedTools(page)).toEqual([])
	})

	test('The button works with the keyboard', async ({ page }) => {
		await cardsButton(page).focus()
		await page.keyboard.press('Enter')
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('Opening the dialog leaves the session as it is', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await armTool(page, 'postIt')
		const before = {
			shapes: await readShapes(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		await openCards(page)
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await pressedTools(page)).toEqual(['postIt'])
	})

	test('The button ends a text edit', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await openCards(page)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toContain('Plan')
	})
})

test.describe('The cards dialog is modal and stays open while cards are added', () => {
	test('Escape closes the dialog', async ({ page }) => {
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openCards(page)
		await page.keyboard.press('Escape')
		await expect(cardsDialog(page)).toBeHidden()
		await expect(cardsButton(page)).toBeFocused()
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})

	test('The close button closes the dialog', async ({ page }) => {
		await openCards(page)
		await cardsClose(page).click()
		await expect(cardsDialog(page)).toBeHidden()
		await expect(cardsButton(page)).toBeFocused()
	})

	test('Adding a card does not close the dialog', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		await expect(cardsDialog(page)).toBeVisible()
		expect(await cards(page)).toHaveLength(1)
	})

	test('The focus stays inside the dialog', async ({ page }) => {
		await openCards(page)
		const last = deckButton(page)
		for (let i = 0; i < 60; i++) {
			if (await last.evaluate((node) => node === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(last).toBeFocused()
		await page.keyboard.press('Tab')
		await expect(cardsClose(page)).toBeFocused()
		await page.keyboard.press('Shift+Tab')
		await expect(last).toBeFocused()
	})

	test('The keyboard of the board does nothing while the dialog is open', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		const history = await readHistory(page)
		await openCards(page)
		await page.keyboard.press('Delete')
		await page.keyboard.press(`${process.platform === 'darwin' ? 'Meta' : 'Control'}+z`)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await readHistory(page)).toEqual(history)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('A press on the board does not reach it while the dialog is open', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await armTool(page, 'postIt')
		await openCards(page)
		await page.mouse.click(200, 500)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(cardsDialog(page)).toBeVisible()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
	})

	test('The dialog leaves the center of the board visible', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await openCards(page)
		const box = await cardsDialog(page).boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		if (!box || !board) throw new Error('not shown')
		expect(box.width).toBeLessThanOrEqual(512)
		const center = board.x + board.width / 2
		expect(box.x).toBeGreaterThan(center)
		const backdrop = await cardsDialog(page).evaluate(
			(node) => getComputedStyle(node, '::backdrop').backgroundColor,
		)
		expect(backdrop).toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
	})

	test('Opening and closing add no undo step', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openCards(page)
		await openDeck(page, 'forum-types')
		await openDeck(page, 'base-types')
		await closeCards(page)
		await undo(page)
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
	})
})

test.describe('The cards dialog holds one tab per deck', () => {
	test('The dialog shows eight tabs', async ({ page }) => {
		await openCards(page)
		const names = await cardsTabs(page).evaluateAll((nodes) =>
			nodes.map((n) => n.textContent?.trim()),
		)
		expect(names).toEqual([
			'Crew Types',
			'Forum Types',
			'Base Types',
			'Dependency Breakers',
			'Role Attributes',
			'Participation Levels',
			'Teaming Options',
			'Time Commitments',
		])
		await expect(cardsTabs(page).first()).toHaveAttribute('aria-selected', 'true')
		await expect(cardsTabs(page).nth(1)).toHaveAttribute('aria-selected', 'false')
	})

	test('A tab shows its deck', async ({ page }) => {
		await openCards(page)
		await openDeck(page, 'base-types')
		const ids = await cardsPanel(page)
			.locator('[data-testid^="card-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'card-base-types-cover',
			'card-base-types-115',
			'card-base-types-116',
			'card-base-types-117',
			'card-base-types-118',
		])
	})

	test('A tab shows the number of cards of its deck', async ({ page }) => {
		await openCards(page)
		const counts: number[] = []
		for (const deck of DECKS) {
			await openDeck(page, deck.id)
			counts.push(await cardsPanel(page).locator('[data-testid^="card-"]').count())
		}
		expect(counts).toEqual([8, 11, 5, 21, 20, 7, 5, 5])
	})

	test('The dialog opens on the first tab', async ({ page }) => {
		await openCards(page)
		await openDeck(page, 'forum-types')
		await closeCards(page)
		await openCards(page)
		await expect(cardsTab(page, 'crew-types')).toHaveAttribute('aria-selected', 'true')
	})

	test('The tabs work with the keyboard', async ({ page }) => {
		await openCards(page)
		await cardsTab(page, 'crew-types').focus()
		await page.keyboard.press('ArrowRight')
		await expect(cardsTab(page, 'forum-types')).toHaveAttribute('aria-selected', 'true')
		await expect(thumb(page, 'forum-types', '056-functional.png')).toBeVisible()
		await expect(thumb(page, 'crew-types', '001-value-stream-crew.png')).toHaveCount(0)
	})

	test('A thumbnail is a button named after its card', async ({ page }) => {
		await openCards(page)
		const second = cardsPanel(page).locator('[data-testid^="card-"]').nth(1)
		await expect(second).toHaveAttribute(
			'data-testid',
			thumbId('crew-types', fileOf('crew-types', 1)),
		)
		await expect(
			cardsPanel(page).getByRole('button', { name: 'Value Stream Crew', exact: true }),
		).toHaveCount(1)
		await expect(second).toHaveAttribute('title', 'Value Stream Crew')
	})

	test('A thumbnail is pressed with the keyboard', async ({ page }) => {
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).focus()
		await page.keyboard.press('Enter')
		await page.waitForFunction(
			() => window.__e2e?.readDocument().shapes.filter((s) => s.kind === 'card').length === 1,
		)
		expect(await cards(page)).toHaveLength(1)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('The deck tab names are in the language of the document', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		const first = cardsTabs(page).first()
		await expect(first).toHaveText("Types d'équipes")
		await expect(first).toHaveAttribute('title', 'Crew Types')
	})

	test('The dialog scrolls in a short window', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 })
		await openCards(page)
		await openDeck(page, 'dependency-breakers')
		await cardsPanel(page).evaluate((node) => {
			node.scrollTop = node.scrollHeight
		})
		const last = DECKS.find((d) => d.id === 'dependency-breakers')?.cards.at(-1)
		if (!last) throw new Error('no deck')
		await expect(thumb(page, 'dependency-breakers', last.file)).toBeInViewport()
		await expect(cardsTabs(page).first()).toBeInViewport()
		await expect(deckButton(page)).toBeInViewport()
		await expect(cardsClose(page)).toBeInViewport()
	})
})

test.describe('The thumbnails show the cards in the language of the document', () => {
	const pathOf = async (page: import('@playwright/test').Page, deck: string, file: string) =>
		new URL((await thumb(page, deck, file).locator('img').getAttribute('src')) ?? '', page.url())
			.pathname

	test('The thumbnails of an English document are English cards', async ({ page }) => {
		await openCards(page)
		for (const card of DECKS[0]?.cards ?? [])
			expect(await pathOf(page, 'crew-types', card.file)).toBe(
				`/assets/cards/en/crew-types/${card.file}`,
			)
	})

	test('The thumbnails of a French document are French cards', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		for (const card of DECKS[0]?.cards ?? [])
			expect(await pathOf(page, 'crew-types', card.file)).toBe(
				`/assets/cards/fr/crew-types/${card.file}`,
			)
	})

	test('A card without a French picture shows the English one', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await openDeck(page, 'role-attributes')
		await expect(cardsPanel(page).locator('[data-testid^="card-"]')).toHaveCount(20)
		for (const file of ['135-your-role-1.png', '136-your-role-2.png', '137-your-role-3.png'])
			expect(await pathOf(page, 'role-attributes', file)).toBe(
				`/assets/cards/en/role-attributes/${file}`,
			)
		expect(await pathOf(page, 'role-attributes', '119-chief.png')).toBe(
			'/assets/cards/fr/role-attributes/119-chief.png',
		)
	})

	test('Only the shown tab is requested', async ({ page }) => {
		const requested: string[] = []
		page.on('request', (request) => {
			// The dev server also serves each `?url` import as a module: those are not pictures.
			const url = new URL(request.url())
			if (url.pathname.startsWith('/assets/cards/') && !url.searchParams.has('url'))
				requested.push(url.pathname)
		})
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		expect(requested).toEqual([])
		await openCards(page)
		const crew = (DECKS[0]?.cards ?? []).map((c) => `/assets/cards/en/crew-types/${c.file}`)
		await expect.poll(() => [...new Set(requested)].sort()).toEqual([...crew].sort())
		await openDeck(page, 'forum-types')
		const forum = (DECKS[1]?.cards ?? []).map((c) => `/assets/cards/en/forum-types/${c.file}`)
		await expect.poll(() => [...new Set(requested)].sort()).toEqual([...crew, ...forum].sort())
	})
})
