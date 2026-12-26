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

test.describe('Subprocess is a rectangle with two inset lines', () => {
	test('Clicking places Subprocess at its default size', async ({ page }) => {
		const id = await place(page, SUBPROCESS, center)
		expect(await readShape(page, id)).toMatchObject({
			kind: SUBPROCESS,
			x: 320,
			y: 250,
			w: 160,
			h: 100,
		})
		expect(await selectedIds(page)).toEqual([id])
		const outline = part(page, id, 'body')
		await expect(outline).toHaveAttribute('fill', '#ffffff')
		await expect(outline).toHaveAttribute('stroke', '#000000')
		await expect(outline).toHaveAttribute('rx', '4')
		await expectInsets(page, id, 160, 100)
		for (const line of await insets(page, id).all()) {
			await expect(line).toHaveAttribute('stroke', '#000000')
		}
	})

	test('Subprocess keeps the insets while it is resized and zoomed', async ({ page }) => {
		await expect(page.getByTestId(`palette-${SUBPROCESS}`)).toBeVisible()
		await armTool(page, SUBPROCESS)
		await drag(page, { x: 220, y: 170 }, { x: 400, y: 275 })
		const [shape] = await readShapes(page)
		expect(shape).toMatchObject({ kind: SUBPROCESS, x: 220, y: 170, w: 180, h: 105 })
		if (!shape) throw new Error('Subprocess was not drawn')
		await drag(page, { x: 400, y: 222.5 }, { x: 445, y: 222.5 })
		expect(await readShape(page, shape.id)).toMatchObject({ x: 220, y: 170, w: 225, h: 105 })
		for (const zoom of [1, 2]) {
			await setCamera(page, { x: 0, y: 0, zoom })
			await expectInsets(page, shape.id, 225, 105)
			// Compare centerlines, independently of the visible stroke width of each SVG element.
			const [leftEdge, rightEdge, leftLine, rightLine] = await page
				.locator(
					`[data-shape-id="${shape.id}"] [data-part="body"], [data-shape-id="${shape.id}"] [data-part="subprocess-inset"]`,
				)
				.evaluateAll(([body, left, right]) => {
					if (
						!(body instanceof SVGRectElement) ||
						!(left instanceof SVGLineElement) ||
						!(right instanceof SVGLineElement)
					)
						throw new Error('Subprocess is missing its rectangle or inset lines')
					const screenX = (element: SVGGraphicsElement, x: number) => {
						const matrix = element.getScreenCTM()
						if (!matrix) throw new Error('Subprocess has no screen transform')
						return new DOMPoint(x, 0).matrixTransform(matrix).x
					}
					const x = body.x.baseVal.value
					return [
						screenX(body, x),
						screenX(body, x + body.width.baseVal.value),
						screenX(left, left.x1.baseVal.value),
						screenX(right, right.x1.baseVal.value),
					] as const
				})
			expect(leftLine - leftEdge).toBeCloseTo(5 * zoom, 5)
			expect(rightEdge - rightLine).toBeCloseTo(5 * zoom, 5)
		}
	})

	test('Subprocess uses the rectangle style controls', async ({ page }) => {
		const id = await place(page, SUBPROCESS, center)
		for (const [trigger, option] of [
			['shape-stroke', 'color-bf3a39'],
			['shape-thickness', 'thickness-thick'],
			['shape-dash', 'dash-dotted'],
			['shape-fill', 'color-d6edfe'],
		] as const) {
			await choose(page, trigger, option)
		}
		const radius = page.getByTestId('shape-radius')
		const slider = await radius.boundingBox()
		if (!slider) throw new Error('Subprocess does not have a radius slider')
		await page.mouse.move(slider.x + slider.width * 0.15, slider.y + slider.height / 2)
		await page.mouse.down()
		await page.mouse.move(slider.x + slider.width * 0.65, slider.y + slider.height / 2, {
			steps: 8,
		})
		const value = Number(await radius.inputValue())
		expect(value).toBeGreaterThan(5)
		const body = part(page, id, 'body')
		await expect(body).toHaveAttribute('rx', String(value))
		await page.mouse.up()
		await expect(body).toHaveAttribute('fill', '#d6edfe')
		await page.getByTestId('shape-no-fill').click()
		await expect(body).toHaveAttribute('fill', 'none')
		for (const node of [body, ...(await insets(page, id).all())]) {
			await expect(node).toHaveAttribute('stroke', '#bf3a39')
			await expect(node).toHaveAttribute('stroke-width', '5')
			await expect(node).toHaveAttribute('stroke-dasharray', '5 20')
			await expect(node).toHaveAttribute('stroke-linecap', 'round')
		}
		await expect(insets(page, id)).toHaveCount(2)
		const insetOffset = value - Math.sqrt(value ** 2 - (value - 5) ** 2)
		for (const line of await insets(page, id).all()) {
			expect(Number(await line.getAttribute('y1'))).toBeCloseTo(insetOffset, 6)
			expect(Number(await line.getAttribute('y2'))).toBeCloseTo(100 - insetOffset, 6)
		}
	})
})

test.describe('Flowchart labels use their symbol placement', () => {
	test('Start opens a label below its circle', async ({ page }) => {
		const id = await place(page, START, center)
		await editAt(page, center.x, center.y, id)
		const frame = await page.getByTestId('text-editor-input').boundingBox()
		const ring = await part(page, id, 'body').boundingBox()
		if (!frame || !ring) throw new Error('Start did not open a label under its ring')
		expect(frame.y).toBeGreaterThan(ring.y + ring.height)
		await writeLabel(page, 'Begin')
		await expect(page.getByTestId(`text-${id}`)).toHaveText('Begin')
		const before = await labelFrame(page, id)
		expect(before.x + before.w / 2).toBeCloseTo(center.x, 3)
		expect(before.y).toBeGreaterThan(center.y + 32)
		await dragShapeBy(page, id, { x: 40, y: 30 })
		const moved = await readShape(page, id)
		const after = await labelFrame(page, id)
		expect(after.x - before.x).toBeCloseTo(40, 3)
		expect(after.y - before.y).toBeCloseTo(30, 3)
		await drag(
			page,
			{ x: moved.x + moved.w, y: moved.y + moved.h / 2 },
			{ x: moved.x + moved.w + 30, y: moved.y + moved.h / 2 },
		)
		const resized = await readShape(page, id)
		const resizedFrame = await labelFrame(page, id)
		expect(resizedFrame.x + resizedFrame.w / 2).toBeCloseTo(resized.x + resized.w / 2, 3)
		expect(resizedFrame.y).toBeGreaterThan(resized.y + resized.h)
		await editAt(page, resized.x + resized.w / 2, resized.y + resized.h / 2, id)
		await page.getByTestId('text-editor-input').press('ControlOrMeta+a')
		await page.keyboard.press('Backspace')
		await page.keyboard.press('Escape')
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
		await expectCircles(page, id, resized.w)
		expect(await readShape(page, id)).toMatchObject({ w: resized.w, h: resized.h })
	})

	test('Subprocess opens a label inside its rectangle', async ({ page }) => {
		const comparison = await make(page, 'shapeRect', { x: 700, y: 300 })
		await page.keyboard.press('Enter')
		await writeLabel(page, 'Work')
		const id = await place(page, SUBPROCESS, center)
		await page.keyboard.press('Enter')
		await expect.poll(() => editingId(page)).toBe(id)
		await writeLabel(page, 'Work')
		await expect(page.getByTestId(`text-${id}`)).toHaveText('Work')
		const frame = await labelFrame(page, id)
		const rectangle = await labelFrame(page, comparison)
		expect(frame).toEqual({ ...rectangle, x: rectangle.x - 300 })
		expect(await readShape(page, id)).toMatchObject({ w: 160, h: 100 })
	})
})

test.describe('Flowchart symbols survive clipboard and export', () => {
	async function placeAndLabel(page: Page) {
		const start = await place(page, START, { x: 350, y: 450 })
		await page.keyboard.press('Enter')
		await writeLabel(page, 'Begin')
		const sub = await place(page, SUBPROCESS, { x: 625, y: 280 })
		await page.keyboard.press('Enter')
		await writeLabel(page, 'Work')
		return { start, sub }
	}

	test('Clipboard paste preserves both flowchart symbols', async ({ page }) => {
		await watchClipboard(page)
		const { start, sub } = await placeAndLabel(page)
		await choose(page, 'shape-stroke', 'color-bf3a39')
		await page.getByTestId('shape-radius').fill('20')
		await click(page, { x: 350, y: 450 })
		await choose(page, 'shape-fill', 'color-d6edfe')
		await selectAllShortcut(page)
		await copyShortcut(page)
		await pasteShortcut(page)
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(4)
		for (const id of [start, sub]) {
			const { id: originalId, x, y, ...original } = await readShape(page, id)
			const copy = shapes.find((s) => s.kind === original.kind && s.id !== originalId)
			expect(copy).toMatchObject(original)
			if (!copy) throw new Error('Pasted symbol is missing')
			const frame = await labelFrame(page, id)
			const pasted = await labelFrame(page, copy.id)
			expect(pasted.x - copy.x).toBeCloseTo(frame.x - x, 3)
			expect(pasted.y - copy.y).toBeCloseTo(frame.y - y, 3)
		}
	})

	test('SVG export includes the drawings and both labels', async ({ page }) => {
		const { start, sub } = await placeAndLabel(page)
		await selectAllShortcut(page)
		const file = await exportScoped(page, 'selection', { format: 'svg', background: false })
		const xml = svgText(file)
		const [ring] = await svgQuery(page, xml, `[data-shape-id="${start}"] [data-part="body"]`)
		expect(ring?.attrs).toMatchObject({ fill: 'none', r: '32', cx: '32', cy: '32' })
		const [inner] = await svgQuery(
			page,
			xml,
			`[data-shape-id="${start}"] [data-part="flowchart-disc"]`,
		)
		expect(inner?.attrs).toMatchObject({ fill: '#000000', r: '20', cx: '32', cy: '32' })
		const lines = await svgQuery(
			page,
			xml,
			`[data-shape-id="${sub}"] [data-part="subprocess-inset"]`,
		)
		expect(lines.map((line) => [line.attrs.x1, line.attrs.x2])).toEqual([
			['5', '5'],
			['155', '155'],
		])
		const [startLabel] = await svgQuery(page, xml, `[data-shape-id="${start}"] [data-part="label"]`)
		const [subLabel] = await svgQuery(page, xml, `[data-shape-id="${sub}"] [data-part="label"]`)
		expect(startLabel?.text).toBe('Begin')
		expect(subLabel?.text).toBe('Work')
		expect(Number(startLabel?.attrs.y)).toBeGreaterThan(64)
		expect(Number(subLabel?.attrs.y)).toBeLessThan(100)
		const bounds = await viewBoxOfFile(page, file)
		expect(bounds.y + bounds.h).toBeGreaterThanOrEqual(
			418 + Number(startLabel?.attrs.y) + Number(startLabel?.attrs.height),
		)
	})

	test('Image export includes the drawings and both labels', async ({ page }) => {
		const { start, sub } = await placeAndLabel(page)
		await selectAllShortcut(page)
		const svg = await exportScoped(page, 'selection', { format: 'svg', background: false })
		const bounds = await viewBoxOfFile(page, svg)
		const png = await exportScoped(page, 'selection', {
			format: 'png',
			background: false,
			scale: 1,
		})
		const img = await decodePng(page, png.bytes)
		const pixel = (x: number, y: number) => {
			const i = (Math.floor(y - bounds.y) * img.w + Math.floor(x - bounds.x)) * 4
			return img.data.slice(i, i + 4)
		}
		expect(pixel(350, 450)).toEqual([0, 0, 0, 255])
		expect(pixel(376, 450)).toEqual([0, 0, 0, 0])
		expect(pixel(382, 450)).toEqual([0, 0, 0, 255])
		expect(pixel(550, 265)).toEqual([0, 0, 0, 255])
		expect(pixel(700, 265)).toEqual([0, 0, 0, 255])
		for (const id of [start, sub]) {
			const shape = await readShape(page, id)
			const frame = await labelFrame(page, id)
			const x0 = Math.ceil(shape.x + shape.w / 2 - 30)
			const glyphs = Array.from({ length: Math.floor(frame.h) }, (_, row) =>
				Array.from({ length: 60 }, (_, col) => pixel(x0 + col, frame.y + row)).filter(
					([r, g, b, a]) => r === 0 && g === 0 && b === 0 && (a ?? 0) > 160,
				),
			).flat()
			expect(glyphs.length, `ink for ${id}`).toBeGreaterThan(30)
		}
	})
})
