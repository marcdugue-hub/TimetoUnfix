import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	buildTtufx,
	click,
	openEditor,
	openFile,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	saveFile,
	screenBox,
	selectedIds,
	toScreen,
	undo,
} from './helpers'

/** The starting Base: the `base` row of the table of definitions, at the document origin. */
const STARTING = { id: 'base-0', kind: 'base', x: 0, y: 0, w: 416, h: 400 }

const boardArea = (page: Page) => page.getByTestId('board-area')

/** The geometry of the starting Base on the screen, from the document and the camera. */
async function drawnAt(page: Page) {
	const area = await boardArea(page).boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	return { area, box: await screenBox(page, STARTING.id) }
}

test.describe('A window opened without a file starts on one Base', () => {
	test('A fresh window holds one Fully Integrated Base', async ({ page }) => {
		await openEditor(page, '&starter=1')
		expect(await readShapes(page)).toEqual([STARTING])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		// The detail of the spec: no member, no label.
		expect(await readShape(page, STARTING.id)).not.toHaveProperty('parent')
		expect(await page.getByTestId(`text-${STARTING.id}`).count()).toBe(0)
	})

	test('Opening a file does not add the Base', async ({ page }) => {
		await openEditor(page, '&starter=1')
		// The window the file is opened from did start on the starting document.
		expect(await readShapes(page)).toEqual([STARTING])
		const file = buildTtufx({ document: { shapes: [base('A', 100, 100), base('B', 500, 100)] } })
		const opened = await openFile(page, file, 'plan.ttufx')
		expect((await readShapes(opened)).map((s) => s.id)).toEqual(['A', 'B'])
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
	})

	test('The test hook mode starts on an empty document', async ({ page }) => {
		await openEditor(page)
		expect(await readShapes(page)).toEqual([])
		expect(await readCamera(page)).toEqual({ x: 0, y: 0, zoom: 1 })
	})
})

test.describe('The starting Base is framed in the visible board area', () => {
	test('The Base is centred at 100 %', async ({ page }) => {
		await openEditor(page, '&starter=1')
		expect((await readCamera(page)).zoom).toBe(1)
		const { area, box } = await drawnAt(page)
		const centre = await toScreen(page, {
			x: STARTING.x + STARTING.w / 2,
			y: STARTING.y + STARTING.h / 2,
		})
		expect(centre.x).toBeCloseTo(area.x + area.width / 2, 1)
		expect(centre.y).toBeCloseTo(area.y + area.height / 2, 1)
		// Wide enough for the margin on each side, the visible board area only.
		expect(box.x - area.x).toBeGreaterThanOrEqual(32)
		expect(area.x + area.width - (box.x + box.w)).toBeGreaterThanOrEqual(32)
		expect(box.y - area.y).toBeGreaterThanOrEqual(32)
		expect(area.y + area.height - (box.y + box.h)).toBeGreaterThanOrEqual(32)
	})

	test('A small window fits the Base with the margin', async ({ page }) => {
		await page.setViewportSize({ width: 500, height: 360 })
		await openEditor(page, '&starter=1')
		const camera = await readCamera(page)
		expect(camera.zoom).toBeLessThan(1)
		const { area, box } = await drawnAt(page)
		// The whole Base is inside the area, centred, with the 32-pixel margin.
		expect(box.x - area.x).toBeGreaterThanOrEqual(32)
		expect(area.x + area.width - (box.x + box.w)).toBeGreaterThanOrEqual(32)
		expect(box.y - area.y).toBeGreaterThanOrEqual(32)
		expect(area.y + area.height - (box.y + box.h)).toBeGreaterThanOrEqual(32)
		const centre = await toScreen(page, {
			x: STARTING.x + STARTING.w / 2,
			y: STARTING.y + STARTING.h / 2,
		})
		expect(centre.x).toBeCloseTo(area.x + area.width / 2, 1)
		expect(centre.y).toBeCloseTo(area.y + area.height / 2, 1)
	})

	test('Resizing the window moves nothing', async ({ page }) => {
		await openEditor(page, '&starter=1')
		// The starting board is shown before the window changes.
		expect(await readShapes(page)).toEqual([STARTING])
		const camera = await readCamera(page)
		const document = await readDocument(page)
		await page.setViewportSize({ width: 800, height: 600 })
		await page.waitForTimeout(150)
		expect(await readCamera(page)).toEqual(camera)
		expect(await readDocument(page)).toEqual(document)
	})
})

test.describe('The starting Base is initial state, never an undo step', () => {
	test('Undo at start does nothing', async ({ page }) => {
		await openEditor(page, '&starter=1')
		// The board has just started on the starting document.
		expect(await readShapes(page)).toEqual([STARTING])
		const camera = await readCamera(page)
		const document = await readDocument(page)
		await undo(page)
		await page.waitForTimeout(50)
		expect(await readDocument(page)).toEqual(document)
		expect(await readCamera(page)).toEqual(camera)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('A deleted starting Base comes back by undo', async ({ page }) => {
		await openEditor(page, '&starter=1')
		// The outline of the ellipse at mid height: the left extreme of the box.
		await click(page, { x: STARTING.x, y: STARTING.y + STARTING.h / 2 })
		expect(await selectedIds(page)).toEqual([STARTING.id])
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toEqual([STARTING])
	})

	test('The starting Base is saved like any other shape', async ({ page }) => {
		await openEditor(page, '&starter=1')
		const file = await saveFile(page)
		expect(readTtufx(file.bytes).document.shapes).toEqual([STARTING])
	})
})
