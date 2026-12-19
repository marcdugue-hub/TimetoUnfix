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
	modifier,
	openEditor,
	openPageList,
	pageNameField,
	pageRow,
	pasteShortcut,
	postIt,
	presentShortcut,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	seed,
	selectedIds,
	toScreen,
	undo,
	WORLD,
} from './helpers'
import { swipe, tabletPage, tap } from './helpers/touch'

/**
 * The permanent Hand tool (change `hand-tool`): the Hand toggle of the zoom cluster, the H and V
 * keys, a primary drag that pans. Each `test.describe` is a requirement, each test one of its
 * scenarios. The cursor is the computed style of the element under a client point, as in
 * `e2e/navigation.spec.ts`.
 */

test.use({ locale: 'en-US' })

/** A point of the outline of the Base A of `WORLD`, an empty place of its background. */
const A_OUTLINE = { x: 100, y: 200 }
const EMPTY = { x: 700, y: 500 }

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

/** Two frames of 1280 by 720, the slides "A" and "B" of a presentation. */
const DECK = {
	nextId: 100,
	settings: { nonOverlap: true, guides: false },
	shapes: [
		frame({ id: 'A', x: 0, y: 0, w: 1280, h: 720, name: 'A' }),
		frame({ id: 'B', x: 2000, y: 0, w: 1280, h: 720, name: 'B' }),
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
