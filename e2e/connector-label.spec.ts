import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	click,
	connector,
	editingId,
	openEditor,
	type Pt,
	type Rect,
	readCamera,
	readShape,
	rect,
	seed,
	selectedIds,
	toScreen,
} from './helpers'

/**
 * Spec `connectors`, `text-box`, `rich-text` and `export` (change `connector-label`): the label of
 * a connector, opened by a double click or Enter, drawn on its line with the line cut behind it,
 * slid along the line, emptied, copied, saved and exported. The documents are seeded through the
 * e2e hook; the label is read from the hook (`readShape`) and from the drawing (`[data-part="label"]`
 * and the mask of the connector).
 */

type ConnectorShape = ReturnType<typeof connector>

/** A document with the guides and the non-overlap rule off, the magnet off (the default). */
function free(shapes: Document['shapes']): Document {
	return { shapes, settings: { nonOverlap: false, guides: false } } as Document
}

/** The connector `k` with a label and a fraction, when given. */
function labelled(k: ConnectorShape, text?: string, labelAt?: number): ConnectorShape {
	return {
		...k,
		...(text === undefined ? {} : { text }),
		connector: { ...k.connector, ...(labelAt === undefined ? {} : { labelAt }) },
	}
}

/**
 * Rectangles A at (100, 100) and B at (400, 100), both 160 by 100, joined by an elbow connector
 * `k` from the right anchor of A to the left anchor of B: the route (260, 150), (400, 150).
 */
function joined(text?: string, labelAt?: number): Document {
	return free([
		rect('A', 100, 100),
		rect('B', 400, 100),
		labelled(
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			text,
			labelAt,
		),
	])
}

/** A client rectangle in document units. */
async function toDocument(
	page: Page,
	box: { x: number; y: number; width: number; height: number },
): Promise<Rect> {
	const camera = await readCamera(page)
	const board = await page.getByTestId('board').boundingBox()
	if (!board) throw new Error('no board')
	return {
		x: (box.x - board.x) / camera.zoom + camera.x,
		y: (box.y - board.y) / camera.zoom + camera.y,
		w: box.width / camera.zoom,
		h: box.height / camera.zoom,
	}
}

/** The drawn label of the connector `id`. */
const label = (page: Page, id = 'k') => page.locator(`[data-shape-id="${id}"] [data-part="label"]`)

/** The field of the drawn label of `id`, in document units. */
async function fieldOf(page: Page, id = 'k'): Promise<Rect> {
	await expect(label(page, id)).toHaveCount(1)
	const box = await label(page, id).boundingBox()
	if (!box) throw new Error(`no label drawn for ${id}`)
	return toDocument(page, box)
}

/** The box of the open text editor, in document units. */
async function editorBox(page: Page): Promise<Rect> {
	const box = await page.getByTestId('text-editor-input').boundingBox()
	if (!box) throw new Error('no editor open')
	return toDocument(page, box)
}

const centre = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })

/** The centre of `r` is `at`, within `tolerance` document units. */
function expectCentredOn(r: Rect, at: Pt, tolerance = 0.5): void {
	const c = centre(r)
	expect(Math.abs(c.x - at.x), `x ${c.x} for ${at.x}`).toBeLessThanOrEqual(tolerance)
	expect(Math.abs(c.y - at.y), `y ${c.y} for ${at.y}`).toBeLessThanOrEqual(tolerance)
}

/** A double click at a document point. */
async function dblclick(page: Page, at: Pt): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.dblclick(s.x, s.y)
}

/** The letters of a stored text, its paragraphs joined by a line feed, with no marker. */
function letters(text: string | undefined): string {
	return (text ?? '')
		.split('\n')
		.map((line) => line.replace(/^(::\w+::\s*)+/, '').trim())
		.join('\n')
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A double click on a connector opens its label', () => {
	test('A double click on the line opens an empty label in the middle', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		expect(await editingId(page)).toBe('k')
		await expect(page.getByTestId('text-editor-input')).toHaveText('')
		const box = await editorBox(page)
		expectCentredOn(box, { x: 330, y: 150 }, 1)
		// The empty editor is one line of the font 14, and narrow: it grows from its centre.
		expect(box.w).toBeLessThan(40)
		expect(Math.abs(box.h - 18.2)).toBeLessThan(1)
	})

	test('The typed text appears on the line', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		await page.keyboard.type('Yes')
		await click(page, { x: 700, y: 500 })
		expect(await editingId(page)).toBeNull()
		const k = await readShape(page, 'k')
		expect(letters(k.text)).toBe('Yes')
		const text = page.getByTestId('text-k')
		await expect(text).toHaveAttribute('data-text-color', '#000000')
		await expect(text).toHaveAttribute('data-fontsize', '14')
		await expect(text).toHaveText('Yes')
		const field = await fieldOf(page)
		expectCentredOn(field, { x: 330, y: 150 })
		expect(field.w).toBeLessThan(40)
		expect(Math.abs(field.h - 18.2)).toBeLessThan(0.5)
		// Horizontal: the label is not turned.
		expect(await label(page).getAttribute('transform')).toBeNull()
		const c = (k as ConnectorShape).connector
		expect([c.from.shape, c.to.shape]).toEqual(['A', 'B'])
	})

	test('A double click on the label opens it with its text', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		expect(field.w).toBeLessThan(40)
		await dblclick(page, centre(field))
		expect(await editingId(page)).toBe('k')
		await expect(page.getByTestId('text-editor-input')).toHaveText('Yes')
		const box = await editorBox(page)
		expectCentredOn(box, { x: 330, y: 150 }, 1)
		expect(box.w).toBeLessThan(field.w + 4)
	})

	test('Enter in the label starts a new line', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		await page.keyboard.type('Yes')
		await page.keyboard.press('Enter')
		await page.keyboard.type('No')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		expect(letters((await readShape(page, 'k')).text)).toBe('Yes\nNo')
		const field = await fieldOf(page)
		expect(field.h).toBeGreaterThan(2 * 18.2 - 1)
		expect(field.h).toBeLessThan(2 * 18.2 + 1)
		expectCentredOn(field, { x: 330, y: 150 })
	})

	test('Nothing of the selection is drawn while the label is open', async ({ page }) => {
		await seed(page, joined())
		await click(page, { x: 290, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		// Later, so that the click and the double click are not read as one double click.
		await page.waitForTimeout(600)
		await dblclick(page, { x: 290, y: 150 })
		expect(await editingId(page)).toBe('k')
		await expect(page.getByTestId('connector-style-toolbar')).toHaveCount(0)
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(0)
		await expect(page.locator('[data-part="connection-handle"]')).toHaveCount(0)
	})
})
