import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	centerOf,
	click,
	copyShortcut,
	drag,
	drawnBrush,
	editingId,
	editorText,
	expectShown,
	frame,
	handlePoint,
	modifier,
	openEditor,
	openPageList,
	pageNameField,
	pageRow,
	pasteShortcut,
	postIt,
	presentShortcut,
	pressedTools,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	redo,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
	WORLD,
} from './helpers'
import { phonePage, swipe, tabletPage, tap } from './helpers/touch'

/**
 * The permanent Hand tool (change `hand-tool`): the Hand toggle of the zoom cluster, the H and V
 * keys, a primary drag that pans. Each `test.describe` is a requirement, each test one of its
 * scenarios. The cursor is the computed style of the element under a client point, as in
 * `tests/e2e/navigation.spec.ts`.
 */

test.use({ locale: 'en-US' })

/** A point of the outline of the Base A of `WORLD`, an empty place of its background. */
const A_OUTLINE = { x: 100, y: 200 }
const EMPTY = { x: 700, y: 500 }
/** A point inside the Base A, away from its handles, and a document point whose screen place tells the pan. */
const IN_A = { x: 130, y: 130 }
const MARK = { x: 100, y: 100 }

/** Drags from a client point by `dx`, `dy` with a button, through eight moves. */
async function dragBy(
	page: Page,
	from: { x: number; y: number },
	dx: number,
	dy: number,
	button: 'left' | 'middle' = 'left',
): Promise<void> {
	await page.mouse.move(from.x, from.y)
	await page.mouse.down({ button })
	await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 })
	await page.mouse.up({ button })
}

/** Turns the Hand tool on with its toggle and checks that it is pressed. */
async function handOn(page: Page): Promise<void> {
	await handToggle(page).click()
	await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
}

const handToggle = (page: Page) => page.getByTestId('hand-tool')
const laserToggle = (page: Page) => page.getByTestId('laser-tile')
const tooltip = (page: Page) => page.getByRole('tooltip')

/** The cursor the pointer shows at a client point: the computed cursor of the element under it. */
async function cursorAt(page: Page, at: { x: number; y: number }): Promise<string> {
	return page.evaluate(({ x, y }) => {
		const element = document.elementFromPoint(x, y)
		return element ? getComputedStyle(element).cursor : ''
	}, at)
}

/** The document point under the centre of the visible board area. */
async function centreInDocument(page: Page): Promise<{ x: number; y: number }> {
	const area = await page.getByTestId('board-area').boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	const camera = await readCamera(page)
	return { x: camera.x + area.width / 2 / camera.zoom, y: camera.y + area.height / 2 / camera.zoom }
}

/** Opens the text of the Post-it under a document point and waits for the editor to take the keys. */
async function openText(page: Page, at: { x: number; y: number }): Promise<void> {
	await click(page, at)
	await page.keyboard.press('Enter')
	await expect(page.getByTestId('text-editor-input')).toBeFocused()
}

/** Two frames of 1280 by 720, the slides "A" and "B" of a presentation, below the first screen. */
const DECK = {
	nextId: 100,
	settings: { nonOverlap: true, guides: false },
	shapes: [
		frame({ id: 'A', x: 0, y: 3000, w: 1280, h: 720, name: 'A' }),
		frame({ id: 'B', x: 2000, y: 3000, w: 1280, h: 720, name: 'B' }),
	],
}

function overlap(
	a: { x: number; y: number; width: number; height: number },
	b: { x: number; y: number; width: number; height: number },
): boolean {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

test.describe('The cluster holds the Hand toggle', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The Hand toggle is not pressed by default', async ({ page }) => {
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		expect(((await handToggle(page).textContent()) ?? '').trim()).toBe('')
		await expect(handToggle(page).locator('svg')).toHaveCount(1)
		await expect(handToggle(page).locator('svg')).toBeVisible()
	})

	test('The Hand toggle shows its pressed state', async ({ page }) => {
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(page.getByTestId('palette').locator('button[aria-pressed="true"]')).toHaveCount(0)
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The Hand toggle works from the keyboard', async ({ page }) => {
		await handToggle(page).focus()
		await page.keyboard.press('Enter')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Enter')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('A tooltip names the Hand toggle', async ({ page }) => {
		await handToggle(page).hover()
		await expect(tooltip(page)).toHaveText('Hand (H)')
		// Shown whole, inside the window: the cluster sits at the bottom of the board.
		const box = await tooltip(page).boundingBox()
		const size = page.viewportSize()
		if (!box || !size) throw new Error('the tooltip is not drawn')
		expect(box.y).toBeGreaterThanOrEqual(0)
		expect(box.y + box.height).toBeLessThanOrEqual(size.height)
		expect(box.x).toBeGreaterThanOrEqual(0)
		expect(box.x + box.width).toBeLessThanOrEqual(size.width)
	})

	test('The Hand toggle adds no undo step', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(130)
		expect((await readHistory(page)).undo).toBe(1)
		await handToggle(page).click()
		await handToggle(page).click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
	})

	test('The text toolbar stays clear of the cluster with the Hand toggle', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 900, 0, 200, 700, 'Alpha')],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 1000, y: 350 })
		await page.keyboard.press('Enter')
		const bar = page.getByTestId('text-toolbar')
		await expect(bar).toBeVisible()
		const drawn = await bar.boundingBox()
		const hand = await handToggle(page).boundingBox()
		const laser = await laserToggle(page).boundingBox()
		if (!drawn || !hand || !laser) throw new Error('the toolbar or the toggles are not drawn')
		expect(overlap(drawn, hand)).toBe(false)
		expect(overlap(drawn, laser)).toBe(false)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Alpha')
	})
})

test.describe('The Hand tool pans the board with a primary drag', () => {
	test('A control still works with the Hand on', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		const centre = await centreInDocument(page)
		await page.getByTestId('zoom-in').click()
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		const after = await centreInDocument(page)
		expect(after.x).toBeCloseTo(centre.x, 5)
		expect(after.y).toBeCloseTo(centre.y, 5)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('H in an open text types a letter', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 400, 300, 200, 200, 'Plan')] })
		await openText(page, { x: 500, y: 400 })
		await page.keyboard.press('End')
		await page.keyboard.type(' H')
		expect(await editorText(page)).toBe('Plan H')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('H and V in a text field type letters', async ({ page }) => {
		await openEditor(page)
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		await page.keyboard.press(`${await modifier(page)}+a`)
		await page.keyboard.type('HV')
		await expect(pageNameField(page)).toHaveValue('HV')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('H and V leave the Hand unchanged in the zoom menu', async ({ page }) => {
		const menu = page.getByTestId('zoom-menu')
		const checkedLevel = menu.getByRole('menuitemradio', { checked: true })

		await openEditor(page)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		await page.getByTestId('zoom-level').click()
		await expect(checkedLevel).toBeFocused()
		await page.keyboard.press('h')
		await expect.soft(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		await expect(checkedLevel).toBeFocused()

		await openEditor(page)
		await handOn(page)
		await page.getByTestId('zoom-level').click()
		await expect(checkedLevel).toBeFocused()
		await page.keyboard.press('v')
		await expect.soft(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(checkedLevel).toBeFocused()
	})

	test('H with the accelerator does not turn the Hand on', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		const over = await toScreen(page, EMPTY)
		await page.mouse.move(over.x, over.y)
		await page.keyboard.press(`${await modifier(page)}+h`)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The paste shortcut keeps its role with the Hand on', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
		await copyShortcut(page)
		await handToggle(page).click()
		const over = await toScreen(page, EMPTY)
		await page.mouse.move(over.x, over.y)
		await pasteShortcut(page)
		await expect
			.poll(async () => (await readDocument(page)).shapes.filter((s) => s.kind === 'postIt').length)
			.toBe(2)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('A reload starts with the selection tool', async ({ page }) => {
		await openEditor(page)
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		await seed(page, WORLD)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(from.x + 80, from.y + 60, { steps: 5 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await page.mouse.up()
	})

	test('A finger drag on a shape keeps its touch behavior with the Hand on', async ({
		browser,
	}) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [postIt('P', 200, 200)] })
		await tap(page, await toScreen(page, await centerOf(page, 'P')))
		expect(await selectedIds(page)).toEqual(['P'])
		// The move `touch-input` gives a finger drag of 40 pixels, the Hand off.
		const start = await readShape(page, 'P')
		let from = await toScreen(page, await centerOf(page, 'P'))
		await swipe(page, from, { x: from.x + 40, y: from.y })
		const moved = await readShape(page, 'P')
		const expected = { dx: moved.x - start.x, dy: moved.y - start.y }
		await tap(
			page,
			await (async () => {
				const box = await handToggle(page).boundingBox()
				if (!box) throw new Error('the Hand toggle is not drawn')
				return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
			})(),
		)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		from = await toScreen(page, await centerOf(page, 'P'))
		await swipe(page, from, { x: from.x + 40, y: from.y })
		const after = await readShape(page, 'P')
		expect({ dx: after.x - moved.x, dy: after.y - moved.y }).toEqual(expected)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.context().close()
	})
})

test.describe('The Hand tool is left for the selection tool or a creation tool', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A second press on the toggle leaves the Hand', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
		const over = await toScreen(page, EMPTY)
		const before = await cursorAt(page, over)
		await handToggle(page).click()
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		expect(await cursorAt(page, over)).toBe(before)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('V with the Hand off keeps the armed tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		const at = await toScreen(page, EMPTY)
		await page.mouse.move(at.x, at.y)
		await page.keyboard.press('v')
		await page.mouse.click(at.x, at.y)
		const crews = (await readDocument(page)).shapes.filter((s) => s.kind === 'crewBar')
		expect(crews).toHaveLength(1)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})
})

test.describe('The Hand tool pans the board with a primary drag', () => {
	test('A Hand drag on the background pans the board', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await handOn(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		expect(await cursorAt(page, from)).toBe('grab')
		await page.mouse.down()
		await page.mouse.move(from.x + 120, from.y + 40, { steps: 8 })
		expect(await cursorAt(page, { x: from.x + 120, y: from.y + 40 })).toBe('grabbing')
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up()
		const after = await toScreen(page, MARK)
		expect(after.x).toBeCloseTo(mark.x + 120, 0)
		expect(after.y).toBeCloseTo(mark.y + 40, 0)
	})

	test('A Hand drag on a shape pans and moves nothing', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await handOn(page)
		const document = await readDocument(page)
		const mark = await toScreen(page, MARK)
		await dragBy(page, await toScreen(page, { x: 200, y: 200 }), 100, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await readDocument(page)).toEqual(document)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Hand drag from a handle resizes nothing', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await handOn(page)
		const a = await readShape(page, 'A')
		const mark = await toScreen(page, MARK)
		await dragBy(page, await toScreen(page, handlePoint('br', a)), 80, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 80, 0)
		expect(await readShape(page, 'A')).toEqual(a)
	})

	test('The Hand pan follows the pointer at any zoom', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await handOn(page)
		const from = await toScreen(page, IN_A)
		await dragBy(page, from, 100, 0)
		expect((await readCamera(page)).zoom).toBe(2)
		const after = await toScreen(page, IN_A)
		expect(after.x).toBeCloseTo(from.x + 100, 0)
		expect(after.y).toBeCloseTo(from.y, 0)
	})

	test('A Hand click keeps the selection', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await handOn(page)
		await click(page, EMPTY)
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Hand double press and right press do nothing on the board', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 400, 300)] })
		await handOn(page)
		const at = await toScreen(page, { x: 500, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		await page.mouse.click(at.x, at.y, { button: 'right' })
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId('context-menu')).toHaveCount(0)
	})

	test('The Hand stays on after a pan', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await handOn(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await dragBy(page, from, 50, 0)
		await dragBy(page, { x: from.x + 50, y: from.y }, 50, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 100, 0)
		expect(await cursorAt(page, { x: from.x + 100, y: from.y })).toBe('grab')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('Releasing Space keeps the Hand tool', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await handOn(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await page.mouse.move(from.x, from.y)
		await page.keyboard.down('Space')
		await page.keyboard.up('Space')
		await page.mouse.down()
		await page.mouse.move(from.x + 60, from.y, { steps: 8 })
		expect(await drawnBrush(page)).toBeNull()
		await page.mouse.up()
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 60, 0)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('A middle drag keeps the Hand tool', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await handOn(page)
		const mark = await toScreen(page, MARK)
		const from = await toScreen(page, EMPTY)
		await dragBy(page, from, 60, 0, 'middle')
		await dragBy(page, { x: from.x + 60, y: from.y }, 60, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 120, 0)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
	})

	test('The Hand toggle keeps an open text open', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 400, 300)], settings: { nonOverlap: true } })
		await openText(page, { x: 500, y: 400 })
		await page.keyboard.type('Plan')
		expect(await editorText(page)).toBe('Plan')
		await handToggle(page).click()
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		const mark = await toScreen(page, MARK)
		await dragBy(page, await toScreen(page, EMPTY), 80, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 80, 0)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
	})

	test('The Hand is still on after a presentation', async ({ page }) => {
		await openEditor(page)
		await seed(page, DECK)
		await handOn(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('Escape')
		await expect.poll(async () => (await readPresentation(page)).running).toBe(false)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		const mark = await toScreen(page, { x: 0, y: 0 })
		await dragBy(page, await toScreen(page, EMPTY), 60, 0)
		expect((await toScreen(page, { x: 0, y: 0 })).x).toBeCloseTo(mark.x + 60, 0)
	})

	test('A mouse drag pans with the Hand on a tablet page', async ({ browser }) => {
		const page = await tabletPage(browser)
		await seed(page, { shapes: [postIt('P', 200, 200)] })
		await handOn(page)
		const document = await readDocument(page)
		const corner = await toScreen(page, { x: 200, y: 200 })
		await dragBy(page, await toScreen(page, await centerOf(page, 'P')), 40, 0)
		expect((await toScreen(page, { x: 200, y: 200 })).x).toBeCloseTo(corner.x + 40, 0)
		expect(await readDocument(page)).toEqual(document)
		await page.context().close()
	})
})

/** The computed cursor of the board root, whatever lies over it. */
async function boardCursor(page: Page): Promise<string> {
	return page.getByTestId('board').evaluate((n) => getComputedStyle(n).cursor)
}

/** One slide only: a click of the presentation, which shows the next slide, then has none to show. */
const ONE_SLIDE = { ...DECK, shapes: DECK.shapes.slice(0, 1) }

test.describe('The board is read-only during a presentation', () => {
	test('The Hand pans nothing during a presentation', async ({ page }) => {
		await openEditor(page)
		await seed(page, ONE_SLIDE)
		await handOn(page)
		const camera = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await expect.poll(async () => (await readPresentation(page)).transitioning).toBe(false)
		const view = (await readPresentation(page)).view
		expect(['grab', 'grabbing']).not.toContain(await boardCursor(page))
		await page.mouse.move(400, 300)
		await page.mouse.down()
		await page.mouse.move(500, 300, { steps: 8 })
		expect(['grab', 'grabbing']).not.toContain(await boardCursor(page))
		await page.mouse.up()
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		await expect.poll(async () => (await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(camera)
	})
})

test.describe('The Hand tool pans the board with a primary drag', () => {
	test('A finger pan on a phone is the same after H', async ({ browser }) => {
		const page = await phonePage(browser)
		await seed(page, { shapes: [postIt('P', 200, 200)] })
		const document = await readDocument(page)
		const before = await toScreen(page, { x: 200, y: 200 })
		const from = await toScreen(page, { x: 100, y: 500 })
		await page.keyboard.press('h')
		await swipe(page, from, { x: from.x + 80, y: from.y })
		const after = await toScreen(page, { x: 200, y: 200 })
		expect(after.x).toBeCloseTo(before.x + 80, 0)
		expect(after.y).toBeCloseTo(before.y, 0)
		expect(await readDocument(page)).toEqual(document)
		await page.context().close()
	})
})

test.describe('The cluster holds the Hand toggle', () => {
	test('The H key presses the Hand toggle and V releases it', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		const over = await toScreen(page, EMPTY)
		await page.mouse.move(over.x, over.y)
		await page.keyboard.press('h')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('v')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})
})

test.describe('The Hand tool pans the board with a primary drag', () => {
	test('H turns the Hand on', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		const over = await toScreen(page, EMPTY)
		await page.mouse.move(over.x, over.y)
		await page.keyboard.press('h')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'true')
		expect(await cursorAt(page, over)).toBe('grab')
	})
})

test.describe('The Hand tool is left for the selection tool or a creation tool', () => {
	test('H during a presentation is the highlighter', async ({ page }) => {
		await openEditor(page)
		await seed(page, DECK)
		await presentShortcut(page)
		await expectShown(page, 'A')
		await page.keyboard.press('h')
		expect((await readPresentation(page)).highlighter).toBe(true)
		await page.keyboard.press('Escape')
		await expect.poll(async () => (await readPresentation(page)).running).toBe(false)
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('V returns to the selection tool', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await handOn(page)
		const from = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.move(from.x, from.y)
		await page.keyboard.press('v')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		await page.mouse.down()
		await page.mouse.move(from.x + 350, from.y + 350, { steps: 8 })
		expect(await drawnBrush(page)).toBe('rectangle')
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Turning the Hand on disarms the armed tool', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		const mark = await toScreen(page, MARK)
		const at = await toScreen(page, EMPTY)
		await page.mouse.move(at.x, at.y)
		await page.keyboard.press('h')
		await dragBy(page, at, 60, 0)
		await page.keyboard.press('v')
		await page.mouse.click(at.x - 200, at.y)
		expect((await readDocument(page)).shapes.filter((s) => s.kind === 'crewBar')).toHaveLength(0)
		expect(await pressedTools(page)).toEqual([])
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 60, 0)
	})
})

test.describe('The mouse and pen gestures stay the same on every device', () => {
	test('A mouse drag pans with the Hand tool on a phone page', async ({ browser }) => {
		const page = await phonePage(browser)
		await seed(page, { shapes: [postIt('P', 100, 200)] })
		const document = await readDocument(page)
		const corner = await toScreen(page, { x: 100, y: 200 })
		const on = await toScreen(page, await centerOf(page, 'P'))
		await page.mouse.move(on.x, on.y)
		await page.keyboard.press('h')
		await dragBy(page, on, 80, 0)
		const after = await toScreen(page, { x: 100, y: 200 })
		expect(after.x).toBeCloseTo(corner.x + 80, 0)
		expect(after.y).toBeCloseTo(corner.y, 0)
		expect(await readDocument(page)).toEqual(document)
		await page.context().close()
	})
})

test.describe('Navigating is camera state and never an undo step', () => {
	test('The Hand tool adds no undo step', async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(130)
		expect((await readHistory(page)).undo).toBe(1)
		const at = await toScreen(page, EMPTY)
		await page.mouse.move(at.x, at.y)
		await page.keyboard.press('h')
		const mark = await toScreen(page, MARK)
		await dragBy(page, at, 80, 0)
		expect((await toScreen(page, MARK)).x).toBeCloseTo(mark.x + 80, 0)
		await page.keyboard.press('v')
		const camera = await readCamera(page)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
		expect(await readCamera(page)).toEqual(camera)
		await redo(page)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(130)
		expect(await readCamera(page)).toEqual(camera)
	})
})

test.describe('The Hand tool is left for the selection tool or a creation tool', () => {
	test('A creation tile leaves the Hand and arms its tool', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
		await handOn(page)
		await armTool(page, 'crewBar')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		const at = await toScreen(page, EMPTY)
		await page.mouse.click(at.x, at.y)
		expect((await readDocument(page)).shapes.filter((s) => s.kind === 'crewBar')).toHaveLength(1)
	})

	test('The laser toggle turns the Hand off', async ({ page }) => {
		await openEditor(page)
		await handOn(page)
		await laserToggle(page).click()
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await expect(handToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})
})
