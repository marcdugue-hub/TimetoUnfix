import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	chooseLanguage,
	click,
	dragShapeBy,
	editingId,
	fontFamilyOf,
	fontSizeOf,
	make,
	makeBase,
	moveTo,
	openEditor,
	outlineOf,
	part,
	press,
	pressEscape,
	readHistory,
	readShape,
	readShapes,
	release,
	screenBox,
	seed,
	selectedIds,
	textColorOf,
	textPoint,
	toScreen,
} from './helpers'

/** The four Base kinds, in the order of the table and of the toolbar. */
const KIND_KEYS = [
	'base',
	'baseStronglyAligned',
	'baseLooselyAligned',
	'baseFullySegregated',
] as const

/** The seven swatches, in order: no fill, white, then the five greys. */
const FILL_KEYS = ['none', 'ffffff', 'e8e8e8', 'd4d4d4', 'bfbfbf', 'a6a6a6', '8c8c8c'] as const

const TYPE_NAMES_EN = [
	'Fully Integrated Base',
	'Strongly Aligned Base',
	'Loosely Aligned Base',
	'Fully Segregated Base',
]

const FILL_NAMES_EN = [
	'No fill',
	'White',
	'Lightest grey',
	'Light grey',
	'Medium grey',
	'Dark grey',
	'Darkest grey',
]

/** A Base with a label, a kind and a fill, for a document that a test seeds. */
function shaped(
	id: string,
	x: number,
	y: number,
	w: number,
	h: number,
	opts: { kind?: string; fill?: string; text?: string } = {},
): Shape {
	return {
		id,
		kind: opts.kind ?? 'base',
		x,
		y,
		w,
		h,
		...(opts.fill !== undefined && { fill: opts.fill }),
		...(opts.text !== undefined && { text: opts.text }),
	}
}

const toolbar = (page: Page) => page.getByTestId('base-toolbar')

/** The box of the toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await toolbar(page).boundingBox()
	if (!box) throw new Error('the Base toolbar is not shown')
	return box
}

/** The test ids of the buttons of the toolbar whose `aria-pressed` is true. */
async function pressed(page: Page, prefix: 'base-kind-'): Promise<string[]> {
	return toolbar(page)
		.locator(`button[data-testid^="${prefix}"][aria-pressed="true"]`)
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** The button that shows the fill of the Base and opens its palette. */
const fillTrigger = (page: Page) => page.getByTestId('base-fill')
const fillPalette = (page: Page) => page.getByTestId('base-fill-palette')

/** Opens the fill palette of the Base toolbar. */
async function openFillPalette(page: Page): Promise<void> {
	await fillTrigger(page).click()
	await expect(fillPalette(page)).toBeVisible()
}

/** The test ids of the fill swatches shown as pressed, in the open palette. */
async function pressedFill(page: Page): Promise<string[]> {
	return fillPalette(page)
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** Selects a Base by a press on its outline, away from its handles and its members. */
async function selectBase(page: Page, id = 'A'): Promise<void> {
	await click(page, outlineOf(await readShape(page, id)))
	expect(await selectedIds(page)).toEqual([id])
}

/** True when the toolbar is above `id`, centered on it, with a 12-pixel gap. */
async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Selecting one Base shows its toolbar', () => {
	test('The toolbar appears on selection', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await expect(toolbar(page)).toBeVisible()
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual([
			...KIND_KEYS.map((k) => `base-kind-${k}`),
			'base-fill',
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'base-marker',
			'lock-button',
		])
		await expectAbove(page, 'A')
	})

	test('The toolbar appears when the Base is clicked inside', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		// Inside the ellipse, away from the outline.
		await click(page, { x: 308, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar is shown for each Base type', async ({ page }) => {
		await seed(page, {
			shapes: KIND_KEYS.map((kind, i) => shaped(`B${i}`, 100 + i * 260, 100, 200, 200, { kind })),
		})
		for (const [i, kind] of KIND_KEYS.entries()) {
			await selectBase(page, `B${i}`)
			await expect(toolbar(page), kind).toBeVisible()
			expect(await pressed(page, 'base-kind-'), kind).toEqual([`base-kind-${kind}`])
		}
	})

	test('The toolbar goes under the Base when there is no room', async ({ page }) => {
		// Far enough right of the commands of the page, which overlay the top left of the board.
		await seed(page, { shapes: [shaped('A', 700, 0, 200, 200)] })
		await selectBase(page)
		const anchor = await screenBox(page, 'A')
		const box = await toolbarBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + 12))).toBeLessThanOrEqual(1)
	})

	test('The toolbar stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		await seed(page, { shapes: [shaped('A', 1100, 100, 200, 200)] })
		await selectBase(page)
		const box = await toolbarBox(page)
		if (!board) throw new Error('the board is not drawn')
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The toolbar leaves the top handles reachable', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const anchor = await screenBox(page, 'A')
		const box = await toolbarBox(page)
		expect(anchor.y - (box.y + box.height)).toBeGreaterThanOrEqual(12 - 1)
		// Four screen pixels above the middle of the top edge: the top handle, not the toolbar.
		const at = await toScreen(page, { x: 100 + 208, y: 100 })
		await page.mouse.move(at.x, at.y - 4)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y - 40, { steps: 8 })
		await page.mouse.up()
		const a = await readShape(page, 'A')
		expect(a.h).toBeGreaterThan(400)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('The toolbar has no visible text', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		// Nine buttons, the three of the text size control (change text-size) and Lock (change
		// lock-button-placement).
		const buttons = toolbar(page).locator('button')
		await expect(buttons).toHaveCount(13)
		for (let i = 0; i < 13; i++) {
			const button = buttons.nth(i)
			const label = (await button.getAttribute('aria-label'))?.trim()
			expect(label).not.toBe('')
			expect(((await button.innerText()) ?? '').trim()).toBe('')
			await button.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label ?? '')
			await page.mouse.move(0, 0)
		}
	})

	test('A Base whose label hugs its text shows nine buttons', async ({ page }) => {
		// The box in the auto mode is not a text box: no reset button, so nine buttons, even while
		// the tight box of the label is selected.
		await seed(page, {
			shapes: [{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400, text: 'Payments' }],
		})
		await selectBase(page)
		// Nine buttons, the three of the text size control (change text-size) and Lock (change
		// lock-button-placement).
		await expect(toolbar(page).locator('button')).toHaveCount(13)
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
		await click(page, await textPoint(page, 'A'))
		await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
		await expect(toolbar(page).locator('button')).toHaveCount(13)
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
	})

	test('The toolbar is not shown for another kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 200, 200),
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		await click(page, { x: 200, y: 170 })
		expect(await selectedIds(page)).toEqual(['M'])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 200, 200),
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		await selectBase(page)
		await click(page, { x: 200, y: 170 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'M'])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown with no selection', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await click(page, { x: 700, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar hides while the Base is dragged and follows it after the drop', async ({
		page,
	}) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await press(page, outlineOf(await readShape(page, 'A')))
		await moveTo(page, { x: 300, y: 200 })
		await expect(toolbar(page)).toHaveCount(0)
		await release(page)
		await expect(toolbar(page)).toBeVisible()
		await expectAbove(page, 'A')
	})

	test('The toolbar hides while the Base is resized and follows the new top edge', async ({
		page,
	}) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await press(page, { x: 516, y: 500 })
		await moveTo(page, { x: 566, y: 550 })
		await expect(toolbar(page)).toHaveCount(0)
		await release(page)
		await expect(toolbar(page)).toBeVisible()
		await expectAbove(page, 'A')
	})

	test('The toolbar hides while the label is open', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		const at = await toScreen(page, outlineOf(await readShape(page, 'A')))
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('A')
		await expect(toolbar(page)).toHaveCount(0)
		await pressEscape(page)
		await expect.poll(() => editingId(page)).toBeNull()
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar follows the camera', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const before = await toolbarBox(page)
		await page.mouse.move(before.x + 4, before.y + 4)
		await page.mouse.wheel(120, 60)
		await expectAbove(page, 'A')
	})

	test('A press on the toolbar keeps the selection', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await openFillPalette(page)
		await page.getByTestId('base-fill-bfbfbf').click()
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'base-kind-baseFullySegregated') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('base-kind-baseFullySegregated')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'A')).kind).toBe('baseFullySegregated')
	})

	test('The toolbar holds the marker button after the text color button', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// After the text color and the text size control that follows it (change text-size), and
		// before the Lock button that ends every bar (change lock-button-placement).
		expect(ids).toHaveLength(13)
		expect(ids.at(-1)).toBe('lock-button')
		expect(ids.at(-2)).toBe('base-marker')
		expect(ids.slice(-5, -2)).toEqual(['text-size-minus', 'text-size-plus', 'text-size-auto'])
		expect(ids.at(-6)).toBe('text-color')
		expect(ids.at(-7)).toBe('text-font')
		await expect(page.getByTestId('base-marker')).toHaveAccessibleName('Reduce to marker')
	})

	test('A Base that holds a shape shows no marker button', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 416, 400),
				{ id: 'C', kind: 'crewBar', parent: 'A', x: 150, y: 180, w: 100, h: 40 },
			],
		})
		await selectBase(page)
		await expect(toolbar(page)).toBeVisible()
		// Eight buttons, the three of the text size control (change text-size) and Lock (change
		// lock-button-placement).
		await expect(toolbar(page).locator('button')).toHaveCount(12)
		await expect(page.getByTestId('base-marker')).toHaveCount(0)
	})

	test('A marker offers Enlarge in the same slot', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 64, 64)] })
		await selectBase(page)
		await expect(page.getByTestId('base-marker')).toHaveAccessibleName('Enlarge')
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('base-marker')).toHaveAccessibleName('Agrandir')
	})

	test('The marker button works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'base-marker') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('base-marker')
		await page.keyboard.press('Enter')
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
	})
})

test.describe('The type toggle changes the kind in place', () => {
	test('The type buttons are the four Base types', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const names = await toolbar(page)
			.locator('button[data-testid^="base-kind-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(names).toEqual(TYPE_NAMES_EN)
		for (const [i, label] of TYPE_NAMES_EN.entries()) {
			const button = toolbar(page).locator('button[data-testid^="base-kind-"]').nth(i)
			await button.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
			await page.mouse.move(0, 0)
		}
	})

	test('Pressing another type changes the kind in place', async ({ page }) => {
		await seed(page, {
			shapes: [shaped('A', 100, 100, 200, 200, { kind: 'baseStronglyAligned', text: 'Sales' })],
		})
		await selectBase(page)
		await page.getByTestId('base-kind-baseFullySegregated').click()
		const a = await readShape(page, 'A')
		expect(a).toMatchObject({
			id: 'A',
			kind: 'baseFullySegregated',
			x: 100,
			y: 100,
			w: 200,
			h: 200,
			text: 'Sales',
		})
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(part(page, 'A', 'body')).toHaveAttribute('stroke-dasharray', '0.1 5')
	})

	test('The current type is marked', async ({ page }) => {
		await seed(page, {
			shapes: [shaped('A', 100, 100, 200, 200, { kind: 'baseLooselyAligned' })],
		})
		await selectBase(page)
		expect(await pressed(page, 'base-kind-')).toEqual(['base-kind-baseLooselyAligned'])
	})

	test('Pressing the current type adds no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		// The Base tile creates a Strongly Aligned Base: its type is the current one.
		const id = await make(page, 'baseStronglyAligned', { x: 640, y: 360 })
		expect(await selectedIds(page)).toEqual([id])
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		await expect.poll(async () => (await readHistory(page)).undo).toBe(1)
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
		expect(await readShapes(page)).toEqual([])
	})

	test('A type change keeps the members', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 200, 200),
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'A', x: 250, y: 180, w: 20, h: 20 },
			],
		})
		await selectBase(page)
		await page.getByTestId('base-kind-baseFullySegregated').click()
		expect((await readShape(page, 'M')).parent).toBe('A')
		expect((await readShape(page, 'V')).parent).toBe('A')
		const before = await readShapes(page)
		await dragShapeBy(page, 'A', { x: 40, y: 30 }, outlineOf(await readShape(page, 'A')))
		const after = await readShapes(page)
		const members = before.filter((s) => s.id === 'A' || s.parent === 'A')
		expect(members).toHaveLength(3)
		for (const start of members) {
			const now = after.find((s) => s.id === start.id)
			expect(now?.x, start.id).toBeCloseTo(start.x + 40, 0)
			expect(now?.y, start.id).toBeCloseTo(start.y + 30, 0)
		}
	})

	test('A type change keeps the place in the paint order', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 200, 200),
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
				{ id: 'P', kind: 'postIt', x: 700, y: 100, w: 120, h: 120 },
			],
		})
		await selectBase(page)
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'M', 'P'])
	})

	test('A type change keeps the label and the fill', async ({ page }) => {
		await seed(page, {
			shapes: [shaped('A', 100, 100, 200, 200, { text: 'Platform', fill: '#bfbfbf' })],
		})
		await selectBase(page)
		await page.getByTestId('base-kind-baseFullySegregated').click()
		const a = await readShape(page, 'A')
		expect(a.text).toBe('Platform')
		expect(a.fill).toBe('#bfbfbf')
		await expect(page.getByTestId('text-A')).toHaveText('Platform')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#bfbfbf')
	})

	test('The toolbar follows the type', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await page.getByTestId('base-kind-baseFullySegregated').click()
		expect(await pressed(page, 'base-kind-')).toEqual(['base-kind-baseFullySegregated'])
		await expect(page.getByTestId('base-kind-baseFullySegregated')).toHaveAttribute(
			'aria-pressed',
			'true',
		)
		await expect(page.getByTestId('base-kind-base')).toHaveAttribute('aria-pressed', 'false')
	})
})

test.describe('The fill is chosen among seven swatches', () => {
	test('The toolbar holds one fill button', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#bfbfbf' })] })
		await selectBase(page)
		await expect(toolbar(page).locator('button[data-testid="base-fill"]')).toHaveCount(1)
		await expect(toolbar(page).locator('button[data-testid^="base-fill-"]')).toHaveCount(0)
		await expect(fillTrigger(page)).toHaveAttribute('data-fill', '#bfbfbf')
	})

	test('The Base toolbar keeps its width when the fill palette opens', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const before = await toolbarBox(page)
		await openFillPalette(page)
		expect(await toolbarBox(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A new Base has no fill', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await makeBase(page, 'base', { x: 640, y: 360 })
		expect((await readShape(page, id)).fill).toBeUndefined()
		await expect(part(page, id, 'fill')).toHaveCount(0)
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual(['base-fill-none'])
		await expect(fillTrigger(page).locator('[data-part="fill-none-bar"]')).toHaveCount(1)
	})

	test('The seven swatches are in order', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await openFillPalette(page)
		const names = await fillPalette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
		expect(names).toEqual(FILL_NAMES_EN)
		const ids = await fillPalette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(FILL_KEYS.map((f) => `base-fill-${f}`))
	})

	test('Choosing a grey sets the fill', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await openFillPalette(page)
		await page.getByTestId('base-fill-bfbfbf').click()
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#bfbfbf')
		await expect(fillPalette(page)).toHaveCount(0)
		await expect(fillTrigger(page)).toHaveAttribute('data-fill', '#bfbfbf')
	})

	test('Choosing White sets a white fill', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await openFillPalette(page)
		await page.getByTestId('base-fill-ffffff').click()
		expect((await readShape(page, 'A')).fill).toBe('#ffffff')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#ffffff')
		await expect(fillTrigger(page)).toHaveAttribute('data-fill', '#ffffff')
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual(['base-fill-ffffff'])
	})

	test('Choosing White is one undo step', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		const steps = (await readHistory(page)).undo
		await openFillPalette(page)
		await page.getByTestId('base-fill-ffffff').click()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Shift+z' : 'Control+Shift+z')
		expect((await readShape(page, 'A')).fill).toBe('#ffffff')
	})

	test('Pressing White again adds no step', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await openFillPalette(page)
		await page.getByTestId('base-fill-ffffff').click()
		const steps = (await readHistory(page)).undo
		await openFillPalette(page)
		await page.getByTestId('base-fill-ffffff').click()
		expect((await readHistory(page)).undo).toBe(steps)
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
		expect((await readShape(page, 'A')).fill).toBeUndefined()
	})

	test('The current fill is marked', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#a6a6a6' })] })
		await selectBase(page)
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual(['base-fill-a6a6a6'])
	})

	test('The no-fill swatch carries the diagonal mark', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await openFillPalette(page)
		const none = page.getByTestId('base-fill-none')
		await expect(none.locator('[data-part="fill-none-bar"]')).toHaveCount(1)
		// A filled swatch has no such bar.
		await expect(
			page.getByTestId('base-fill-bfbfbf').locator('[data-part="fill-none-bar"]'),
		).toHaveCount(0)
		await expect(fillTrigger(page).locator('[data-part="fill-none-bar"]')).toHaveCount(1)
	})

	test('Choosing the current fill adds no step', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#d4d4d4' })] })
		await selectBase(page)
		const steps = (await readHistory(page)).undo
		await openFillPalette(page)
		await page.getByTestId('base-fill-d4d4d4').click()
		expect((await readHistory(page)).undo).toBe(steps)
		await openFillPalette(page)
		await page.getByTestId('base-fill-none').click()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
		expect((await readShape(page, 'A')).fill).toBe('#d4d4d4')
	})

	test('A fill the toolbar does not offer keeps no swatch pressed', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#123456' })] })
		await selectBase(page)
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual([])
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#123456')
		await expect(fillTrigger(page)).toHaveAttribute('data-fill', '#123456')
	})

	test('No fill removes the fill', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#8c8c8c' })] })
		await selectBase(page)
		await expect(part(page, 'A', 'fill')).toHaveCount(1)
		await openFillPalette(page)
		await page.getByTestId('base-fill-none').click()
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		await expect(part(page, 'A', 'fill')).toHaveCount(0)
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual(['base-fill-none'])
		await expect(fillTrigger(page).locator('[data-part="fill-none-bar"]')).toHaveCount(1)
	})

	test('No fill removes a white fill', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 200, 200, { fill: '#ffffff' })] })
		await selectBase(page)
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#ffffff')
		await openFillPalette(page)
		await page.getByTestId('base-fill-none').click()
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		await expect(part(page, 'A', 'fill')).toHaveCount(0)
	})
})

test.describe('The Base toolbar holds the icon color sub-menu', () => {
	const palette = (page: Page) => page.getByTestId('color-palette')
	const trigger = (page: Page) => page.getByTestId('shape-icon-color')
	const swatch = (page: Page, hex: string) => page.getByTestId(`color-${hex}`)

	/** Opens the grid of disc colours of the Base toolbar. */
	async function openPalette(page: Page): Promise<void> {
		await trigger(page).click()
		await expect(palette(page)).toBeVisible()
	}

	/** The test ids of the swatches shown as pressed. */
	async function pressedSwatches(page: Page): Promise<(string | null)[]> {
		return palette(page)
			.locator('button[aria-pressed="true"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
	}

	/** The swatch test ids of the grid, in order. */
	async function swatchIds(page: Page): Promise<(string | null)[]> {
		return palette(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
	}

	test('The Base toolbar holds the icon color button', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toHaveLength(13)
		// The two text sub-menus come after the icon colour (`text-style`), then the three buttons of
		// the text size control (`text-size`), the marker button (spec `base-marker`), and the Lock
		// button last (change lock-button-placement).
		expect(ids.slice(-8)).toEqual([
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'base-marker',
			'lock-button',
		])
		expect(ids.indexOf('shape-icon-color')).toBeGreaterThan(ids.indexOf('base-fill'))
	})

	test('The button opens the same palette as the shape toolbar', async ({ page }) => {
		await seed(page, {
			shapes: [
				shaped('A', 100, 100, 200, 200),
				{ id: 'C', kind: 'crewBar', x: 600, y: 200, w: 300, h: 44 },
			],
		})
		await selectBase(page)
		await openPalette(page)
		const fromBase = await swatchIds(page)
		await pressEscape(page)
		await click(page, { x: 700, y: 220 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.getByTestId('shape-toolbar').getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		expect(await swatchIds(page)).toEqual(fromBase)
		expect(fromBase).toHaveLength(15)
	})

	test('Choosing a color colors the disc of the Base', async ({ page }) => {
		await seed(page, {
			shapes: [shaped('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned', fill: '#bfbfbf' })],
		})
		await selectBase(page)
		await openPalette(page)
		await swatch(page, '6c3faf').click()
		const a = await readShape(page, 'A')
		expect(a.iconFill).toBe('#6c3faf')
		expect(a.fill).toBe('#bfbfbf')
		expect(a.kind).toBe('baseStronglyAligned')
		await expect(page.getByTestId('shape-A')).toHaveAttribute('data-icon-fill', '#6c3faf')
		await expect(part(page, 'A', 'icon-disc')).toHaveAttribute('fill', '#6c3faf')
	})

	test('The current disc color is marked', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...shaped('A', 100, 100, 416, 400), iconFill: '#6c3faf' }],
		})
		await selectBase(page)
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-6c3faf'])
	})

	test('A Base with no disc color marks White', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await openPalette(page)
		expect(await pressedSwatches(page)).toEqual(['color-ffffff'])
	})

	test('Choosing White removes the color of the Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...shaped('A', 100, 100, 416, 400, { kind: 'baseLooselyAligned', fill: '#bfbfbf' }),
					iconFill: '#6c3faf',
				},
			],
		})
		await selectBase(page)
		await openPalette(page)
		await swatch(page, 'ffffff').click()
		const a = await readShape(page, 'A')
		expect(a.iconFill).toBeUndefined()
		expect(a.fill).toBe('#bfbfbf')
		expect(a.kind).toBe('baseLooselyAligned')
		await expect(page.getByTestId('shape-A')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('The icon color button changes no fill', async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400)] })
		await selectBase(page)
		await openPalette(page)
		await swatch(page, '6c3faf').click()
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		await openFillPalette(page)
		expect(await pressedFill(page)).toEqual(['base-fill-none'])
		await expect(page.getByTestId('base-fill-none')).toHaveAttribute('aria-pressed', 'true')
	})
})

// ------------------------------------ the font and the text colour of the label (text-style)

function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

test.describe('The Base toolbar holds the font and the text color sub-menus', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [shaped('A', 100, 100, 416, 400, { text: 'Payments' })] })
		await selectBase(page)
	})

	test('The Base toolbar holds the font and text color buttons', async ({ page }) => {
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The text size control follows the text color (spec base-toolbar, change text-size); the
		// Lock button ends the bar (change lock-button-placement).
		expect(ids.slice(-7)).toEqual([
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'base-marker',
			'lock-button',
		])
		expect(ids.at(-8)).toBe('shape-icon-color')
	})

	test('Choosing a font changes the label of the Base', async ({ page }) => {
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		expect(firstFamily(await fontFamilyOf(page, 'A'))).toBe('Caveat')
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('Choosing a text color changes the label of the Base', async ({ page }) => {
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		expect(await textColorOf(page, 'A')).toBe(rgb('6c3faf'))
	})

	test('Automatic gives the label its kind color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...shaped('A', 100, 100, 416, 400, { text: 'Payments' }), textColor: '#6c3faf' }],
		})
		await selectBase(page)
		expect(await textColorOf(page, 'A')).toBe(rgb('6c3faf'))
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-automatic').click()
		expect(await textColorOf(page, 'A')).toBe(rgb('000000'))
		expect((await readShape(page, 'A')).textColor).toBeUndefined()
	})

	test('The two buttons change no fill', async ({ page }) => {
		const before = await readShape(page, 'A')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-lora').click()
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		const after = await readShape(page, 'A')
		expect(after.fill).toBeUndefined()
		expect(after.kind).toBe(before.kind)
		expect(after.iconFill).toBe(before.iconFill)
		expect(after.id).toBe(before.id)
	})
})

test.describe('The Base toolbar holds the font and the text color sub-menus', () => {
	test('Choosing a text size changes the label of the Base', async ({ page }) => {
		await seed(page, {
			shapes: [shaped('A', 100, 100, 416, 400, { text: 'Payments', fill: '#e8f3ff' })],
		})
		await selectBase(page)
		const field = toolbar(page).getByTestId('text-size-input')
		await field.fill('24')
		await field.press('Enter')
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(24)
		const a = await readShape(page, 'A')
		expect([a.kind, a.fill, a.x, a.y, a.w, a.h, a.fontSize]).toEqual([
			'base',
			'#e8f3ff',
			100,
			100,
			416,
			400,
			24,
		])
		expect(await selectedIds(page)).toEqual(['A'])
	})
})
