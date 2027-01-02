import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../../apps/editor/src/core-pkg/board'
import {
	click,
	connector,
	connectorIds,
	copyShortcut,
	drag,
	drawFrom,
	duplicateShortcut,
	editingId,
	fontSizeOf,
	lettersOf,
	moveTo,
	openEditor,
	type Pt,
	pasteShortcut,
	press,
	type Rect,
	readCamera,
	readHistory,
	readRoute,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	seed,
	selectedIds,
	setCamera,
	textBoxOf,
	toScreen,
	undo,
	watchClipboard,
	words,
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
function joined(
	text?: string,
	labelAt?: number,
	route: 'elbow' | 'straight' | 'curve' = 'elbow',
	b: Pt = { x: 400, y: 100 },
): Document {
	return free([
		rect('A', 100, 100),
		rect('B', b.x, b.y),
		labelled(
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, route),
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

/** The fraction the connector `id` holds, the default included. */
async function fractionOf(page: Page, id = 'k'): Promise<number> {
	const s = (await readShape(page, id)) as ConnectorShape & { connector: { labelAt?: number } }
	return s.connector.labelAt ?? 0.5
}

/** Drags B 100 pixels down at 100 % zoom, without releasing. */
async function dragBDown(page: Page): Promise<void> {
	await drag(page, { x: 480, y: 150 }, { x: 480, y: 250 }, { release: false })
}

test.describe('The label of a connector sits on its line', () => {
	test('The label is in the middle of the line by default', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		expectCentredOn(field, { x: 330, y: 150 })
		expect(field.w).toBeLessThan(40)
		const k = (await readShape(page, 'k')) as ConnectorShape & { connector: { labelAt?: number } }
		expect(k.connector.labelAt).toBeUndefined()
	})

	test('The label follows a right angle route during a drag', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await dragBDown(page)
		expect((await readRoute(page, 'k')).map((p) => [p.x, p.y])).toEqual([
			[260, 150],
			[330, 150],
			[330, 250],
			[400, 250],
		])
		expectCentredOn(await fieldOf(page), { x: 330, y: 200 })
		await release(page)
		expectCentredOn(await fieldOf(page), { x: 330, y: 200 })
	})

	test('The label follows a straight route', async ({ page }) => {
		await seed(page, joined('::center:: Yes', undefined, 'straight'))
		await dragBDown(page)
		await release(page)
		expect((await readRoute(page, 'k')).map((p) => [p.x, p.y])).toEqual([
			[260, 150],
			[400, 250],
		])
		expectCentredOn(await fieldOf(page), { x: 330, y: 200 })
	})

	test('The label follows a curve route', async ({ page }) => {
		await seed(page, joined('::center:: Yes', undefined, 'curve'))
		await dragBDown(page)
		await release(page)
		const route = await readRoute(page, 'k')
		expect(route).toHaveLength(4)
		expect([route[0]?.x, route[0]?.y, route[3]?.x, route[3]?.y]).toEqual([260, 150, 400, 250])
		expectCentredOn(await fieldOf(page), { x: 330, y: 200 }, 0.5)
	})

	test('The label keeps its fraction when the path changes', async ({ page }) => {
		await seed(page, joined('::center:: Yes', 0.25, 'elbow', { x: 400, y: 300 }))
		expectCentredOn(await fieldOf(page), { x: 330, y: 165 })
		await click(page, { x: 330, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.getByTestId('connector-route').click()
		await page.getByTestId('route-straight').click()
		expect((await readRoute(page, 'k')).map((p) => [p.x, p.y])).toEqual([
			[260, 150],
			[400, 350],
		])
		expect(await fractionOf(page)).toBe(0.25)
		expectCentredOn(await fieldOf(page), { x: 295, y: 200 })
	})

	test('The label stays horizontal on a slanted line', async ({ page }) => {
		await seed(
			page,
			free([
				labelled(
					connector('k', { x: 100, y: 100 }, { x: 300, y: 300 }, 'straight'),
					'::center:: Yes',
				),
			]),
		)
		const field = await fieldOf(page)
		expectCentredOn(field, { x: 200, y: 200 })
		// Its edges are horizontal and vertical: one line of 18.2, narrower than its line is long.
		expect(Math.abs(field.h - 18.2)).toBeLessThan(0.5)
		expect(field.w).toBeLessThan(40)
		// Nothing turns the label or its letters.
		expect(await label(page).getAttribute('transform')).toBeNull()
		const turned = await page.getByTestId('text-k').evaluate((el) => getComputedStyle(el).transform)
		expect(['none', '']).toContain(turned)
	})
})

/** The long label of the wrapping scenario. */
const LONG = 'The platform team funds the shared payment service every quarter of the year'

/** The hole of the cut of the line of `id`, in document units, or null when its line is whole. */
async function holeOf(page: Page, id = 'k'): Promise<Rect | null> {
	const group = page.locator(`[data-shape-id="${id}"]`)
	const line = group.locator('[data-part="line"]')
	const ref = await line.getAttribute('mask')
	if (ref === null) return null
	const maskId = /^url\(#(.+)\)$/.exec(ref)?.[1]
	if (!maskId) throw new Error(`not a mask reference: ${ref}`)
	const s = await readShape(page, id)
	return group.locator(`mask[id="${maskId}"] rect[fill="#000"]`).evaluate(
		(r, origin) => ({
			x: Number(r.getAttribute('x')) + origin.x,
			y: Number(r.getAttribute('y')) + origin.y,
			w: Number(r.getAttribute('width')),
			h: Number(r.getAttribute('height')),
		}),
		{ x: s.x, y: s.y },
	)
}

/** `r` grown by `d` on each side. */
const grown = (r: Rect, d: number): Rect => ({
	x: r.x - d,
	y: r.y - d,
	w: r.w + 2 * d,
	h: r.h + 2 * d,
})

/** `a` and `b` are the same rectangle within `tolerance` document units. */
function expectSameRect(a: Rect, b: Rect, tolerance = 0.5): void {
	for (const key of ['x', 'y', 'w', 'h'] as const) {
		expect(Math.abs(a[key] - b[key]), `${key}: ${a[key]} for ${b[key]}`).toBeLessThanOrEqual(
			tolerance,
		)
	}
}

test.describe('The label of a connector wraps at 200 units', () => {
	test('A short label is one line narrower than its maximum width', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		expect(Math.abs(field.h - 18.2)).toBeLessThanOrEqual(0.5)
		expect(field.w).toBeLessThan(40)
		expectCentredOn(field, { x: 330, y: 150 })
	})

	test('A long label wraps at 200', async ({ page }) => {
		await seed(page, joined(`::center:: ${LONG}`))
		const field = await fieldOf(page)
		expect(field.w).toBeLessThanOrEqual(200)
		expect(field.w).toBeGreaterThan(150)
		expect(field.h).toBeGreaterThanOrEqual(2 * 18.2 - 0.5)
		expectCentredOn(field, { x: 330, y: 150 })
		const letters = await lettersOf(page, 'k')
		if (!letters) throw new Error('no letters drawn')
		expect(letters.x).toBeGreaterThanOrEqual(field.x - 0.5)
		expect(letters.y).toBeGreaterThanOrEqual(field.y - 0.5)
		expect(letters.x + letters.w).toBeLessThanOrEqual(field.x + field.w + 0.5)
		expect(letters.y + letters.h).toBeLessThanOrEqual(field.y + field.h + 0.5)
	})

	test('The field follows the text', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await fieldOf(page)
		await dblclick(page, centre(before))
		expect(await editingId(page)).toBe('k')
		await page.keyboard.press('End')
		await page.keyboard.type(' and no')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		const after = await fieldOf(page)
		expect(after.w).toBeGreaterThan(before.w)
		expect(Math.abs(after.h - 18.2)).toBeLessThanOrEqual(0.5)
		expectCentredOn(after, { x: 330, y: 150 })
	})

	test('The label is drawn with no fill and no outline', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await expect(label(page)).toHaveCount(1)
		expect(await label(page).locator('rect, path, polygon, circle').count()).toBe(0)
		const look = await page.getByTestId('text-k').evaluate((el) => {
			const style = getComputedStyle(el)
			return {
				background: style.backgroundColor,
				border: style.borderStyle,
				outline: style.outlineStyle,
			}
		})
		expect(look).toEqual({ background: 'rgba(0, 0, 0, 0)', border: 'none', outline: 'none' })
		await expect(page.getByTestId('text-k')).toHaveText('Yes')
	})
})

test.describe('The line of a connector is cut behind its label', () => {
	test('The line is cut behind the field', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		const hole = await holeOf(page)
		expect(hole).not.toBeNull()
		if (!hole) return
		expectSameRect(hole, grown(field, 4))
		// The open arrow is cut by the same mask, and no filled rectangle lies over the line.
		const group = page.locator('[data-shape-id="k"]')
		expect(await group.locator('[data-part="head-end"]').getAttribute('mask')).toBe(
			await group.locator('[data-part="line"]').getAttribute('mask'),
		)
		expect(
			await group.locator('rect').evaluateAll((rs) => rs.filter((r) => !r.closest('mask')).length),
		).toBe(0)
	})

	test('The line is cut behind the open editor', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		await page.keyboard.type('Yes')
		expect(await editingId(page)).toBe('k')
		const box = await page.getByTestId('text-editor').boundingBox()
		if (!box) throw new Error('no editor')
		const editor = await toDocument(page, box)
		const hole = await holeOf(page)
		expect(hole).not.toBeNull()
		if (!hole) return
		expectSameRect(hole, grown(editor, 4), 1)
	})

	test('The cut follows the label on a moved route', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await dragBDown(page)
		await release(page)
		const hole = await holeOf(page)
		expect(hole).not.toBeNull()
		if (!hole) return
		expectCentredOn(hole, { x: 330, y: 200 })
		expectSameRect(hole, grown(await fieldOf(page), 4))
	})

	test('A connector with no label is drawn whole', async ({ page }) => {
		await seed(page, joined())
		await expect(page.locator('[data-shape-id="k"] [data-part="line"]')).toHaveCount(1)
		expect(await holeOf(page)).toBeNull()
		await expect(page.locator('[data-shape-id="k"] mask')).toHaveCount(0)
	})
})

/** Opens the label of `k` with a double click on its field, or on its line when it has none. */
async function openLabel(page: Page): Promise<void> {
	const drawn = await label(page).count()
	await dblclick(page, drawn ? centre(await fieldOf(page)) : { x: 290, y: 150 })
	expect(await editingId(page)).toBe('k')
}

/** Selects the whole text of the open editor and deletes it, then leaves with Escape. */
async function emptyLabel(page: Page): Promise<void> {
	await openLabel(page)
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.press('Delete')
	await page.keyboard.press('Escape')
	expect(await editingId(page)).toBeNull()
}

test.describe('Emptying the label of a connector removes it', () => {
	test('Emptying the label removes it and its cut', async ({ page }) => {
		await seed(page, joined('::center:: Yes', 0.75))
		expect(await holeOf(page)).not.toBeNull()
		await emptyLabel(page)
		const k = (await readShape(page, 'k')) as ConnectorShape & {
			text?: string
			connector: { labelAt?: number }
		}
		expect(k.text).toBeUndefined()
		expect(k.connector.labelAt).toBeUndefined()
		await expect(label(page)).toHaveCount(0)
		expect(await holeOf(page)).toBeNull()
		await expect(page.locator('[data-shape-id="k"] mask')).toHaveCount(0)
	})

	test('A new label after an emptied one starts in the middle', async ({ page }) => {
		await seed(page, joined('::center:: Yes', 0.75))
		await emptyLabel(page)
		await page.waitForTimeout(600)
		await dblclick(page, { x: 290, y: 150 })
		expect(await editingId(page)).toBe('k')
		await page.keyboard.type('No')
		await page.keyboard.press('Escape')
		expect(letters((await readShape(page, 'k')).text)).toBe('No')
		expectCentredOn(await fieldOf(page), { x: 330, y: 150 })
	})

	test('An empty label left at once adds no step', async ({ page }) => {
		await seed(page, free([rect('A', 100, 100)]))
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drawFrom(page, { x: 274, y: 150 }, { x: 500, y: 400 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		await page.waitForTimeout(600)
		await dblclick(page, { x: 400, y: 150 })
		expect(await editingId(page)).toBe(k)
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		await undo(page)
		expect(await connectorIds(page)).toEqual([])
	})
})

test.describe('A click on the label of a connector selects the connector', () => {
	test('A click on the label selects the connector', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		// A point of the field away from the band of the line.
		await click(page, { x: centre(field).x + 6, y: field.y + field.h - 2 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		await expect(page.getByTestId('connector-style-toolbar')).toBeVisible()
		expect(await editingId(page)).toBeNull()
		expect((await textBoxOf(page)).box).toBeNull()
	})

	test('A Shift click on the label adds the connector to the selection', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		await click(page, { x: 180, y: 130 })
		expect(await selectedIds(page)).toEqual(['A'])
		await click(page, { x: centre(field).x + 6, y: field.y + field.h - 2 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'k'])
	})
})

/** Drags the field of the label of `id` by `by` at 100 % zoom, from its centre. */
async function slideBy(page: Page, by: Pt, opts: { release?: boolean } = {}): Promise<void> {
	const from = centre(await fieldOf(page))
	await drag(page, from, { x: from.x + by.x, y: from.y + by.y }, opts)
}

/** The route of `id` as pairs. */
async function routeOf(page: Page, id = 'k'): Promise<[number, number][]> {
	return (await readRoute(page, id)).map((p) => [p.x, p.y])
}

/** The smallest distance from `p` to the cubic curve of the four points, sampled finely. */
function distanceToCurve(p: Pt, c: [number, number][]): number {
	const [p0, p1, p2, p3] = c as [
		[number, number],
		[number, number],
		[number, number],
		[number, number],
	]
	let best = Number.POSITIVE_INFINITY
	for (let i = 0; i <= 2000; i++) {
		const t = i / 2000
		const u = 1 - t
		const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
		const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
		best = Math.min(best, Math.hypot(p.x - x, p.y - y))
	}
	return best
}

test.describe('Dragging the label of a connector slides it along its line', () => {
	test('The label slides along a straight run', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const route = await routeOf(page)
		await slideBy(page, { x: 30, y: 40 }, { release: false })
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
		await release(page)
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
		expect(Math.abs((await fractionOf(page)) - 5 / 7)).toBeLessThan(0.001)
		expect(await routeOf(page)).toEqual(route)
		const [a, b] = [await readShape(page, 'A'), await readShape(page, 'B')]
		expect([a.x, a.y, b.x, b.y]).toEqual([100, 100, 400, 100])
	})

	test('The label slides around a corner', async ({ page }) => {
		await seed(
			page,
			free([
				rect('A', 100, 100),
				labelled(
					connector('k', { shape: 'A', anchor: 'right' }, { x: 500, y: 400 }),
					'::center:: Yes',
				),
			]),
		)
		expectCentredOn(await fieldOf(page), { x: 500, y: 155 })
		await slideBy(page, { x: 0, y: 100 })
		expectCentredOn(await fieldOf(page), { x: 500, y: 255 })
		expect(Math.abs((await fractionOf(page)) - 345 / 490)).toBeLessThan(0.001)
	})

	test('The label stops at the end of the line', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await slideBy(page, { x: 200, y: 0 })
		expectCentredOn(await fieldOf(page), { x: 400, y: 150 })
		expect(await fractionOf(page)).toBe(1)
	})

	test('A drag across the line keeps the label on it', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await readHistory(page)
		await slideBy(page, { x: 0, y: -80 })
		expectCentredOn(await fieldOf(page), { x: 330, y: 150 })
		expect(await readHistory(page)).toEqual(before)
	})

	test('The label slides along a curve', async ({ page }) => {
		await seed(page, joined('::center:: Yes', undefined, 'curve', { x: 380, y: 260 }))
		const route = await routeOf(page)
		await slideBy(page, { x: 60, y: 0 })
		expect(await routeOf(page)).toEqual(route)
		expect(await fractionOf(page)).toBeGreaterThan(0.5)
		expect(distanceToCurve(centre(await fieldOf(page)), route)).toBeLessThanOrEqual(0.5)
	})

	test('A press on the label of an unselected connector slides it', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		expect(await selectedIds(page)).toEqual([])
		const route = await routeOf(page)
		await slideBy(page, { x: 30, y: 0 })
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		expect(await routeOf(page)).toEqual(route)
	})

	test('The selection and the other shapes stay during the slide', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const field = await fieldOf(page)
		await click(page, { x: 180, y: 130 })
		await click(page, { x: centre(field).x + 6, y: field.y + field.h - 2 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'k'])
		await slideBy(page, { x: 30, y: 0 })
		const a = await readShape(page, 'A')
		expect([a.x, a.y]).toEqual([100, 100])
		expect(await selectedIds(page)).toEqual(['A', 'k'])
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
	})

	test('The style bar hides during the slide', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await click(page, { x: 290, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.getByTestId('connector-style-toolbar')).toBeVisible()
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		await slideBy(page, { x: 30, y: 0 }, { release: false })
		await expect(page.getByTestId('connector-style-toolbar')).toHaveCount(0)
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(0)
		await release(page)
		await expect(page.getByTestId('connector-style-toolbar')).toBeVisible()
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
	})

	test('Escape cancels the slide', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await readHistory(page)
		await slideBy(page, { x: 30, y: 0 }, { release: false })
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
		await page.keyboard.press('Escape')
		await moveTo(page, { x: 400, y: 150 })
		await release(page)
		expectCentredOn(await fieldOf(page), { x: 330, y: 150 })
		const k = (await readShape(page, 'k')) as ConnectorShape & { connector: { labelAt?: number } }
		expect(k.connector.labelAt).toBeUndefined()
		expect(await readHistory(page)).toEqual(before)
	})

	test('A press on the label without moving changes nothing', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await readHistory(page)
		const field = await fieldOf(page)
		await press(page, centre(field))
		await moveTo(page, { x: centre(field).x + 3, y: centre(field).y })
		await release(page)
		expectSameRect(await fieldOf(page), field, 0.01)
		expect(await selectedIds(page)).toEqual(['k'])
		expect(await readHistory(page)).toEqual(before)
	})

	test('A connector carries no text box', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		await click(page, { x: 290, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		const field = await fieldOf(page)
		await click(page, { x: centre(field).x + 6, y: field.y + field.h - 2 })
		expect(await selectedIds(page)).toEqual(['k'])
		const box = await textBoxOf(page)
		expect(box.box).toBeNull()
		expect(box.handles).toEqual([])
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
		expect((await readShape(page, 'k')).textBox).toBeUndefined()
	})
})

test.describe('Editing and sliding the label of a connector are one undo step each', () => {
	test('Editing the label is one undo step', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		await page.keyboard.type('Yes')
		await page.keyboard.press('Escape')
		expect(await editingId(page)).toBeNull()
		const before = await readHistory(page)
		await undo(page)
		expect((await readShape(page, 'k')).text).toBeUndefined()
		await expect(label(page)).toHaveCount(0)
		expect(await holeOf(page)).toBeNull()
		await redo(page)
		expect(await readHistory(page)).toEqual(before)
		expect(letters((await readShape(page, 'k')).text)).toBe('Yes')
		const field = await fieldOf(page)
		expectCentredOn(field, { x: 330, y: 150 })
		const hole = await holeOf(page)
		expect(hole).not.toBeNull()
		if (hole) expectSameRect(hole, grown(field, 4))
	})

	test('Sliding the label is one undo step', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await readHistory(page)
		await slideBy(page, { x: 30, y: 0 })
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expectCentredOn(await fieldOf(page), { x: 330, y: 150 })
		const k = (await readShape(page, 'k')) as ConnectorShape & { connector: { labelAt?: number } }
		expect(k.connector.labelAt).toBeUndefined()
		await redo(page)
		expectCentredOn(await fieldOf(page), { x: 360, y: 150 })
		expect(Math.abs((await fractionOf(page)) - 5 / 7)).toBeLessThan(0.001)
	})

	test('Emptying the label is one undo step', async ({ page }) => {
		await seed(page, joined('::center:: Yes'))
		const before = await readHistory(page)
		await emptyLabel(page)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(letters((await readShape(page, 'k')).text)).toBe('Yes')
		const field = await fieldOf(page)
		expectCentredOn(field, { x: 330, y: 150 })
		const hole = await holeOf(page)
		expect(hole).not.toBeNull()
		if (hole) expectSameRect(hole, grown(field, 4))
	})
})

/** Opens the empty label of `k` with a double click on its line and types `text`. */
async function typeLabel(page: Page, text: string): Promise<void> {
	await seed(page, joined())
	await dblclick(page, { x: 290, y: 150 })
	expect(await editingId(page)).toBe('k')
	await page.keyboard.type(text)
}

const toolbar = (page: Page) => page.getByTestId('text-toolbar')

test.describe('The label of a connector has a short formatting toolbar', () => {
	test('The label toolbar holds the short set of controls', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		await expect(toolbar(page)).toBeVisible()
		const ids = await toolbar(page)
			.locator('button[data-testid]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The text size control follows the text color (change text-size).
		expect(ids).toEqual([
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'toolbar-bold',
			'toolbar-italic',
			'toolbar-underline',
			'toolbar-left',
			'toolbar-center',
			'toolbar-right',
		])
		for (const id of [
			'text-font',
			'toolbar-h1',
			'toolbar-h2',
			'toolbar-h3',
			'toolbar-bullet',
			'toolbar-link',
			'text-valign',
		])
			await expect(page.getByTestId(id), id).toHaveCount(0)
	})

	test('The bold button formats the label', async ({ page }) => {
		await typeLabel(page, 'Yes')
		await page.keyboard.press('ControlOrMeta+a')
		await page.getByTestId('toolbar-bold').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'k')).text).toBe('::center:: **Yes**')
		await expect(page.getByTestId('text-k').locator('strong, b')).toHaveText('Yes')
	})

	test('The italic and underline shortcuts work in the label', async ({ page }) => {
		await typeLabel(page, 'Yes')
		await page.keyboard.press('ControlOrMeta+a')
		await page.keyboard.press('ControlOrMeta+i')
		await page.keyboard.press('ControlOrMeta+u')
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'k')).text).toBe('::center:: ++*Yes*++')
	})

	test('The alignment buttons align the paragraphs of the label', async ({ page }) => {
		await typeLabel(page, 'Yes')
		await page.keyboard.press('Enter')
		await page.keyboard.type('No')
		await page.keyboard.press('ControlOrMeta+a')
		await page.getByTestId('toolbar-left').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'k')).text).toBe('Yes\nNo')
		const aligns = await page
			.getByTestId('text-k')
			.locator('p')
			.evaluateAll((ps) => ps.map((p) => getComputedStyle(p).textAlign))
		expect(aligns).toHaveLength(2)
		for (const a of aligns) expect(['left', 'start']).toContain(a)
	})

	test('A text color is given to the label', async ({ page }) => {
		await typeLabel(page, 'Yes')
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-bf3a39').click()
		await expect(page.getByTestId('text-editor-input')).toHaveAttribute(
			'data-text-color',
			'#bf3a39',
		)
		expect(await editingId(page)).toBe('k')
		await page.keyboard.press('Escape')
		const k = await readShape(page, 'k')
		expect(k.textColor).toBe('#bf3a39')
		expect(k.stroke).toBeUndefined()
		await expect(page.locator('[data-shape-id="k"] [data-part="line"]')).toHaveAttribute(
			'stroke',
			'#000000',
		)
	})

	test('Automatic gives the label its default color', async ({ page }) => {
		const doc = joined('::center:: Yes')
		const k = doc.shapes.find((x) => x.id === 'k')
		if (k) k.textColor = '#bf3a39'
		await seed(page, doc)
		await openLabel(page)
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-automatic').click()
		await expect(page.getByTestId('text-editor-input')).toHaveAttribute(
			'data-text-color',
			'#000000',
		)
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('text-k')).toHaveAttribute('data-text-color', '#000000')
		expect((await readShape(page, 'k')).textColor).toBeUndefined()
	})

	test('The label toolbar is anchored to the label', async ({ page }) => {
		const sizes: { w: number; h: number }[] = []
		for (const zoom of [1, 2]) {
			await seed(page, joined('::center:: Yes'))
			await setCamera(page, { x: 0, y: 0, zoom })
			await openLabel(page)
			await expect(toolbar(page)).toBeVisible()
			const bar = await toolbar(page).boundingBox()
			const field = await editorBox(page)
			const top = await toScreen(page, { x: field.x, y: field.y })
			const middle = await toScreen(page, centre(field))
			const board = await page.getByTestId('board').boundingBox()
			if (!bar || !board) throw new Error('no toolbar')
			// Above the field, centred on it, inside the board.
			expect(bar.y + bar.height, `zoom ${zoom}`).toBeLessThanOrEqual(top.y)
			expect(top.y - (bar.y + bar.height), `zoom ${zoom}`).toBeLessThan(40)
			expect(Math.abs(bar.x + bar.width / 2 - middle.x), `zoom ${zoom}`).toBeLessThan(2)
			expect(bar.y).toBeGreaterThanOrEqual(board.y)
			sizes.push({ w: bar.width, h: bar.height })
			await page.keyboard.press('Escape')
		}
		expect(Math.abs((sizes[0]?.w ?? 0) - (sizes[1]?.w ?? -1))).toBeLessThan(1)
		expect(Math.abs((sizes[0]?.h ?? 0) - (sizes[1]?.h ?? -1))).toBeLessThan(1)
	})
})

/** A straight connector `k` with two free ends at (100, 100) and (300, 100), its label in Red at 0.25. */
function redLabel(): Document {
	const k = labelled(
		connector('k', { x: 100, y: 100 }, { x: 300, y: 100 }, 'straight'),
		'::center:: Yes',
		0.25,
	)
	return free([{ ...k, textColor: '#bf3a39' }])
}

/** The connectors of the page other than `except`. */
async function otherConnectors(page: Page, except: string[]): Promise<ConnectorShape[]> {
	return (await readShapes(page)).filter(
		(s) => s.kind === 'connector' && !except.includes(s.id),
	) as ConnectorShape[]
}

test.describe('The label of a connector is copied with it', () => {
	test('Copy and paste keep the label of a connector', async ({ page }) => {
		await seed(page, redLabel())
		await click(page, { x: 250, y: 100 })
		expect(await selectedIds(page)).toEqual(['k'])
		const first = await readShape(page, 'k')
		await watchClipboard(page)
		await copyShortcut(page)
		const at = await toScreen(page, { x: 500, y: 400 })
		await page.mouse.move(at.x, at.y)
		await pasteShortcut(page)
		const [pasted] = await otherConnectors(page, ['k'])
		expect(pasted).toBeDefined()
		if (!pasted) return
		expect(letters(pasted.text)).toBe('Yes')
		expect(pasted.textColor).toBe('#bf3a39')
		expect(await fractionOf(page, pasted.id)).toBe(0.25)
		await expect(page.getByTestId(`text-${pasted.id}`)).toHaveAttribute(
			'data-text-color',
			'#bf3a39',
		)
		const route = await readRoute(page, pasted.id)
		const [a, b] = [route[0], route[route.length - 1]]
		if (!a || !b) throw new Error('no route')
		expectCentredOn(await fieldOf(page, pasted.id), {
			x: a.x + 0.25 * (b.x - a.x),
			y: a.y + 0.25 * (b.y - a.y),
		})
		expect(await readShape(page, 'k')).toEqual(first)
	})

	test('Duplicate keeps the label of a connector', async ({ page }) => {
		await seed(page, redLabel())
		await click(page, { x: 250, y: 100 })
		expect(await selectedIds(page)).toEqual(['k'])
		await duplicateShortcut(page)
		const [copy] = await otherConnectors(page, ['k'])
		expect(copy).toBeDefined()
		if (!copy) return
		expect(letters(copy.text)).toBe('Yes')
		expect(await fractionOf(page, copy.id)).toBe(0.25)
		expectCentredOn(await fieldOf(page, copy.id), { x: 174, y: 124 })
	})

	test('A duplicate of joined elements keeps the label on the new connector', async ({ page }) => {
		await seed(page, joined('::center:: Yes', 0.25))
		await page.keyboard.press('ControlOrMeta+a')
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
		await duplicateShortcut(page)
		const [copy] = await otherConnectors(page, ['k'])
		expect(copy).toBeDefined()
		if (!copy) return
		const ids = (await readShapes(page))
			.map((x) => x.id)
			.filter((id) => !['A', 'B', 'k'].includes(id))
		expect([copy.connector.from.shape, copy.connector.to.shape].sort()).toEqual(
			ids.filter((id) => id !== copy.id).sort(),
		)
		expect(letters(copy.text)).toBe('Yes')
		expect(await fractionOf(page, copy.id)).toBe(0.25)
		const route = await readRoute(page, copy.id)
		const [a, b] = [route[0], route[route.length - 1]]
		if (!a || !b) throw new Error('no route')
		expectCentredOn(await fieldOf(page, copy.id), {
			x: a.x + 0.25 * (b.x - a.x),
			y: a.y + 0.25 * (b.y - a.y),
		})
	})
})

test.describe('The label of a connector wraps at 200 units', () => {
	test('A label at an imposed size grows its field', async ({ page }) => {
		const doc = joined('Yes')
		const plain = joined('Yes')
		await seed(page, plain)
		const before = await fieldOf(page)
		const sized = {
			...doc,
			shapes: doc.shapes.map((s) => (s.id === 'k' ? { ...s, fontSize: 40 } : s)),
		}
		await seed(page, sized)
		expect(await fontSizeOf(page, 'k')).toBe(40)
		const field = await fieldOf(page)
		expect(field.h).toBeGreaterThan(before.h * 2)
		expect(field.h).toBeGreaterThanOrEqual(40)
		expectCentredOn(field, { x: 330, y: 150 }, 1)
	})

	test('A label at an imposed size still wraps at 200', async ({ page }) => {
		const doc = joined(words(20))
		await seed(page, {
			...doc,
			shapes: doc.shapes.map((s) => (s.id === 'k' ? { ...s, fontSize: 24 } : s)),
		})
		expect(await fontSizeOf(page, 'k')).toBe(24)
		const field = await fieldOf(page)
		expect(field.w).toBeLessThanOrEqual(200.5)
		expect(field.h).toBeGreaterThan(2 * 24)
	})
})

test.describe('The label of a connector has a short formatting toolbar', () => {
	test('A size is given to the label', async ({ page }) => {
		await seed(page, joined())
		await dblclick(page, { x: 290, y: 150 })
		expect(await editingId(page)).toBe('k')
		await page.keyboard.type('Yes')
		const input = page.getByTestId('text-toolbar').getByTestId('text-size-input')
		await input.fill('20')
		await input.press('Enter')
		await expect.poll(async () => (await readShape(page, 'k')).fontSize).toBe(20)
		await page.getByTestId('text-editor-input').focus()
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect((await readShape(page, 'k')).fontSize).toBe(20)
		expect(await fontSizeOf(page, 'k')).toBe(20)
	})
})
