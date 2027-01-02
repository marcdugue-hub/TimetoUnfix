import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	buildTtufx,
	chooseFill,
	click,
	copyShortcut,
	drag,
	dragShapeBy,
	drawnOrder,
	editingId,
	editorText,
	fontFamilyOf,
	fontSizeOf,
	lineStarts,
	markerOf,
	moveTo,
	nameBoxOf,
	openEditor,
	openFile,
	outlineDistance,
	outlineOf,
	part,
	pasteShortcut,
	press,
	pressBehaviorSwitch,
	readShape,
	readTtufx,
	release,
	saveFile,
	seed,
	selectedIds,
	setTextSizes,
	settingsWithSizes,
	textColorOf,
} from './helpers'

/**
 * The marker (spec `base-marker`): a Base whose box is under 96 document units on either side is
 * drawn as a ring with a house inside and its name below (B4 of
 * `docs/business_needs/unfix/17-regles-implicites.md`), and behaves like a member, not like a Base.
 */

/** A Base of `id` at `x`, `y` of `w` by `h`, with a name, a kind and a fill when the test gives one. */
function baseOf(
	id: string,
	x: number,
	y: number,
	w: number,
	h: number,
	opts: { kind?: string; text?: string; fill?: string } = {},
): Shape {
	return {
		id,
		kind: opts.kind ?? 'base',
		x,
		y,
		w,
		h,
		...(opts.text !== undefined && { text: opts.text }),
		...(opts.fill !== undefined && { fill: opts.fill }),
	}
}

/** Selects a Base or a marker by a press on its drawn outline, away from the handles. */
async function select(page: Page, id: string): Promise<void> {
	await click(page, outlineOf(await readShape(page, id)))
	expect(await selectedIds(page)).toEqual([id])
}

/** The box of the ring of a drawn marker, in client pixels: its body, not the group that also
 * holds the name. */
async function ringBox(page: Page, id: string) {
	return part(page, id, 'body').boundingBox()
}

/** The bottom right handle of the selected shape, in document units. */
async function bottomRight(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x + s.w, y: s.y + s.h }
}

/** Drags the bottom right handle of `id` to a document point, which resizes it. */
async function resizeTo(page: Page, id: string, to: { x: number; y: number }): Promise<void> {
	await drag(page, await bottomRight(page, id), to)
}

/** Shrinks the bottom right handle of `id` far towards its top left corner. */
async function shrink(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	await resizeTo(page, id, { x: s.x + 8, y: s.y + 8 })
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A Base under the threshold is drawn as a marker', () => {
	test('An empty Base shrunk under the threshold is drawn as a marker', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 416, 400, { text: 'Sales' })] })
		await select(page, 'A')
		await shrink(page, 'A')
		// The marker is a circle of 64 by 64 around the center of the box shown at the release.
		expect(await readShape(page, 'A')).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		// A ring with a house inside and the name below.
		expect(await part(page, 'A', 'body').evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		await expect(part(page, 'A', 'icon')).toHaveCount(1)
		const ring = await ringBox(page, 'A')
		const house = await part(page, 'A', 'icon').boundingBox()
		const name = await nameBoxOf(page, 'A')
		if (!ring || !house || !name) throw new Error('the marker is not drawn')
		// The house is entirely inside the ring, and the name is under it.
		expect(house.y).toBeGreaterThanOrEqual(ring.y - 1)
		expect(house.y + house.height).toBeLessThanOrEqual(ring.y + ring.height + 1)
		expect(name.y).toBeGreaterThanOrEqual(ring.y + ring.height - 1)
	})

	test('The pattern of the type is drawn on the ring', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('A', 100, 100, 200, 200, { kind: 'baseStronglyAligned' })],
		})
		await select(page, 'A')
		await shrink(page, 'A')
		expect(await markerOf(page, 'A')).toBe(true)
		await expect(part(page, 'A', 'body')).toHaveAttribute('stroke-dasharray', '14 8')
		await seed(page, {
			shapes: [baseOf('B', 100, 100, 200, 200, { kind: 'baseFullySegregated' })],
		})
		await select(page, 'B')
		await shrink(page, 'B')
		expect(await markerOf(page, 'B')).toBe(true)
		await expect(part(page, 'B', 'body')).toHaveAttribute('stroke-dasharray', '0.1 5')
	})

	test('The fill of the Base is drawn inside the ring', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('A', 100, 100, 200, 200, { text: 'Payments', fill: '#bfbfbf' })],
		})
		await select(page, 'A')
		await shrink(page, 'A')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#bfbfbf')
		await expect(page.getByTestId('text-A')).toHaveText('Payments')
		const name = await nameBoxOf(page, 'A')
		const ring = await ringBox(page, 'A')
		if (!name || !ring) throw new Error('the marker is not drawn')
		expect(name.y).toBeGreaterThanOrEqual(ring.y + ring.height - 1)
	})

	test('The name of a marker is one plain line under the ring', async ({ page }) => {
		const text = 'Payments and more words that would wrap in a box of forty units'
		await seed(page, { shapes: [baseOf('A', 100, 100, 200, 200, { text })] })
		await select(page, 'A')
		await shrink(page, 'A')
		await expect(page.getByTestId('text-A')).toHaveText(text)
		// One line, in the field of 96 document units, and the ring did not grow because of it.
		expect(await lineStarts(page, '[data-testid="text-A"]')).toEqual(['Payments'])
		const label = await part(page, 'A', 'label').boundingBox()
		const name = await nameBoxOf(page, 'A')
		if (!label || !name) throw new Error('the name is not drawn')
		expect(label.width).toBeCloseTo(96, 0)
		expect(name.w).toBeLessThanOrEqual(96 + 1)
		expect((await readShape(page, 'A')).w).toBe(64)
		// The name is cut at the edge of its field: one line, no wrap and no overflow visible.
		const style = await page.getByTestId('text-A').evaluate((el) => {
			const s = getComputedStyle(el)
			return { overflow: s.overflow, whiteSpace: s.whiteSpace, width: s.width }
		})
		expect(style.whiteSpace).toBe('nowrap')
		expect(style.overflow).toBe('hidden')
		expect(Number.parseFloat(style.width)).toBeCloseTo(96, 0)
	})

	test('Growing a marker back restores the Base drawing', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64, { text: 'Sales' })] })
		expect(await markerOf(page, 'A')).toBe(true)
		await select(page, 'A')
		await resizeTo(page, 'A', { x: 196, y: 196 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 96, h: 96 })
		expect(await markerOf(page, 'A')).toBe(false)
		// The house is back on the bottom of the outline, astride it: its centre is on the bottom
		// edge, in the document units of the shape.
		const house = part(page, 'A', 'icon')
		const [y, height] = await Promise.all(
			['y', 'height'].map(async (a) => Number(await house.getAttribute(a))),
		)
		expect((y ?? 0) + (height ?? 0) / 2).toBeCloseTo(96, 6)
	})

	test('A double click on the name of a marker opens it', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64, { text: 'Sales' })] })
		const name = await nameBoxOf(page, 'A')
		if (!name) throw new Error('the name is not drawn')
		await page.mouse.dblclick(name.x + name.w / 2, name.y + name.h / 2)
		await expect.poll(() => editingId(page)).toBe('A')
		expect(await editorText(page)).toContain('Sales')
	})

	test('The name of a marker follows the font and the text colour', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64, { text: 'Sales' })] })
		await select(page, 'A')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		expect(((await fontFamilyOf(page, 'A')) ?? '').split(',')[0]).toContain('Caveat')
		expect(await textColorOf(page, 'A')).toBe('rgb(108, 63, 175)')
		expect(await selectedIds(page)).toEqual(['A'])
	})
})

test.describe('The mode is a function of the box and nothing is stored', () => {
	test('No field records the mode', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 416, 400, { text: 'Sales' })] })
		const before = await readShape(page, 'A')
		await select(page, 'A')
		await shrink(page, 'A')
		const after = await readShape(page, 'A')
		expect(after).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
		expect(after.text).toBe('Sales')
		// The same fields as before, with the new size, and no field of a mode.
		expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort())
		expect(Object.keys(after).filter((k) => /marker/i.test(k))).toEqual([])
	})

	test('A duplicated marker is a marker', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 50, 50, { text: 'Sales' })] })
		await select(page, 'A')
		await copyShortcut(page)
		await moveTo(page, { x: 600, y: 400 })
		await pasteShortcut(page)
		const [copy, ...others] = await selectedIds(page)
		expect(others).toEqual([])
		expect(copy).not.toBe('A')
		expect(await markerOf(page, copy ?? '')).toBe(true)
		expect(await readShape(page, copy ?? '')).toMatchObject({ w: 50, h: 50, text: 'Sales' })
	})

	test('A saved marker opens as a marker', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64, { text: 'Sales' })] })
		const saved = await saveFile(page)
		const shape = readTtufx(saved.bytes).document.shapes[0]
		if (!shape) throw new Error('the file holds no shape')
		expect(shape).toMatchObject({ id: 'A', kind: 'base', w: 64, h: 64 })
		expect(Object.keys(shape).filter((k) => /marker/i.test(k))).toEqual([])
		const opened = await openFile(page, saved.bytes, 'marker.ttufx')
		expect(await markerOf(opened, 'A')).toBe(true)
		const name = await nameBoxOf(opened, 'A')
		const ring = await opened.getByTestId('shape-A').locator('[data-part="body"]').boundingBox()
		if (!name || !ring) throw new Error('the marker is not drawn')
		expect(name.y).toBeGreaterThanOrEqual(ring.y + ring.height - 1)
	})

	test('A composition command that takes a Base under the threshold makes a marker', async ({
		page,
	}) => {
		// The reference is the first selected Base: 80 wide, the second is a full Base of 416.
		await seed(page, {
			shapes: [baseOf('R', 600, 100, 80, 200), baseOf('A', 100, 100, 416, 400, { text: 'Sales' })],
		})
		await select(page, 'R')
		await click(page, { x: 308, y: 300 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'A'])
		await page.getByTestId('compose-sameWidth').click()
		// 80 by 400 at the same left edge, then 64 by 64 around the center (140, 300).
		expect(await readShape(page, 'A')).toMatchObject({ x: 108, y: 268, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})
})

test.describe('A marker plays the role of a member, not of a Base', () => {
	test('A marker is drawn in front of the Bases', async ({ page }) => {
		// A is written before B: it is behind it until it becomes a marker.
		await seed(page, {
			shapes: [baseOf('A', 150, 150, 200, 200), baseOf('B', 100, 100, 160, 160)],
		})
		expect(await drawnOrder(page)).toEqual(['A', 'B'])
		// The bottom right of A's outline, away from B: a press there selects A and not B.
		await click(page, { x: 350, y: 250 })
		expect(await selectedIds(page)).toEqual(['A'])
		await resizeTo(page, 'A', { x: 190, y: 190 })
		expect(await markerOf(page, 'A')).toBe(true)
		expect(await drawnOrder(page)).toEqual(['B', 'A'])
		// A click on the ring selects the marker, even over the Base below it.
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A marker of an opened document is drawn in front of the Bases', async ({ page }) => {
		// The file writes the 40 by 40 Base before the larger one.
		const file = buildTtufx({
			document: {
				shapes: [
					{ id: 'M', kind: 'base', x: 100, y: 100, w: 40, h: 40, text: 'Sales' },
					{ id: 'B', kind: 'base', x: 500, y: 100, w: 400, h: 400 },
				],
			},
		})
		const opened = await openFile(page, file, 'marker.ttufx')
		expect(await markerOf(opened, 'M')).toBe(true)
		expect(await drawnOrder(opened)).toEqual(['B', 'M'])
	})

	test('A Base grown back stops at contact again', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('M', 100, 100, 64, 64), baseOf('B', 300, 100, 200, 200)],
		})
		await select(page, 'M')
		await resizeTo(page, 'M', { x: 196, y: 196 })
		expect(await markerOf(page, 'M')).toBe(false)
		// Dragged toward B, it stops at contact instead of following the pointer into it.
		await dragShapeBy(page, 'M', { x: 200, y: 0 }, outlineOf(await readShape(page, 'M')))
		const m = await readShape(page, 'M')
		const b = await readShape(page, 'B')
		expect(m.x).toBeLessThan(300)
		expect(await outlineDistance(m, b)).toBeLessThan(0.1)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})
})

test.describe('Resizing a Base across the threshold', () => {
	test('An empty Base goes down to 40 by 40 as a marker', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 416, 400)] })
		await select(page, 'A')
		// The box shown while the handle is held is the minimum, and the shape is drawn as a marker
		// in it; at the release it becomes 64 by 64 around the same center.
		await press(page, await bottomRight(page, 'A'))
		await moveTo(page, { x: 0, y: 0 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 40, h: 40 })
		expect(await markerOf(page, 'A')).toBe(true)
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})

	test('A marker cannot regrow over another Base with the rule on', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('B', 100, 100, 400, 400), baseOf('M', 150, 150, 64, 64)],
		})
		await select(page, 'M')
		await resizeTo(page, 'M', { x: 500, y: 500 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 150, y: 150, w: 96, h: 96 })
		expect(await markerOf(page, 'M')).toBe(false)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})

	test('With the rule off a marker regrows over another Base', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('B', 100, 100, 400, 400), baseOf('M', 150, 150, 64, 64)],
		})
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await select(page, 'M')
		await resizeTo(page, 'M', { x: 300, y: 300 })
		// The corner stops on the requested point: 150 wide and 150 high, over the other Base.
		expect(await readShape(page, 'M')).toMatchObject({ x: 150, y: 150, w: 150, h: 150 })
		expect(await markerOf(page, 'M')).toBe(false)
	})
})

test.describe('The Base toolbar reduces a Base to a marker and enlarges it back', () => {
	const markerButton = (page: Page) => page.getByTestId('base-marker')

	test('Reduce sets a Base to 64 by 64 around its centre', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 416, 400, { text: 'Sales' })] })
		await select(page, 'A')
		await markerButton(page).click()
		expect(await readShape(page, 'A')).toMatchObject({ x: 276, y: 268, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		expect(await nameBoxOf(page, 'A')).not.toBeNull()
	})

	test('Enlarge gives a marker the default size around its centre', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 500, 300, 64, 64, { text: 'Sales' })] })
		await select(page, 'A')
		await markerButton(page).click()
		expect(await readShape(page, 'A')).toMatchObject({ x: 324, y: 132, w: 416, h: 400 })
		expect(await markerOf(page, 'A')).toBe(false)
	})

	test('Enlarge stops at the threshold over another Base', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('B', 100, 100, 500, 500), baseOf('M', 150, 150, 64, 64)],
		})
		await select(page, 'M')
		await markerButton(page).click()
		expect(await readShape(page, 'M')).toMatchObject({ x: 134, y: 134, w: 96, h: 96 })
		await expect(markerButton(page)).toHaveAccessibleName('Reduce to marker')
	})

	test('A type change on a marker keeps the marker', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('A', 100, 100, 64, 64, { kind: 'baseStronglyAligned' })],
		})
		await select(page, 'A')
		await page.getByTestId('base-kind-baseFullySegregated').click()
		expect((await readShape(page, 'A')).kind).toBe('baseFullySegregated')
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		await expect(part(page, 'A', 'body')).toHaveAttribute('stroke-dasharray', '0.1 5')
	})

	test('The fill of a marker is chosen with its toolbar', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64)] })
		await select(page, 'A')
		await chooseFill(page, 'bfbfbf')
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		expect(await markerOf(page, 'A')).toBe(true)
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#bfbfbf')
	})
})

test.describe('A marker is always a circle of 64 by 64', () => {
	test('The ring of a marker is a circle', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 416, 400)] })
		await select(page, 'A')
		// Only the width goes under the threshold: the right handle, far to the left.
		await drag(page, { x: 516, y: 300 }, { x: -300, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		const ring = part(page, 'A', 'body')
		const rx = Number(await ring.getAttribute('rx'))
		const ry = Number(await ring.getAttribute('ry'))
		expect(rx).toBe(32)
		expect(ry).toBe(rx)
	})
})

test.describe('The name of a marker follows the Base marker names size of the document', () => {
	test('Marker names at 12 are drawn at 12', async ({ page }) => {
		await seed(page, { shapes: [baseOf('A', 100, 100, 64, 64, { text: 'Sales' })] })
		expect(await fontSizeOf(page, 'A')).toBe(8)
		await setTextSizes(page, { markerName: 12, baseTitle: 20 })
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(12)
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})

	test('Enlarging a marker gives it the title size', async ({ page }) => {
		await seed(page, {
			shapes: [baseOf('A', 500, 300, 64, 64, { text: 'Sales' })],
			settings: settingsWithSizes({ markerName: 12, baseTitle: 20 }),
		})
		expect(await fontSizeOf(page, 'A')).toBe(12)
		await select(page, 'A')
		await page.getByTestId('base-marker').click()
		expect(await markerOf(page, 'A')).toBe(false)
		await expect.poll(() => fontSizeOf(page, 'A')).toBe(20)
	})
})
