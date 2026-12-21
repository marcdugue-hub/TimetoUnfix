import { expect, type Page, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	connector,
	drag,
	editingId,
	editorText,
	expectShown,
	frame,
	installHostCommands,
	modifier,
	openEditor,
	openPageList,
	paged,
	pageNameField,
	pageRow,
	postIt,
	presentShortcut,
	readCamera,
	readDocument,
	readHistory,
	readPresentation,
	readShape,
	redo,
	seed,
	selectedIds,
	setCamera,
	switchPage,
	undo,
	WORLD,
} from './helpers'

/**
 * Spec `board-interaction` (change `zoom-shortcuts-fit`): Shift and 1 fits the content of the
 * page, Shift and 2 fits the selection. Each `test.describe` is a requirement, each test one of
 * its scenarios.
 */

test.use({ locale: 'en-US' })

/** Two Bases far apart: a fit has to move and zoom the camera. */
const FAR = {
	shapes: [base('A', 100, 100, 200, 200), base('B', 3000, 1800, 200, 200)],
	settings: { nonOverlap: true, guides: false },
}

interface Rect {
	x: number
	y: number
	w: number
	h: number
}

const level = (page: Page) => page.getByTestId('zoom-level')
const plus = (page: Page) => page.getByTestId('zoom-in')

/** The size of the visible board area, in screen pixels. */
async function areaSize(page: Page): Promise<{ w: number; h: number }> {
	const box = await page.getByTestId('board-area').boundingBox()
	if (!box) throw new Error('the board area is not drawn')
	return { w: box.width, h: box.height }
}

/** A box of the document, in screen pixels of the board area, under the camera of the page. */
async function inArea(page: Page, box: Rect): Promise<Rect> {
	const camera = await readCamera(page)
	return {
		x: (box.x - camera.x) * camera.zoom,
		y: (box.y - camera.y) * camera.zoom,
		w: box.w * camera.zoom,
		h: box.h * camera.zoom,
	}
}

/** The smallest distance between a box of the document and an edge of the board area. */
async function slackOf(page: Page, box: Rect): Promise<number> {
	const area = await areaSize(page)
	const b = await inArea(page, box)
	return Math.min(b.x, b.y, area.w - (b.x + b.w), area.h - (b.y + b.h))
}

/** Asserts the fit of a box: 48 pixels at the least on every side, touched on the limiting axis. */
async function expectFitted(page: Page, box: Rect): Promise<void> {
	const slack = await slackOf(page, box)
	expect(slack).toBeGreaterThanOrEqual(47.99)
	expect(slack).toBeLessThanOrEqual(49)
}

/** Asserts that the centre of a box of the document is the centre of the board area. */
async function expectCentred(page: Page, box: Rect): Promise<void> {
	const area = await areaSize(page)
	const b = await inArea(page, box)
	expect(Math.abs(b.x + b.w / 2 - area.w / 2)).toBeLessThanOrEqual(1)
	expect(Math.abs(b.y + b.h / 2 - area.h / 2)).toBeLessThanOrEqual(1)
}

/** The camera far from the content: nothing of FAR is drawn. */
const AWAY = { x: -6000, y: -5000, zoom: 1 }
const FAR_BOX: Rect = { x: 100, y: 100, w: 3100, h: 1900 }

test.beforeEach(async ({ page }) => {
	await installHostCommands(page)
	await openEditor(page)
})

test.describe('The fit keys are the physical keys and act on the board', () => {
	test('A fit key types in an open text', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 300), base('B', 3000, 1800)],
			settings: FAR.settings,
		})
		await click(page, { x: 500, y: 400 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('A')
		const camera = await readCamera(page)
		await page.keyboard.press('Shift+!')
		await page.keyboard.press('Shift+@')
		expect(await readCamera(page)).toEqual(camera)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('A!@')
	})

	test('A fit key types in a text field', async ({ page }) => {
		await seed(page, FAR)
		await openPageList(page)
		await pageRow(page, 'Page 1').locator('.page-row-name').dblclick()
		await expect(pageNameField(page)).toBeFocused()
		const camera = await readCamera(page)
		await page.keyboard.press('Shift+!')
		expect(await readCamera(page)).toEqual(camera)
		await expect(pageNameField(page)).toHaveValue('!')
	})

	test('Another modifier is not a fit key', async ({ page }) => {
		await seed(page, FAR)
		const camera = await readCamera(page)
		const history = await readHistory(page)
		await page.keyboard.press(`${await modifier(page)}+Shift+1`)
		await page.keyboard.press('Alt+Shift+1')
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual(history)
	})

	test('The fit keys do nothing during a presentation', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			settings: { nonOverlap: true, guides: false, transition: 'cut' },
			shapes: [
				frame({ id: 'A', x: 0, y: 0, w: 1280, h: 720, name: 'A' }),
				base('B', 5000, 3000, 200, 200),
			],
		})
		await setCamera(page, { x: 10, y: 20, zoom: 0.5 })
		const before = await readCamera(page)
		await presentShortcut(page)
		await expectShown(page, 'A')
		const view = (await readPresentation(page)).view
		await page.keyboard.press('Shift+1')
		await page.keyboard.press('Shift+2')
		expect((await readPresentation(page)).running).toBe(true)
		expect((await readPresentation(page)).view).toEqual(view)
		await page.keyboard.press('Escape')
		expect((await readPresentation(page)).running).toBe(false)
		expect(await readCamera(page)).toEqual(before)
	})
})

test.describe('Shift and 2 fits the selection', () => {
	test('Shift and 2 with an empty selection does nothing', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), base('B', 600, 100), base('C', 3000, 1800)],
			settings: FAR.settings,
		})
		await setCamera(page, { x: 50, y: 60, zoom: 1.3 })
		expect(await selectedIds(page)).toEqual([])
		const document = await readDocument(page)
		const history = await readHistory(page)
		await page.keyboard.press('Shift+2')
		expect(await readCamera(page)).toEqual({ x: 50, y: 60, zoom: 1.3 })
		expect(await selectedIds(page)).toEqual([])
		expect(await readDocument(page)).toEqual(document)
		expect(await readHistory(page)).toEqual(history)
	})
})

test.describe('Shift and 1 fits the content of the page', () => {
	test('Shift and 1 fits the content of the page', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, AWAY)
		await page.keyboard.press('Shift+1')
		const area = await areaSize(page)
		for (const box of [
			{ x: 100, y: 100, w: 200, h: 200 },
			{ x: 3000, y: 1800, w: 200, h: 200 },
		]) {
			const b = await inArea(page, box)
			expect(b.x).toBeGreaterThanOrEqual(0)
			expect(b.y).toBeGreaterThanOrEqual(0)
			expect(b.x + b.w).toBeLessThanOrEqual(area.w)
			expect(b.y + b.h).toBeLessThanOrEqual(area.h)
		}
		const { zoom } = await readCamera(page)
		await expect(level(page)).toHaveText(`${Math.round(zoom * 100)} %`)
	})

	test('The fit keeps 48 pixels around the content', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, AWAY)
		await page.keyboard.press('Shift+1')
		await expectFitted(page, FAR_BOX)
	})

	test('The fit centres the content', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, AWAY)
		await page.keyboard.press('Shift+1')
		await expectCentred(page, FAR_BOX)
	})

	test('A small content fits at most 800 %', async ({ page }) => {
		await seed(page, { shapes: [base('A', 500, 500, 10, 10)], settings: FAR.settings })
		await page.keyboard.press('Shift+1')
		expect((await readCamera(page)).zoom).toBe(8)
		await expectCentred(page, { x: 500, y: 500, w: 10, h: 10 })
	})

	test('A large content fits at least 5 %', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 0, 0), base('B', 100000, 0)],
			settings: FAR.settings,
		})
		await page.keyboard.press('Shift+1')
		expect((await readCamera(page)).zoom).toBe(0.05)
	})

	test('A connector with a free end is part of the content', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				connector('K', { shape: 'A', anchor: 'right' }, { x: 2500, y: 1500 }, 'straight'),
			],
			settings: FAR.settings,
		})
		await setCamera(page, AWAY)
		await page.keyboard.press('Shift+1')
		const area = await areaSize(page)
		for (const point of [
			{ x: 100, y: 100 },
			{ x: 300, y: 300 },
			{ x: 2500, y: 1500 },
		]) {
			const p = await inArea(page, { ...point, w: 0, h: 0 })
			expect(p.x).toBeGreaterThanOrEqual(47.99)
			expect(p.y).toBeGreaterThanOrEqual(47.99)
			expect(p.x).toBeLessThanOrEqual(area.w - 47.99)
			expect(p.y).toBeLessThanOrEqual(area.h - 47.99)
		}
		// The free end is the farthest point: it touches the margin.
		await expectFitted(page, { x: 100, y: 100, w: 2400, h: 1400 })
	})

	test('An empty page fits to 100 %', async ({ page }) => {
		await seed(page, { shapes: [], settings: FAR.settings })
		await setCamera(page, { x: 300, y: 200, zoom: 2.5 })
		await page.keyboard.press('Shift+1')
		const camera = await readCamera(page)
		expect(camera.zoom).toBe(1)
		const area = await areaSize(page)
		expect(camera.x + area.w / 2 / camera.zoom).toBeCloseTo(0, 6)
		expect(camera.y + area.h / 2 / camera.zoom).toBeCloseTo(0, 6)
	})

	test('The fit reads the current page only', async ({ page }) => {
		await seed(
			page,
			paged(
				FAR.shapes,
				[{ id: 'page-5', name: 'Page 2', shapes: [base('S', 900, 900, 200, 200)] }],
				{
					settings: FAR.settings,
				},
			),
		)
		await switchPage(page, 'page-5')
		await setCamera(page, AWAY)
		await page.keyboard.press('Shift+1')
		await expectFitted(page, { x: 900, y: 900, w: 200, h: 200 })
		await expectCentred(page, { x: 900, y: 900, w: 200, h: 200 })
	})
})

test.describe('Shift and 2 fits the selection', () => {
	test('Shift and 2 fits the selection', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), base('B', 700, 100), base('C', 3000, 1800)],
			settings: FAR.settings,
		})
		await click(page, { x: 100, y: 200 })
		await click(page, { x: 700, y: 200 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await page.keyboard.press('Shift+2')
		const box = { x: 100, y: 100, w: 800, h: 200 }
		await expectFitted(page, box)
		await expectCentred(page, box)
		const area = await areaSize(page)
		const c = await inArea(page, { x: 3000, y: 1800, w: 200, h: 200 })
		expect(c.x >= area.w || c.y >= area.h).toBe(true)
		expect(await selectedIds(page)).toEqual(['A', 'B'])
	})

	test('Shift and 2 fits a selected group', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...bar('a', undefined, 300, 200, 120, 40), group: 'g' },
				{ ...bar('b', undefined, 1800, 1400, 120, 40), group: 'g' },
				bar('f', undefined, 4000, 3000, 120, 40),
			],
			groups: [{ id: 'g' }],
			settings: FAR.settings,
		})
		await click(page, { x: 360, y: 220 })
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		await page.keyboard.press('Shift+2')
		const box = { x: 300, y: 200, w: 1620, h: 1240 }
		await expectFitted(page, box)
		await expectCentred(page, box)
	})
})

test.describe('The fit keys are the physical keys and act on the board', () => {
	test('The fit keys work on an AZERTY keyboard', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, AWAY)
		// An AZERTY keyboard types & on the physical key Digit1 with no Shift; with Shift it types 1.
		// The press the page receives is key `&` (the character a French layout gives there), code
		// Digit1, Shift held.
		await page.getByTestId('board').dispatchEvent('keydown', {
			key: '&',
			code: 'Digit1',
			shiftKey: true,
		})
		await expectFitted(page, FAR_BOX)
		await expectCentred(page, FAR_BOX)
	})

	test('A fit key works with a button of the page focused', async ({ page }) => {
		await seed(page, FAR)
		await setCamera(page, AWAY)
		await plus(page).focus()
		await expect(plus(page)).toBeFocused()
		await page.keyboard.press('Shift+1')
		await expectFitted(page, FAR_BOX)
		await expect(plus(page)).toBeFocused()
	})
})

test.describe('The fit keys are the physical keys and act on the board', () => {
	/** The world of the fixture with a Base far from the others, so that a fit moves the camera. */
	const WORLD_FAR = {
		...WORLD,
		shapes: [...WORLD.shapes, base('Z', 3000, 2400, 200, 200)],
	}

	test('A fit adds no undo step', async ({ page }) => {
		await seed(page, WORLD_FAR)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		expect((await readHistory(page)).undo).toBe(1)
		await page.keyboard.press('Shift+1')
		const fitted = await readCamera(page)
		expect(fitted.zoom).toBeLessThan(0.5)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect(await readCamera(page)).toEqual(fitted)
	})

	test('A fit keeps the redo stack and the selection', async ({ page }) => {
		await seed(page, WORLD_FAR)
		await drag(page, { x: 100, y: 200 }, { x: 130, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await undo(page)
		expect((await readHistory(page)).redo).toBe(1)
		await page.keyboard.press('Shift+1')
		expect((await readCamera(page)).zoom).toBeLessThan(0.5)
		expect((await readHistory(page)).redo).toBe(1)
		expect(await selectedIds(page)).toEqual(['A'])
		await redo(page)
		expect((await readShape(page, 'A')).x).toBe(130)
		expect(await selectedIds(page)).toEqual(['A'])
	})
})
