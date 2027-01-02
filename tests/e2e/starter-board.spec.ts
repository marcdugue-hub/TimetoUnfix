import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	base,
	buildTtufx,
	click,
	eventLog,
	make,
	openEditor,
	openFile,
	part,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	saveFile,
	screenBox,
	selectedIds,
	toScreen,
	undo,
} from './helpers'

/**
 * The starting Base: the `baseStronglyAligned` row of the table of definitions (change
 * `new-document-defaults`), at the document origin.
 */
const STARTING = {
	id: 'baseStronglyAligned-0',
	kind: 'baseStronglyAligned',
	x: 0,
	y: 0,
	w: 416,
	h: 400,
}

const boardArea = (page: Page) => page.getByTestId('board-area')

/** Asserts that a document holds exactly the starting Base, with no parent and no label. */
function expectOnlyStartingBase(shapes: Shape[]): void {
	expect(shapes).toHaveLength(1)
	expect(shapes[0]).toMatchObject(STARTING)
	expect(shapes[0]?.parent ?? undefined).toBeUndefined()
	expect(shapes[0]?.text ?? undefined).toBeUndefined()
}

/** The geometry of the starting Base on the screen, from the document and the camera. */
async function drawnAt(page: Page) {
	const area = await boardArea(page).boundingBox()
	if (!area) throw new Error('the board area is not drawn')
	return { area, box: await screenBox(page, STARTING.id) }
}

test.describe('A window opened without a file starts on one Strongly Aligned Base', () => {
	test('A fresh window holds one Strongly Aligned Base', async ({ page }) => {
		await openEditor(page, '&starter=1')
		expectOnlyStartingBase(await readShapes(page))
		// The long-dash outline of the Strongly Aligned type, not the solid one (V8 of the visual norm).
		await expect(part(page, STARTING.id, 'body')).toHaveAttribute('stroke-dasharray', '14 8')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await page.getByTestId(`text-${STARTING.id}`).count()).toBe(0)
	})

	test('Opening a file does not add the Base', async ({ page }) => {
		await openEditor(page, '&starter=1')
		// The window the file is opened from did start on the starting document.
		expectOnlyStartingBase(await readShapes(page))
		const file = buildTtufx({ document: { shapes: [base('A', 100, 100), base('B', 500, 100)] } })
		const opened = await openFile(page, file, 'plan.ttufx')
		const shapes = await readShapes(opened)
		expect(shapes.map((s) => s.id)).toEqual(['A', 'B'])
		// No starting Base of any type, whatever its identity.
		expect(shapes.some((s) => s.id.endsWith('-0'))).toBe(false)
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
		// The camera is placed by one recorded input, as every camera change is (decision 0020).
		expect((await eventLog(page)).map((e) => e.type)).toEqual(['setCamera'])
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
		expectOnlyStartingBase(await readShapes(page))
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
		expectOnlyStartingBase(await readShapes(page))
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
		expectOnlyStartingBase(await readShapes(page))
		// One step each way: redo deletes it again, undo brings it back once more.
		await redo(page)
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expectOnlyStartingBase(await readShapes(page))
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('The next shape is numbered as after any first shape', async ({ page }) => {
		await openEditor(page, '&starter=1')
		const id = await make(page, 'baseStronglyAligned', { x: 700, y: 200 })
		expect(id).toBe('baseStronglyAligned-1')
		expect(await readShape(page, STARTING.id)).toMatchObject(STARTING)
		expect(await readShapes(page)).toHaveLength(2)
	})

	test('The starting Base is saved like any other shape', async ({ page }) => {
		await openEditor(page, '&starter=1')
		const file = await saveFile(page)
		expectOnlyStartingBase(readTtufx(file.bytes).document.shapes)
	})
})
