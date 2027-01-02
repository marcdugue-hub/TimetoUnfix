import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	avatar,
	base,
	chooseLanguage,
	click,
	drag,
	editingId,
	editorText,
	modifier,
	openEditor,
	openEditorFor,
	openEditorInFrench,
	postIt,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	seed,
	selectedIds,
	setCamera,
	WORLD,
	wheel,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }

/** Two Bases far apart: a fit has to move and zoom the camera (change `zoom-shortcuts-fit`). */
const FAR = {
	shapes: [base('A', 100, 100, 200, 200), base('B', 3000, 1800, 200, 200)],
	settings: { nonOverlap: true, guides: false },
}

/** True when a box of the document lies inside the board area of the page. */
async function insideArea(page: Page, box: Box): Promise<boolean> {
	const area = await boardArea(page).boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	const camera = await readCamera(page)
	const left = (box.x - camera.x) * camera.zoom
	const top = (box.y - camera.y) * camera.zoom
	return (
		left >= 0 &&
		top >= 0 &&
		left + box.width * camera.zoom <= area.width &&
		top + box.height * camera.zoom <= area.height
	)
}

const cluster = (page: Page) => page.getByTestId('zoom-controls')
const boardArea = (page: Page) => page.getByTestId('board-area')
const level = (page: Page) => page.getByTestId('zoom-level')
const minus = (page: Page) => page.getByTestId('zoom-out')
const plus = (page: Page) => page.getByTestId('zoom-in')
const menu = (page: Page) => page.getByTestId('zoom-menu')
const option = (page: Page, percent: number) => page.getByTestId(`zoom-option-${percent}`)
const laserToggle = (page: Page) => page.getByTestId('laser-tile')
const fitEntry = (page: Page) => page.getByTestId('zoom-fit')
const entries = (page: Page) => menu(page).locator('[role="menuitemradio"], [role="menuitem"]')
const separator = (page: Page) => page.getByTestId('zoom-laser-separator')
const tooltip = (page: Page) => page.getByRole('tooltip')

interface Box {
	x: number
	y: number
	width: number
	height: number
}

/**
 * A real pointer press on a control that is `aria-disabled`: Playwright refuses to click such a
 * button, but the spec requires that a press on it changes nothing, so the click is dispatched at
 * its box with the mouse.
 */
async function pressDisabled(page: Page, button: ReturnType<typeof minus>): Promise<void> {
	const box = await button.boundingBox()
	if (!box) throw new Error('the control is not drawn')
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

async function boxes(page: Page): Promise<{ at: Box; area: Box }> {
	const at = await cluster(page).boundingBox()
	const area = await boardArea(page).boundingBox()
	if (!at || !area) throw new Error('the zoom cluster or the board area is not drawn')
	return { at, area }
}

function overlap(a: Box, b: Box): boolean {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

/** The document point under the centre of the visible board area. */
async function centreInDocument(page: Page): Promise<{ x: number; y: number }> {
	const { area } = await boxes(page)
	const camera = await readCamera(page)
	return {
		x: camera.x + area.width / 2 / camera.zoom,
		y: camera.y + area.height / 2 / camera.zoom,
	}
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The zoom controls sit at the bottom right of the board area', () => {
	test('The controls sit in the corner of the board area', async ({ page }) => {
		const { at, area } = await boxes(page)
		expect(at.x + at.width).toBeCloseTo(area.x + area.width - 12, 0)
		expect(at.y + at.height).toBeCloseTo(area.y + area.height - 12, 0)
		expect(at.x).toBeGreaterThan(area.x)
		await expect(page.getByRole('group', { name: 'Zoom' })).toBeVisible()
	})

	test('The controls do not move with the board', async ({ page }) => {
		const before = await boxes(page)
		await wheel(page, { x: 400, y: 300 }, { x: 120, y: 80 })
		await wheel(page, { x: 400, y: 300 }, { y: -100 }, { ctrl: true })
		const after = await boxes(page)
		expect(after.at.x).toBeCloseTo(before.at.x, 0)
		expect(after.at.y).toBeCloseTo(before.at.y, 0)
		expect(after.at.width).toBeCloseTo(before.at.width, 0)
		expect(after.at.height).toBeCloseTo(before.at.height, 0)
	})

	test('A press beside the controls acts on the board', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		const { at } = await boxes(page)
		await page.mouse.click(at.x - 20, at.y + at.height / 2)
		expect(await selectedIds(page)).toEqual([])
	})

	test('The text toolbar stays clear of the controls', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 900, 0, 200, 700, 'Alpha')],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 1000, y: 350 })
		await page.keyboard.press('Enter')
		const bar = page.getByTestId('text-toolbar')
		await expect(bar).toBeVisible()
		const drawn = await bar.boundingBox()
		const { at } = await boxes(page)
		if (!drawn) throw new Error('the text toolbar is not drawn')
		expect(overlap(drawn, at)).toBe(false)
	})

	test('The avatar toolbar stays clear of the controls', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 1000, 620)],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 1020, y: 640 })
		const bar = page.getByTestId('avatar-toolbar')
		await expect(bar).toBeVisible()
		const drawn = await bar.boundingBox()
		const { at } = await boxes(page)
		if (!drawn) throw new Error('the avatar toolbar is not drawn')
		expect(overlap(drawn, at)).toBe(false)
	})
})

test.describe('The cluster holds the laser toggle', () => {
	test('The laser toggle sits at the end of the cluster', async ({ page }) => {
		const ids = await cluster(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The navigation buttons open the cluster (`mouse-wheel-zoom`): the zoom commands, the Hand
		// toggle and the laser toggle are its last five buttons (`hand-tool`), nothing follows the laser.
		expect(ids.slice(-5)).toEqual(['zoom-out', 'zoom-level', 'zoom-in', 'hand-tool', 'laser-tile'])
		expect(ids.indexOf('laser-tile')).toBe(ids.length - 1)
		// A visible vertical separator stands between the plus button and the Hand toggle, none
		// between the Hand toggle and the laser toggle.
		await expect(separator(page)).toBeVisible()
		const hand = page.getByTestId('hand-tool')
		const plusBox = await plus(page).boundingBox()
		const handBox = await hand.boundingBox()
		const button = await laserToggle(page).boundingBox()
		const bar = await separator(page).boundingBox()
		if (!plusBox || !handBox || !button || !bar) throw new Error('the cluster is not drawn')
		expect(bar.x).toBeGreaterThanOrEqual(plusBox.x + plusBox.width)
		expect(bar.x + bar.width).toBeLessThanOrEqual(handBox.x)
		expect(bar.height).toBeGreaterThan(bar.width)
		const between = await page
			.locator(
				'[data-testid="zoom-controls"] [aria-hidden="true"], [data-testid="zoom-controls"] [role="separator"]',
			)
			.evaluateAll(
				(nodes, { left, right }) =>
					nodes.filter((n) => {
						const r = n.getBoundingClientRect()
						return r.width > 0 && r.height > 0 && r.left >= left && r.right <= right
					}).length,
				{ left: handBox.x + handBox.width, right: button.x },
			)
		expect(between).toBe(0)
		// It is a line, not a command: no button, no text, no pointer.
		expect(await separator(page).evaluate((n) => n.tagName.toLowerCase())).not.toBe('button')
		expect(((await separator(page).textContent()) ?? '').trim()).toBe('')
		expect(await separator(page).evaluate((n) => getComputedStyle(n).pointerEvents)).toBe('none')
		expect(await separator(page).evaluate((n) => getComputedStyle(n).backgroundColor)).toBe(
			'rgb(208, 208, 208)',
		)
	})

	test('The laser toggle is named in both languages', async ({ browser }) => {
		for (const [locale, name] of [
			['fr-FR', 'Pointeur laser'],
			['en-US', 'Laser pointer'],
		] as const) {
			const context = await browser.newContext({ locale })
			const page = await context.newPage()
			await openEditorFor(page, locale)
			await expect(laserToggle(page)).toHaveAttribute('aria-label', name)
			await laserToggle(page).hover()
			await expect(tooltip(page)).toHaveText(name)
			await context.close()
		}
	})

	test('The laser toggle shows its pressed state', async ({ page }) => {
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
		await laserToggle(page).click()
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'true')
		// No tile of the palette is pressed: it is not a tool.
		await expect(page.getByTestId('palette').locator('button[aria-pressed="true"]')).toHaveCount(0)
		await laserToggle(page).click()
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The laser toggle arms no tool', async ({ page }) => {
		const document = await readDocument(page)
		expect(document.shapes).toEqual([])
		await laserToggle(page).click()
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Escape')
		await click(page, { x: 400, y: 300 })
		expect(await readDocument(page)).toEqual(document)
		await expect(page.getByTestId('palette').locator('button[aria-pressed="true"]')).toHaveCount(0)
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})

	test('The laser toggle works from the keyboard', async ({ page }) => {
		await laserToggle(page).focus()
		await page.keyboard.press('Enter')
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Enter')
		await expect(laserToggle(page)).toHaveAttribute('aria-pressed', 'false')
	})
})

test.describe('The number shows the current zoom', () => {
	test('The number starts at 100 %', async ({ page }) => {
		await expect(level(page)).toHaveText('100 %')
		expect((await readCamera(page)).zoom).toBe(1)
	})

	test('The number follows a pinch', async ({ page }) => {
		await wheel(page, { x: 400, y: 300 }, { y: -100 }, { ctrl: true })
		const first = await readCamera(page)
		expect(first.zoom).toBeGreaterThan(1)
		await expect(level(page)).toHaveText(`${Math.round(first.zoom * 100)} %`)
		await wheel(page, { x: 400, y: 300 }, { y: -100 }, { ctrl: true })
		const second = await readCamera(page)
		expect(second.zoom).toBeGreaterThan(first.zoom)
		await expect(level(page)).toHaveText(`${Math.round(second.zoom * 100)} %`)
	})
})

test.describe('Plus and minus step by ten points', () => {
	test('Plus adds ten points from a round level', async ({ page }) => {
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		await expect(level(page)).toHaveText('110 %')
	})

	test('A step rounds up to the next ten points', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.58 })
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(0.7, 10)
		await expect(level(page)).toHaveText('70 %')
	})

	test('Half a ten-point step rounds up', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.95 })
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
	})

	test('Minus rounds up to the previous ten points', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 1.06 })
		await minus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(1, 10)
		await expect(level(page)).toHaveText('100 %')
	})

	test('The step stops at 5 %', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.1 })
		await minus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(0.05, 10)
		await expect(minus(page)).toHaveAttribute('aria-disabled', 'true')
		await pressDisabled(page, minus(page))
		expect((await readCamera(page)).zoom).toBeCloseTo(0.05, 10)
		await expect(plus(page)).toHaveAttribute('aria-disabled', 'false')
	})

	test('The step stops at 800 %', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 7.9 })
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(8, 10)
		await expect(plus(page)).toHaveAttribute('aria-disabled', 'true')
		await pressDisabled(page, plus(page))
		expect((await readCamera(page)).zoom).toBeCloseTo(8, 10)
		await expect(minus(page)).toHaveAttribute('aria-disabled', 'false')
	})

	test('A step keeps the centre of the visible area', async ({ page }) => {
		await setCamera(page, { x: 123, y: -45, zoom: 0.8 })
		const before = await centreInDocument(page)
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(0.9, 10)
		const after = await centreInDocument(page)
		expect(after.x).toBeCloseTo(before.x, 6)
		expect(after.y).toBeCloseTo(before.y, 6)
	})
})

test.describe('The number opens a menu of four levels', () => {
	test('The menu holds the four levels', async ({ page }) => {
		await level(page).click()
		await expect(menu(page)).toBeVisible()
		await expect(menu(page).locator('[role="menuitemradio"]')).toHaveCount(4)
		await expect(entries(page)).toHaveCount(5)
		const texts = await menu(page)
			.locator('[role="menuitemradio"]')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()))
		expect(texts).toEqual(['25 %', '50 %', '100 %', '150 %'])
		// The four levels, then the fit entry, in that order and no other.
		const roles = await entries(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')),
		)
		expect(roles).toEqual([
			'zoom-option-25',
			'zoom-option-50',
			'zoom-option-100',
			'zoom-option-150',
			'zoom-fit',
		])
		await expect(fitEntry(page)).toContainText('Fit to content')
	})

	test('The fit entry is set apart from the levels', async ({ page }) => {
		await level(page).click()
		const roles = await menu(page)
			.locator('> *')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('role')))
		expect(roles).toEqual([
			'menuitemradio',
			'menuitemradio',
			'menuitemradio',
			'menuitemradio',
			'separator',
			'menuitem',
		])
		await expect(fitEntry(page)).toHaveAttribute('aria-keyshortcuts', 'Shift+1')
		const hint = fitEntry(page).getByText('Shift+1')
		await expect(hint).toBeVisible()
		const entry = await fitEntry(page).boundingBox()
		const key = await hint.boundingBox()
		const label = await fitEntry(page).getByText('Fit to content').boundingBox()
		if (!entry || !key || !label) throw new Error('the fit entry is not drawn')
		expect(key.x).toBeGreaterThan(label.x + label.width - 1)
		expect(key.x + key.width).toBeLessThanOrEqual(entry.x + entry.width + 1)
	})

	test('A level sets the zoom exactly', async ({ page }) => {
		await level(page).click()
		await option(page, 150).click()
		expect((await readCamera(page)).zoom).toBe(1.5)
		await expect(menu(page)).toHaveCount(0)
		await expect(level(page)).toHaveText('150 %')
	})

	test('A level is applied about the centre', async ({ page }) => {
		await setCamera(page, { x: 123, y: -45, zoom: 0.8 })
		const before = await centreInDocument(page)
		await level(page).click()
		await option(page, 25).click()
		expect((await readCamera(page)).zoom).toBe(0.25)
		const after = await centreInDocument(page)
		expect(after.x).toBeCloseTo(before.x, 6)
		expect(after.y).toBeCloseTo(before.y, 6)
	})

	test('The fit entry fits the content', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, { x: -6000, y: -5000, zoom: 1 })
		await level(page).click()
		await fitEntry(page).click()
		await expect(menu(page)).toHaveCount(0)
		expect(await insideArea(page, { x: 100, y: 100, width: 200, height: 200 })).toBe(true)
		expect(await insideArea(page, { x: 3000, y: 1800, width: 200, height: 200 })).toBe(true)
		const fitted = await readCamera(page)
		// The camera Shift and 1 gives from the same place.
		await setCamera(page, { x: -6000, y: -5000, zoom: 1 })
		await page.keyboard.press('Shift+1')
		expect(await readCamera(page)).toEqual(fitted)
	})

	test('The fit entry is never checked', async ({ page }) => {
		await level(page).click()
		await expect(option(page, 100)).toHaveAttribute('aria-checked', 'true')
		await expect(fitEntry(page)).not.toHaveAttribute('aria-checked', /.*/)
		await expect(menu(page).locator('[aria-checked="true"]')).toHaveCount(1)
	})

	test('The number is shown when it is not a level', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.87 })
		await expect(level(page)).toHaveText('87 %')
		await level(page).click()
		await expect(entries(page)).toHaveCount(5)
		await expect(menu(page).locator('[aria-checked="true"]')).toHaveCount(0)
		await expect(level(page)).toHaveText('87 %')
	})

	test('Escape closes the menu without a change', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
		await level(page).click()
		await expect(menu(page)).toBeVisible()
		await pressEscape(page)
		await expect(menu(page)).toHaveCount(0)
		expect((await readCamera(page)).zoom).toBeCloseTo(0.6, 10)
		await expect(level(page)).toBeFocused()
	})

	test('A press outside closes the menu without a change', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 0.6 })
		await level(page).click()
		await expect(menu(page)).toBeVisible()
		await click(page, { x: 400, y: 300 })
		await expect(menu(page)).toHaveCount(0)
		expect((await readCamera(page)).zoom).toBeCloseTo(0.6, 10)
	})

	test('The keyboard opens and closes the menu', async ({ page }) => {
		await minus(page).focus()
		await page.keyboard.press('Tab')
		await expect(level(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(menu(page)).toBeVisible()
		await pressEscape(page)
		await expect(menu(page)).toHaveCount(0)
		await expect(level(page)).toBeFocused()
		expect((await readCamera(page)).zoom).toBe(1)
	})

	test('The arrows move in the menu', async ({ page }) => {
		await level(page).focus()
		await page.keyboard.press('Enter')
		await expect(menu(page)).toBeVisible()
		await page.keyboard.press('ArrowDown')
		await page.keyboard.press('Enter')
		expect((await readCamera(page)).zoom).toBe(1.5)
		await expect(menu(page)).toHaveCount(0)
	})

	test('The arrows reach the fit entry', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, { x: -6000, y: -5000, zoom: 1.5 })
		await level(page).focus()
		await page.keyboard.press('Enter')
		await expect(menu(page)).toBeVisible()
		await expect(option(page, 150)).toBeFocused()
		await page.keyboard.press('ArrowDown')
		await expect(fitEntry(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(menu(page)).toHaveCount(0)
		expect(await insideArea(page, { x: 100, y: 100, width: 200, height: 200 })).toBe(true)
		expect(await insideArea(page, { x: 3000, y: 1800, width: 200, height: 200 })).toBe(true)
		await expect(level(page)).toBeFocused()
	})
})

test.describe('The controls are named and translated', () => {
	test('The controls are named in the language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		const page = await context.newPage()
		await openEditorInFrench(page)
		await expect(minus(page)).toHaveAttribute('aria-label', 'Réduire le zoom')
		await expect(plus(page)).toHaveAttribute('aria-label', 'Agrandir le zoom')
		await expect(level(page)).toHaveAttribute('aria-label', 'Niveau de zoom, 100 %')
		// The cluster is a container; the group inside it carries the name of the zoom.
		await expect(page.getByRole('group', { name: 'Zoom' })).toHaveAttribute('aria-label', 'Zoom')
		await level(page).click()
		await expect(menu(page)).toHaveAttribute('aria-label', 'Niveaux de zoom')
		await pressEscape(page)
		await chooseLanguage(page, 'en')
		await expect(minus(page)).toHaveAttribute('aria-label', 'Zoom out')
		await expect(plus(page)).toHaveAttribute('aria-label', 'Zoom in')
		await expect(level(page)).toHaveAttribute('aria-label', 'Zoom level, 100 %')
		await expect(page.getByRole('group', { name: 'Zoom' })).toHaveAttribute('aria-label', 'Zoom')
		await expect(level(page)).toHaveText('100 %')
		await level(page).click()
		await expect(menu(page)).toHaveAttribute('aria-label', 'Zoom levels')
		await context.close()
	})

	test('A tooltip names a control', async ({ page }) => {
		await minus(page).hover()
		await expect(page.getByRole('tooltip')).toHaveText('Zoom out')
	})

	test('Only the number shows a word', async ({ page }) => {
		const texts = await cluster(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()))
		expect(texts.filter((t) => t !== '')).toEqual(['100 %'])
		expect((await cluster(page).innerText()).trim()).toBe('100 %')
	})
})

test.describe('Zooming is camera state and never an undo step', () => {
	test('Undo does not change the zoom', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await plus(page).click()
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		await page.keyboard.press(`${await modifier(page)}+z`)
		expect((await readDocument(page)).shapes.find((s) => s.id === 'A')?.x).toBe(100)
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
	})

	test('No keyboard shortcut zooms', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		const document = await readDocument(page)
		const history = await readHistory(page)
		// No accelerator key held: only the accelerator with these keys zooms (change
		// `zoom-shortcuts-fit`).
		for (const pressed of ['+', '-', '0']) await page.keyboard.press(pressed)
		expect((await readCamera(page)).zoom).toBe(1)
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A zoom keeps an open text open', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 300)],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await plus(page).click()
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
		expect((await readCamera(page)).zoom).toBeCloseTo(1.1, 10)
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('A fit from the menu keeps an open text open', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 300), base('B', 3000, 1800, 200, 200)],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await level(page).click()
		await fitEntry(page).click()
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('Plan')
		expect((await readCamera(page)).zoom).toBeLessThan(0.5)
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		expect((await readHistory(page)).undo).toBe(1)
	})
})
