import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	bar,
	chooseLanguage,
	click,
	drag,
	dragRect,
	editingId,
	moveTo,
	openEditor,
	postIt,
	press,
	pressEscape,
	readCamera,
	readShape,
	release,
	screenBox,
	seed,
	selectedIds,
	toScreen,
	wheel,
} from './helpers'

/** The eight commands of the palette, in its order. */
const COMMANDS = [
	'sameWidth',
	'sameHeight',
	'alignLeft',
	'alignCenter',
	'alignRight',
	'alignTop',
	'alignMiddle',
	'alignBottom',
] as const

const NAMES_EN = [
	'Same width',
	'Same height',
	'Align left',
	'Align center',
	'Align right',
	'Align top',
	'Align middle',
	'Align bottom',
]

const NAMES_FR = [
	'Même largeur',
	'Même hauteur',
	'Aligner à gauche',
	'Aligner au centre',
	'Aligner à droite',
	'Aligner en haut',
	'Aligner au milieu',
	'Aligner en bas',
]

/** The gap between the palette and the bounding box of the selection, in screen pixels. */
const GAP = 8
/** The margin the palette keeps from the edge of the board. */
const MARGIN = 8

/**
 * Two free Crew bars, large enough to stay inside the board at 200 % zoom and far from the edges:
 * `A` at (400, 300, 120, 40) and `B` at (620, 400, 200, 40).
 */
const TWO_BARS: { shapes: Shape[] } = {
	shapes: [bar('A', undefined, 400, 300, 120, 40), bar('B', undefined, 620, 400, 200, 40)],
}

const aCenter = { x: 460, y: 320 }
const bCenter = { x: 720, y: 420 }

const palette = (page: Page) => page.getByTestId('composition-palette')

async function paletteBox(page: Page) {
	const box = await palette(page).boundingBox()
	if (!box) throw new Error('the composition palette is not shown')
	return box
}

/** The bounding box of the selection on the screen: the union of the drawn boxes of `ids`. */
async function unionBox(page: Page, ids: string[]) {
	const boxes = await Promise.all(ids.map((id) => screenBox(page, id)))
	const left = Math.min(...boxes.map((b) => b.x))
	const top = Math.min(...boxes.map((b) => b.y))
	const right = Math.max(...boxes.map((b) => b.x + b.w))
	const bottom = Math.max(...boxes.map((b) => b.y + b.h))
	return { x: left, y: top, w: right - left, h: bottom - top }
}

/** The palette is above the union of `ids`, centered on it, `GAP` screen pixels away. */
async function expectAbove(page: Page, ids: string[]): Promise<void> {
	const anchor = await unionBox(page, ids)
	const box = await paletteBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - GAP))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

/** Selects `A` then Shift-clicks `B`, so that both bars are selected and A is the reference. */
async function selectBoth(page: Page): Promise<void> {
	await click(page, aCenter)
	await click(page, bCenter, { shift: true })
	expect(await selectedIds(page)).toEqual(['A', 'B'])
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The composition palette shows for several selected shapes', () => {
	test('The palette appears for two selected shapes', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).locator('button')).toHaveCount(8)
		await expectAbove(page, ['A', 'B'])
	})

	test('The palette appears after a rectangle selection', async ({ page }) => {
		await seed(page, TWO_BARS)
		await dragRect(page, { x: 360, y: 260 }, { x: 860, y: 480 })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await expect(palette(page)).toBeVisible()
	})

	test('The eight buttons are in order and named in English', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		const buttons = palette(page).locator('button')
		await expect(buttons).toHaveCount(8)
		expect(
			await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(COMMANDS.map((c) => `compose-${c}`))
		expect(
			await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
		).toEqual(NAMES_EN)
		for (let i = 0; i < 8; i++) {
			expect(((await buttons.nth(i).innerText()) ?? '').trim()).toBe('')
		}
	})

	test('The names of the buttons follow the language', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await chooseLanguage(page, 'fr')
		const names = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(names).toEqual(NAMES_FR)
	})

	test('A button is named by its tooltip too', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await page.getByTestId('compose-sameWidth').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Same width')
	})

	test('The palette goes under the selection when there is no room above', async ({ page }) => {
		// The top edge of the board, far right of the commands of the page.
		await seed(page, {
			shapes: [bar('A', undefined, 700, 0, 120, 40), bar('B', undefined, 900, 0, 120, 40)],
		})
		await click(page, { x: 760, y: 20 })
		await click(page, { x: 960, y: 20 }, { shift: true })
		const anchor = await unionBox(page, ['A', 'B'])
		const box = await paletteBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + GAP))).toBeLessThanOrEqual(1)
	})

	test('The palette stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		if (!board) throw new Error('the board is not drawn')
		// Two bars at the right edge: the palette centred on them would leave the board.
		await seed(page, {
			shapes: [bar('A', undefined, 1000, 200, 100, 40), bar('B', undefined, 1000, 400, 100, 40)],
		})
		await click(page, { x: 1050, y: 220 })
		await click(page, { x: 1050, y: 420 }, { shift: true })
		const box = await paletteBox(page)
		expect(box.x).toBeGreaterThanOrEqual(board.x + MARGIN - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - MARGIN + 1)
		expect(box.y).toBeGreaterThanOrEqual(board.y + MARGIN - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height - MARGIN + 1)
	})

	test('The palette is not shown for one shape', async ({ page }) => {
		await seed(page, TWO_BARS)
		await click(page, aCenter)
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(palette(page)).toHaveCount(0)
	})

	test('The palette goes with the selection', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await expect(palette(page)).toBeVisible()
		await click(page, { x: 1000, y: 650 })
		expect(await selectedIds(page)).toEqual([])
		await expect(palette(page)).toHaveCount(0)
	})

	test('The palette hides while the selection is dragged and follows it after the drop', async ({
		page,
	}) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await press(page, aCenter)
		await moveTo(page, { x: aCenter.x + 60, y: aCenter.y + 40 })
		await expect(palette(page)).toHaveCount(0)
		await release(page)
		await expect(palette(page)).toBeVisible()
		await expectAbove(page, ['A', 'B'])
	})

	test('The palette hides while a text is open', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 300, 200, 120), bar('B', undefined, 700, 300, 120, 40)],
		})
		await click(page, { x: 500, y: 360 })
		await click(page, { x: 760, y: 320 }, { shift: true })
		await expect(palette(page)).toBeVisible()
		const at = await toScreen(page, { x: 500, y: 360 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('P')
		await expect(palette(page)).toHaveCount(0)
		await pressEscape(page)
		await expect.poll(() => editingId(page)).toBeNull()
		// Opening the text left the Post-it as the only selected shape (board-interaction: a click
		// makes the clicked shape the only selected one), so the palette comes back with the second
		// shape selected again.
		await click(page, { x: 760, y: 320 }, { shift: true })
		await expect(palette(page)).toBeVisible()
	})

	test('The palette follows the camera', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await wheel(page, { x: 900, y: 600 }, { x: 60, y: 40 })
		await expectAbove(page, ['A', 'B'])
	})

	test('The palette keeps its size when the camera zooms', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		const before = await paletteBox(page)
		// The zoom controls step by ten points: ten presses of the plus go from 100 % to 200 %.
		for (let i = 0; i < 10; i++) await page.getByTestId('zoom-in').click()
		expect((await readCamera(page)).zoom).toBe(2)
		const after = await paletteBox(page)
		expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1)
		expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1)
		await expectAbove(page, ['A', 'B'])
	})

	test('A press on the palette keeps the selection', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await page.getByTestId('compose-alignLeft').click()
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await expect(palette(page)).toBeVisible()
	})

	test('The palette works with the keyboard', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await page.keyboard.press('Tab')
		for (let i = 0; i < 40; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'compose-alignLeft') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('compose-alignLeft')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'B')).x).toBe(400)
	})
})
