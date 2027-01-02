import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Group, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	avatar,
	bar,
	base,
	chooseLanguage,
	click,
	connector,
	dragRect,
	drawLasso,
	editingId,
	markerOf,
	moveTo,
	openEditor,
	outlineOf,
	paged,
	pageShapes,
	postIt,
	press,
	pressEscape,
	readCamera,
	readHistory,
	readRoute,
	readShape,
	rect,
	redo,
	release,
	screenBox,
	seed,
	selectAllShortcut,
	selectedIds,
	switchPage,
	textBox,
	toScreen,
	turf,
	undo,
	wheel,
	words,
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

/** A group of the fixture; a nested group names its parent. */
function group(id: string, parent?: string): Group {
	return parent === undefined ? { id } : { id, parent }
}

/** The same shape, in a group. */
function inGroup(shape: Shape, id: string): Shape {
	return { ...shape, group: id }
}

/** Two bars in the group `g`, at the place of `A` and `B`. */
const TWO_GROUPED: Document = {
	shapes: [
		inGroup(bar('A', undefined, 400, 300, 120, 40), 'g'),
		inGroup(bar('B', undefined, 400, 420, 120, 40), 'g'),
	],
	groups: [group('g')],
}

/** A group of two bars and a free bar, far apart. */
const GROUP_AND_BAR: Document = {
	shapes: [
		inGroup(bar('A', undefined, 400, 300, 120, 40), 'g'),
		inGroup(bar('B', undefined, 400, 420, 120, 40), 'g'),
		bar('C', undefined, 700, 300, 120, 40),
	],
	groups: [group('g')],
}

/**
 * The group `g` holds two bars whose box is 300 wide at (400, 300), and `C` is a free bar at
 * (800, 450): the group is above and to the left of `C`.
 */
const WIDE_GROUP_AND_BAR: Document = {
	shapes: [
		inGroup(bar('A', undefined, 400, 300, 300, 40), 'g'),
		inGroup(bar('B', undefined, 400, 400, 100, 40), 'g'),
		bar('C', undefined, 800, 450, 100, 40),
	],
	groups: [group('g')],
}

/** The free bar `R` at (400, 300) is the reference; the group `g` is 80 to its right. */
const BAR_AND_GROUP: Document = {
	shapes: [
		bar('R', undefined, 400, 300, 100, 40),
		inGroup(bar('A', undefined, 480, 300, 120, 40), 'g'),
		inGroup(bar('B', undefined, 480, 400, 120, 40), 'g'),
	],
	groups: [group('g')],
}

/** The free bar `R` is above the group `g`; its box is 200 lower than the box of the group. */
const BAR_ABOVE_GROUP: Document = {
	shapes: [
		bar('R', undefined, 400, 500, 100, 40),
		inGroup(bar('A', undefined, 480, 300, 120, 40), 'g'),
		inGroup(bar('B', undefined, 480, 400, 120, 40), 'g'),
	],
	groups: [group('g')],
}

/** The group `g` holds the Base `A` and the Turf `T`; `M` is a member of `A` outside the group. */
const GROUP_WITH_BASE: Document = {
	shapes: [
		inGroup(base('A', 500, 300, 200, 200), 'g'),
		inGroup(turf('T', 500, 520, 200, 60), 'g'),
		bar('M', 'A', 550, 380, 100, 40),
		bar('R', undefined, 300, 300, 100, 40),
	],
	groups: [group('g')],
}

/** `i` (the two bars) is the inner group of `o`, which also holds the Turf `t`. */
const NESTED: Document = {
	shapes: [
		inGroup(bar('A', undefined, 400, 300, 120, 40), 'i'),
		inGroup(bar('B', undefined, 400, 420, 120, 40), 'i'),
		inGroup(turf('t', 400, 540, 300, 100), 'o'),
	],
	groups: [group('o'), group('i', 'o')],
}

/** `NESTED` and the two free bars `C` and `D`, to the right. */
const NESTED_AND_TWO_BARS: Document = {
	shapes: [
		...NESTED.shapes,
		bar('C', undefined, 800, 300, 120, 40),
		bar('D', undefined, 800, 450, 120, 40),
	],
	groups: NESTED.groups,
}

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

test.describe('The composition palette serves the selection', () => {
	test('The palette appears for two selected shapes', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await expect(palette(page)).toBeVisible()
		// The eight commands, Group, and minus, plus and Auto of the text size control: a Crew bar
		// carries text (change text-size).
		await expect(palette(page).locator('button')).toHaveCount(12)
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
		// Two Crew bars carry text: the three buttons of the size control follow Group (text-size).
		const buttons = palette(page).locator('button')
		await expect(buttons).toHaveCount(12)
		expect(
			await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual([
			...COMMANDS.map((c) => `compose-${c}`),
			'compose-group',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
		])
		expect(
			await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
		).toEqual([...NAMES_EN, 'Group', 'Decrease text size', 'Increase text size', 'Automatic size'])
		for (let i = 0; i < 12; i++) {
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
		expect(names.slice(0, 8)).toEqual(NAMES_FR)
		expect(names[8]).toBe('Grouper')
	})

	test('One selected group shows the Ungroup button only', async ({ page }) => {
		await seed(page, TWO_GROUPED)
		await click(page, aCenter)
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		const buttons = palette(page).locator('button')
		await expect(buttons).toHaveCount(1)
		expect(await buttons.first().getAttribute('data-testid')).toBe('compose-ungroup')
		expect(await buttons.first().getAttribute('aria-label')).toBe('Ungroup')
	})

	test('A descended inner group shows the Ungroup button only', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, aCenter)
		await page.waitForTimeout(500)
		await click(page, aCenter)
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
		const buttons = palette(page).locator('button')
		await expect(buttons).toHaveCount(1)
		expect(await buttons.first().getAttribute('data-testid')).toBe('compose-ungroup')
	})

	test('The palette shows Group for two units', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		const ids = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// A Crew bar carries text: the size control follows Group (change text-size).
		expect(ids).toEqual([
			...COMMANDS.map((c) => `compose-${c}`),
			'compose-group',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
		])
		await expect(palette(page).getByTestId('compose-ungroup')).toHaveCount(0)
	})

	test('The palette shows the Group state for a group selected with another unit', async ({
		page,
	}) => {
		await seed(page, GROUP_AND_BAR)
		await click(page, aCenter)
		await click(page, { x: 760, y: 320 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'C'])
		const ids = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// A Crew bar carries text: the size control follows Group (change text-size).
		expect(ids).toEqual([
			...COMMANDS.map((c) => `compose-${c}`),
			'compose-group',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
		])
		await expect(palette(page).getByTestId('compose-ungroup')).toHaveCount(0)
		await expect(palette(page).getByTestId('compose-group')).toHaveAttribute('data-state', 'group')
	})

	test('The palette shows the Group state for three units with a nested group', async ({
		page,
	}) => {
		await seed(page, NESTED_AND_TWO_BARS)
		// A click on a bar of the inner group selects the outer group; two free bars join it.
		await click(page, aCenter)
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 't'])
		await click(page, { x: 860, y: 320 }, { shift: true })
		await click(page, { x: 860, y: 470 }, { shift: true })
		const ids = await palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// A Crew bar carries text: the size control follows Group (change text-size).
		expect(ids).toEqual([
			...COMMANDS.map((c) => `compose-${c}`),
			'compose-group',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
		])
		await expect(palette(page).getByTestId('compose-ungroup')).toHaveCount(0)
	})

	test('Group and Ungroup are named in the language', async ({ page }) => {
		await seed(page, GROUP_AND_BAR)
		await click(page, aCenter)
		await click(page, { x: 760, y: 320 }, { shift: true })
		await chooseLanguage(page, 'fr')
		// A mixed selection groups: the one button reads "Grouper".
		expect(await page.getByTestId('compose-group').getAttribute('aria-label')).toBe('Grouper')
		await expect(page.getByTestId('compose-ungroup')).toHaveCount(0)
		// Exactly one group selected: the same button reads "Dégrouper". A seed replaces the
		// document, and a document that records no language follows the host locale again, so the
		// language is chosen once more on the new document.
		await seed(page, TWO_GROUPED)
		await chooseLanguage(page, 'fr')
		await click(page, aCenter)
		expect(await page.getByTestId('compose-ungroup').getAttribute('aria-label')).toBe('Dégrouper')
		await expect(page.getByTestId('compose-group')).toHaveCount(0)
	})

	test('A button is named by its tooltip too', async ({ page }) => {
		await seed(page, TWO_BARS)
		await selectBoth(page)
		await page.getByTestId('compose-sameWidth').hover()
		await expect(page.getByRole('tooltip')).toHaveText('Same width')
	})

	test('The palette goes under the selection when there is no room above', async ({ page }) => {
		// The top edge of the board, clear of the two groups of the bar that overlay it.
		await seed(page, {
			shapes: [bar('A', undefined, 400, 0, 120, 40), bar('B', undefined, 600, 0, 120, 40)],
		})
		await click(page, { x: 460, y: 20 })
		await click(page, { x: 660, y: 20 }, { shift: true })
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

/** Presses one of the eight commands of the palette. */
async function compose(page: Page, command: (typeof COMMANDS)[number]): Promise<void> {
	await page.getByTestId(`compose-${command}`).click()
}

/** The document box of a shape, as the tests compare it. */
async function boxOf(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y, w: s.w, h: s.h }
}

test.describe('The first selected shape is the reference', () => {
	test('The first clicked shape is the reference', async ({ page }) => {
		await seed(page, {
			shapes: [bar('W', undefined, 400, 300, 100, 40), bar('N', undefined, 600, 400, 200, 40)],
		})
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 700, y: 420 }, { shift: true })
		await compose(page, 'sameWidth')
		// The second bar takes the width of the first, and the first does not change.
		expect(await boxOf(page, 'N')).toEqual({ x: 600, y: 400, w: 100, h: 40 })
		expect(await boxOf(page, 'W')).toEqual({ x: 400, y: 300, w: 100, h: 40 })
	})

	test('A removed shape leaves the order of the others', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 400, 300, 100, 40),
				bar('B', undefined, 600, 400, 250, 40),
				bar('C', undefined, 800, 500, 300, 40),
			],
		})
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 725, y: 420 }, { shift: true })
		await click(page, { x: 950, y: 520 }, { shift: true })
		// Shift-clicking B again removes it: the order of A and C stays.
		await click(page, { x: 725, y: 420 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'C'])
		await compose(page, 'sameWidth')
		expect((await readShape(page, 'C')).w).toBe(100)
		expect((await readShape(page, 'A')).w).toBe(100)
		expect((await readShape(page, 'B')).w).toBe(250)
	})

	test('A group is the reference by the box of its shapes', async ({ page }) => {
		await seed(page, WIDE_GROUP_AND_BAR)
		// The group first (a click on one of its bars), then the free bar.
		await click(page, { x: 550, y: 320 })
		await click(page, { x: 850, y: 470 }, { shift: true })
		await page.getByTestId('compose-sameWidth').click()
		expect((await readShape(page, 'C')).w).toBe(300)
		expect((await readShape(page, 'A')).w).toBe(300)
		expect((await readShape(page, 'B')).w).toBe(100)
	})

	test('A rectangle reads a group from the top-left of its box', async ({ page }) => {
		await seed(page, WIDE_GROUP_AND_BAR)
		await dragRect(page, { x: 380, y: 280 }, { x: 950, y: 520 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'C'])
		await page.getByTestId('compose-alignLeft').click()
		expect((await readShape(page, 'C')).x).toBe(400)
		expect((await readShape(page, 'A')).x).toBe(400)
	})

	test('A rectangle selection reads its reference from the top-left', async ({ page }) => {
		await seed(page, {
			shapes: [bar('N', undefined, 400, 300, 100, 40), bar('W', undefined, 600, 500, 300, 40)],
		})
		await dragRect(page, { x: 360, y: 260 }, { x: 940, y: 580 })
		expect(await selectedIds(page)).toEqual(['N', 'W'])
		await compose(page, 'sameWidth')
		expect((await readShape(page, 'W')).w).toBe(100)
		expect((await readShape(page, 'N')).w).toBe(100)
	})

	test('A lasso selection reads its reference from the top-left', async ({ page }) => {
		await seed(page, {
			shapes: [bar('N', undefined, 400, 300, 100, 40), bar('W', undefined, 600, 500, 300, 40)],
		})
		await drawLasso(page, [
			{ x: 360, y: 250 },
			{ x: 950, y: 250 },
			{ x: 950, y: 590 },
			{ x: 360, y: 590 },
		])
		expect(await selectedIds(page)).toEqual(['N', 'W'])
		await compose(page, 'sameWidth')
		expect((await readShape(page, 'W')).w).toBe(100)
	})

	test('A carried member is not the reference', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 300, 200, 200, 200),
				bar('M', 'A', 350, 280, 100, 40),
				bar('F', undefined, 700, 500, 120, 40),
			],
		})
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['M'])
		// The bottom of the outline of A: the toolbar of M, wider with its text size control, covers the
		// upper left of the outline.
		await click(page, { x: 400, y: 400 }, { shift: true })
		await click(page, { x: 760, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['M', 'A', 'F'])
		await compose(page, 'sameWidth')
		// The free bar takes the width of the Base; the carried Crew keeps its own width.
		expect((await readShape(page, 'F')).w).toBe(200)
		expect((await readShape(page, 'A')).w).toBe(200)
		expect((await readShape(page, 'M')).w).toBe(100)
	})

	test('An additive selection keeps the reference of before the press', async ({ page }) => {
		await seed(page, {
			shapes: [bar('W', undefined, 400, 300, 100, 40), bar('N', undefined, 400, 450, 200, 40)],
		})
		await click(page, { x: 450, y: 320 })
		expect(await selectedIds(page)).toEqual(['W'])
		// A Shift rectangle from the background reaches only the second bar: it is appended.
		await dragRect(page, { x: 380, y: 430 }, { x: 620, y: 510 }, { hold: ['Shift'] })
		expect(await selectedIds(page)).toEqual(['W', 'N'])
		await compose(page, 'sameWidth')
		// The bar of before the press stays the reference: the wide one takes its width.
		expect((await readShape(page, 'N')).w).toBe(100)
		expect((await readShape(page, 'W')).w).toBe(100)
	})
})

test.describe('Same width and same height copy one side of the reference', () => {
	test('Same width takes the width of the reference', async ({ page }) => {
		await seed(page, {
			shapes: [bar('W', undefined, 400, 300, 100, 40), bar('N', undefined, 600, 400, 200, 40)],
		})
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 700, y: 420 }, { shift: true })
		await compose(page, 'sameWidth')
		expect(await boxOf(page, 'N')).toEqual({ x: 600, y: 400, w: 100, h: 40 })
		expect(await boxOf(page, 'W')).toEqual({ x: 400, y: 300, w: 100, h: 40 })
	})

	test('Same height takes the height of the reference', async ({ page }) => {
		await seed(page, {
			shapes: [bar('B', undefined, 400, 300, 120, 44), turf('T', 600, 400, 300, 200)],
		})
		await click(page, { x: 460, y: 320 })
		await click(page, { x: 750, y: 500 }, { shift: true })
		await compose(page, 'sameHeight')
		expect(await boxOf(page, 'T')).toEqual({ x: 600, y: 400, w: 300, h: 44 })
		expect(await boxOf(page, 'B')).toEqual({ x: 400, y: 300, w: 120, h: 44 })
	})

	test('Same width on a Turf scales its Crews', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('R', undefined, 400, 300, 100, 40),
				turf('T', 600, 400, 200, 100),
				{ id: 'C', kind: 'crewBar', parent: 'T', x: 620, y: 420, w: 120, h: 40 },
			],
		})
		await click(page, { x: 450, y: 320 })
		expect(await selectedIds(page)).toEqual(['R'])
		// A point of the Turf, away from the bar it holds.
		await click(page, { x: 780, y: 480 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'T'])
		await compose(page, 'sameWidth')
		expect(await boxOf(page, 'T')).toEqual({ x: 600, y: 400, w: 100, h: 100 })
		// The bar is half as wide at the same place in the Turf, and its height has not changed.
		expect(await boxOf(page, 'C')).toEqual({ x: 610, y: 420, w: 60, h: 40 })
	})

	test('An avatar is left as it is by same width', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('B', undefined, 400, 300, 120, 40),
				{ id: 'V', kind: 'avatar', x: 700, y: 400, w: 40, h: 40 },
			],
		})
		await click(page, { x: 460, y: 320 })
		await click(page, { x: 720, y: 420 }, { shift: true })
		await compose(page, 'sameWidth')
		expect(await boxOf(page, 'V')).toEqual({ x: 700, y: 400, w: 40, h: 40 })
		expect(await boxOf(page, 'B')).toEqual({ x: 400, y: 300, w: 120, h: 40 })
	})

	test('A shape stops at the minimum width of its kind', async ({ page }) => {
		await seed(page, {
			shapes: [bar('T', undefined, 400, 300, 20, 40), bar('W', undefined, 600, 400, 200, 40)],
		})
		await click(page, { x: 410, y: 320 })
		await click(page, { x: 700, y: 420 }, { shift: true })
		await compose(page, 'sameWidth')
		// 40 is the minimum width of a Crew, under the 20 of the reference.
		expect((await readShape(page, 'W')).w).toBe(40)
		expect((await readShape(page, 'T')).w).toBe(20)
	})

	test('A group is left as it is by same width and same height', async ({ page }) => {
		await seed(page, BAR_AND_GROUP)
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 540, y: 320 }, { shift: true })
		await page.getByTestId('compose-sameWidth').click()
		await page.getByTestId('compose-sameHeight').click()
		expect(await readShape(page, 'A')).toMatchObject({ x: 480, y: 300, w: 120, h: 40 })
		expect(await readShape(page, 'B')).toMatchObject({ x: 480, y: 400, w: 120, h: 40 })
		expect(await readShape(page, 'R')).toMatchObject({ x: 400, y: 300, w: 100, h: 40 })
	})

	test('A Post-it keeps the height its text needs', async ({ page }) => {
		await seed(page, {
			shapes: [bar('B', undefined, 400, 300, 120, 44), postIt('P', 700, 400, 200, 600, words(200))],
		})
		await click(page, { x: 460, y: 320 })
		await click(page, { x: 800, y: 700 }, { shift: true })
		await compose(page, 'sameHeight')
		const p = await readShape(page, 'P')
		// Not 44: the height the text needs at the width of the Post-it, which is below the seeded
		// 600 so that the measure really is what stopped it.
		expect(p.h).toBeGreaterThan(44)
		expect(p.h).toBeLessThan(600)
		const box = await screenBox(page, 'P')
		const text = await textBox(page, 'P')
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})
})

test.describe('The alignment commands put one edge or center on the reference', () => {
	/** The reference bar at (400, 300, 200, 100) and the other bar at (700, 500, 80, 40). */
	const ALIGN = {
		shapes: [bar('R', undefined, 400, 300, 200, 100), bar('O', undefined, 700, 500, 80, 40)],
	}
	const selectPair = async (page: Page): Promise<void> => {
		await click(page, { x: 500, y: 350 })
		await click(page, { x: 740, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'O'])
	}

	test('Align left puts the left edges on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignLeft')
		expect(await boxOf(page, 'O')).toEqual({ x: 400, y: 500, w: 80, h: 40 })
	})

	test('Align center centers every other shape on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignCenter')
		expect(await boxOf(page, 'O')).toEqual({ x: 460, y: 500, w: 80, h: 40 })
	})

	test('Align right puts the right edges on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignRight')
		expect(await boxOf(page, 'O')).toEqual({ x: 520, y: 500, w: 80, h: 40 })
	})

	test('Align top puts the top edges on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'O')).toEqual({ x: 700, y: 300, w: 80, h: 40 })
	})

	test('Align middle centers every other shape vertically on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignMiddle')
		expect(await boxOf(page, 'O')).toEqual({ x: 700, y: 330, w: 80, h: 40 })
	})

	test('Align left moves a whole group to the reference', async ({ page }) => {
		await seed(page, BAR_AND_GROUP)
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 540, y: 320 }, { shift: true })
		await page.getByTestId('compose-alignLeft').click()
		expect((await readShape(page, 'A')).x).toBe(400)
		expect((await readShape(page, 'B')).x).toBe(400)
		expect((await readShape(page, 'A')).w).toBe(120)
	})

	test('Align top moves every shape of a group by the same offset', async ({ page }) => {
		await seed(page, BAR_ABOVE_GROUP)
		await click(page, { x: 450, y: 520 })
		await click(page, { x: 540, y: 320 }, { shift: true })
		await page.getByTestId('compose-alignTop').click()
		expect((await readShape(page, 'A')).y).toBe(500)
		expect((await readShape(page, 'B')).y).toBe(600)
		expect((await readShape(page, 'R')).y).toBe(500)
	})

	test('A Base in a moving group carries its member once', async ({ page }) => {
		await seed(page, GROUP_WITH_BASE)
		await click(page, { x: 350, y: 320 })
		await click(page, { x: 600, y: 550 }, { shift: true })
		await page.getByTestId('compose-alignLeft').click()
		const a = await readShape(page, 'A')
		const t = await readShape(page, 'T')
		const m = await readShape(page, 'M')
		// The group box moves from x = 500 to x = 300: every shape moves by -200, once.
		expect(a.x).toBe(300)
		expect(t.x).toBe(300)
		expect(m.x).toBe(350)
		expect(m.y).toBe(380)
	})

	test('Align bottom puts the bottom edges on the reference', async ({ page }) => {
		await seed(page, ALIGN)
		await selectPair(page)
		await compose(page, 'alignBottom')
		expect(await boxOf(page, 'O')).toEqual({ x: 700, y: 360, w: 80, h: 40 })
	})
})

test.describe('A Base selected with a member carries that member', () => {
	/** Base A at (300, 200, 200, 200) with the Crew M inside it, and the free bar F at (700, 500). */
	const MEMBER = {
		shapes: [
			base('A', 300, 200, 200, 200),
			bar('M', 'A', 350, 280, 100, 40),
			bar('F', undefined, 700, 500, 120, 40),
		],
	}

	test('A member follows its Base when the Base is aligned', async ({ page }) => {
		await seed(page, MEMBER)
		// F is the reference (top edge 500); A takes it and carries M.
		await click(page, { x: 760, y: 520 })
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'A'])
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'A')).toEqual({ x: 300, y: 500, w: 200, h: 200 })
		expect(await boxOf(page, 'M')).toEqual({ x: 350, y: 580, w: 100, h: 40 })
		expect((await readShape(page, 'M')).parent).toBe('A')
	})

	test('A selected member of a selected Base is not aligned on its own', async ({ page }) => {
		await seed(page, MEMBER)
		await click(page, { x: 400, y: 300 })
		// The bottom of the outline of A: the toolbar of M, wider with its text size control, covers the
		// upper left of the outline.
		await click(page, { x: 400, y: 400 }, { shift: true })
		await click(page, { x: 760, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['M', 'A', 'F'])
		// The reference is A, not M: F takes the top edge of A, and M keeps its offset inside A.
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'A')).toEqual({ x: 300, y: 200, w: 200, h: 200 })
		expect(await boxOf(page, 'M')).toEqual({ x: 350, y: 280, w: 100, h: 40 })
		expect(await boxOf(page, 'F')).toEqual({ x: 700, y: 200, w: 120, h: 40 })
	})

	test('A Turf carries the Crew it contains when it is aligned', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 200, 100, 600, 500),
				{ ...turf('T', 300, 200, 200, 120), parent: 'A' },
				bar('M', 'T', 350, 250, 100, 40),
				bar('F', undefined, 700, 500, 120, 40),
			],
		})
		// F is the reference (top edge 500); the Turf takes it and carries the Crew.
		await click(page, { x: 760, y: 520 })
		await click(page, { x: 480, y: 210 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'T'])
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'T')).toEqual({ x: 300, y: 500, w: 200, h: 120 })
		expect(await boxOf(page, 'M')).toEqual({ x: 350, y: 550, w: 100, h: 40 })
		expect((await readShape(page, 'M')).parent).toBe('T')
	})

	test('A shape carried through two depths is not aligned on its own', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 200, 100, 600, 500),
				{ ...turf('T', 300, 200, 200, 120), parent: 'A' },
				bar('M', 'T', 350, 250, 100, 40),
				bar('F', undefined, 1000, 500, 120, 40),
			],
		})
		await click(page, { x: 400, y: 260 })
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		await click(page, { x: 1060, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['M', 'A', 'F'])
		// The reference is A: F takes its left edge, and M keeps its offset from the Turf.
		await compose(page, 'alignLeft')
		expect(await boxOf(page, 'A')).toEqual({ x: 200, y: 100, w: 600, h: 500 })
		expect(await boxOf(page, 'T')).toEqual({ x: 300, y: 200, w: 200, h: 120 })
		expect(await boxOf(page, 'M')).toEqual({ x: 350, y: 250, w: 100, h: 40 })
		expect(await boxOf(page, 'F')).toEqual({ x: 200, y: 500, w: 120, h: 40 })
	})

	test('A member whose Base is not selected is aligned alone', async ({ page }) => {
		await seed(page, MEMBER)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 760, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['M', 'F'])
		await compose(page, 'alignLeft')
		expect(await boxOf(page, 'F')).toEqual({ x: 350, y: 500, w: 120, h: 40 })
		expect(await boxOf(page, 'M')).toEqual({ x: 350, y: 280, w: 100, h: 40 })
		expect(await boxOf(page, 'A')).toEqual({ x: 300, y: 200, w: 200, h: 200 })
	})

	/** The free bar F (reference), a Crew bar X with an avatar V and an inner Crew bar C. */
	const CREW_WITH_INNER = {
		shapes: [
			bar('F', undefined, 800, 100, 100, 40),
			bar('X', undefined, 100, 300, 400, 200),
			avatar('V', 120, 320, { parent: 'X' }),
			bar('C', 'X', 250, 400, 100, 40),
		],
	}

	test('Aligning a Crew leaves its inner Crew in place', async ({ page }) => {
		await seed(page, CREW_WITH_INNER)
		await click(page, { x: 850, y: 120 })
		await click(page, { x: 450, y: 480 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'X'])
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'X')).toEqual({ x: 100, y: 100, w: 400, h: 200 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 120, y: 120 })
		expect(await boxOf(page, 'C')).toEqual({ x: 250, y: 400, w: 100, h: 40 })
	})

	test('A Crew and its inner Crew both selected are aligned on their own', async ({ page }) => {
		await seed(page, CREW_WITH_INNER)
		await click(page, { x: 850, y: 120 })
		await click(page, { x: 450, y: 480 }, { shift: true })
		await click(page, { x: 300, y: 420 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'X', 'C'])
		await compose(page, 'alignLeft')
		expect(await boxOf(page, 'X')).toEqual({ x: 800, y: 300, w: 400, h: 200 })
		expect(await boxOf(page, 'C')).toEqual({ x: 800, y: 400, w: 100, h: 40 })
		// X carries its avatar, not the inner Crew: the avatar followed X alone.
		expect(await readShape(page, 'V')).toMatchObject({ x: 820, y: 320 })
	})

	test('Aligning a Turf still carries its Crew and the inner Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('F', undefined, 800, 100, 100, 40),
				turf('T', 100, 300, 500, 300),
				bar('X', 'T', 150, 350, 300, 100),
				bar('C', 'X', 200, 380, 100, 40),
			],
		})
		await click(page, { x: 850, y: 120 })
		await click(page, { x: 550, y: 550 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'T'])
		await compose(page, 'alignTop')
		expect(await boxOf(page, 'T')).toEqual({ x: 100, y: 100, w: 500, h: 300 })
		expect(await boxOf(page, 'X')).toEqual({ x: 150, y: 150, w: 300, h: 100 })
		expect(await boxOf(page, 'C')).toEqual({ x: 200, y: 180, w: 100, h: 40 })
	})

	test('A Crew left in place by an alignment is detached in the same step', async ({ page }) => {
		await seed(page, CREW_WITH_INNER)
		await click(page, { x: 850, y: 120 })
		await click(page, { x: 450, y: 480 }, { shift: true })
		await compose(page, 'alignTop')
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await boxOf(page, 'X')).toEqual({ x: 100, y: 300, w: 400, h: 200 })
		expect(await readShape(page, 'C')).toMatchObject({ y: 400, parent: 'X' })
		await redo(page)
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
		expect(await boxOf(page, 'X')).toEqual({ x: 100, y: 100, w: 400, h: 200 })
	})
})

test.describe('A composition command that takes a Base under the threshold ends it as a marker of 64 by 64', () => {
	/** The reference Base R far to the right, and the empty Base A, 416 by 400, to be changed. */
	async function seedBases(page: Page, reference: { w: number; h: number }) {
		await seed(page, {
			shapes: [base('R', 700, 100, reference.w, reference.h), base('A', 100, 100, 416, 400)],
		})
		await click(page, outlineOf(await readShape(page, 'R')))
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'A'])
	}

	test('Same width with a narrow reference ends 64 by 64', async ({ page }) => {
		await seedBases(page, { w: 80, h: 400 })
		await compose(page, 'sameWidth')
		// The command gave A the 80 by 400 box at its left edge: its center is (140, 300).
		expect(await boxOf(page, 'A')).toEqual({ x: 108, y: 268, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})

	test('Same height with a short reference ends 64 by 64', async ({ page }) => {
		await seedBases(page, { w: 416, h: 70 })
		await compose(page, 'sameHeight')
		// The command gave A the 416 by 70 box at its top edge: its center is (308, 135).
		expect(await boxOf(page, 'A')).toEqual({ x: 276, y: 103, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})
})

test.describe('The selection and the composition commands work on the current page', () => {
	test('Select all takes the shapes of the page', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a1', undefined, 0, 0, 300, 44), bar('a2', undefined, 0, 100, 300, 44)],
				[
					{
						id: 'p2',
						name: 'Page 2',
						shapes: [
							bar('b1', undefined, 0, 0, 300, 44),
							bar('b2', undefined, 0, 100, 300, 44),
							bar('b3', undefined, 0, 200, 300, 44),
						],
					},
				],
			),
		)
		await switchPage(page, 'p2')
		await selectAllShortcut(page)
		expect(await selectedIds(page)).toEqual(['b1', 'b2', 'b3'])
	})

	test('A rectangle selects on its page', async ({ page }) => {
		await seed(
			page,
			paged([bar('a', undefined, 100, 100, 300, 44)], [{ id: 'p2', name: 'Page 2', shapes: [] }]),
		)
		await switchPage(page, 'p2')
		await dragRect(page, { x: 50, y: 50 }, { x: 500, y: 200 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A composition command leaves the other pages alone', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a', undefined, 0, 0, 100, 44)],
				[
					{
						id: 'p2',
						name: 'Page 2',
						shapes: [
							bar('b', undefined, 100, 100, 200, 44),
							bar('c', undefined, 100, 300, 300, 44),
						],
					},
				],
			),
		)
		await switchPage(page, 'p2')
		await click(page, { x: 200, y: 122 })
		await click(page, { x: 250, y: 322 }, { shift: true })
		await compose(page, 'sameWidth')
		expect((await readShape(page, 'c')).w).toBe(200)
		expect((await pageShapes(page, 'page-0'))[0]?.w).toBe(100)
	})

	test('The palette follows the page', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a1', undefined, 100, 100, 300, 44), bar('a2', undefined, 100, 300, 300, 44)],
				[{ id: 'p2', name: 'Page 2', shapes: [] }],
			),
		)
		await selectAllShortcut(page)
		await expect(palette(page)).toBeVisible()
		await switchPage(page, 'p2')
		await expect(palette(page)).toHaveCount(0)
		await switchPage(page, 'page-0')
		await expect(palette(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['a1', 'a2'])
	})
})

test.describe('The composition commands leave the connectors aside', () => {
	const command = (page: Page, name: string) => palette(page).getByTestId(`compose-${name}`).click()

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector is never the reference', async ({ page }) => {
		await seed(page, {
			shapes: [
				connector('k', { x: 300, y: 300 }, { x: 500, y: 300 }),
				bar('A', undefined, 100, 500, 200, 44),
				bar('B', undefined, 400, 600, 200, 44),
			],
			settings: { nonOverlap: false },
		} as Document)
		await click(page, { x: 400, y: 302 })
		await click(page, { x: 200, y: 522 }, { shift: true })
		await click(page, { x: 500, y: 622 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['k', 'A', 'B'])
		await command(page, 'alignLeft')
		expect((await readShape(page, 'B')).x).toBe(100)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readShape(page, 'A')).y).toBe(500)
		expect(await readRoute(page, 'k')).toEqual([
			{ x: 300, y: 300 },
			{ x: 500, y: 300 },
		])
	})

	test('An aligned element takes its connector along', async ({ page }) => {
		await seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
			settings: { nonOverlap: false },
		} as Document)
		const route = await readRoute(page, 'k')
		await click(page, { x: 180, y: 150 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		await command(page, 'alignTop')
		expect((await readShape(page, 'B')).y).toBe(100)
		const k = (await readShape(page, 'k')) as unknown as {
			connector: { to: { x: number; y: number } }
		}
		expect(k.connector.to).toMatchObject({ x: 400, y: 150 })
		await undo(page)
		expect((await readShape(page, 'B')).y).toBe(300)
		expect(await readRoute(page, 'k')).toEqual(route)
	})

	test('Same width does not resize a connector', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('A', undefined, 100, 500, 300, 44),
				connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }),
				bar('B', undefined, 500, 600, 200, 44),
			],
			settings: { nonOverlap: false },
		} as Document)
		const before = await readShape(page, 'k')
		await click(page, { x: 250, y: 522 })
		await click(page, { x: 400, y: 302 }, { shift: true })
		await click(page, { x: 600, y: 622 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'k', 'B'])
		await command(page, 'sameWidth')
		expect((await readShape(page, 'B')).w).toBe(300)
		expect(await readShape(page, 'k')).toEqual(before)
	})
})

/**
 * Spec `selection-composition` (change `connectors-draw`): the connection handles are drawn for one
 * selected shape alone, never beside the composition palette.
 */
test.describe('The connection handles are for one element alone', () => {
	const handles = (page: Page) => page.locator('[data-part="connection-handle"]')
	/** Rectangles A at (100, 100) and B at (400, 100), grouped as `g` when asked. */
	function twoRects(grouped: boolean): Document {
		const group = grouped ? { group: 'g' } : {}
		return {
			shapes: [
				{ ...rect('A', 100, 100), ...group },
				{ ...rect('B', 400, 100), ...group },
			],
			groups: grouped ? [{ id: 'g' }] : [],
			settings: { nonOverlap: false, guides: false },
		} as Document
	}

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Two selected elements show no connection handle', async ({ page }) => {
		await seed(page, twoRects(false))
		await click(page, { x: 180, y: 150 })
		await expect(handles(page)).toHaveCount(4)
		await click(page, { x: 480, y: 150 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await expect(palette(page)).toBeVisible()
		await expect(handles(page)).toHaveCount(0)
		// A second apart, so that the click on A is not a double click.
		await page.waitForTimeout(600)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(palette(page)).toBeHidden()
		await expect(handles(page)).toHaveCount(4)
	})

	test('A selected group shows no connection handle', async ({ page }) => {
		await seed(page, twoRects(true))
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await expect(palette(page).getByTestId('compose-ungroup')).toBeVisible()
		await expect(handles(page)).toHaveCount(0)
	})

	test('A shape reached inside a group shows its handles', async ({ page }) => {
		await seed(page, twoRects(true))
		await click(page, { x: 180, y: 150 })
		await page.waitForTimeout(600)
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(handles(page)).toHaveCount(4)
		const anchors = await handles(page).evaluateAll((n) =>
			n.map((el) => `${el.getAttribute('data-shape')}:${el.getAttribute('data-anchor')}`),
		)
		expect(anchors).toEqual(['A:top', 'A:right', 'A:bottom', 'A:left'])
	})
})

test.describe('The composition palette serves the selection', () => {
	test('The palette holds the text size control for texts', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 300, 500, 200, 200, 'Plan'),
				{ id: 'C', kind: 'crewGovernance', x: 600, y: 500, w: 303, h: 44, text: 'Ops' },
			],
		})
		await click(page, { x: 400, y: 600 })
		await click(page, { x: 750, y: 522 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'C'])
		const ids = await palette(page).evaluate((el) =>
			Array.from(el.querySelectorAll('button[data-testid], [data-testid="text-size"]'))
				.map((n) => n.getAttribute('data-testid') ?? '')
				.filter((id) => !id.startsWith('text-size-')),
		)
		expect(ids.slice(8)).toEqual(['compose-group', 'text-size'])
		expect(ids).toHaveLength(10)
	})

	test('The palette holds no text size control for one group', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...postIt('P', 100, 500, 200, 200, 'One'), group: 'g' },
				{ ...postIt('Q', 400, 500, 200, 200, 'Two'), group: 'g' },
				{ ...postIt('R', 700, 500, 200, 200, 'Three'), group: 'g' },
			],
			groups: [{ id: 'g' }],
		})
		await click(page, { x: 200, y: 600 })
		await expect(palette(page)).toBeVisible()
		await expect(palette(page).getByTestId('compose-ungroup')).toBeVisible()
		await expect(palette(page).getByTestId('text-size')).toHaveCount(0)
	})
})
