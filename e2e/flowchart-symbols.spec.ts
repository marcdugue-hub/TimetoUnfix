import { expect, type Page, test } from '@playwright/test'
import {
	armTool,
	click,
	copyShortcut,
	decodePng,
	drag,
	dragRect,
	dragShapeBy,
	editingId,
	exportScoped,
	labelFrame,
	make,
	NO_SHADOWS,
	openEditor,
	part,
	pasteShortcut,
	readShape,
	readShapes,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	svgQuery,
	svgText,
	toScreen,
	viewBoxOfFile,
	watchClipboard,
} from './helpers'

const START = 'shapeStart'
const SUBPROCESS = 'shapeSubprocess'
const disc = (page: Page, id: string) => part(page, id, 'flowchart-disc')
const insets = (page: Page, id: string) => part(page, id, 'subprocess-inset')
const center = { x: 400, y: 300 }

async function place(page: Page, kind: string, at: { x: number; y: number }) {
	await expect(page.getByTestId(`palette-${kind}`)).toBeVisible()
	return make(page, kind, at)
}

async function expectCircles(page: Page, id: string, diameter: number) {
	const ring = part(page, id, 'body')
	await expect(ring).toHaveAttribute('r', String(diameter / 2))
	await expect(ring).toHaveAttribute('fill', 'none')
	await expect(ring).toHaveAttribute('stroke', '#000000')
	for (const axis of ['cx', 'cy']) {
		await expect(ring).toHaveAttribute(axis, String(diameter / 2))
		await expect(disc(page, id)).toHaveAttribute(axis, String(diameter / 2))
	}
	await expect(disc(page, id)).toHaveAttribute('r', String((diameter * 5) / 16))
}

async function expectInsets(page: Page, id: string, width: number, height: number) {
	await expect(insets(page, id)).toHaveCount(2)
	for (const [i, x] of [5, width - 5].entries()) {
		const line = insets(page, id).nth(i)
		for (const key of ['x1', 'x2']) await expect(line).toHaveAttribute(key, String(x))
		await expect(line).toHaveAttribute('y1', '0')
		await expect(line).toHaveAttribute('y2', String(height))
	}
}

async function choose(page: Page, control: string, option: string) {
	await page.getByTestId(control).click()
	await page.getByTestId(option).click()
}

async function editAt(page: Page, x: number, y: number, id: string) {
	const at = await toScreen(page, { x, y })
	await page.mouse.dblclick(at.x, at.y)
	await expect.poll(() => editingId(page)).toBe(id)
}

async function writeLabel(page: Page, text: string) {
	await page.keyboard.type(text)
	await page.keyboard.press('Escape')
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, { shapes: [], settings: { ...NO_SHADOWS, guides: false } })
})

test.describe('Start is a ring with a fillable disc', () => {
	test('Clicking places Start at its default size', async ({ page }) => {
		const id = await place(page, START, center)
		expect(await readShape(page, id)).toMatchObject({
			kind: START,
			x: 368,
			y: 268,
			w: 64,
			h: 64,
		})
		expect(await selectedIds(page)).toEqual([id])
		await expectCircles(page, id, 64)
		await expect(disc(page, id)).toHaveAttribute('fill', '#000000')
		await expect(part(page, id, 'label')).toHaveCount(0)
	})

	test('Drawing and resizing keep Start circular', async ({ page }) => {
		await expect(page.getByTestId(`palette-${START}`)).toBeVisible()
		await armTool(page, START)
		await drag(page, { x: 380, y: 260 }, { x: 500, y: 320 })
		const [shape] = await readShapes(page)
		expect(shape).toMatchObject({ kind: START, x: 380, y: 260, w: 120, h: 120 })
		if (!shape) throw new Error('Start was not drawn')
		await expectCircles(page, shape.id, 120)
		await drag(page, { x: 500, y: 320 }, { x: 540, y: 320 })
		const resized = await readShape(page, shape.id)
		expect(resized.w).toBeGreaterThan(120)
		expect(resized.h).toBe(resized.w)
		await expectCircles(page, shape.id, resized.w)
	})

	test('Start picks on its painted figure', async ({ page }) => {
		const below = await make(page, 'shapeRect', center)
		await click(page, { x: 600, y: 300 })
		const id = await place(page, START, center)
		await click(page, { x: 600, y: 300 })
		await click(page, center)
		expect(await selectedIds(page)).toEqual([id])
		await click(page, { x: 600, y: 300 })
		await click(page, { x: 425, y: 300 })
		expect(await selectedIds(page)).toEqual([below])
		// Isolate the same figure so the press starts a marquee rather than moving the rectangle.
		const start = await readShape(page, id)
		await seed(page, { shapes: [start] })
		await dragRect(page, { x: 424, y: 297 }, { x: 427, y: 304 })
		expect(await selectedIds(page)).toEqual([])
		await dragRect(page, { x: 440, y: 294 }, { x: 427, y: 306 })
		expect(await selectedIds(page)).toEqual([id])
		await page.getByTestId('shape-no-fill').click()
		await click(page, { x: 600, y: 300 })
		await click(page, center)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Fill affects only the disc of Start', async ({ page }) => {
		const id = await place(page, START, center)
		const ring = part(page, id, 'body')
		await page.getByTestId('shape-fill').click()
		await expect(page.getByTestId('color-000000')).toHaveAttribute('aria-pressed', 'true')
		await page.getByTestId('color-d6edfe').click()
		await expect(disc(page, id)).toHaveAttribute('fill', '#d6edfe')
		await expect(ring).toHaveAttribute('fill', 'none')
		const noFill = page.getByTestId('shape-no-fill')
		await noFill.click()
		await expect(disc(page, id)).toHaveAttribute('fill', 'none')
		await expect(ring).toHaveAttribute('stroke', '#000000')
		await noFill.click()
		await expect(disc(page, id)).toHaveAttribute('fill', '#d6edfe')
		await choose(page, 'shape-fill', 'color-000000')
		await expect(disc(page, id)).toHaveAttribute('fill', '#000000')
		await expect(ring).toHaveAttribute('fill', 'none')
		expect(await readShape(page, id)).not.toHaveProperty('fill')
	})
})
