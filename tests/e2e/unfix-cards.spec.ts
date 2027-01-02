import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { DECKS } from '../../apps/editor/src/app/cards/catalog'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	addCard,
	addDeck,
	armTool,
	BANNER_EN,
	BANNER_FR,
	bar,
	base,
	boxOfShapes,
	buildTtufx,
	cardBanner,
	cardBannerText,
	cardPicture,
	cards,
	cardsButton,
	cardsClose,
	cardsDialog,
	cardsMessage,
	cardsPanel,
	cardsTab,
	cardsTabs,
	centerOf,
	chooseLanguage,
	click,
	closeCards,
	copiedText,
	copyShortcut,
	deckButton,
	drag,
	duplicateShortcut,
	editingId,
	exportAs,
	fileOf,
	handlePoint,
	idatDigest,
	make,
	moveTo,
	NO_SHADOWS,
	NOW,
	officialPixels,
	openCards,
	openDeck,
	openEditor,
	openFile,
	openFileRefused,
	pasteShortcut,
	pasteText,
	pixelsOf,
	pixelsOfShape,
	pixelsOfShapes,
	postIt,
	presentationButton,
	presentationPanel,
	press,
	pressCard,
	pressDeck,
	pressedTools,
	pressLegend,
	readAssets,
	readCamera,
	readDocument,
	readHistory,
	readLegend,
	readShape,
	readShapes,
	readTtufx,
	redo,
	release,
	rotateTo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	svgQuery,
	svgText,
	theLegend,
	thumb,
	thumbId,
	toScreen,
	turf,
	undo,
	viewCenter,
	watchClipboard,
	wheel,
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
			.getByTestId('palette-group-facilitation')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			'palette-postIt',
			'palette-text',
			'palette-frame',
			'palette-legend',
			'palette-cards',
			'palette-import-image',
		])
		await expect(cardsButton(page)).toHaveText('')
		const shapeTiles = palette(page).locator(
			'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
		)
		// 35 shape tiles, including Start and Subprocess (spec `icon-toolbar`).
		await expect(shapeTiles).toHaveCount(35)
	})

	test('The button opens the dialog', async ({ page }) => {
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeVisible()
		await expect(cardsButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await pressedTools(page)).toEqual([])
	})

	test('A second press closes the dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openCards(page)
		await openDeck(page, 'forum-types')
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeHidden()
		await expect(cardsButton(page)).toBeFocused()
		await expect(cardsButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		expect(await readShapes(page)).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual(before.history)
		await cardsButton(page).click()
		await expect(cardsDialog(page)).toBeVisible()
		await expect(cardsTab(page, 'crew-types')).toHaveAttribute('aria-selected', 'true')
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

test.describe('The cards dialog is docked and leaves the board usable', () => {
	test('Escape in the dialog closes it', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).focus()
		await page.keyboard.press('Escape')
		await expect(cardsDialog(page)).toBeHidden()
		await expect(cardsButton(page)).toBeFocused()
		expect(await selectedIds(page)).toEqual(['C'])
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

	test('Tab is not trapped', async ({ page }) => {
		await openCards(page)
		const last = deckButton(page)
		for (let i = 0; i < 60; i++) {
			if (await last.evaluate((node) => node === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(last).toBeFocused()
		await page.keyboard.press('Tab')
		const inside = await page.evaluate(
			() => document.activeElement?.closest('[data-testid="cards-dialog"]') != null,
		)
		expect(inside).toBe(false)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('The keyboard of the board works while the dialog is open', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await openCards(page)
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).toEqual([])
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('A card just added can be undone with the focus in the dialog', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		await expect(thumb(page, 'crew-types', fileOf('crew-types', 1))).toBeFocused()
		await undo(page)
		expect(await cards(page)).toHaveLength(0)
		await redo(page)
		const back = await cards(page)
		expect(back).toHaveLength(1)
		expect(back[0]).toMatchObject({ x: (card as Shape).x, y: (card as Shape).y })
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('A card just added can be deleted with the focus in the dialog', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const added = await readHistory(page)
		await expect(thumb(page, 'crew-types', fileOf('crew-types', 1))).toBeFocused()
		await page.keyboard.press('Delete')
		expect(await cards(page)).toHaveLength(0)
		expect(await selectedIds(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(added.undo + 1)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('The arrows nudge the selection with the focus on a thumbnail', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		await expect(thumb(page, 'crew-types', fileOf('crew-types', 1))).toBeFocused()
		await page.keyboard.press('ArrowRight')
		const moved = await readShape(page, (card as Shape).id)
		expect(moved.x).toBeCloseTo((card as Shape).x + 1, 3)
		expect(moved.y).toBeCloseTo((card as Shape).y, 3)
		await expect(cardsDialog(page)).toBeVisible()
		await expect(cardsTab(page, 'crew-types')).toHaveAttribute('aria-selected', 'true')
	})

	test('The arrows of a tab stay the tab\u2019s', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await openCards(page)
		await cardsTab(page, 'crew-types').focus()
		await page.keyboard.press('ArrowRight')
		await expect(cardsTab(page, 'forum-types')).toHaveAttribute('aria-selected', 'true')
		expect((await readShape(page, 'C')).x).toBe(100)
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('Copy and paste work while the dialog is open', async ({ page }) => {
		await watchClipboard(page)
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		await copyShortcut(page)
		await pasteShortcut(page)
		const found = await cards(page)
		expect(found).toHaveLength(2)
		expect(found[1]).toMatchObject({ kind: 'card', asset: (card as Shape).asset })
		expect(await readAssets(page)).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([(found[1] as Shape).id])
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('A press on the board reaches it while the dialog is open', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await openCards(page)
		await page.mouse.click(200, 500)
		expect(await selectedIds(page)).toEqual([])
		await expect(cardsDialog(page)).toBeVisible()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
	})

	test('A card can be dragged while the dialog is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await seed(page, { shapes: [], settings: FREE })
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		const id = (card as Shape).id
		const before = await readHistory(page)
		const from = await centerOf(page, id)
		await drag(page, from, { x: from.x + 100, y: from.y })
		const moved = await readShape(page, id)
		expect(moved.x).toBeCloseTo((card as Shape).x + 100, 1)
		expect(moved.y).toBeCloseTo((card as Shape).y, 1)
		expect(await selectedIds(page)).toEqual([id])
		await expect(cardsDialog(page)).toBeVisible()
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect((await readShape(page, id)).x).toBeCloseTo((card as Shape).x, 1)
	})

	test('A shape can be selected while the dialog is open', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 300, 44), bar('D', undefined, 100, 300, 300, 44)],
			settings: FREE,
		})
		await openCards(page)
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await click(page, { x: 150, y: 320 })
		expect(await selectedIds(page)).toEqual(['D'])
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('A shape can be resized and rotated while the dialog is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 300, 44), postIt('P', 300, 300, 200, 200, 'Plan')],
			settings: FREE,
		})
		await openCards(page)
		// Resize: the right handle of the Crew bar, one undo step.
		await click(page, { x: 150, y: 120 })
		const history = await readHistory(page)
		const from = handlePoint('r', { x: 100, y: 100, w: 300, h: 44 })
		await drag(page, from, { x: from.x + 60, y: from.y })
		expect((await readShape(page, 'C')).w).toBeCloseTo(360, 1)
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		// Rotate: the rotation handle of the Post-it (a Crew bar has none), one undo step.
		await click(page, { x: 400, y: 400 })
		const turned = await readHistory(page)
		await rotateTo(page, 'P', 30)
		expect((await readShape(page, 'P')).angle ?? 0).toBeCloseTo(30, 0)
		expect((await readHistory(page)).undo).toBe(turned.undo + 1)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('The board can be panned and zoomed while the dialog is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await openCards(page)
		const before = await readCamera(page)
		await wheel(page, { x: 200, y: 400 }, { y: 120 })
		const panned = await readCamera(page)
		expect(panned.y).not.toBe(before.y)
		await wheel(page, { x: 200, y: 400 }, { y: -200 }, { ctrl: true })
		const zoomed = await readCamera(page)
		expect(zoomed.zoom).toBeGreaterThan(panned.zoom)
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('Escape on the board keeps its role and leaves the dialog open', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await openCards(page)
		// A drag in progress is canceled by Escape, the role of the key on the board.
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 250, y: 120 })
		await page.keyboard.press('Escape')
		await release(page)
		expect((await readShape(page, 'C')).x).toBe(100)
		await expect(cardsDialog(page)).toBeVisible()
		// With nothing running, Escape on the board does not close the dialog either: it clears
		// the selection (board-interaction, "Escape clears the selection").
		await page.keyboard.press('Escape')
		await expect.poll(() => selectedIds(page)).toEqual([])
		await expect(cardsDialog(page)).toBeVisible()
	})

	test('Another dialog replaces the cards dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await openCards(page)
		await page.getByTestId('export-button').click()
		await expect(page.getByTestId('export-dialog')).toBeVisible()
		await expect(cardsDialog(page)).toBeHidden()
		await page.getByTestId('export-cancel').click()
		await expect(page.getByTestId('export-dialog')).toBeHidden()
		await openCards(page)
		await page.getByTestId('file-group').getByTestId('help-button').click()
		await expect(page.getByTestId('help-dialog')).toBeVisible()
		await expect(cardsDialog(page)).toBeHidden()
	})

	test('A modal dialog still silences the board', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		await openCards(page)
		await page.getByTestId('export-button').click()
		await expect(page.getByTestId('export-dialog')).toBeVisible()
		await page.keyboard.press('Delete')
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

	test('The Presentation panel replaces the cards dialog', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const before = { shapes: await readShapes(page), history: await readHistory(page) }
		await openCards(page)
		await presentationButton(page).click()
		await expect(presentationPanel(page)).toBeVisible()
		await expect(cardsDialog(page)).toBeHidden()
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

	test('A thumbnail is the only way to add one card', async ({ page }) => {
		await openCards(page)
		await expect(cardsPanel(page).getByRole('button')).toHaveCount(8)
		await expect(cardsDialog(page).getByRole('button', { name: /^Add( card)?$/ })).toHaveCount(0)
		await expect(deckButton(page)).toHaveCount(1)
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

// ------------------------------------------------------------------ stage B: the card shape

/** The document center of a shape. */
const middle = (s: Pick<Shape, 'x' | 'y' | 'w' | 'h'>) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })

/** A text, an attribute of the strip, or the box of the text of the banner, read from the page. */
async function bannerFacts(page: Page, id: string) {
	return page.evaluate((shapeId) => {
		const group = document.querySelector(`[data-shape-id="${shapeId}"]`)
		const strip = group?.querySelector('[data-part="card-banner"]') as SVGRectElement | null
		const text = group?.querySelector('[data-part="card-banner-text"]') as SVGTextElement | null
		const picture = group?.querySelector('[data-part="picture"]') as SVGImageElement | null
		const box = text?.getBBox()
		return {
			strip: strip && {
				x: Number(strip.getAttribute('x')),
				y: Number(strip.getAttribute('y')),
				w: Number(strip.getAttribute('width')),
				h: Number(strip.getAttribute('height')),
			},
			text: text?.textContent ?? null,
			textBox: box && { x: box.x, y: box.y, w: box.width, h: box.height },
			picture: picture && {
				y: Number(picture.getAttribute('y') ?? 0),
				h: Number(picture.getAttribute('height')),
				w: Number(picture.getAttribute('width')),
			},
		}
	}, id)
}

test.describe('A card is an image of an asset with a banner', () => {
	test('The card shows its picture', async ({ page }) => {
		const card = await addCard(page)
		const picture = cardPicture(page, card.id)
		await expect(picture).toHaveAttribute('data-state', 'loaded')
		expect(Number(await picture.getAttribute('width'))).toBe(200)
		expect(Number(await picture.getAttribute('height'))).toBe(200)
	})

	test('A card has no text', async ({ page }) => {
		const card = await addCard(page)
		const at = await centerOf(page, card.id)
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, card.id)).text).toBeUndefined()
	})

	test('A card can be deleted', async ({ page }) => {
		const card = await addCard(page)
		await page.keyboard.press('Delete')
		expect(await cards(page)).toHaveLength(0)
		await expect(page.locator(`[data-shape-id="${card.id}"]`)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
	})

	test('A card follows the Turf under its center', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 350, c.y - 150, 700, 300)], settings: FREE })
		const card = await addCard(page)
		expect(card.parent).toBe('T')
		await drag(page, { x: c.x - 330, y: c.y - 100 }, { x: c.x - 230, y: c.y - 100 })
		const after = await readShape(page, card.id)
		expect(after.x).toBeCloseTo(card.x + 100, 2)
		expect(after.y).toBeCloseTo(card.y, 2)
	})

	test('A card dragged off its Turf leaves it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 350, c.y - 150, 700, 300)], settings: FREE })
		const card = await addCard(page)
		await drag(page, c, { x: c.x + 500, y: c.y })
		const moved = await readShape(page, card.id)
		expect(moved.parent).toBeUndefined()
		await drag(page, { x: c.x - 330, y: c.y - 100 }, { x: c.x - 230, y: c.y - 100 })
		expect((await readShape(page, card.id)).x).toBeCloseTo(moved.x, 2)
	})

	test('A card keeps its ratio when it is resized', async ({ page }) => {
		await seed(page, { shapes: [], settings: FREE })
		const card = await addCard(page)
		const from = handlePoint('br', card)
		// The corner follows the diagonal of the box: the drag is along it (spec, resize).
		await drag(page, from, { x: from.x + 100, y: from.y + 107 })
		const after = await readShape(page, card.id)
		expect(after.w).toBeCloseTo(300, 2)
		expect(after.h).toBeCloseTo(321, 2)
	})

	test('A card has a minimum size', async ({ page }) => {
		const card = await addCard(page)
		const from = handlePoint('br', card)
		await drag(page, from, { x: card.x - 400, y: card.y - 400 })
		const after = await readShape(page, card.id)
		expect(after.w).toBeCloseTo(24, 2)
		expect(after.h).toBeCloseTo(25.68, 2)
	})

	test('A card has a rotation handle and casts the shadow', async ({ page }) => {
		const card = await addCard(page)
		expect((await readDocument(page)).settings?.shadows).not.toBe(false)
		expect(await selectedIds(page)).toEqual([card.id])
		// Since `image-shadow-rotation` the card rotates and casts the shadow of every element under
		// its picture and its banner (the name of the scenario is kept, which the validator requires).
		const handle = page.getByTestId('rotate-handle')
		await expect(handle).toHaveCount(1)
		expect(Number(await handle.getAttribute('data-x'))).toBeLessThan(card.x)
		expect(Number(await handle.getAttribute('data-y'))).toBeGreaterThan(card.y + card.h)
		const surface = page.locator(`[data-shape-id="${card.id}"] [data-part="surface"]`)
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		await expect(surface.locator('[data-part="picture"]')).toHaveCount(1)
		await expect(surface.locator('[data-part="card-banner"]')).toHaveCount(1)
	})

	test('The banner turns with the card', async ({ page }) => {
		const card = await addCard(page)
		await rotateTo(page, card.id, 30, { shift: true })
		expect((await readShape(page, card.id)).angle).toBe(30)
		// The picture and the strip are drawn in the group of the card, which carries the angle.
		const group = page.getByTestId(`shape-${card.id}`)
		await expect(group).toHaveAttribute('transform', /rotate\(30\)/)
		await expect(group.locator('[data-part="picture"]')).toHaveCount(1)
		await expect(group.locator('[data-part="card-banner"]')).toHaveCount(1)
		// In the frame of the card the strip is still under the picture, and its text inside it.
		const top = Number(await cardBanner(page, card.id).getAttribute('y'))
		const height = Number(await cardBanner(page, card.id).getAttribute('height'))
		expect(top).toBeCloseTo(200, 6)
		expect(Number(await cardPicture(page, card.id).getAttribute('height'))).toBeCloseTo(200, 6)
		const text = Number(await cardBannerText(page, card.id).getAttribute('y'))
		expect(text).toBeGreaterThan(top)
		expect(text).toBeLessThan(top + height)
		await expect(cardBannerText(page, card.id)).toHaveText(BANNER_EN)
	})

	test('A card is painted on top of the free stack', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, c.x - 300, c.y - 22, 600, 44),
				postIt('P', c.x + 300, c.y + 200),
			],
			settings: FREE,
		})
		const card = await addCard(page)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(card.id)).toBeGreaterThan(order.indexOf('C'))
		expect(order.indexOf(card.id)).toBeGreaterThan(order.indexOf('P'))
	})

	test('A card is painted below the Post-it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, c.x - 300, c.y - 22, 600, 44),
				postIt('P', c.x + 300, c.y + 200),
			],
			settings: FREE,
		})
		const card = await addCard(page)
		// The card is added on top of the free stack, then sent to the back (spec `unfix-cards`).
		expect(await selectedIds(page)).toEqual([card.id])
		await page.keyboard.press('[')
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(card.id)).toBeGreaterThan(order.indexOf('C'))
		expect(order.indexOf(card.id)).toBeLessThan(order.indexOf('P'))
	})

	test('A card keeps its size when its Base is scaled', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [base('B', c.x - 400, c.y - 350, 800, 700)] })
		const card = await addCard(page)
		expect(card.parent).toBe('B')
		await click(page, { x: c.x - 380, y: c.y })
		expect(await selectedIds(page)).toEqual(['B'])
		const b = await readShape(page, 'B')
		const from = handlePoint('br', b)
		await drag(page, from, { x: from.x + 100, y: from.y + 100 })
		expect((await readShape(page, 'B')).w).toBeGreaterThan(800)
		expect(await readShape(page, card.id)).toMatchObject({ w: 200, h: 214, parent: 'B' })
	})

	test('A card is not in the legend', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [bar('V', undefined, c.x - 300, c.y - 300, 300, 44)],
			settings: FREE,
		})
		await addCard(page)
		await pressLegend(page)
		const rows = (await readLegend(page, (await theLegend(page)).id)).rows
		expect(rows.map((r) => r.row)).toEqual(['crewBar'])
	})
})

test.describe('The banner under a card carries the attribution and cannot be removed', () => {
	test('The banner is drawn under the picture', async ({ page }) => {
		const card = await addCard(page)
		const facts = await bannerFacts(page, card.id)
		expect(facts.text).toBe(BANNER_EN)
		expect(facts.strip?.h).toBeCloseTo(14, 2)
		expect(facts.strip?.y).toBeCloseTo(200, 2)
		expect(facts.picture?.h).toBe(200)
		expect(facts.picture?.y).toBe(0)
	})

	test('The banner is in French in a French document', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		const card = await addCard(page)
		expect((await bannerFacts(page, card.id)).text).toBe(BANNER_FR)
	})

	test('Switching the language rewrites the banner', async ({ page }) => {
		const card = await addCard(page)
		const before = await readShape(page, card.id)
		await chooseLanguage(page, 'fr')
		expect((await bannerFacts(page, card.id)).text).toBe(BANNER_FR)
		expect(await readShape(page, card.id)).toEqual(before)
		const document = JSON.stringify(await readDocument(page))
		expect(document).not.toContain('Carte officielle')
		expect(document).not.toContain('M3K')
	})

	test('The banner text stays inside the strip', async ({ page }) => {
		const card = await addCard(page)
		const facts = await bannerFacts(page, card.id)
		const { strip, textBox } = facts
		if (!strip || !textBox) throw new Error('no banner')
		expect(textBox.x).toBeGreaterThanOrEqual(strip.x - 0.01)
		expect(textBox.x + textBox.w).toBeLessThanOrEqual(strip.x + strip.w + 0.01)
		expect(textBox.y).toBeGreaterThanOrEqual(strip.y - 0.01)
		expect(textBox.y + textBox.h).toBeLessThanOrEqual(strip.y + strip.h + 0.01)
	})

	test('The banner follows a resize', async ({ page }) => {
		const card = await addCard(page)
		const from = handlePoint('br', card)
		await drag(page, from, { x: from.x + 200, y: from.y + 214 })
		const after = await readShape(page, card.id)
		expect(after.w).toBeCloseTo(400, 2)
		expect(after.h).toBeCloseTo(428, 2)
		const { strip, textBox } = await bannerFacts(page, card.id)
		if (!strip || !textBox) throw new Error('no banner')
		expect(strip.h).toBeCloseTo(28, 2)
		expect(strip.y).toBeCloseTo(400, 2)
		expect(textBox.x).toBeGreaterThanOrEqual(strip.x - 0.01)
		expect(textBox.x + textBox.w).toBeLessThanOrEqual(strip.x + strip.w + 0.01)
		expect(textBox.y + textBox.h).toBeLessThanOrEqual(strip.y + strip.h + 0.01)
	})

	test('A small card still shows its banner', async ({ page }) => {
		const card = await addCard(page)
		const from = handlePoint('br', card)
		await drag(page, from, { x: card.x - 400, y: card.y - 400 })
		const after = await readShape(page, card.id)
		expect(after.w).toBeCloseTo(24, 2)
		expect(after.h).toBeCloseTo(25.68, 2)
		const { strip, textBox } = await bannerFacts(page, card.id)
		expect(strip?.h).toBeCloseTo(25.68 * (0.07 / 1.07), 3)
		expect(strip?.y).toBeCloseTo(24, 2)
		if (!strip || !textBox) throw new Error('no banner')
		expect(textBox.x + textBox.w).toBeLessThanOrEqual(strip.x + strip.w + 0.01)
	})

	test('The banner cannot be edited or hidden', async ({ page }) => {
		const card = await addCard(page)
		const at = await toScreen(page, { x: card.x + 100, y: card.y + 207 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		await expect(page.getByRole('button', { name: /banner|bandeau|attribution/i })).toHaveCount(0)
		await expect(page.getByRole('switch', { name: /banner|bandeau|attribution/i })).toHaveCount(0)
		await expect(cardBanner(page, card.id)).toHaveCount(1)
	})

	test('The banner is drawn at every zoom', async ({ page }) => {
		const card = await addCard(page)
		for (const zoom of [0.25, 4]) {
			await setCamera(page, { x: card.x - 20, y: card.y - 20, zoom })
			const rect = await cardBanner(page, card.id).boundingBox()
			const picture = await cardPicture(page, card.id).boundingBox()
			if (!rect || !picture) throw new Error('not drawn')
			expect(rect.height).toBeCloseTo(14 * zoom, 0)
			expect(rect.y).toBeGreaterThanOrEqual(picture.y + picture.height - 1)
			await expect(cardBannerText(page, card.id)).toHaveCount(1)
		}
	})
})

test.describe('A click on a card puts it on the board', () => {
	test('A click adds a card at the center of the view', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card, ...rest] = await cards(page)
		expect(rest).toEqual([])
		expect(card).toMatchObject({ w: 200, h: 214 })
		const c = await viewCenter(page)
		expect(middle(card as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(card as Shape).y).toBeCloseTo(c.y, 2)
		expect(await selectedIds(page)).toEqual([(card as Shape).id])
		expect((await bannerFacts(page, (card as Shape).id)).text).toBe(BANNER_EN)
	})

	test('The card is placed at the center at any camera', async ({ page }) => {
		await setCamera(page, { x: 700, y: -300, zoom: 0.5 })
		await openCards(page)
		await pressCard(page, 'crew-types', 2)
		const [card] = await cards(page)
		const c = await viewCenter(page)
		expect(middle(card as Shape).x).toBeCloseTo(c.x, 2)
		expect(middle(card as Shape).y).toBeCloseTo(c.y, 2)
		expect(card).toMatchObject({ w: 200, h: 214 })
	})

	test('Clicking three times cascades the cards', async ({ page }) => {
		await openCards(page)
		for (let i = 0; i < 3; i++) await pressCard(page, 'crew-types', 1)
		const found = await cards(page)
		expect(found).toHaveLength(3)
		const [a, b, c] = found.map(middle) as { x: number; y: number }[]
		expect(b?.x).toBeCloseTo((a?.x ?? 0) + 24, 2)
		expect(b?.y).toBeCloseTo((a?.y ?? 0) + 24, 2)
		expect(c?.x).toBeCloseTo((b?.x ?? 0) + 24, 2)
		expect(c?.y).toBeCloseTo((b?.y ?? 0) + 24, 2)
		expect(await selectedIds(page)).toEqual([(found[2] as Shape).id])
		expect(new Set(found.map((s) => s.asset)).size).toBe(1)
	})

	test('Different cards cascade too', async ({ page }) => {
		await openCards(page)
		for (const n of [1, 2, 3]) await pressCard(page, 'crew-types', n)
		const found = await cards(page)
		const [a, b, c] = found.map(middle) as { x: number; y: number }[]
		expect(b?.x).toBeCloseTo((a?.x ?? 0) + 24, 2)
		expect(c?.y).toBeCloseTo((b?.y ?? 0) + 24, 2)
		expect(new Set(found.map((s) => s.asset)).size).toBe(3)
	})

	test('A card that was moved leaves its place free', async ({ page }) => {
		const first = await addCard(page)
		const c = middle(first)
		await drag(page, c, { x: c.x + 300, y: c.y })
		expect((await readShape(page, first.id)).x).toBeCloseTo(first.x + 300, 2)
		await openCards(page)
		await pressCard(page, 'crew-types', 2)
		const second = (await cards(page))[1] as Shape
		const view = await viewCenter(page)
		expect(middle(second).x).toBeCloseTo(view.x, 2)
		expect(middle(second).y).toBeCloseTo(view.y, 2)
	})

	test('A click clears the former selection', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		expect(await selectedIds(page)).toEqual([(card as Shape).id])
	})

	test('A card over a Turf belongs to it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 350, c.y - 150, 700, 300)], settings: FREE })
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		expect(((await cards(page))[0] as Shape).parent).toBe('T')
	})

	test('A card outside every container has no parent', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		expect(((await cards(page))[0] as Shape).parent).toBeUndefined()
	})

	test('A click ends a text edit', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		await page.keyboard.type('Plan')
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		expect((await readShape(page, id)).text).toContain('Plan')
		expect(await cards(page)).toHaveLength(1)
	})

	test('A French document adds the French card', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		const [card] = await cards(page)
		const file = fileOf('crew-types', 1)
		expect(await pixelsOfShape(page, card as Shape)).toBe(officialPixels('fr', 'crew-types', file))
		expect(await pixelsOfShape(page, card as Shape)).not.toBe(
			officialPixels('en', 'crew-types', file),
		)
		expect((await bannerFacts(page, (card as Shape).id)).text).toBe(BANNER_FR)
	})

	test('A blank role card is added in English in a French document', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await openDeck(page, 'role-attributes')
		await pressCard(page, 'role-attributes', 135)
		const [card] = await cards(page)
		expect(await pixelsOfShape(page, card as Shape)).toBe(
			officialPixels('en', 'role-attributes', '135-your-role-1.png'),
		)
		expect((await bannerFacts(page, (card as Shape).id)).text).toBe(BANNER_FR)
	})
})

test.describe('Adding the whole deck puts it on the board in a grid', () => {
	test('A deck is added in a grid of four columns', async ({ page }) => {
		await openCards(page)
		await pressDeck(page, 8)
		const found = await cards(page)
		expect(found).toHaveLength(8)
		const first = found[0] as Shape
		found.forEach((s, i) => {
			expect(s.w).toBeCloseTo(200, 2)
			expect(s.h).toBeCloseTo(214, 2)
			expect(s.x).toBeCloseTo(first.x + (i % 4) * 224, 2)
			expect(s.y).toBeCloseTo(first.y + Math.floor(i / 4) * 238, 2)
		})
		expect((await selectedIds(page)).sort()).toEqual(found.map((s) => s.id).sort())
	})

	test('The grid is centered on the view', async ({ page }) => {
		await setCamera(page, { x: 900, y: -400, zoom: 0.5 })
		await openCards(page)
		await pressDeck(page, 8)
		const box = boxOfShapes(await cards(page))
		const c = await viewCenter(page)
		expect(box.x + box.w / 2).toBeCloseTo(c.x, 2)
		expect(box.y + box.h / 2).toBeCloseTo(c.y, 2)
	})

	test('A last row that is not full starts at the first column', async ({ page }) => {
		await openCards(page)
		await openDeck(page, 'base-types')
		await pressDeck(page, 5)
		const found = await cards(page)
		expect(found).toHaveLength(5)
		const [first, , , , fifth] = found as Shape[]
		expect(fifth?.x).toBeCloseTo(first?.x ?? 0, 2)
		expect(fifth?.y).toBeCloseTo((first?.y ?? 0) + 238, 2)
		const box = boxOfShapes(found)
		const c = await viewCenter(page)
		expect(box.x + box.w / 2).toBeCloseTo(c.x, 2)
		expect(box.y + box.h / 2).toBeCloseTo(c.y, 2)
	})

	test('The deck holds the right number of cards', async ({ page }) => {
		const counts: number[] = []
		for (const deck of DECKS) {
			await openCards(page)
			await openDeck(page, deck.id)
			await pressDeck(page, deck.cards.length)
			counts.push((await cards(page)).length)
			await closeCards(page)
			await undo(page)
			expect(await cards(page)).toHaveLength(0)
		}
		expect(counts).toEqual([8, 11, 5, 21, 20, 7, 5, 5])
	})

	test('The deck is added in the order of the catalog', async ({ page }) => {
		await openCards(page)
		await pressDeck(page, 8)
		const found = await cards(page)
		const expected = (DECKS[0]?.cards ?? []).map((c) => officialPixels('en', 'crew-types', c.file))
		const drawn = await pixelsOfShapes(page, found)
		expect(drawn).toEqual(expected)
	})

	test('A French document adds the French deck', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await pressDeck(page, 8)
		const found = await cards(page)
		const expected = (DECKS[0]?.cards ?? []).map((c) => officialPixels('fr', 'crew-types', c.file))
		expect(await pixelsOfShapes(page, found)).toEqual(expected)
		for (const s of found) expect((await bannerFacts(page, s.id)).text).toBe(BANNER_FR)
	})

	test('The French Role Attributes deck holds 20 cards', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await openCards(page)
		await openDeck(page, 'role-attributes')
		await pressDeck(page, 20)
		const found = await cards(page)
		expect(found).toHaveLength(20)
		for (const [i, file] of [
			[17, '135-your-role-1.png'],
			[18, '136-your-role-2.png'],
			[19, '137-your-role-3.png'],
		] as const)
			expect(await pixelsOfShape(page, found[i] as Shape)).toBe(
				officialPixels('en', 'role-attributes', file),
			)
		expect(await pixelsOfShape(page, found[1] as Shape)).toBe(
			officialPixels('fr', 'role-attributes', '119-chief.png'),
		)
	})

	test('The deck button ends a text edit', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		await page.keyboard.type('Plan')
		await openCards(page)
		await pressDeck(page, 8)
		expect((await readShape(page, id)).text).toContain('Plan')
		expect(await cards(page)).toHaveLength(8)
	})

	test('The cards of a deck over a Turf follow it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 500, c.y - 300, 1000, 600)], settings: FREE })
		await openCards(page)
		await openDeck(page, 'time-commitments')
		await pressDeck(page, 5)
		await closeCards(page)
		const before = await cards(page)
		expect(before.every((s) => s.parent === 'T')).toBe(true)
		await drag(page, { x: c.x - 480, y: c.y - 280 }, { x: c.x - 380, y: c.y - 280 })
		const after = await cards(page)
		after.forEach((s, i) => {
			expect(s.x).toBeCloseTo((before[i] as Shape).x + 100, 2)
			expect(s.y).toBeCloseTo((before[i] as Shape).y, 2)
		})
	})
})

test.describe('A card that cannot be read adds nothing', () => {
	const FIRST = '**/assets/cards/en/crew-types/001-value-stream-crew.png'

	test('An unreadable card adds nothing', async ({ page }) => {
		await page.route(FIRST, (route) => route.abort())
		const history = await readHistory(page)
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).click()
		await expect(cardsMessage(page)).toHaveText('This card could not be loaded.')
		expect(await cards(page)).toHaveLength(0)
		expect(await readHistory(page)).toEqual(history)
		expect(await readAssetsCount(page)).toBe(0)
	})

	test('An unreadable card stops the whole deck', async ({ page }) => {
		await page.route(FIRST, (route) => route.abort())
		const history = await readHistory(page)
		await openCards(page)
		await deckButton(page).click()
		await expect(cardsMessage(page)).toHaveText('This card could not be loaded.')
		expect(await cards(page)).toHaveLength(0)
		expect(await readHistory(page)).toEqual(history)
		expect(await readAssetsCount(page)).toBe(0)
	})

	test('The message goes away', async ({ page }) => {
		await page.route(FIRST, (route) => route.abort())
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).click()
		await expect(cardsMessage(page)).toBeVisible()
		await pressCard(page, 'crew-types', 2)
		await expect(cardsMessage(page)).toHaveCount(0)
	})

	test('The message is written in the language of the interface', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await page.route('**/assets/cards/fr/crew-types/001-value-stream-crew.png', (route) =>
			route.abort(),
		)
		await openCards(page)
		await thumb(page, 'crew-types', fileOf('crew-types', 1)).click()
		await expect(cardsMessage(page)).toHaveText("Cette carte n'a pas pu être chargée.")
	})
})

test.describe('Adding cards is undoable', () => {
	test('One click is one undo step', async ({ page }) => {
		await openCards(page)
		for (let i = 0; i < 3; i++) await pressCard(page, 'crew-types', 1)
		await closeCards(page)
		await undo(page)
		expect(await cards(page)).toHaveLength(2)
	})

	test('Redo brings the card back', async ({ page }) => {
		const card = await addCard(page)
		await undo(page)
		expect(await cards(page)).toHaveLength(0)
		await redo(page)
		expect(await cards(page)).toEqual([card])
	})

	test('A deck is one undo step', async ({ page }) => {
		await openCards(page)
		await pressDeck(page, 8)
		await closeCards(page)
		await undo(page)
		expect(await cards(page)).toHaveLength(0)
	})

	test('Redo brings the deck back', async ({ page }) => {
		await openCards(page)
		await pressDeck(page, 8)
		await closeCards(page)
		const before = await cards(page)
		await undo(page)
		await redo(page)
		expect(await cards(page)).toEqual(before)
	})

	test('Undo restores the former selection and leaves other shapes alone', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		await click(page, { x: 150, y: 120 })
		const before = await readShapes(page)
		await addCard(page)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
	})

	test('An undone card leaves no asset in the file', async ({ page }) => {
		await addCard(page)
		await undo(page)
		const read = readTtufx((await saveFile(page)).bytes)
		expect(Object.keys(read.assets)).toEqual([])
		expect(read.names.some((n) => n.startsWith('assets/'))).toBe(false)
		expect((read.document as { assets?: unknown[] }).assets ?? []).toEqual([])
	})

	test('A new addition clears the redo stack', async ({ page }) => {
		await addCard(page)
		await undo(page)
		await addCard(page, 'crew-types', 2)
		await redo(page)
		expect(await cards(page)).toHaveLength(1)
	})
})

async function readAssetsCount(page: Page): Promise<number> {
	return (await readAssets(page)).length
}

// ------------------------------------------------- copy, save, open and export of a card

test.describe('A card is copied, saved and opened like an image', () => {
	test.beforeEach(async ({ page }) => {
		await watchClipboard(page)
	})

	test('Pasting a card in the same document', async ({ page }) => {
		const card = await addCard(page)
		await copyShortcut(page)
		const at = await toScreen(page, { x: card.x + 600, y: card.y + 300 })
		await page.mouse.move(at.x, at.y)
		await pasteShortcut(page)
		const found = await cards(page)
		expect(found).toHaveLength(2)
		expect(found[1]).toMatchObject({ kind: 'card', w: 200, h: 214, asset: card.asset })
		expect(await readAssets(page)).toHaveLength(1)
		expect((await bannerFacts(page, (found[1] as Shape).id)).text).toBe(BANNER_EN)
	})

	test('Duplicating a card', async ({ page }) => {
		await addCard(page)
		await duplicateShortcut(page)
		const found = await cards(page)
		expect(found).toHaveLength(2)
		expect(await readAssets(page)).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([(found[1] as Shape).id])
	})

	test('A card is pasted into another window without its asset', async ({ page }) => {
		await addCard(page)
		await copyShortcut(page)
		const text = await copiedText(page)
		expect(text).not.toBeNull()
		const other = await page.context().newPage()
		await openEditor(other)
		const history = await readHistory(other)
		await pasteText(other, text as string)
		expect(await cards(other)).toEqual([])
		expect(await readShapes(other)).toEqual([])
		expect(await readHistory(other)).toEqual(history)
		await other.close()
	})

	test('A card survives a save and an open', async ({ page }) => {
		const card = await addCard(page)
		const c = middle(card)
		await drag(page, c, { x: c.x + 150, y: c.y + 60 })
		const moved = await readShape(page, card.id)
		const file = await saveFile(page)
		const read = readTtufx(file.bytes)
		expect(Object.keys(read.assets)).toHaveLength(1)
		const opened = await openFile(page, file.bytes)
		const found = await cards(opened)
		expect(found).toHaveLength(1)
		expect(found[0]).toMatchObject({ x: moved.x, y: moved.y, w: 200, h: 214 })
		await expect(cardPicture(opened, (found[0] as Shape).id)).toHaveAttribute(
			'data-state',
			'loaded',
		)
		expect((await bannerFacts(opened, (found[0] as Shape).id)).text).toBe(BANNER_EN)
		await opened.close()
	})

	test('A deck survives a save and an open', async ({ page }) => {
		const deck = await addDeck(page)
		const file = await saveFile(page)
		const read = readTtufx(file.bytes)
		const distinct = new Set(deck.map((s) => s.asset)).size
		expect(Object.keys(read.assets)).toHaveLength(distinct)
		const opened = await openFile(page, file.bytes)
		const found = await cards(opened)
		expect(found.map((s) => [s.x, s.y, s.w, s.h])).toEqual(deck.map((s) => [s.x, s.y, s.w, s.h]))
		for (const s of found)
			await expect(cardPicture(opened, s.id)).toHaveAttribute('data-state', 'loaded')
		expect((await bannerFacts(opened, (found[0] as Shape).id)).text).toBe(BANNER_EN)
		await opened.close()
	})

	test('A card opened in the other language keeps its picture and speaks the language of the window', async ({
		page,
	}) => {
		const card = await addCard(page)
		const english = await pixelsOfShape(page, card)
		await chooseLanguage(page, 'fr')
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes)
		const [found] = await cards(opened)
		expect(await pixelsOfShape(opened, found as Shape)).toBe(english)
		expect((await bannerFacts(opened, (found as Shape).id)).text).toBe(BANNER_FR)
		await opened.close()
	})
})

test.describe('A card travels in the file', () => {
	test('A card writes its kind and the identity of its asset', async ({ page }) => {
		await addCard(page)
		const read = readTtufx((await saveFile(page)).bytes)
		const [card] = read.document.shapes as unknown as Record<string, unknown>[]
		expect(card).toMatchObject({ kind: 'card', w: 200, h: 214 })
		expect(typeof card?.asset).toBe('string')
		for (const field of ['text', 'fill', 'avatar', 'number', 'language', 'banner'])
			expect(card).not.toHaveProperty(field)
		expect(read.manifest.formatVersion).toBe(2)
	})

	test('The picture of a card is an asset of the archive', async ({ page }) => {
		const card = await addCard(page)
		const read = readTtufx((await saveFile(page)).bytes)
		const entries = Object.entries(read.assets)
		expect(entries).toHaveLength(1)
		const [name, bytes] = entries[0] as [string, Uint8Array]
		expect(name.endsWith('.png')).toBe(true)
		const declared = (read.document as { assets?: { id: string; mime: string }[] }).assets ?? []
		expect(declared.map((a) => a.mime)).toEqual(['image/png'])
		expect(idatDigest(bytes)).toBe(officialPixels('en', 'crew-types', fileOf('crew-types', 1)))
		expect(card.asset).toBe(declared[0]?.id)
	})

	test('A document without a card is unchanged', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 300, 44)], settings: FREE })
		const read = readTtufx((await saveFile(page)).bytes)
		const shapes = (read.document as { shapes: { kind: string }[] }).shapes
		expect(shapes.some((s) => s.kind === 'card')).toBe(false)
		expect(Object.keys(read.assets)).toEqual([])
	})

	test('Two cards of one picture are one asset', async ({ page }) => {
		await openCards(page)
		await pressCard(page, 'crew-types', 1)
		await pressCard(page, 'crew-types', 1)
		await closeCards(page)
		const read = readTtufx((await saveFile(page)).bytes)
		const declared = (read.document as { assets?: unknown[] }).assets ?? []
		expect(declared).toHaveLength(1)
		expect(Object.keys(read.assets)).toHaveLength(1)
		const shapes = (read.document as { shapes: { asset?: string }[] }).shapes
		expect(shapes).toHaveLength(2)
		expect(shapes[0]?.asset).toBe(shapes[1]?.asset)
	})

	test('A file whose card names an undeclared asset is refused', async ({ page }) => {
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'K', kind: 'card', x: 0, y: 0, w: 200, h: 214, asset: 'a'.repeat(64) }],
			},
		})
		await openFileRefused(page, bytes)
		expect(await readShapes(page)).toEqual([])
	})

	test('A deleted card leaves no asset in the file', async ({ page }) => {
		await addCard(page)
		await page.keyboard.press('Delete')
		const read = readTtufx((await saveFile(page)).bytes)
		expect(Object.keys(read.assets)).toEqual([])
		expect((read.document as { assets?: unknown[] }).assets ?? []).toEqual([])
	})

	test('Saving a document with a card is repeatable', async ({ page }) => {
		await page.clock.setFixedTime(new Date(NOW))
		await addCard(page)
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

test.describe('A card is exported with its banner', () => {
	test('The SVG holds the card and its banner', async ({ page }) => {
		const card = await addCard(page)
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const pictures = await svgQuery(page, text, 'image')
		expect(pictures).toHaveLength(1)
		expect(pictures[0]?.attrs.href?.startsWith('data:image/png;base64,')).toBe(true)
		expect([pictures[0]?.attrs.width, pictures[0]?.attrs.height]).toEqual(['200', '200'])
		const strips = await svgQuery(page, text, 'rect[fill="#e6e6e6"]')
		expect(strips).toHaveLength(1)
		expect(Number(strips[0]?.attrs.y)).toBeCloseTo(200, 2)
		expect(Number(strips[0]?.attrs.height)).toBeCloseTo(14, 2)
		const texts = await svgQuery(page, text, 'text')
		expect(texts.map((t) => t.text)).toContain(BANNER_EN)
		expect(card.w).toBe(200)
	})

	test('The banner is exported in French in a French document', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await addCard(page)
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const texts = await svgQuery(page, text, 'text')
		expect(texts.map((t) => t.text)).toContain(BANNER_FR)
		expect(texts.map((t) => t.text)).not.toContain(BANNER_EN)
	})

	test('The banner follows the size in the export', async ({ page }) => {
		const card = await addCard(page)
		const from = handlePoint('br', card)
		await drag(page, from, { x: from.x + 200, y: from.y + 214 })
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const strips = await svgQuery(page, text, 'rect[fill="#e6e6e6"]')
		expect(Number(strips[0]?.attrs.height)).toBeCloseTo(28, 2)
		const pictures = await svgQuery(page, text, 'image')
		expect([pictures[0]?.attrs.width, pictures[0]?.attrs.height]).toEqual(['400', '400'])
	})

	test('The PNG shows the banner', async ({ page }) => {
		// The shadows are off, so that the box of the export is the card's own: since
		// `image-shadow-rotation` a card casts the shadow, which widens the box (spec `export`).
		await seed(page, { shapes: [], settings: NO_SHADOWS })
		await addCard(page)
		const file = await exportAs(page, { format: 'png', scale: 1 })
		// The box is drawn 32 units inside the file: the strip lies below the 200 of the picture.
		const [strip, background] = await pixelsOf(page, file.bytes, [
			{ x: 32 + 2, y: 32 + 207 },
			{ x: 4, y: 4 },
		])
		expect(strip).toMatchObject({ r: 230, g: 230, b: 230 })
		expect(background).not.toMatchObject({ r: 230, g: 230, b: 230 })
	})

	test('The export of a card is in the paint order', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, c.x - 300, c.y - 22, 600, 44),
				postIt('P', c.x + 300, c.y + 200, 200, 200, 'Plan'),
			],
			settings: FREE,
		})
		await addCard(page)
		// A new card goes on top of the free stack; it is sent behind the Post-it, so that the
		// order of the board puts it between the Crew bar and the Post-it (spec `stacking-order`).
		await page.keyboard.press('[')
		const text = svgText(await exportAs(page, { format: 'svg' }))
		// The file draws the shapes in the order of the board: the picture of the card comes
		// after the Crew bar, which has no picture, and the Post-it text after the card.
		expect(text.indexOf('data:image/png')).toBeGreaterThan(text.indexOf('rect'))
		expect(text.indexOf('data:image/png')).toBeLessThan(text.indexOf('Plan'))
		// Whatever the file marks, the order of the board is the order of the file.
		const board = (await readShapes(page)).map((s) => s.kind)
		expect(board).toEqual(['crewBar', 'card', 'postIt'])
	})
})
