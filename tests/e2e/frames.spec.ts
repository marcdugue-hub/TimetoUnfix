import { expect, type Page, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	base,
	chooseFrameRatio,
	chooseLanguage,
	click,
	copyShortcut,
	drag,
	duplicateShortcut,
	exportDialog,
	frame,
	frameChoice,
	frameNameCenter,
	framesOf,
	moveTo,
	openEditor,
	openPanel,
	pagesNamed,
	pasteShortcut,
	postIt,
	press,
	pressedTools,
	readDocument,
	readFrames,
	readHistory,
	readShapes,
	redo,
	release,
	rotationHandle,
	saveFile,
	scopeOption,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	setTextSizes,
	settingsWithSizes,
	slideNames,
	switchPage,
	toScreen,
	undo,
} from './helpers'

const BLUE = '#2f80ed'

/** Puts the camera at the zoom 100 %, the document point (x, y) at the top left of the board. */
async function at100(page: Page, x = -200, y = -50): Promise<void> {
	await setCamera(page, { x, y, zoom: 1 })
}

/** The frames of the document, in paint order. */
async function frames(page: Page) {
	return framesOf(await readShapes(page))
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A frame is a discreet marker drawn only while editing', () => {
	test('The frame is a thin dashed blue rectangle', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		const [drawn] = await readFrames(page)
		expect(drawn?.id).toBe('F')
		expect(drawn?.box).toEqual({ x: 0, y: 0, w: 1280, h: 720 })
		expect(drawn?.fill).toBe('none')
		expect(drawn?.stroke).toBe(BLUE)
		expect(drawn?.strokeWidth).toBe(1)
		expect(drawn?.dash).toBe('6 4')
		// The frame carries the name of its kind as its tooltip and its accessible name.
		expect(drawn?.label).toBe('Frame')
		expect(drawn?.title).toBe('Frame')
	})

	test('The name sits above the top left corner', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		const [drawn] = await readFrames(page)
		expect(drawn?.name).toBe('Intro')
		expect(drawn?.nameFill).toBe(BLUE)
		expect(drawn?.fontSize).toBe(12)
		expect(drawn?.nameX).toBe(drawn?.left)
		expect(drawn?.nameY).toBe((drawn?.top ?? 0) - 4)
	})

	test('The line and the name keep their screen size at every zoom', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' })] })
		for (const zoom of [2, 0.25]) {
			await setCamera(page, { x: -100, y: -100, zoom })
			const [drawn] = await readFrames(page)
			expect(drawn?.strokeWidth, `${zoom}`).toBe(1)
			expect(drawn?.dash, `${zoom}`).toBe('6 4')
			expect(drawn?.fontSize, `${zoom}`).toBe(12)
			expect(drawn?.box.w, `${zoom}`).toBeCloseTo(640, 6)
		}
	})

	test('A frame casts no shadow', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 100, 100)],
			settings: { nonOverlap: true, shadows: true },
		})
		await expect(page.locator('[data-shape-id="P"] [data-part="surface"][filter]')).toHaveCount(1)
		const [drawn] = await readFrames(page)
		expect(drawn?.id).toBe('F')
		expect(drawn?.shadow).toBe(false)
		// The frame is not a shape group of the board: nothing of it is in the drawn shapes.
		await expect(page.locator('[data-shape-id="F"]')).toHaveCount(0)
	})
})

test.describe('The Frame tile creates a frame of the document ratio', () => {
	test('A click places a frame of the default size', async ({ page }) => {
		await setCamera(page, { x: 1500, y: 700, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 2000, y: 1000 })
		const [f] = await frames(page)
		expect(f).toMatchObject({ x: 1360, y: 640, w: 1280, h: 720 })
		expect(await selectedIds(page)).toEqual([f?.id])
		expect(await pressedTools(page)).toEqual([])
		expect((await readFrames(page)).map((d) => d.id)).toEqual([f?.id])
	})

	test('A click in a 4:3 document places a 960 by 720 frame', async ({ page }) => {
		await seed(page, { shapes: [], settings: { nonOverlap: true, frameRatio: '4:3' } })
		await setCamera(page, { x: 1500, y: 700, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 2000, y: 1000 })
		const [f] = await frames(page)
		expect(f).toMatchObject({ x: 1520, y: 640, w: 960, h: 720 })
	})

	test('A drag draws a frame with the locked ratio', async ({ page }) => {
		await at100(page)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 900, y: 200 })
		const [f] = await frames(page)
		expect(f).toMatchObject({ x: 100, y: 100, w: 800, h: 450 })
		expect(await selectedIds(page)).toEqual([f?.id])
		expect((await readFrames(page))[0]?.box).toEqual({ x: 100, y: 100, w: 800, h: 450 })
	})

	test('A tall drag takes its width from the height', async ({ page }) => {
		await at100(page, -300, 50)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 200, y: 700 })
		const [f] = await frames(page)
		expect(f?.x).toBe(100)
		expect(f?.y).toBe(100)
		expect(f?.h).toBeCloseTo(600, 6)
		expect(f?.w).toBeCloseTo((600 * 16) / 9, 6)
	})

	test('A drag towards the top left draws from the press', async ({ page }) => {
		await at100(page)
		await armTool(page, 'frame')
		await drag(page, { x: 900, y: 550 }, { x: 100, y: 100 })
		const [f] = await frames(page)
		expect(f).toMatchObject({ x: 100, y: 100, w: 800, h: 450 })
	})

	test('A short drag gives the minimum size', async ({ page }) => {
		await at100(page)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 120, y: 110 })
		const [f] = await frames(page)
		expect(f).toMatchObject({ x: 100, y: 100, w: 160, h: 90 })
	})

	test('Escape cancels the drawing of a frame', async ({ page }) => {
		await at100(page)
		const before = await readHistory(page)
		await armTool(page, 'frame')
		await press(page, { x: 100, y: 100 })
		await moveTo(page, { x: 600, y: 300 })
		expect(await frames(page)).toHaveLength(1)
		await page.keyboard.press('Escape')
		await release(page)
		expect(await frames(page)).toHaveLength(0)
		expect(await readFrames(page)).toHaveLength(0)
		expect(await pressedTools(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
	})
})

test.describe('A frame lies behind every other shape', () => {
	test('A frame is drawn behind a Base', async ({ page }) => {
		await at100(page)
		await seed(page, { shapes: [base('B', 200, 100, 600, 400)] })
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		const kinds = (await readShapes(page)).map((s) => s.kind)
		expect(kinds).toEqual(['frame', 'base'])
		// The frame layer is drawn under the shapes layer of the board.
		const under = await page.evaluate(() => {
			const f = document.querySelector('[data-part="frame"]')
			const b = document.querySelector('[data-shape-id="B"]')
			return !!f && !!b && (f.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
		})
		expect(under).toBe(true)
	})

	test('A frame created after a Post-it stays behind it', async ({ page }) => {
		await at100(page)
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		expect((await readShapes(page)).map((s) => s.id)).toEqual([(await frames(page))[0]?.id, 'P'])
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
	})
})

test.describe('A new frame is named Frame N in the language of the document', () => {
	test('The first frame is named Frame 1', async ({ page }) => {
		await at100(page)
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		expect((await frames(page)).map((f) => f.name)).toEqual(['Frame 1'])
		expect((await readFrames(page)).map((f) => f.name)).toEqual(['Frame 1'])
	})

	test('A French document names it Cadre 1', async ({ page }) => {
		await seed(page, { shapes: [], language: 'fr' })
		await at100(page)
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		expect((await frames(page)).map((f) => f.name)).toEqual(['Cadre 1'])
	})

	test('The number is the smallest one free on the page', async ({ page }) => {
		await setCamera(page, { x: -3000, y: 0, zoom: 0.1 })
		for (const x of [1000, 3000, 5000]) {
			await armTool(page, 'frame')
			await click(page, { x, y: 1000 })
		}
		expect((await frames(page)).map((f) => f.name)).toEqual(['Frame 1', 'Frame 2', 'Frame 3'])
		const first = (await frames(page))[0]?.id
		// Select the first one by its line and delete it.
		await click(page, { x: 365, y: 1000 })
		expect(await selectedIds(page)).toEqual([first])
		await page.keyboard.press('Delete')
		await armTool(page, 'frame')
		await click(page, { x: 7000, y: 1000 })
		expect((await frames(page)).map((f) => f.name)).toEqual(['Frame 2', 'Frame 3', 'Frame 1'])
	})
})

test.describe('A new frame is named Frame N in the language of the document', () => {
	test('Each page counts its own frames', async ({ page }) => {
		await seed(
			page,
			pagesNamed(['A', 'B'], [[frame({ id: 'F', x: 0, y: 0, name: 'Frame 1' })], []]),
		)
		await switchPage(page, 'p2')
		await at100(page)
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		expect((await frames(page)).map((f) => f.name)).toEqual(['Frame 1'])
	})

	test('The name keeps its language', async ({ page }) => {
		await seed(page, { shapes: [], language: 'en' })
		await at100(page)
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		await chooseLanguage(page, 'fr')
		await armTool(page, 'frame')
		await click(page, { x: 600, y: 600 })
		expect((await frames(page)).map((f) => f.name)).toEqual(['Frame 1', 'Cadre 1'])
	})
})

test.describe('A frame is selected by its border and its name', () => {
	/** A frame of 1280 by 720 at (0, 0) named "Intro", at the zoom 100 %. */
	async function intro(page: Page, more: Shape[] = []): Promise<void> {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), ...more] })
		await at100(page)
	}

	test('A click on the border selects the frame', async ({ page }) => {
		await intro(page)
		await click(page, { x: 3, y: 300 })
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('A click on the name selects the frame', async ({ page }) => {
		await intro(page)
		const at = await frameNameCenter(page, 'F')
		await page.mouse.click(at.x, at.y)
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('A click inside the frame selects what lies under it', async ({ page }) => {
		await intro(page, [bar('C', undefined, 300, 300, 300, 44)])
		await click(page, { x: 450, y: 322 })
		expect(await selectedIds(page)).toEqual(['C'])
	})

	test('A click inside an empty frame clears the selection', async ({ page }) => {
		await intro(page)
		await click(page, { x: 3, y: 300 })
		expect(await selectedIds(page)).toEqual(['F'])
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A rectangle inside a frame does not select it', async ({ page }) => {
		await intro(page, [postIt('P', 300, 200, 100, 100), postIt('Q', 500, 200, 100, 100)])
		await drag(page, { x: 200, y: 100 }, { x: 700, y: 400 })
		expect((await selectedIds(page)).sort()).toEqual(['P', 'Q'])
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0 })
	})

	test('A rectangle around the frame selects it', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' }),
				postIt('P', 100, 100),
			],
		})
		await at100(page)
		await drag(page, { x: -100, y: -40 }, { x: 700, y: 400 })
		expect((await selectedIds(page)).sort()).toEqual(['F', 'P'])
	})

	test('The hit band keeps its screen size', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' })] })
		await setCamera(page, { x: -100, y: -50, zoom: 2 })
		// 5 and then 10 screen pixels inside the top edge, that is 2.5 and 5 document units.
		await click(page, { x: 200, y: 2.5 })
		expect(await selectedIds(page)).toEqual(['F'])
		await click(page, { x: 200, y: 5 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('Select all selects the frames', async ({ page }) => {
		await intro(page, [bar('C', undefined, 300, 300, 300, 44)])
		await selectAllShortcut(page)
		expect((await selectedIds(page)).sort()).toEqual(['C', 'F'])
	})
})

test.describe('A frame is a discreet marker drawn only while editing', () => {
	test('A selected frame shows no rotation handle and no connection handle', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		await click(page, { x: 3, y: 300 })
		expect(await selectedIds(page)).toEqual(['F'])
		expect(await rotationHandle(page)).toBeNull()
		await expect(page.locator('[data-part="connection-handle"]')).toHaveCount(0)
	})
})

test.describe('Moving a frame moves nothing else', () => {
	test('Dragging the border moves the frame alone', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 300, 300, 300, 44),
			],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await drag(page, { x: 1, y: 300 }, { x: 101, y: 300 })
		expect((await frames(page))[0]).toMatchObject({ x: 100, y: 0 })
		expect((await readShapes(page)).find((s) => s.id === 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('The arrow keys move a selected frame', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 300, 300, 300, 44),
			],
		})
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await page.keyboard.press('ArrowRight')
		const [f] = await frames(page)
		expect(f?.x ?? 0).toBeGreaterThan(0)
		expect(f?.y).toBe(0)
		expect((await readShapes(page)).find((s) => s.id === 'C')).toMatchObject({ x: 300, y: 300 })
	})

	test('A Base moves across a frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' }), base('B', 750, 100)],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await drag(page, { x: 850, y: 200 }, { x: 320, y: 180 })
		expect((await readShapes(page)).find((s) => s.id === 'B')).toMatchObject({ x: 220, y: 80 })
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0 })
	})

	test('A frame is never a parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				{ id: 'T', kind: 'text', x: 300, y: 300, w: 200, h: 21, text: 'Plan' },
			],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await drag(page, { x: 1, y: 300 }, { x: 101, y: 300 })
		const text = (await readShapes(page)).find((s) => s.id === 'T')
		expect(text).toMatchObject({ x: 300, y: 300 })
		expect(text?.parent).toBeUndefined()
	})
})

test.describe('A frame keeps the ratio of the document when it is resized', () => {
	/** A frame of 1280 by 720 at (0, 0), selected by its border, the whole frame on the screen. */
	async function selected(page: Page, ratio: '16:9' | '4:3' = '16:9'): Promise<void> {
		const w = ratio === '16:9' ? 1280 : 960
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, w, h: 720, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false, frameRatio: ratio },
		})
		// The frame does not fit the window at 100 %: the scenarios run at 50 %, the pointer moving
		// by the same document distances.
		await setCamera(page, { x: -200, y: -100, zoom: 0.5 })
		await click(page, { x: 3, y: 300 })
		expect(await selectedIds(page)).toEqual(['F'])
	}

	test('A selected frame shows four corner handles', async ({ page }) => {
		await selected(page)
		for (const name of ['tl', 'tr', 'br', 'bl'])
			await expect(page.getByTestId(`handle-${name}`), name).toHaveCount(1)
		for (const name of ['t', 'r', 'b', 'l'])
			await expect(page.getByTestId(`handle-${name}`), name).toHaveCount(0)
	})

	test('Dragging a corner keeps the ratio', async ({ page }) => {
		await selected(page)
		await drag(page, { x: 1280, y: 720 }, { x: 1600, y: 900 })
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0, w: 1600, h: 900 })
	})

	test('Dragging a corner inwards keeps the ratio', async ({ page }) => {
		await selected(page)
		await drag(page, { x: 1280, y: 720 }, { x: 640, y: 360 })
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0, w: 640, h: 360 })
	})

	test('The minimum size of a frame', async ({ page }) => {
		await selected(page, '4:3')
		await drag(page, { x: 960, y: 720 }, { x: 10, y: 10 })
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0, w: 160, h: 120 })
	})
})

test.describe('The frame ratio of the document re-fits every frame', () => {
	test('Changing the ratio re-fits every frame', async ({ page }) => {
		await seed(
			page,
			pagesNamed(
				['A', 'B'],
				[
					[frame({ id: 'F', x: 0, y: 0, name: 'Frame 1' })],
					[frame({ id: 'G', x: 0, y: 0, name: 'Frame 1' })],
				],
			),
		)
		await chooseFrameRatio(page, '4:3')
		const doc = await readDocument(page)
		const all = [...(doc.shapes ?? []), ...(doc.pages ?? []).flatMap((p) => p.shapes ?? [])]
		const boxes = framesOf(all).map((f) => [f.id, f.x, f.y, f.w, f.h])
		expect(boxes).toEqual(
			expect.arrayContaining([
				['F', 0, 0, 1280, 960],
				['G', 0, 0, 1280, 960],
			]),
		)
	})

	test('Changing the ratio is not an undo step', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await drag(page, { x: 1, y: 300 }, { x: 101, y: 300 })
		expect((await readHistory(page)).undo).toBe(1)
		await chooseFrameRatio(page, '4:3')
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0, w: 1280, h: 960 })
		expect((await readDocument(page)).settings?.frameRatio).toBe('4:3')
	})

	test('Changing the ratio marks the document modified', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		await chooseFrameRatio(page, '4:3')
		expect(await page.title()).toBe('• TimeToUnfix')
	})

	test('A new frame follows the ratio of the document', async ({ page }) => {
		await chooseFrameRatio(page, '4:3')
		await at100(page)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 900, y: 200 })
		expect((await frames(page))[0]).toMatchObject({ x: 100, y: 100, w: 800, h: 600 })
	})

	test('An undone resize takes the current ratio', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: -200, y: -100, zoom: 0.5 })
		await click(page, { x: 3, y: 300 })
		await drag(page, { x: 1280, y: 720 }, { x: 1600, y: 900 })
		expect((await frames(page))[0]).toMatchObject({ w: 1600, h: 900 })
		await chooseFrameRatio(page, '4:3')
		await undo(page)
		expect((await frames(page))[0]).toMatchObject({ w: 1280, h: 960 })
	})
})

test.describe('Double clicking the name renames the frame', () => {
	const field = (page: Page) => page.getByTestId('frame-name-field')

	/** A frame named `name` at (0, 0) on the screen, and its name double clicked. */
	async function openField(page: Page, name = 'Frame 1'): Promise<void> {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name })] })
		await at100(page)
		const at = await frameNameCenter(page, 'F')
		await page.mouse.dblclick(at.x, at.y)
		await expect(field(page)).toBeVisible()
	}

	async function nameOfF(page: Page): Promise<string | undefined> {
		return (await frames(page)).find((f) => f.id === 'F')?.name
	}

	test('A double click on the name opens the field', async ({ page }) => {
		await openField(page)
		await expect(field(page)).toHaveValue('Frame 1')
		await expect(field(page)).toBeFocused()
		await expect(field(page)).toHaveAccessibleName('Frame name')
		const selected = await field(page).evaluate((n) => {
			const input = n as HTMLInputElement
			return (input.selectionEnd ?? 0) - (input.selectionStart ?? 0)
		})
		expect(selected).toBe('Frame 1'.length)
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('Enter applies the name', async ({ page }) => {
		await openField(page)
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await expect(field(page)).toHaveCount(0)
		expect(await nameOfF(page)).toBe('Intro')
		expect((await readFrames(page))[0]?.name).toBe('Intro')
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('Escape keeps the name', async ({ page }) => {
		await openField(page)
		const before = await readHistory(page)
		await page.keyboard.type('Intro')
		await page.keyboard.press('Escape')
		await expect(field(page)).toHaveCount(0)
		expect(await nameOfF(page)).toBe('Frame 1')
		expect(await readHistory(page)).toEqual(before)
	})

	test('A press outside the field applies the name', async ({ page }) => {
		await openField(page)
		await page.keyboard.type('Target')
		// An empty place of the board, inside the frame and away from its line.
		await click(page, { x: 900, y: 400 })
		await expect(field(page)).toHaveCount(0)
		expect(await nameOfF(page)).toBe('Target')
	})

	test('The name is trimmed and cut at 80 characters', async ({ page }) => {
		await openField(page)
		await page.keyboard.type('  Target  ')
		await page.keyboard.press('Enter')
		expect(await nameOfF(page)).toBe('Target')
		const at = await frameNameCenter(page, 'F')
		await page.mouse.dblclick(at.x, at.y)
		await expect(field(page)).toBeVisible()
		const long = 'abcdefghij'.repeat(10)
		await field(page).fill(long)
		await page.keyboard.press('Enter')
		expect(await nameOfF(page)).toBe(long.slice(0, 80))
	})

	test('An empty name keeps the former name', async ({ page }) => {
		await openField(page, 'Intro')
		const before = await readHistory(page)
		await page.keyboard.press('Backspace')
		await page.keyboard.type('   ')
		await page.keyboard.press('Enter')
		expect(await nameOfF(page)).toBe('Intro')
		expect(await readHistory(page)).toEqual(before)
	})

	test('The keys of the board do nothing while the field is open', async ({ page }) => {
		await openField(page)
		await page.keyboard.press('Delete')
		await selectAllShortcut(page)
		expect(await frames(page)).toHaveLength(1)
		await expect(field(page)).toBeVisible()
		expect(await selectedIds(page)).toEqual(['F'])
	})

	test('A double click on the line opens nothing', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Frame 1' })] })
		await at100(page)
		const at = await toScreen(page, { x: 2, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await selectedIds(page)).toEqual(['F'])
		await expect(field(page)).toHaveCount(0)
	})

	test('Renaming is one undo step', async ({ page }) => {
		await openField(page)
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await undo(page)
		expect(await nameOfF(page)).toBe('Frame 1')
		await redo(page)
		expect(await nameOfF(page)).toBe('Intro')
	})

	test('A rename on the board is shown in the panel', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Frame 1' })] })
		await at100(page)
		await openPanel(page)
		expect(await slideNames(page)).toEqual(['Frame 1'])
		const at = await frameNameCenter(page, 'F')
		await page.mouse.dblclick(at.x, at.y)
		await expect(field(page)).toBeVisible()
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await expect.poll(() => slideNames(page)).toEqual(['Intro'])
	})
})

test.describe('Copying, pasting, duplicating and deleting a frame', () => {
	test('Delete removes a frame and leaves what lies in it', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 300, 300, 300, 44),
			],
		})
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
		expect((await readShapes(page))[0]).toMatchObject({ x: 300, y: 300 })
	})

	test('A pasted frame keeps its name and goes behind every shape', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await copyShortcut(page)
		await pasteShortcut(page)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['frame', 'frame', 'postIt'])
		expect(framesOf(shapes).map((f) => f.name)).toEqual(['Intro', 'Intro'])
		expect(await selectedIds(page)).toEqual([shapes[1]?.id])
	})

	test('Duplicating a frame', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await duplicateShortcut(page)
		const all = await frames(page)
		expect(all).toHaveLength(2)
		expect(all[1]).toMatchObject({ name: 'Intro', w: 1280, h: 720 })
		expect(await selectedIds(page)).toEqual([all[1]?.id])
	})

	test('Alt and a drag duplicate a frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 1, y: 300 }, { x: 201, y: 300 })
		await page.keyboard.up('Alt')
		const all = await frames(page)
		expect(all).toHaveLength(2)
		expect(all[0]).toMatchObject({ id: 'F', x: 0, y: 0 })
		expect(all[1]).toMatchObject({ name: 'Intro', x: 200, y: 0 })
	})
})

test.describe('Every frame gesture is one undo step', () => {
	test('Creating a frame by a click is one undo step', async ({ page }) => {
		await at100(page)
		await armTool(page, 'frame')
		await click(page, { x: 500, y: 300 })
		const [made] = await frames(page)
		await undo(page)
		expect(await frames(page)).toHaveLength(0)
		await redo(page)
		expect(await frames(page)).toEqual([made])
	})

	test('Drawing a frame is one undo step', async ({ page }) => {
		await at100(page)
		const before = await readHistory(page)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 900, y: 200 })
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await frames(page)).toHaveLength(0)
		expect(await readHistory(page)).toEqual({ undo: before.undo, redo: 1 })
	})

	test('Moving a frame is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false },
		})
		await at100(page)
		await drag(page, { x: 1, y: 300 }, { x: 101, y: 300 })
		await undo(page)
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0 })
	})

	test('Resizing a frame is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: -200, y: -100, zoom: 0.5 })
		await click(page, { x: 3, y: 300 })
		await drag(page, { x: 1280, y: 720 }, { x: 1600, y: 900 })
		await undo(page)
		expect((await frames(page))[0]).toMatchObject({ x: 0, y: 0, w: 1280, h: 720 })
	})

	test('Deleting a frame is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await page.keyboard.press('Delete')
		await undo(page)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.id)).toEqual(['F', 'P'])
		expect(shapes[0]).toMatchObject({ name: 'Intro', x: 0, y: 0 })
	})

	test('Pasting a frame is one undo step', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await copyShortcut(page)
		await pasteShortcut(page)
		expect(await frames(page)).toHaveLength(2)
		await undo(page)
		expect((await frames(page)).map((f) => f.id)).toEqual(['F'])
	})
})

test.describe('The selection bar of a frame offers its export', () => {
	const exportFrame = (page: Page) => page.getByTestId('frame-export')

	test('A selected frame shows the Export frame button', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await at100(page)
		await click(page, { x: 3, y: 300 })
		await expect(page.getByTestId('frame-toolbar')).toBeVisible()
		// Export frame, then the Lock button that ends every bar (change lock-button-placement).
		await expect(page.getByTestId('frame-toolbar').getByRole('button')).toHaveCount(2)
		await expect(page.getByTestId('frame-toolbar').getByRole('button').first()).toHaveAttribute(
			'data-testid',
			'frame-export',
		)
		await expect(exportFrame(page)).toHaveAccessibleName('Export frame')
	})

	test('Export frame opens the dialog on the frame', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F1', x: 0, y: 0, w: 640, h: 360, name: 'Intro' }),
				frame({ id: 'F2', x: 0, y: 400, w: 640, h: 360, name: 'Detail' }),
				postIt('P', 1000, 300),
			],
		})
		await at100(page)
		await click(page, { x: 2, y: 600 })
		expect(await selectedIds(page)).toEqual(['F2'])
		await exportFrame(page).click()
		await expect(exportDialog(page)).toBeVisible()
		await expect(scopeOption(page, 'frame')).toBeChecked()
		await expect(frameChoice(page)).toHaveValue('F2')
	})

	test('A frame among several selected shapes shows no frame bar', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300)],
		})
		await at100(page)
		await selectAllShortcut(page)
		expect((await selectedIds(page)).sort()).toEqual(['F', 'P'])
		await expect(exportFrame(page)).toHaveCount(0)
	})
})

test.describe('The name of a frame follows the frame names size of the document', () => {
	test('Frame names at 16 are drawn at 16 screen pixels at any zoom', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' })] })
		await at100(page)
		await setTextSizes(page, { frameName: 16 })
		for (const zoom of [1, 2, 0.25]) {
			await setCamera(page, { x: -100, y: -100, zoom })
			await expect.poll(async () => (await readFrames(page))[0]?.fontSize, `${zoom}`).toBe(16)
			const [drawn] = await readFrames(page)
			expect(drawn?.nameY, `${zoom}`).toBe((drawn?.top ?? 0) - 4)
			expect(drawn?.nameX, `${zoom}`).toBe(drawn?.left)
		}
	})

	test('Without a frame names size the name keeps 12', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' })] })
		await at100(page)
		const [drawn] = await readFrames(page)
		expect(drawn?.fontSize).toBe(12)
	})

	test('A larger name is hit on its whole width', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Introduction' })],
			settings: settingsWithSizes({ frameName: 24 }),
		})
		await at100(page)
		const [drawn] = await readFrames(page)
		expect(drawn?.fontSize).toBe(24)
		const box = await page
			.locator('[data-part="frame"][data-shape="F"] [data-part="frame-name"]')
			.boundingBox()
		if (!box) throw new Error('the name is not drawn')
		// The last letter: just inside the right end of the drawn name, at its middle.
		await page.mouse.click(box.x + box.width - 3, box.y + box.height / 2)
		expect(await selectedIds(page)).toEqual(['F'])
	})
})
