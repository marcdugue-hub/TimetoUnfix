import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	buildTtufx,
	click,
	drag,
	editingId,
	lettersOf,
	lineBlockOf,
	moveTo,
	openEditor,
	openFile,
	part,
	postIt,
	press,
	readHistory,
	readShape,
	readShapes,
	redo,
	release,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	textPoint,
	toScreen,
	undo,
} from './helpers'
import { setDocumentColors } from './helpers/document-colors'

/**
 * Spec `shapes` (change `shape-style`): the shape style bar of the free shapes, its controls, the
 * transparent fill, the thickness, the stroke style, the corner radius, the selection of several
 * shapes and undo.
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A free shape of `kind` in the box given, with the fields given, for a seed. */
function free(
	id: string,
	kind: string,
	x: number,
	y: number,
	w: number,
	h: number,
	fields: Partial<Shape> = {},
): Shape {
	return { id, kind, x, y, w, h, ...fields } as Shape
}

const styleBar = (page: Page): Locator => page.getByTestId('shape-style-toolbar')

/** The test ids of the controls of the bar, in order. */
async function controls(page: Page): Promise<(string | null)[]> {
	return styleBar(page)
		.locator('button, input')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

async function barBox(page: Page) {
	const box = await styleBar(page).boundingBox()
	if (!box) throw new Error('the shape style bar is not drawn')
	return box
}

/** The test id of the element that has the keyboard focus. */
async function focused(page: Page): Promise<string> {
	return page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
}

/** Presses Tab until the element of the test id has the focus. */
async function tabTo(page: Page, testId: string): Promise<void> {
	for (let i = 0; i < 40; i++) {
		if ((await focused(page)) === testId) return
		await page.keyboard.press('Tab')
	}
	expect(await focused(page)).toBe(testId)
}

test.describe('Selecting free shapes shows the shape style bar', () => {
	test('The style bar appears for a selected rectangle', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		expect(await controls(page)).toEqual([
			'shape-stroke',
			'shape-fill',
			'shape-no-fill',
			'shape-thickness',
			'shape-dash',
			'shape-radius',
			// The Lock button ends every formatting bar (change lock-button-placement).
			'lock-button',
		])
		expect(await selectedIds(page)).toEqual(['R'])
		const anchor = await screenBox(page, 'R')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
	})

	test('The style bar appears for each free shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 100, 300, 160, 100),
				free('D', 'shapeDiamond', 400, 300, 140, 100),
				free('T', 'shapeTriangle', 700, 300, 120, 104),
			],
		})
		for (const at of [
			{ x: 180, y: 350 },
			{ x: 470, y: 350 },
			{ x: 760, y: 370 },
		]) {
			await click(page, at)
			await expect(styleBar(page)).toBeVisible()
			await expect(page.getByTestId('shape-radius')).toHaveCount(0)
		}
	})

	test('The style bar appears for several free shapes', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 200, 300, 160, 100),
				free('T', 'shapeTriangle', 500, 300, 120, 104),
			],
		})
		await click(page, { x: 280, y: 350 })
		await click(page, { x: 560, y: 370 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['O', 'T'])
		await expect(styleBar(page)).toBeVisible()
		const palette = await page.getByTestId('composition-palette').boundingBox()
		if (!palette) throw new Error('no composition palette')
		const box = await barBox(page)
		const bottom = (await toScreen(page, { x: 0, y: 404 })).y
		expect(box.y).toBeGreaterThanOrEqual(bottom + 12 - 1)
		const overlap =
			box.x < palette.x + palette.width &&
			palette.x < box.x + box.width &&
			box.y < palette.y + palette.height &&
			palette.y < box.y + box.height
		expect(overlap).toBe(false)
	})

	test('The style bar is not shown for a mixed selection', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 200, 300, 160, 100), postIt('P', 600, 300)],
		})
		await click(page, { x: 280, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await click(page, { x: 700, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'P'])
		await expect(styleBar(page)).toHaveCount(0)
	})

	test('The style bar is not shown for another kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 100, 100, 452, 44),
				postIt('P', 100, 300),
				{ id: 'I', kind: 'image', x: 600, y: 300, w: 200, h: 100 } as Shape,
			],
		})
		for (const at of [
			{ x: 300, y: 120 },
			{ x: 200, y: 400 },
			{ x: 700, y: 350 },
		]) {
			await click(page, at)
			expect((await selectedIds(page)).length).toBe(1)
			await expect(styleBar(page)).toHaveCount(0)
		}
	})

	test('The radius slider shows only with a rectangle', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 200, 300, 160, 100),
				free('R', 'shapeRect', 500, 300, 160, 100),
			],
		})
		await click(page, { x: 280, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await expect(page.getByTestId('shape-radius')).toHaveCount(0)
		await click(page, { x: 580, y: 350 }, { shift: true })
		await expect(page.getByTestId('shape-radius')).toHaveCount(1)
	})

	test('The style bar goes under the shapes when there is no room', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 10, 160, 100)] })
		await click(page, { x: 380, y: 60 })
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'R')
		const box = await barBox(page)
		expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.h + 12 - 1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('The style bar hides during a drag and follows the shape', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await press(page, { x: 370, y: 350 })
		await moveTo(page, { x: 470, y: 380 })
		await expect(styleBar(page)).toHaveCount(0)
		await release(page)
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'D')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
	})

	test('The style bar hides while the text is open', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		const at = await toScreen(page, { x: 380, y: 350 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('O')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(styleBar(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(styleBar(page)).toBeVisible()
	})

	test('A press on the style bar keeps the selection', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await click(page, { x: 360, y: 370 })
		await expect(styleBar(page)).toBeVisible()
		const box = await barBox(page)
		// The padding of the bar, left of its first button.
		await page.mouse.move(box.x + 2, box.y + box.height / 2)
		await page.mouse.down()
		await page.mouse.move(box.x + 42, box.y + box.height / 2, { steps: 8 })
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await readShape(page, 'T')).toMatchObject({ x: 300, y: 300 })
		await expect(styleBar(page)).toBeVisible()
	})

	test('The style bar works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		await tabTo(page, 'shape-stroke')
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await expect(page.getByTestId('shape-stroke')).toHaveAttribute('aria-expanded', 'true')
	})

	test('The style bar has no visible word', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(styleBar(page)).toBeVisible()
		const all = styleBar(page).locator('button, input')
		const n = await all.count()
		// Six controls and the Lock button (change lock-button-placement).
		expect(n).toBe(7)
		for (let i = 0; i < n; i++) {
			const control = all.nth(i)
			const label = ((await control.getAttribute('aria-label')) ?? '').trim()
			expect(label, `${i}`).not.toBe('')
			await control.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
		}
		await page.mouse.move(5, 5)
		await expect(page.getByRole('tooltip')).toHaveCount(0)
		const buttons = styleBar(page).locator('button')
		for (let i = 0; i < (await buttons.count()); i++)
			expect(((await buttons.nth(i).innerText()) ?? '').trim()).toBe('')
		// The only text of the bar is the number of the radius.
		expect((await styleBar(page).innerText()).trim()).toBe('4')
	})

	test('The style bar holds the reset button of a moved text box', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { text: '::center:: Plan' })],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 310, y: 310 })
		await expect(styleBar(page)).toBeVisible()
		await expect(styleBar(page).getByTestId('reset-text-box')).toHaveCount(0)
		await click(page, await textPoint(page, 'R'))
		const at = await textPoint(page, 'R')
		await drag(page, at, { x: at.x, y: at.y - 30 })
		expect(await selectedIds(page)).toEqual(['R'])
		await expect(styleBar(page).getByTestId('reset-text-box')).toHaveCount(1)
		// The reset button comes last but for the Lock button (change lock-button-placement).
		expect((await controls(page)).slice(-2)).toEqual(['reset-text-box', 'lock-button'])
	})
})

/** The fifteen swatches of the shared palette, three neutrals then the strong tones. */
const SWATCHES = [
	'000000',
	'6b6b6b',
	'ffffff',
	'bf3a39',
	'a85104',
	'896301',
	'6a6d00',
	'227901',
	'057957',
	'087679',
	'0470a5',
	'334fb8',
	'6c3faf',
	'a243a1',
	'b63a79',
]

/** The twelve light tones, in the order of the hues. */
const LIGHT = [
	'ffe2df',
	'fee3d4',
	'fbe7c4',
	'eaeec8',
	'd9f2d3',
	'ccf5e1',
	'c3f4f6',
	'd6edfe',
	'e1e9fe',
	'ece5fe',
	'fddefb',
	'fee0eb',
]

const colorPalette = (page: Page): Locator => page.getByTestId('color-palette')

/** The test ids of the entries of an open palette, in order, and of the pressed ones. */
async function entries(palette: Locator): Promise<(string | null)[]> {
	return palette
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

async function pressedEntries(palette: Locator): Promise<(string | null)[]> {
	return palette
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

/** A `.ttufx` file of version 1 holding the shapes given. */
function fileOf(shapes: Record<string, unknown>[]): Uint8Array {
	return buildTtufx({ document: { shapes } as unknown as Document })
}

/** Opens a palette of the bar and presses one of its entries. */
async function choose(page: Page, trigger: string, entry: string): Promise<void> {
	await page.getByTestId(trigger).click()
	await page.getByTestId(entry).click()
}

test.describe('The stroke color is chosen among the fifteen swatches', () => {
	test('The stroke palette shows the fifteen swatches', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-stroke').click()
		await expect(colorPalette(page)).toBeVisible()
		expect(await entries(colorPalette(page))).toEqual(SWATCHES.map((hex) => `color-${hex}`))
		expect(await pressedEntries(colorPalette(page))).toEqual(['color-000000'])
	})

	test('Choosing a stroke colors the outline', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		await choose(page, 'shape-stroke', 'color-0470a5')
		const body = part(page, 'D', 'body')
		await expect(body).toHaveAttribute('stroke', '#0470a5')
		await expect(body).toHaveAttribute('fill', '#ffffff')
		expect((await readShape(page, 'D')).stroke).toBe('#0470a5')
		await expect(colorPalette(page)).toHaveCount(0)
	})

	test('Black gives the default stroke', async ({ page }) => {
		await seed(page, {
			shapes: [free('O', 'shapeOval', 300, 300, 160, 100, { stroke: '#0470a5' })],
		})
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-stroke', 'color-000000')
		await expect(part(page, 'O', 'body')).toHaveAttribute('stroke', '#000000')
		expect(await readShape(page, 'O')).not.toHaveProperty('stroke')
	})

	test('A stroke outside the palette keeps no swatch pressed', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([
				{ id: 'T', kind: 'shapeTriangle', x: 300, y: 300, w: 120, h: 104, stroke: '#123456' },
			]),
		)
		await click(opened, { x: 360, y: 370 })
		await opened.getByTestId('shape-stroke').click()
		await expect(colorPalette(opened)).toBeVisible()
		await expect(part(opened, 'T', 'body')).toHaveAttribute('stroke', '#123456')
		expect(await pressedEntries(colorPalette(opened))).toEqual([])
	})
})

test.describe('The fill color is chosen among the swatches and the light tones', () => {
	test('The fill palette offers the light tones', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-fill').click()
		await expect(colorPalette(page)).toBeVisible()
		expect(await entries(colorPalette(page))).toEqual(
			[...SWATCHES, ...LIGHT].map((hex) => `color-${hex}`),
		)
		expect(await pressedEntries(colorPalette(page))).toEqual(['color-ffffff'])
	})

	test('Choosing a light tone fills the shape', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-fill', 'color-d6edfe')
		const body = part(page, 'R', 'body')
		await expect(body).toHaveAttribute('fill', '#d6edfe')
		await expect(body).toHaveAttribute('stroke', '#000000')
		expect((await readShape(page, 'R')).fill).toBe('#d6edfe')
	})

	test('White gives the default fill', async ({ page }) => {
		await seed(page, {
			shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104, { fill: '#ffe2df' })],
		})
		await click(page, { x: 360, y: 370 })
		await choose(page, 'shape-fill', 'color-ffffff')
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#ffffff')
		expect(await readShape(page, 'T')).not.toHaveProperty('fill')
	})

	test('Choosing a fill turns no fill off', async ({ page }) => {
		await seed(page, {
			shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100, { noFill: true })],
		})
		// The outline of the transparent diamond, at its left vertex.
		await click(page, { x: 301, y: 350 })
		expect(await selectedIds(page)).toEqual(['D'])
		await choose(page, 'shape-fill', 'color-d9f2d3')
		await expect(part(page, 'D', 'body')).toHaveAttribute('fill', '#d9f2d3')
		await expect(page.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'false')
		expect(await readShape(page, 'D')).not.toHaveProperty('noFill')
		await undo(page)
		expect((await readShape(page, 'D')).noFill).toBe(true)
		await expect(part(page, 'D', 'body')).toHaveAttribute('fill', 'none')
	})
})

test.describe('No fill makes a free shape transparent', () => {
	const noFillSwitch = (page: Page) => page.getByTestId('shape-no-fill')

	/** The id of the shape drawn at a document point, from the top of the drawing. */
	async function drawnAt(page: Page, at: { x: number; y: number }): Promise<string | null> {
		const s = await toScreen(page, at)
		return page.evaluate(
			({ x, y }) =>
				document
					.elementFromPoint(x, y)
					?.closest('[data-testid^="shape-"]')
					?.getAttribute('data-testid') ?? null,
			s,
		)
	}

	test('No fill shows what lies behind', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 250, 330, 452, 44), free('R', 'shapeRect', 300, 300, 160, 100)],
		})
		await click(page, { x: 380, y: 310 })
		expect(await selectedIds(page)).toEqual(['R'])
		expect(await drawnAt(page, { x: 380, y: 350 })).toBe('shape-R')
		await noFillSwitch(page).click()
		await expect(part(page, 'R', 'body')).toHaveAttribute('fill', 'none')
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#000000')
		expect(await drawnAt(page, { x: 380, y: 350 })).toBe('shape-C')
		await expect(noFillSwitch(page)).toHaveAttribute('aria-checked', 'true')
		expect((await readShape(page, 'R')).noFill).toBe(true)
	})

	test('A click inside a shape with no fill reaches the shape behind', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 250, 330, 452, 44),
				free('O', 'shapeOval', 300, 300, 160, 100, { noFill: true }),
			],
		})
		await click(page, { x: 380, y: 350 })
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('A click inside a shape with no fill on an empty board selects nothing', async ({
		page,
	}) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { noFill: true })] })
		await click(page, { x: 380, y: 350 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click on the outline selects a shape with no fill', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { noFill: true })] })
		await click(page, { x: 303, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, { x: 310, y: 350 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('The outline band keeps its screen width at another zoom', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { noFill: true })] })
		await setCamera(page, { x: 200, y: 200, zoom: 2 })
		// 3 screen pixels inside the left edge are 1.5 document units at 200 %.
		await click(page, { x: 301.5, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		await click(page, { x: 600, y: 450 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, { x: 303.5, y: 350 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A rectangle inside a shape with no fill leaves it out', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100, { noFill: true })] })
		await drag(page, { x: 350, y: 330 }, { x: 410, y: 370 })
		expect(await selectedIds(page)).toEqual([])
		expect(await readShape(page, 'O')).toMatchObject({ x: 300, y: 300 })
		await drag(page, { x: 280, y: 330 }, { x: 410, y: 370 })
		expect(await selectedIds(page)).toEqual(['O'])
	})

	test('The shadow of a shape with no fill is the shadow of its outline', async ({ page }) => {
		await seed(page, {
			shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104, { noFill: true })],
		})
		// The shadows switch is on by default.
		await expect(part(page, 'T', 'surface')).toHaveAttribute('filter', 'url(#shape-shadow)')
		const body = part(page, 'T', 'surface').locator('[data-part="body"]')
		await expect(body).toHaveAttribute('fill', 'none')
		await expect(body).toHaveAttribute('stroke', '#000000')
	})

	test('Turning the fill back on gives the fill back', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 300, 300, 160, 100, { fill: '#ece5fe' })],
		})
		await click(page, { x: 380, y: 350 })
		await noFillSwitch(page).click()
		await expect(part(page, 'R', 'body')).toHaveAttribute('fill', 'none')
		expect((await readShape(page, 'R')).fill).toBe('#ece5fe')
		await noFillSwitch(page).click()
		await expect(part(page, 'R', 'body')).toHaveAttribute('fill', '#ece5fe')
		await expect(noFillSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await readShape(page, 'R')).not.toHaveProperty('noFill')
	})

	test('A shape with no fill keeps its label', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 300, 300, 160, 100, { text: '::center:: Zone', noFill: true }),
			],
		})
		const letters = await lettersOf(page, 'R')
		expect((letters?.x ?? 0) + (letters?.w ?? 0) / 2).toBeCloseTo(380, 0)
		// The block of lines is centred, not the glyphs: their rect is not centred in the line box
		// with every font (DejaVu Sans on Linux).
		const block = await lineBlockOf(page, 'R')
		expect((block?.y ?? 0) + (block?.h ?? 0) / 2).toBeCloseTo(350, 0)
		// On the left edge of the outline, away from the resize handles of the selected shape.
		const at = await toScreen(page, { x: 301, y: 325 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('R')
	})
})

/** The width of the outline of a shape on the screen, in pixels. */
async function drawnWidth(page: Page, id: string): Promise<number> {
	return part(page, id, 'body').evaluate((n) => {
		const el = n as SVGGraphicsElement
		const width = Number(el.getAttribute('stroke-width'))
		if (getComputedStyle(el).vectorEffect === 'non-scaling-stroke') return width
		return width * (el.getScreenCTM()?.a ?? 1)
	})
}

test.describe('The thickness is chosen among three levels', () => {
	const thicknessPalette = (page: Page) => page.getByTestId('thickness-palette')

	test('The three thicknesses are in order', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-thickness').click()
		await expect(thicknessPalette(page)).toBeVisible()
		expect(await entries(thicknessPalette(page))).toEqual([
			'thickness-thin',
			'thickness-medium',
			'thickness-thick',
		])
		expect(await pressedEntries(thicknessPalette(page))).toEqual(['thickness-medium'])
	})

	test('Choosing thick widens the outline', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-thickness', 'thickness-thick')
		await expect(part(page, 'O', 'body')).toHaveAttribute('stroke-width', '5')
		expect(await drawnWidth(page, 'O')).toBeCloseTo(5, 1)
		expect((await readShape(page, 'O')).strokeWidth).toBe(5)
		await expect(thicknessPalette(page)).toHaveCount(0)
	})

	test('Choosing thin narrows the outline', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await click(page, { x: 360, y: 370 })
		await choose(page, 'shape-thickness', 'thickness-thin')
		await expect(part(page, 'T', 'body')).toHaveAttribute('stroke-width', '1.5')
		expect((await readShape(page, 'T')).strokeWidth).toBe(1.5)
	})

	test('Medium gives the default width', async ({ page }) => {
		await seed(page, {
			shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100, { strokeWidth: 5 })],
		})
		await click(page, { x: 370, y: 350 })
		await choose(page, 'shape-thickness', 'thickness-medium')
		await expect(part(page, 'D', 'body')).toHaveAttribute('stroke-width', '3')
		expect(await readShape(page, 'D')).not.toHaveProperty('strokeWidth')
	})

	test('A width outside the levels keeps no entry pressed', async ({ page }) => {
		const opened = await openFile(
			page,
			fileOf([{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, strokeWidth: 4 }]),
		)
		await click(opened, { x: 380, y: 350 })
		await opened.getByTestId('shape-thickness').click()
		await expect(thicknessPalette(opened)).toBeVisible()
		await expect(part(opened, 'R', 'body')).toHaveAttribute('stroke-width', '4')
		expect(await entries(thicknessPalette(opened))).toHaveLength(3)
		expect(await pressedEntries(thicknessPalette(opened))).toEqual([])
	})
})

test.describe('The stroke style is solid, dashed or dotted', () => {
	const dashPalette = (page: Page) => page.getByTestId('dash-palette')

	test('The three stroke styles are in order', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-dash').click()
		await expect(dashPalette(page)).toBeVisible()
		expect(await entries(dashPalette(page))).toEqual(['dash-solid', 'dash-dashed', 'dash-dotted'])
		expect(await pressedEntries(dashPalette(page))).toEqual(['dash-solid'])
	})

	test('Dashed draws dashes scaled with the thickness', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-dash', 'dash-dashed')
		const body = part(page, 'R', 'body')
		await expect(body).toHaveAttribute('stroke-dasharray', '30 18')
		await expect(body).not.toHaveAttribute('stroke-linecap', 'round')
		await choose(page, 'shape-thickness', 'thickness-thick')
		await expect(body).toHaveAttribute('stroke-dasharray', '50 30')
		expect((await readShape(page, 'R')).dash).toBe('dashed')
		await expect(dashPalette(page)).toHaveCount(0)
	})

	test('Dotted draws round dots', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await click(page, { x: 360, y: 370 })
		await choose(page, 'shape-dash', 'dash-dotted')
		const body = part(page, 'T', 'body')
		await expect(body).toHaveAttribute('stroke-dasharray', '3 12')
		await expect(body).toHaveAttribute('stroke-linecap', 'round')
		expect((await readShape(page, 'T')).dash).toBe('dotted')
	})

	test('Solid gives the default style', async ({ page }) => {
		await seed(page, {
			shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100, { dash: 'dashed' })],
		})
		await click(page, { x: 370, y: 350 })
		await choose(page, 'shape-dash', 'dash-solid')
		await expect(part(page, 'D', 'body')).not.toHaveAttribute('stroke-dasharray', /./)
		expect(await readShape(page, 'D')).not.toHaveProperty('dash')
	})
})

test.describe('The corner radius of a rectangle is set with a slider', () => {
	const slider = (page: Page) => page.getByTestId('shape-radius')
	const shown = (page: Page) => page.getByTestId('shape-radius-value')

	/**
	 * Presses the thumb of the slider and moves the pointer, button held, through the values until
	 * the slider says `target`; the release is left to the caller.
	 */
	async function dragThumbTo(page: Page, target: number): Promise<number[]> {
		const box = await slider(page).boundingBox()
		if (!box) throw new Error('no slider')
		const value = async () => Number(await slider(page).inputValue())
		const xOf = (v: number) => box.x + 8 + (v / 32) * (box.width - 16)
		const y = box.y + box.height / 2
		await page.mouse.move(xOf(await value()), y)
		await page.mouse.down()
		const passed: number[] = []
		for (let x = xOf(await value()); x <= box.x + box.width; x += 2) {
			await page.mouse.move(x, y)
			const v = await value()
			if (passed.at(-1) !== v) passed.push(v)
			if (v >= target) break
		}
		for (let x = xOf(target) + 3; (await value()) > target && x > box.x; x -= 1)
			await page.mouse.move(x, y)
		return passed
	}

	test('The slider goes from 0 to 32 with 4 by default', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await expect(slider(page)).toHaveAttribute('type', 'range')
		await expect(slider(page)).toHaveAttribute('min', '0')
		await expect(slider(page)).toHaveAttribute('max', '32')
		await expect(slider(page)).toHaveAttribute('step', '1')
		await expect(slider(page)).toHaveValue('4')
		await expect(shown(page)).toHaveText('4')
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '4')
	})

	test('Dragging the slider rounds the corners live', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await dragThumbTo(page, 20)
		await expect(slider(page)).toHaveValue('20')
		// Before the release: the corners and the number already follow the thumb.
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '20')
		await expect(shown(page)).toHaveText('20')
		await page.mouse.up()
		expect((await readShape(page, 'R')).radius).toBe(20)
	})

	test('A drag of the slider is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		const before = await readHistory(page)
		const passed = await dragThumbTo(page, 20)
		expect(passed.length).toBeGreaterThan(2)
		await page.mouse.up()
		expect((await readShape(page, 'R')).radius).toBe(20)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await readShape(page, 'R')).not.toHaveProperty('radius')
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '4')
		await redo(page)
		expect((await readShape(page, 'R')).radius).toBe(20)
	})

	test('Zero gives square corners', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await slider(page).fill('0')
		await expect(part(page, 'R', 'body')).not.toHaveAttribute('rx', /./)
		expect((await readShape(page, 'R')).radius).toBe(0)
		await expect(shown(page)).toHaveText('0')
	})

	test('The radius is capped at half of the smaller side', async ({ page }) => {
		await seed(page, {
			shapes: [free('R', 'shapeRect', 300, 300, 40, 20)],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 320, y: 310 })
		await slider(page).fill('32')
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '10')
		await expect(slider(page)).toHaveValue('32')
		await expect(shown(page)).toHaveText('32')
		expect((await readShape(page, 'R')).radius).toBe(32)
		// The bottom right handle, dragged until the rectangle is 160 by 100.
		await drag(page, { x: 340, y: 320 }, { x: 460, y: 400 })
		expect(await readShape(page, 'R')).toMatchObject({ w: 160, h: 100 })
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '32')
	})

	test('The slider works with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await tabTo(page, 'shape-radius')
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		expect((await readShape(page, 'R')).radius).toBe(6)
		await expect(part(page, 'R', 'body')).toHaveAttribute('rx', '6')
		await undo(page)
		expect((await readShape(page, 'R')).radius).toBe(5)
	})

	test('The slider changes only the rectangles of the selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 200, 300, 160, 100),
				free('O', 'shapeOval', 500, 300, 160, 100),
			],
		})
		await click(page, { x: 280, y: 350 })
		await click(page, { x: 580, y: 350 }, { shift: true })
		await slider(page).fill('12')
		expect((await readShape(page, 'R')).radius).toBe(12)
		expect(await readShape(page, 'O')).not.toHaveProperty('radius')
	})
})

test.describe('Every style change is one undo step', () => {
	test('Choosing a stroke color is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('R', 'shapeRect', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-stroke', 'color-6c3faf')
		const body = part(page, 'R', 'body')
		await expect(body).toHaveAttribute('stroke', '#6c3faf')
		await undo(page)
		await expect(body).toHaveAttribute('stroke', '#000000')
		await redo(page)
		await expect(body).toHaveAttribute('stroke', '#6c3faf')
	})

	test('Choosing a fill color is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-fill', 'color-fee3d4')
		const body = part(page, 'O', 'body')
		await expect(body).toHaveAttribute('fill', '#fee3d4')
		await undo(page)
		await expect(body).toHaveAttribute('fill', '#ffffff')
		await redo(page)
		await expect(body).toHaveAttribute('fill', '#fee3d4')
	})

	test('Turning no fill on is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100)] })
		await click(page, { x: 370, y: 350 })
		await page.getByTestId('shape-no-fill').click()
		const body = part(page, 'D', 'body')
		await expect(body).toHaveAttribute('fill', 'none')
		await undo(page)
		await expect(body).toHaveAttribute('fill', '#ffffff')
		await expect(page.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'false')
		await redo(page)
		await expect(body).toHaveAttribute('fill', 'none')
		await expect(page.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'true')
	})

	test('Choosing a thickness is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)] })
		await click(page, { x: 360, y: 370 })
		await choose(page, 'shape-thickness', 'thickness-thick')
		const body = part(page, 'T', 'body')
		await expect(body).toHaveAttribute('stroke-width', '5')
		await undo(page)
		await expect(body).toHaveAttribute('stroke-width', '3')
		await redo(page)
		await expect(body).toHaveAttribute('stroke-width', '5')
	})

	test('Choosing a stroke style is one undo step', async ({ page }) => {
		await seed(page, { shapes: [free('O', 'shapeOval', 300, 300, 160, 100)] })
		await click(page, { x: 380, y: 350 })
		await choose(page, 'shape-dash', 'dash-dotted')
		const body = part(page, 'O', 'body')
		await expect(body).toHaveAttribute('stroke-dasharray', '3 12')
		await undo(page)
		await expect(body).not.toHaveAttribute('stroke-dasharray', /./)
		await redo(page)
		await expect(body).toHaveAttribute('stroke-dasharray', '3 12')
	})

	test('Opening and closing a palette adds no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'shapeRect')
		await click(page, { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(1)
		await expect(styleBar(page)).toBeVisible()
		const before = await readHistory(page)
		for (const [trigger, palette] of [
			['shape-stroke', 'color-palette'],
			['shape-fill', 'color-palette'],
			['shape-thickness', 'thickness-palette'],
			['shape-dash', 'dash-palette'],
		] as const) {
			await page.getByTestId(trigger).click()
			await expect(page.getByTestId(palette)).toBeVisible()
			await page.keyboard.press('Escape')
			await expect(page.getByTestId(palette)).toHaveCount(0)
		}
		expect(await readHistory(page)).toEqual(before)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})

test.describe('The style bar applies to every free shape of the selection', () => {
	/** Selects the oval, the rectangle and the triangle of `threeShapes`. */
	async function selectThree(page: Page): Promise<void> {
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		await click(page, { x: 760, y: 370 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['O', 'R', 'T'])
	}

	function threeShapes(o: Partial<Shape> = {}, t: Partial<Shape> = {}): Shape[] {
		return [
			free('O', 'shapeOval', 100, 300, 160, 100, o),
			free('R', 'shapeRect', 400, 300, 160, 100),
			free('T', 'shapeTriangle', 700, 300, 120, 104, t),
		]
	}

	test('A stroke color applies to every selected shape', async ({ page }) => {
		await seed(page, { shapes: threeShapes() })
		await selectThree(page)
		await choose(page, 'shape-stroke', 'color-bf3a39')
		for (const id of ['O', 'R', 'T'])
			await expect(part(page, id, 'body')).toHaveAttribute('stroke', '#bf3a39')
		expect(await selectedIds(page)).toEqual(['O', 'R', 'T'])
	})

	test('Mixed values press no entry', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 100, 300, 160, 100, {
					strokeWidth: 1.5,
					stroke: '#bf3a39',
					fill: '#d6edfe',
				}),
				free('T', 'shapeTriangle', 700, 300, 120, 104, { strokeWidth: 5, dash: 'dotted' }),
			],
		})
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 760, y: 370 }, { shift: true })
		// A colour button shows the colour of the first selected shape.
		await expect(page.getByTestId('shape-stroke')).toHaveAttribute('data-color', '#bf3a39')
		await expect(page.getByTestId('shape-fill')).toHaveAttribute('data-color', '#d6edfe')
		for (const [trigger, palette] of [
			['shape-thickness', 'thickness-palette'],
			['shape-stroke', 'color-palette'],
			['shape-fill', 'color-palette'],
			['shape-dash', 'dash-palette'],
		] as const) {
			await page.getByTestId(trigger).click()
			await expect(page.getByTestId(palette)).toBeVisible()
			expect((await entries(page.getByTestId(palette))).length, trigger).toBeGreaterThan(2)
			expect(await pressedEntries(page.getByTestId(palette)), trigger).toEqual([])
			await page.keyboard.press('Escape')
		}
	})

	test('One undo gives every shape its own style back', async ({ page }) => {
		await seed(page, {
			shapes: threeShapes({ stroke: '#bf3a39' }, { stroke: '#0470a5' }).filter((s) => s.id !== 'R'),
		})
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 760, y: 370 }, { shift: true })
		await choose(page, 'shape-stroke', 'color-227901')
		await expect(part(page, 'O', 'body')).toHaveAttribute('stroke', '#227901')
		await expect(part(page, 'T', 'body')).toHaveAttribute('stroke', '#227901')
		await undo(page)
		await expect(part(page, 'O', 'body')).toHaveAttribute('stroke', '#bf3a39')
		await expect(part(page, 'T', 'body')).toHaveAttribute('stroke', '#0470a5')
		await redo(page)
		await expect(part(page, 'O', 'body')).toHaveAttribute('stroke', '#227901')
		await expect(part(page, 'T', 'body')).toHaveAttribute('stroke', '#227901')
	})

	test('A selected group of free shapes takes the style', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 200, 300, 160, 100, { group: 'g' }),
				free('D', 'shapeDiamond', 500, 300, 140, 100, { group: 'g' }),
			],
			groups: [{ id: 'g' }],
		} as unknown as Document)
		await click(page, { x: 280, y: 350 })
		expect((await selectedIds(page)).sort()).toEqual(['D', 'R'])
		await expect(page.getByTestId('composition-palette')).toBeVisible()
		await choose(page, 'shape-dash', 'dash-dotted')
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke-dasharray', '3 12')
		await expect(part(page, 'D', 'body')).toHaveAttribute('stroke-dasharray', '3 12')
		expect((await selectedIds(page)).sort()).toEqual(['D', 'R'])
	})

	test('Choosing the value every shape holds adds no step', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 100, 300, 160, 100),
				free('P', 'shapeOval', 400, 300, 160, 100),
			],
		})
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		await choose(page, 'shape-dash', 'dash-dashed')
		const steps = await readHistory(page)
		await choose(page, 'shape-dash', 'dash-dashed')
		expect(await readHistory(page)).toEqual(steps)
		await undo(page)
		// The undo reverts the step before the choice: both ovals are solid again.
		expect(await readShape(page, 'O')).not.toHaveProperty('dash')
		expect(await readShape(page, 'P')).not.toHaveProperty('dash')
	})
})

test.describe('The stroke and the fill of a free shape can be document colors', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const palette = (page: Page) => page.getByTestId('color-palette')
	const pressedIn = (page: Page) =>
		palette(page)
			.locator('button[aria-pressed="true"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))

	test('Choosing a document color for the stroke colors the outline', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 100, 300, 160, 100),
				free('O', 'shapeOval', 400, 300, 160, 100),
			],
			documentColors: SKY,
		})
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'O'])
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('doc-color-2').click()
		for (const id of ['R', 'O']) {
			await expect(part(page, id, 'body')).toHaveAttribute('stroke', '#336699')
			expect(await readShape(page, id)).toMatchObject({
				stroke: '#336699',
				colorRefs: { stroke: 2 },
			})
		}
		expect(await selectedIds(page)).toEqual(['R', 'O'])
	})

	test('Choosing a document color for the fill fills the shape', async ({ page }) => {
		await seed(page, {
			shapes: [free('D', 'shapeDiamond', 300, 300, 140, 100, { noFill: true })],
			documentColors: SKY,
		})
		await click(page, { x: 300, y: 350 })
		expect(await selectedIds(page)).toEqual(['D'])
		await page.getByTestId('shape-fill').click()
		await page.getByTestId('doc-color-2').click()
		await expect(part(page, 'D', 'body')).toHaveAttribute('fill', '#336699')
		await expect(page.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'false')
		const shape = await readShape(page, 'D')
		expect(shape).toMatchObject({ fill: '#336699', colorRefs: { fill: 2 } })
		expect(shape).not.toHaveProperty('noFill')
	})

	test('Choosing a document color for the fill is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [free('T', 'shapeTriangle', 300, 300, 120, 104)],
			documentColors: SKY,
		})
		await click(page, { x: 360, y: 370 })
		await page.getByTestId('shape-fill').click()
		await page.getByTestId('doc-color-2').click()
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#336699')
		await undo(page)
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#ffffff')
		const undone = await readShape(page, 'T')
		expect(undone).not.toHaveProperty('fill')
		expect(undone).not.toHaveProperty('colorRefs')
		await redo(page)
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#336699')
		expect(await readShape(page, 'T')).toMatchObject({ colorRefs: { fill: 2 } })
	})

	test('Black drops the reference of the stroke', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 300, 300, 160, 100, {
					stroke: '#336699',
					colorRefs: { stroke: 2 },
				}),
			],
			documentColors: SKY,
		})
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-stroke').click()
		await page.getByTestId('color-000000').click()
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#000000')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#000000')
		const shape = await readShape(page, 'R')
		expect(shape).not.toHaveProperty('stroke')
		expect(shape).not.toHaveProperty('colorRefs')
	})

	test('Mixed references press no document swatch', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('O', 'shapeOval', 100, 300, 160, 100, {
					stroke: '#0a7f5c',
					colorRefs: { stroke: 1 },
				}),
				free('T', 'shapeTriangle', 400, 300, 120, 104, {
					stroke: '#336699',
					colorRefs: { stroke: 2 },
				}),
			],
			documentColors: [{ slot: 1, hex: '#0a7f5c' }, ...SKY],
		})
		await click(page, { x: 180, y: 350 })
		await click(page, { x: 460, y: 370 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['O', 'T'])
		await page.getByTestId('shape-stroke').click()
		await expect(palette(page)).toBeVisible()
		await expect(page.getByTestId('doc-color-1')).toBeVisible()
		expect(await pressedIn(page)).toEqual([])
		// With both on slot 2, doc-color-2 is the one pressed.
		await page.getByTestId('doc-color-2').click()
		await page.getByTestId('shape-stroke').click()
		expect(await pressedIn(page)).toEqual(['doc-color-2'])
	})

	test('No fill keeps the reference of the fill', async ({ page }) => {
		await seed(page, {
			shapes: [
				free('R', 'shapeRect', 300, 300, 160, 100, { fill: '#336699', colorRefs: { fill: 2 } }),
			],
			documentColors: SKY,
		})
		await click(page, { x: 380, y: 350 })
		await page.getByTestId('shape-no-fill').click()
		await expect(page.getByTestId('shape-no-fill')).toHaveAttribute('aria-checked', 'true')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await click(page, { x: 300, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		await page.getByTestId('shape-no-fill').click()
		await expect(part(page, 'R', 'body')).toHaveAttribute('fill', '#aa3300')
		expect(await readShape(page, 'R')).toMatchObject({ fill: '#aa3300', colorRefs: { fill: 2 } })
	})
})
