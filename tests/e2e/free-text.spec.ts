import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	base,
	brokenWords,
	click,
	drag,
	dragShapeBy,
	drawnOrder,
	editingId,
	editorSelection,
	editorText,
	fontFamilyOf,
	fontSizeOf,
	freeText,
	letterBox,
	lineStarts,
	modifier,
	moveTo,
	openEditor,
	outlineOf,
	part,
	pasteData,
	postIt,
	press,
	pressEscape,
	pressedTools,
	readDocument,
	readShape,
	readShapes,
	redo,
	release,
	rotateTo,
	screenBox,
	seed,
	selectedIds,
	textBox,
	textColorOf,
	toScreen,
	turf,
	turnedBounds,
	undo,
	wheel,
	words,
} from './helpers'

/** One line of the auto mode: the font size of 16 with a line height of 1.3. */
const ONE_LINE = 20.8
/** A sentence of ten words that fits on one line in a free text 200 wide at font 16. */
const SENTENCE = 'a b c d e f g h i j'

const shapeOf = (page: Page, id = 'T') => readShape(page, id)
const font = (page: Page, id = 'T') => fontSizeOf(page, id)
const isFitted = async (page: Page, id = 'T') => (await readShape(page, id)).textFit === true
const textOf = async (page: Page, id = 'T') => (await readShape(page, id)).text

/** The document point of the middle of the box of a shape. */
async function center(page: Page, id = 'T') {
	const s = await readShape(page, id)
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

/** Selects the free text T by a press in the middle of its box. */
async function selectT(page: Page): Promise<void> {
	await click(page, await center(page))
	expect(await selectedIds(page)).toEqual(['T'])
}

/** Selects the free text T and opens it with Enter; the caret is at the end of its text. */
async function openT(page: Page): Promise<void> {
	await selectT(page)
	await page.keyboard.press('Enter')
	expect(await editingId(page)).toBe('T')
}

/** Leaves the edit mode and returns the text of T as the document holds it. */
async function leaveT(page: Page): Promise<string | undefined> {
	await page.keyboard.press('Escape')
	expect(await editingId(page)).toBeNull()
	return textOf(page)
}

/** The accelerator shortcut of the platform (Cmd on macOS, Ctrl elsewhere). */
async function accel(page: Page, keys: string): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+${keys}`)
}

/** Selects the `n` characters before the caret and waits until the editor knows it. */
async function selectBack(page: Page, n: number): Promise<void> {
	for (let i = 0; i < n; i++) await page.keyboard.press('Shift+ArrowLeft')
	await expect.poll(async () => (await editorSelection(page))?.text.length).toBe(n)
}

/** Replaces the whole text of the open free text with `text`. */
async function retype(page: Page, text: string): Promise<void> {
	await accel(page, 'a')
	await page.keyboard.insertText(text)
}

/** A height of the document that a browser layout may round: within a tenth of a unit. */
function expectHeight(actual: number | undefined, expected: number): void {
	expect(actual).toBeDefined()
	expect(Math.abs((actual ?? 0) - expected)).toBeLessThan(0.2)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A free text is a contained shape with no fill and no outline', () => {
	test('A free text moves alone over a Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				bar('m1', 'A', 150, 180, 100, 40),
				freeText('T', 150, 300, { text: 'Plan' }),
			],
		})
		await drag(page, { x: 250, y: 310 }, { x: 250, y: 410 })
		expect(await shapeOf(page)).toMatchObject({ x: 150, y: 400 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180 })
	})

	test('A free text is hit on its whole box', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		// The word is about 35 units wide: the point is on the empty part of the box.
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('A free text created inside a Base is contained by it', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 400, 400)] })
		await armTool(page, 'text')
		await click(page, { x: 300, y: 300 })
		await pressEscape(page)
		const created = (await readShapes(page)).find((s) => s.kind === 'text')
		expect(created?.parent).toBe('A')
		await dragShapeBy(page, 'A', { x: 100, y: 0 }, outlineOf(await readShape(page, 'A')))
		expect(await readShape(page, 'A')).toMatchObject({ x: 200, y: 100 })
		expect((await readShape(page, created?.id ?? '')).x).toBeCloseTo((created?.x ?? 0) + 100, 0)
	})

	test('A free text dropped on a Crew follows the Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 500, 400),
				bar('C', 'A', 150, 200, 300, 44),
				freeText('T', 150, 300, { text: 'Plan' }),
			],
			settings: { nonOverlap: false },
		})
		// The center of the text comes to lie on the Crew bar.
		await drag(page, { x: 250, y: 310 }, { x: 300, y: 222 })
		expect((await readShape(page, 'T')).parent).toBe('C')
		await click(page, { x: 900, y: 620 })
		await drag(page, { x: 200, y: 222 }, { x: 300, y: 222 })
		expect((await readShape(page, 'T')).x).toBeCloseTo(300, 0)
	})

	test('A free text stays in front of a Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await armTool(page, 'text')
		await click(page, { x: 200, y: 200 })
		await pressEscape(page)
		const created = (await readShapes(page)).find((s) => s.kind === 'text')
		expect(created).toBeDefined()
		expect(await drawnOrder(page)).toEqual(['P', created?.id])
		await click(page, { x: 280, y: 200 })
		expect(await selectedIds(page)).toEqual([created?.id])
	})

	test('A free text can be sent behind a Post-it', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100), freeText('T', 150, 150, { text: 'Plan' })],
		})
		await click(page, { x: 330, y: 160 })
		expect(await selectedIds(page)).toEqual(['T'])
		await page.keyboard.press('Alt+BracketLeft')
		expect(await drawnOrder(page)).toEqual(['T', 'P'])
		await click(page, { x: 200, y: 160 })
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A free text has neither fill nor outline', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await expect(page.getByTestId('text-T')).toHaveText('Plan')
		await expect(part(page, 'T', 'body')).toHaveCount(0)
		await expect(part(page, 'T', 'fill')).toHaveCount(0)
		await expect(page.getByTestId('shape-T').locator('rect, ellipse')).toHaveCount(0)
	})

	test('Delete removes a selected free text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectT(page)
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		await expect(page.getByTestId('shape-T')).toHaveCount(0)
	})
})

test.describe('A created free text opens for editing', () => {
	test('A created free text is open for editing', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		const created = (await readShapes(page))[0]
		expect(created).toMatchObject({
			kind: 'text',
			x: 300,
			y: 300 - ONE_LINE / 2,
			w: 200,
			h: ONE_LINE,
		})
		expect(await selectedIds(page)).toEqual([created?.id])
		expect(await pressedTools(page)).toEqual([])
		expect(await editingId(page)).toBe(created?.id)
		await expect(page.getByTestId('text-editor-input')).toBeFocused()
	})

	test('Typing right after creation loses no character', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.type('Bonjour')
		await page.keyboard.press('Escape')
		expect((await readShapes(page))[0]?.text).toBe('Bonjour')
	})

	test('An empty free text is kept', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.press('Escape')
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]?.text).toBeUndefined()
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await editingId(page)).toBeNull()
		expectHeight(shapes[0]?.h, ONE_LINE)
	})

	test('A new free text is left aligned and dark grey', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		const id = (await readShapes(page))[0]?.id ?? ''
		expect((await readShapes(page))[0]?.text).toBe('Plan')
		const box = await screenBox(page, id)
		const letters = await page.evaluate((shapeId) => {
			const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
			if (!root) return null
			const range = document.createRange()
			range.selectNodeContents(root)
			const r = range.getBoundingClientRect()
			return { x: r.left, color: getComputedStyle(root).color }
		}, id)
		expect(letters?.x ?? Number.NaN).toBeGreaterThanOrEqual(box.x - 1)
		expect(letters?.x ?? Number.NaN).toBeLessThanOrEqual(box.x + 4)
		expect(letters?.color).toBe('rgb(31, 31, 31)')
	})
})

test.describe('In the auto mode the text wraps and the height follows it', () => {
	test('The auto font size is 16', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		expect(await font(page)).toBe(16)
		await selectT(page)
		await drag(page, { x: 300, y: 110 }, { x: 200, y: 110 })
		expect((await shapeOf(page)).w).toBe(100)
		expect(await font(page)).toBe(16)
	})

	test('The height follows the wrapped text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await openT(page)
		await page.keyboard.type('un')
		await page.keyboard.press('Enter')
		await page.keyboard.type('deux')
		await page.keyboard.press('Enter')
		await page.keyboard.type('trois')
		await leaveT(page)
		const shape = await shapeOf(page)
		expect(shape.text).toBe('un\ndeux\ntrois')
		expectHeight(shape.h, 3 * ONE_LINE)
		const box = await screenBox(page, 'T')
		const drawn = await textBox(page, 'T')
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('Erasing text gives the one-line height back', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 100, 100, { h: 3 * ONE_LINE, text: 'un\ndeux\ntrois' })],
		})
		await openT(page)
		await retype(page, 'Plan')
		expect(await leaveT(page)).toBe('Plan')
		expectHeight((await shapeOf(page)).h, ONE_LINE)
	})

	test('An empty free text is one line high', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await openT(page)
		await accel(page, 'a')
		await page.keyboard.press('Backspace')
		expect(await leaveT(page)).toBeUndefined()
		expectHeight((await shapeOf(page)).h, ONE_LINE)
	})

	test('A narrower box wraps the words and grows', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: SENTENCE })] })
		expectHeight((await shapeOf(page)).h, ONE_LINE)
		await selectT(page)
		await drag(page, { x: 300, y: 110 }, { x: 200, y: 110 })
		expect((await shapeOf(page)).w).toBe(100)
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
		expect(await brokenWords(page, '[data-testid="text-T"]')).toEqual([])
		expect((await lineStarts(page, '[data-testid="text-T"]')).length).toBeGreaterThan(1)
	})

	test('A long word breaks at the edge', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await openT(page)
		await page.keyboard.insertText('a'.repeat(80))
		await leaveT(page)
		const box = await screenBox(page, 'T')
		const drawn = await textBox(page, 'T')
		if (!drawn) throw new Error('no text drawn')
		expect(drawn.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(drawn.x + drawn.w).toBeLessThanOrEqual(box.x + box.w + 1)
		expect(drawn.y + drawn.h).toBeLessThanOrEqual(box.y + box.h + 1)
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
	})

	test('A heading is larger than the text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await openT(page)
		await page.keyboard.type('# Titre')
		expect(await leaveT(page)).toBe('# Titre')
		const heading = page.getByTestId('text-T').locator('h1')
		await expect(heading).toHaveText('Titre')
		const size = await heading.evaluate((n) => Number.parseFloat(getComputedStyle(n).fontSize))
		expect(size).toBeGreaterThan(16)
		const box = await screenBox(page, 'T')
		const drawn = await textBox(page, 'T')
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})
})

test.describe('The width handles change the width only', () => {
	test('The right handle narrows an auto free text and the box gets taller', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: SENTENCE })] })
		await selectT(page)
		await drag(page, { x: 300, y: 110 }, { x: 200, y: 110 })
		const shape = await shapeOf(page)
		expect(shape).toMatchObject({ x: 100, w: 100 })
		expect(shape.h).toBeGreaterThan(ONE_LINE)
		expect(await font(page)).toBe(16)
	})

	test('The left handle keeps the right edge', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectT(page)
		await drag(page, { x: 100, y: 110 }, { x: 60, y: 110 })
		expect(await shapeOf(page)).toMatchObject({ x: 60, w: 240 })
		expect(await font(page)).toBe(16)
	})

	test('A width handle keeps a fitted free text fitted', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		// The bottom handle: the box is 120.8 high and fitted.
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		const fitted = await shapeOf(page)
		const before = await font(page)
		expect(await isFitted(page)).toBe(true)
		// The right handle, 60 to the left: still fitted at the height the drag gave.
		await drag(page, { x: 300, y: 160 }, { x: 240, y: 160 })
		const narrowed = await shapeOf(page)
		expect(await isFitted(page)).toBe(true)
		expectHeight(narrowed.h, fitted.h)
		expect(await font(page)).toBeLessThanOrEqual(before ?? 0)
	})

	test('The width stops at 40', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectT(page)
		await drag(page, { x: 300, y: 110 }, { x: -300, y: 110 })
		expect(await shapeOf(page)).toMatchObject({ x: 100, w: 40 })
	})
})

test.describe('Dragging a height handle enters the fit mode', () => {
	test('The bottom handle enters the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		const shape = await shapeOf(page)
		expect(shape.w).toBe(200)
		expectHeight(shape.h, 120.8)
		expect(await isFitted(page)).toBe(true)
		expect(await font(page)).toBeGreaterThan(16)
	})

	test('The top handle enters the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 100 }, { x: 200, y: 40 })
		const shape = await shapeOf(page)
		expectHeight(shape.y + shape.h, 120.8)
		expectHeight(shape.h, ONE_LINE + 60)
		expect(await isFitted(page)).toBe(true)
		expect(await font(page)).toBeGreaterThan(16)
	})

	test('A corner enters the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await selectT(page)
		await drag(page, { x: 300, y: 120.8 }, { x: 350, y: 160 })
		const shape = await shapeOf(page)
		expect(shape.w).toBe(250)
		expectHeight(shape.h, 60)
		expect(await isFitted(page)).toBe(true)
	})

	test('A larger fitted box gives a larger font', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 160.8 })
		const first = await font(page)
		await drag(page, { x: 200, y: 160 }, { x: 200, y: 220 })
		const second = await font(page)
		expect(first).not.toBeNull()
		expect(second).not.toBeNull()
		expect(second).toBeGreaterThan(first ?? 0)
		for (const size of [first ?? 0, second ?? 0]) {
			expect(Number.isInteger(size)).toBe(true)
			expect(size).toBeGreaterThanOrEqual(8)
			expect(size).toBeLessThanOrEqual(72)
		}
	})

	test('A fitted box grows when even 8 does not fit', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { h: 600, text: words(120) })] })
		await click(page, { x: 200, y: 400 })
		expect(await selectedIds(page)).toEqual(['T'])
		// The bottom handle, dragged up so that the box would be 50 high.
		await drag(page, { x: 200, y: 700 }, { x: 200, y: 150 })
		const shape = await shapeOf(page)
		expect(shape.y).toBe(100)
		expect(shape.h).toBeGreaterThan(50)
		expect(await font(page)).toBe(8)
		const box = await screenBox(page, 'T')
		const drawn = await textBox(page, 'T')
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('Erasing does not shrink a fitted box', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { h: 600, text: words(120) })] })
		await click(page, { x: 200, y: 400 })
		await drag(page, { x: 200, y: 700 }, { x: 200, y: 650 })
		const grown = (await shapeOf(page)).h
		await openT(page)
		await retype(page, 'court')
		await leaveT(page)
		expectHeight((await shapeOf(page)).h, grown)
	})

	test('Typing in a fitted free text fits the font again', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 700 })
		expect(await font(page)).toBe(72)
		await openT(page)
		await page.keyboard.insertText(` ${words(50)}`)
		await leaveT(page)
		expect(await font(page)).toBeLessThan(72)
		const box = await screenBox(page, 'T')
		const drawn = await textBox(page, 'T')
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('There is no way back to the auto mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		const fitted = await shapeOf(page)
		await drag(page, { x: 300, y: 160 }, { x: 240, y: 160 })
		await openT(page)
		await page.keyboard.insertText(' plan')
		await leaveT(page)
		expect(await isFitted(page)).toBe(true)
		expectHeight((await shapeOf(page)).h, fitted.h)
	})

	test('Escape cancels a height drag and its mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await selectT(page)
		await press(page, { x: 200, y: 120.8 })
		await moveTo(page, { x: 200, y: 220.8 })
		expect(await isFitted(page)).toBe(true)
		await pressEscape(page)
		await release(page)
		expect(await shapeOf(page)).toMatchObject({ x: 100, y: 100, w: 200 })
		expectHeight((await shapeOf(page)).h, ONE_LINE)
		expect(await isFitted(page)).toBe(false)
		expect(await font(page)).toBe(16)
		await openT(page)
		await page.keyboard.insertText(words(60))
		await leaveT(page)
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
		await openT(page)
		await retype(page, 'Plan')
		await leaveT(page)
		expectHeight((await shapeOf(page)).h, ONE_LINE)
	})

	test('The fitted font size is not stored', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		const shape = await shapeOf(page)
		expect(shape.textFit).toBe(true)
		expect(shape).toMatchObject({ text: 'mot', x: 100, y: 100, w: 200 })
		expect(Object.keys(shape).filter((k) => /font/i.test(k))).toEqual([])
		expect(JSON.stringify(await readDocument(page))).not.toMatch(/font/i)
	})
})

test.describe('The free text is drawn and edited with the formatting of a post-it', () => {
	test('Formatting is kept after leaving the edit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await openT(page)
		await page.keyboard.type('word')
		await selectBack(page, 4)
		await accel(page, 'b')
		expect(await leaveT(page)).toBe('**word**')
		await expect(page.getByTestId('text-T').locator('strong')).toHaveText('word')
	})

	test('A press on the text selects the free text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: '**Titre** du plan' })] })
		const strong = await page.getByTestId('text-T').locator('strong').boundingBox()
		if (!strong) throw new Error('no text drawn')
		await page.mouse.click(strong.x + strong.width / 2, strong.y + strong.height / 2)
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await editingId(page)).toBeNull()
	})

	test('A double click opens a free text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Alpha' })] })
		const at = await toScreen(page, { x: 200, y: 110 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('T')
		await page.keyboard.type('Beta')
		expect(await leaveT(page)).toBe('AlphaBeta')
	})

	test('The formatting toolbar follows a free text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 500, 300, { text: 'Alpha' })] })
		await openT(page)
		const toolbar = page.getByTestId('text-toolbar')
		await expect(toolbar).toBeVisible()
		const bar = await toolbar.boundingBox()
		const box = await screenBox(page, 'T')
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(box.y + 1)
		expect((bar?.x ?? 0) + (bar?.width ?? 0) / 2).toBeCloseTo(box.x + box.w / 2, 0)
		const before = await toolbar.boundingBox()
		await wheel(page, { x: 600, y: 400 }, { x: 40 })
		await expect(toolbar).toBeVisible()
		const after = await toolbar.boundingBox()
		expect((before?.x ?? 0) - (after?.x ?? 0)).toBeCloseTo(40, 0)
	})

	test('A link is created in a free text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'unFIX' })] })
		await openT(page)
		await selectBack(page, 5)
		await page.getByTestId('toolbar-link').click()
		const input = page.getByTestId('toolbar-link-input')
		await input.fill('https://unfix.com')
		await input.press('Enter')
		expect(await leaveT(page)).toBe('[unFIX](https://unfix.com)')
	})
})

test.describe('One gesture of a free text is one undo step', () => {
	test('Undo of a free text gives back the empty box, then removes it', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		const id = (await readShapes(page))[0]?.id ?? ''
		await undo(page)
		const emptied = await readShape(page, id)
		expect(emptied.text).toBeUndefined()
		expectHeight(emptied.h, ONE_LINE)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('Undo of a wrapped text gives back the one-line height', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await openT(page)
		await page.keyboard.insertText(words(30))
		await leaveT(page)
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
		await undo(page)
		const back = await shapeOf(page)
		expect(back.text).toBeUndefined()
		expectHeight(back.h, ONE_LINE)
	})

	test('Undo of a width resize gives back the width and the height', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: SENTENCE })] })
		await selectT(page)
		await drag(page, { x: 300, y: 110 }, { x: 200, y: 110 })
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
		await undo(page)
		expect(await shapeOf(page)).toMatchObject({ x: 100, w: 200 })
		expectHeight((await shapeOf(page)).h, ONE_LINE)
	})

	test('Undo of a height drag gives back the auto mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		expect(await isFitted(page)).toBe(true)
		await undo(page)
		const back = await shapeOf(page)
		expect(back.w).toBe(200)
		expectHeight(back.h, ONE_LINE)
		expect(back.textFit).toBeUndefined()
		expect(await font(page)).toBe(16)
		await openT(page)
		await page.keyboard.insertText(words(60))
		await leaveT(page)
		expect((await shapeOf(page)).h).toBeGreaterThan(ONE_LINE)
	})

	test('Redo gives back the fitted box', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectT(page)
		await drag(page, { x: 200, y: 120.8 }, { x: 200, y: 220.8 })
		const fitted = await shapeOf(page)
		const size = await font(page)
		await undo(page)
		await redo(page)
		const redone = await shapeOf(page)
		expect(redone.textFit).toBe(true)
		expectHeight(redone.h, fitted.h)
		expect(await font(page)).toBe(size)
	})
})

// ------------------------------------------- the text toolbar of the selected free text

const textToolbar = (page: Page) => page.getByTestId('post-it-toolbar')

async function toolbarBox(page: Page) {
	const box = await textToolbar(page).boundingBox()
	if (!box) throw new Error('the text toolbar is not shown')
	return box
}

async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

/** Selects a free text with one press and opens it for editing with a double click. */
async function openFreeText(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	const at = await toScreen(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	await page.mouse.dblclick(at.x, at.y)
	await expect(page.getByTestId('text-editor-input')).toBeVisible()
}

test.describe('Selecting one free text shows its text toolbar', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
	})

	test('The free text toolbar appears on selection', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await expect(textToolbar(page)).toBeVisible()
		const ids = await textToolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// Font and text color, then minus, plus and Auto of the text size control, then Lock (change
		// lock-button-placement).
		expect(ids).toEqual([
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'lock-button',
		])
		expect(await selectedIds(page)).toEqual(['T'])
		await expectAbove(page, 'T')
	})

	test('The free text toolbar keeps its size when a palette opens', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		const before = await toolbarBox(page)
		await page.getByTestId('text-color').click()
		await expect(page.getByTestId('color-palette')).toBeVisible()
		expect(await toolbarBox(page)).toEqual(before)
		const palette = await page.getByTestId('color-palette').boundingBox()
		if (!palette) throw new Error('the text color palette is not drawn')
		expect(Math.abs(palette.y + palette.height - (before.y - 8))).toBeLessThanOrEqual(1)
	})

	test('The free text toolbar hides while the text is open', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await expect(textToolbar(page)).toBeVisible()
		await openFreeText(page, 'T')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(textToolbar(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(textToolbar(page)).toBeVisible()
	})

	test('The free text toolbar hides while the free text is dragged', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await expect(textToolbar(page)).toBeVisible()
		await press(page, { x: 400, y: 310 })
		await moveTo(page, { x: 500, y: 340 })
		await expect(textToolbar(page)).toHaveCount(0)
		await release(page)
		await expect(textToolbar(page)).toBeVisible()
		await expectAbove(page, 'T')
	})

	test('The free text toolbar is not shown for another kind', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 452, 44)] })
		await click(page, { x: 300, y: 120 })
		await expect(textToolbar(page)).toHaveCount(0)
	})

	test('The toolbar of a turned free text stays above its turned box', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await rotateTo(page, 'T', 30)
		const bounds = await turnedBounds(page, 'T')
		const top = await toScreen(page, { x: bounds.x, y: bounds.y })
		const box = await toolbarBox(page)
		expect(Math.abs(box.y + box.height - (top.y - 12))).toBeLessThanOrEqual(1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y).toBeGreaterThanOrEqual((board?.y ?? 0) - 1)
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('The free text toolbar follows the camera', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await expectAbove(page, 'T')
		await wheel(page, { x: 700, y: 310 }, { x: -80, y: -30 })
		await expectAbove(page, 'T')
	})

	test('A press on the free text toolbar keeps the selection', async ({ page }) => {
		await click(page, { x: 400, y: 310 })
		await page.getByTestId('text-font').click()
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(page.getByTestId('font-palette')).toBeVisible()
		await expect(textToolbar(page)).toBeVisible()
	})
})

test.describe('The free text follows its font and its text color', () => {
	test('A free text is drawn in its font', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-lora').click()
		expect(firstFamily(await fontFamilyOf(page, 'T'))).toBe('Lora')
	})

	test('A fitted free text is fitted again when its font changes', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 200, 200, { w: 200, h: 120, text: words(20), fit: true })],
		})
		await click(page, { x: 300, y: 260 })
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		const size = await fontSizeOf(page, 'T')
		expect(size).toBeGreaterThanOrEqual(8)
		const box = await screenBox(page, 'T')
		const letters = await textBox(page, 'T')
		expect(box && letters).toBeTruthy()
		if (!box || !letters) return
		expect(letters.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(box.x + box.w + 1)
		expect(letters.y + letters.h).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('A chosen color replaces the dark grey', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		expect(await textColorOf(page, 'T')).toBe(rgb('6c3faf'))
	})

	test('Automatic gives the dark grey back', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...freeText('T', 300, 300, { text: 'Plan' }), textColor: '#6c3faf' }],
		})
		expect(await textColorOf(page, 'T')).toBe(rgb('6c3faf'))
		await click(page, { x: 400, y: 310 })
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-automatic').click()
		expect(await textColorOf(page, 'T')).toBe(rgb('1f1f1f'))
	})
})

test.describe('A free text can be created by pasting a text', () => {
	const AT = { x: 600, y: 300 }

	/** Pastes a text with the pointer over a document point; gives the free Text it made. */
	async function pasteAt(page: Page, text: string, at = AT) {
		const screen = await toScreen(page, at)
		await page.mouse.move(screen.x, screen.y)
		const before = new Set((await readShapes(page)).map((s) => s.id))
		await pasteData(page, { text })
		const added = (await readShapes(page)).filter((s) => !before.has(s.id))
		expect(added).toHaveLength(1)
		return added[0] as Shape
	}

	test('A pasted free Text is 200 wide and as high as its text', async ({ page }) => {
		const pasted = await pasteAt(page, 'Un\nDeux\nTrois')
		expect(pasted.w).toBe(200)
		expectHeight(pasted.h, 3 * ONE_LINE)
		const box = await screenBox(page, pasted.id)
		const drawn = await textBox(page, pasted.id)
		expect(drawn?.y ?? 0).toBeGreaterThanOrEqual(box.y - 1)
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('A pasted long paragraph wraps at 200', async ({ page }) => {
		const pasted = await pasteAt(page, words(40))
		expect(pasted.w).toBe(200)
		const selector = `[data-testid="text-${pasted.id}"]`
		expect(await brokenWords(page, selector)).toEqual([])
		expect((await lineStarts(page, selector)).length).toBeGreaterThan(2)
		expect(pasted.h).toBeGreaterThan(2 * ONE_LINE)
		const box = await screenBox(page, pasted.id)
		const drawn = await textBox(page, pasted.id)
		expect((drawn?.y ?? 0) + (drawn?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
	})

	test('A pasted text is left aligned and dark grey', async ({ page }) => {
		const pasted = await pasteAt(page, 'Plan')
		const box = await screenBox(page, pasted.id)
		const letters = await letterBox(page, pasted.id)
		expect(Math.abs((letters?.x ?? 0) - box.x)).toBeLessThan(2)
		expect(await textColorOf(page, pasted.id)).toBe(rgb('1f1f1f'))
		expect(pasted.fill).toBeUndefined()
		expect(pasted.textColor).toBeUndefined()
		expect(pasted.font).toBeUndefined()
		expect(await fontSizeOf(page, pasted.id)).toBe(16)
	})

	test('A pasted formatted text is drawn with its formatting', async ({ page }) => {
		const pasted = await pasteAt(page, '# Plan\n- **Un**\n- [Deux](https://unfix.com)')
		const text = page.getByTestId(`text-${pasted.id}`)
		// "Plan" is a bold plain line, then two bullets: "Un" in bold and "Deux" as a link.
		await expect(text.locator('h1, h2, h3')).toHaveCount(0)
		await expect(text.locator(':scope p:not(li p) strong')).toHaveText('Plan')
		await expect(text.locator('li')).toHaveCount(2)
		await expect(text.locator('li strong')).toHaveText('Un')
		const link = text.locator('li a')
		await expect(link).toHaveText('Deux')
		const color = await link.evaluate((a) => getComputedStyle(a).color)
		const [r, g, b] = (color.match(/\d+/g) ?? []).map(Number)
		expect(color).not.toBe(rgb('1f1f1f'))
		expect(b ?? 0).toBeGreaterThan(r ?? 0)
		expect(b ?? 0).toBeGreaterThan(g ?? 0)
		// Every line inside the box, and a height that holds the three lines with no empty band.
		const box = await screenBox(page, pasted.id)
		const drawnBox = await textBox(page, pasted.id)
		expect(drawnBox?.y ?? 0).toBeGreaterThanOrEqual(box.y - 1)
		expect((drawnBox?.y ?? 0) + (drawnBox?.h ?? 0)).toBeLessThanOrEqual(box.y + box.h + 1)
		expect(pasted.h).toBeGreaterThanOrEqual(3 * ONE_LINE - 0.2)
		expect(Math.abs(box.h - (drawnBox?.h ?? 0))).toBeLessThan(ONE_LINE)
	})

	test('A pasted free Text is not open for editing', async ({ page }) => {
		const pasted = await pasteAt(page, 'Plan')
		expect(await selectedIds(page)).toEqual([pasted.id])
		expect(await editingId(page)).toBeNull()
		expect(
			await page.evaluate(
				() => document.activeElement?.closest('[contenteditable="true"]') ?? null,
			),
		).toBeNull()
	})

	test('A pasted free Text opens for editing on a double click', async ({ page }) => {
		const pasted = await pasteAt(page, 'Plan')
		const at = await toScreen(page, { x: pasted.x + pasted.w / 2, y: pasted.y + pasted.h / 2 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe(pasted.id)
		expect(await editorText(page)).toBe('Plan')
	})

	test('A pasted free Text is in front of the other kinds', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 500, 200)], settings: { nonOverlap: true } })
		const pasted = await pasteAt(page, 'Plan', { x: 600, y: 300 })
		const order = await drawnOrder(page)
		expect(order.indexOf(pasted.id)).toBeGreaterThan(order.indexOf('P'))
		await page.mouse.move(0, 0)
		await click(page, { x: 600, y: 300 })
		expect(await selectedIds(page)).toEqual([pasted.id])
	})

	test('A pasted free Text follows the Turf under its center', async ({ page }) => {
		await seed(page, {
			shapes: [turf('U', 200, 200, 500, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		const pasted = await pasteAt(page, 'Plan', { x: 450, y: 350 })
		expect(pasted.parent).toBe('U')
		await drag(page, { x: 250, y: 450 }, { x: 350, y: 450 })
		const moved = await readShape(page, pasted.id)
		expect(moved.x - pasted.x).toBeCloseTo(100, 3)
		expect(moved.y - pasted.y).toBeCloseTo(0, 3)
	})

	test('A pasted free Text outside every container has no parent', async ({ page }) => {
		const pasted = await pasteAt(page, 'Plan')
		expect(pasted.parent).toBeUndefined()
	})
})

test.describe('The free text toolbar holds the text size control', () => {
	test('The free text toolbar holds the size control', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		const bar = page.getByTestId('post-it-toolbar')
		await expect(bar.getByTestId('text-size')).toBeVisible()
		await expect(bar.getByTestId('text-size-input')).toHaveAttribute('placeholder', '16')
		const order = await bar.evaluate((el) =>
			Array.from(
				el.querySelectorAll(
					'[data-testid="text-font"], [data-testid="text-color"], [data-testid="text-size"]',
				),
			).map((n) => n.getAttribute('data-testid')),
		)
		expect(order).toEqual(['text-font', 'text-color', 'text-size'])
	})
})

/** Types a size in the size field of the shown toolbar and presses Enter. */
async function typeTextSize(page: Page, value: string): Promise<void> {
	const field = page.getByTestId('text-size-input')
	await field.fill(value)
	await field.press('Enter')
}

const heightOfT = async (page: Page) => (await readShape(page, 'T')).h

test.describe('An imposed text size replaces the size of both modes of a free text', () => {
	test('An auto free text at an imposed size follows its text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		await typeTextSize(page, '30')
		await expect.poll(() => fontSizeOf(page, 'T')).toBe(30)
		// One line of 30 at the line height of 1.3.
		await expect.poll(() => heightOfT(page)).toBeCloseTo(39, 0)
	})

	test('An auto free text grows and shrinks with its imposed size', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		await typeTextSize(page, '40')
		await expect.poll(() => heightOfT(page)).toBeCloseTo(52, 0)
		await typeTextSize(page, '10')
		await expect.poll(() => heightOfT(page)).toBeCloseTo(13, 0)
	})

	test('A fitted free text grows when its imposed size does not fit', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 300, 300, { w: 200, h: 60, text: words(20), fit: true })],
		})
		await click(page, { x: 400, y: 330 })
		await typeTextSize(page, '30')
		await expect.poll(() => fontSizeOf(page, 'T')).toBe(30)
		await expect.poll(() => heightOfT(page)).toBeGreaterThan(60)
		expect((await readShape(page, 'T')).y).toBe(300)
	})

	test('A fitted free text does not shrink with a smaller size', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 300, 300, { w: 200, h: 60, text: words(20), fit: true })],
		})
		await click(page, { x: 400, y: 330 })
		await typeTextSize(page, '30')
		await expect.poll(() => heightOfT(page)).toBeGreaterThan(60)
		const grown = await heightOfT(page)
		await typeTextSize(page, '8')
		await expect.poll(() => fontSizeOf(page, 'T')).toBe(8)
		expect(await heightOfT(page)).toBe(grown)
	})

	test('Auto gives an auto free text its 16 back', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await click(page, { x: 400, y: 310 })
		await typeTextSize(page, '30')
		await expect.poll(() => heightOfT(page)).toBeCloseTo(39, 0)
		await page.getByTestId('text-size-auto').click()
		await expect.poll(() => fontSizeOf(page, 'T')).toBe(16)
		await expect.poll(() => heightOfT(page)).toBeCloseTo(20.8, 1)
	})
})
