import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	boxOf,
	chooseLanguage,
	click,
	drag,
	editingId,
	editorLetters,
	fitFor,
	fontSizeOf,
	gapsWith,
	labelFrame,
	labelGaps,
	letterBox,
	lettersOf,
	lineBlockOf,
	make,
	moveTo,
	openEditor,
	outlineOf,
	part,
	press,
	pressEscape,
	readHistory,
	readShape,
	redo,
	release,
	screenBoxOf,
	seed,
	selectedIds,
	textBoxHandle,
	textBoxOf,
	textClipped,
	textPoint,
	toScreen,
	turf,
	undo,
	VALIGNS,
	valignButton,
	words,
} from './helpers'

/**
 * `text-box`: the optional box of the label of a Base, a Turf, a Crew and a Forum and of the name
 * of an avatar, the click that selects it, the eight handles, the two drags and the reset button.
 * Since `text-box-autofit` the box of a shape that carries no text box hugs its text, so a press
 * that must land in the box is taken on the letters (`textPoint`), not in the default area.
 *
 * Geometry used throughout: a Governance Crew at (100, 100) is 452 by 44, so the default label
 * area of its kind is (4, 2, 400, 40) from its origin, that is (104, 102, 400, 40) on the board. A
 * Base at (100, 100) is 416 by 400 and its default area is (200, 150, 216, 70) on the board. The
 * default name field of a 20 by 20 avatar at (400, 300) is (362, 324, 96, 10.4).
 */
const HERE = { x: 640, y: 360 }

/** A Governance Crew holding "Ops": its label area is (104, 102, 400, 40). */
const crew = (id = 'C', at = { x: 100, y: 100 }) => ({
	id,
	kind: 'crewGovernance',
	x: at.x,
	y: at.y,
	w: 452,
	h: 44,
	text: 'Ops',
})

/** A Base holding "Payments": its label area is (200, 150, 216, 70). */
const labelledBase = (id = 'A', at = { x: 100, y: 100 }) => ({
	id,
	kind: 'base',
	x: at.x,
	y: at.y,
	w: 416,
	h: 400,
	text: 'Payments',
})

const CREW_SHAPE = { x: 150, y: 130 }
const BASE_SHAPE = { x: 400, y: 300 }

/** The client point on the letters of the Crew label: a press there lands in its text box, which
 * hugs the text since `text-box-autofit`. */
const crewText = (page: Page) => textPoint(page, 'C')

/** The client point on the letters of the Base label. */
const baseText = (page: Page) => textPoint(page, 'A')

/** Selects the Crew alone, then its text box with a click on the letters of its label. */
async function selectCrewTextBox(page: Page): Promise<void> {
	await click(page, CREW_SHAPE)
	expect(await selectedIds(page)).toEqual(['C'])
	await click(page, await crewText(page))
	await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
}

/** Selects the Base alone, then its text box with a click on the letters of its label. */
async function selectBaseTextBox(page: Page): Promise<void> {
	await click(page, BASE_SHAPE)
	expect(await selectedIds(page)).toEqual(['A'])
	await click(page, await baseText(page))
	await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
}

/** The document rectangle of the text box, as the drawing reports it. */
async function boxDoc(page: Page) {
	const read = await textBoxOf(page)
	if (!read.document) throw new Error('no text box is drawn')
	return read.document
}

/**
 * The default text area of a kind, in document units from the origin of the shape: the box the
 * scene draws the label in, which is also the wrapping width limit of the tight box.
 */
async function areaOf(page: Page, id: string) {
	const label = part(page, id, 'label')
	return {
		x: Number(await label.getAttribute('x')),
		y: Number(await label.getAttribute('y')),
		w: Number(await label.getAttribute('width')),
		h: Number(await label.getAttribute('height')),
	}
}

/** True when every letter of a shape lies inside `box`, within a unit. */
async function lettersInBox(
	page: Page,
	id: string,
	box: { x: number; y: number; w: number; h: number },
): Promise<boolean> {
	const letters = await lettersOf(page, id)
	if (!letters) throw new Error(`no text is drawn for ${id}`)
	return (
		letters.x >= box.x - 1 &&
		letters.y >= box.y - 1 &&
		letters.x + letters.w <= box.x + box.w + 1 &&
		letters.y + letters.h <= box.y + box.h + 1
	)
}

/** Drags `handle` of the drawn text box by a document offset. */
async function dragBoxHandle(
	page: Page,
	handle: 'tl' | 't' | 'tr' | 'r' | 'br' | 'b' | 'bl' | 'l',
	dx: number,
	dy: number,
): Promise<void> {
	const handleBox = await textBoxHandle(page, handle).boundingBox()
	const board = await page.getByTestId('board').boundingBox()
	if (!handleBox || !board) throw new Error('the text box handle is not drawn')
	const camera = await page.evaluate(() => window.__e2e?.readCamera())
	if (!camera) throw new Error('no camera')
	const at = {
		x: (handleBox.x + handleBox.width / 2 - board.x) / camera.zoom + camera.x,
		y: (handleBox.y + handleBox.height / 2 - board.y) / camera.zoom + camera.y,
	}
	await drag(page, at, { x: at.x + dx, y: at.y + dy })
}

/** Holds a key for the duration of a drag. */
async function dragWith(
	page: Page,
	from: { x: number; y: number },
	to: { x: number; y: number },
	key: 'Shift' | 'Alt',
): Promise<void> {
	await page.keyboard.down(key)
	try {
		await drag(page, from, to)
	} finally {
		await page.keyboard.up(key)
	}
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

// ------------------------------------ The text box of a shape is an optional field

test.describe('The text box of a shape is an optional field', () => {
	test('A new shape has no text box', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		const shape = await readShape(page, id)
		expect(shape.text).toBe('Ops')
		expect(shape.textBox).toBeUndefined()
		// The label is drawn in the default area of its kind: the top left of the bar.
		const label = part(page, id, 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(4, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(2, 6)
		expect(Number(await label.getAttribute('width'))).toBeCloseTo(400, 6)
		expect(Number(await label.getAttribute('height'))).toBeCloseTo(40, 6)
	})

	test('A Post-it and a free text carry no text box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'P', kind: 'postIt', x: 100, y: 100, w: 200, h: 200, text: 'Note' },
				{ id: 'X', kind: 'text', x: 400, y: 100, w: 200, h: 20.8, text: 'Free' },
			],
		})
		for (const [id, selectAt, textAt] of [
			['P', { x: 150, y: 150 }, { x: 200, y: 170 }],
			['X', { x: 450, y: 105 }, { x: 550, y: 110 }],
		] as const) {
			await click(page, selectAt)
			expect(await selectedIds(page)).toEqual([id])
			await click(page, textAt)
			expect(await selectedIds(page)).toEqual([id])
			expect((await textBoxOf(page)).box).toBeNull()
			const before = await readShape(page, id)
			await drag(page, textAt, { x: textAt.x + 40, y: textAt.y })
			const after = await readShape(page, id)
			expect(after.x).toBeCloseTo(before.x + 40, 6)
			expect(after.textBox).toBeUndefined()
		}
	})

	test('The document holds the box as four fractions', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const before = (await readShape(page, 'C')).textBox
		expect(before).toBeUndefined()
		// The box hugs the text: its `x` is the one of the tight box, and the drag starts there.
		const at = await crewText(page)
		await drag(page, at, { x: at.x + 40, y: at.y })
		const box = (await readShape(page, 'C')).textBox
		expect(box).toBeDefined()
		if (!box) throw new Error('no box')
		for (const value of [box.x, box.y, box.w, box.h]) {
			expect(value).toBeGreaterThanOrEqual(0)
			expect(value).toBeLessThanOrEqual(1)
		}
		expect(box.x).toBeGreaterThan(4 / 452)
		expect(box.x + box.w).toBeLessThanOrEqual(1)
	})

	test('A shape with a text box draws its text there', async ({ page }) => {
		await seed(page, { shapes: [labelledBase()] })
		await selectBaseTextBox(page)
		// Drag the label box from the upper part of the Base to the bottom.
		const at = await baseText(page)
		await drag(page, at, { x: at.x, y: at.y + 200 })
		const box = await boxDoc(page)
		expect(box.y).toBeCloseTo(350, 6)
		const label = part(page, 'A', 'label')
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(250, 6)
		expect(Number(await label.getAttribute('y'))).toBeGreaterThan(50)
	})

	test('A marker keeps the text box of its Base', async ({ page }) => {
		const textBox = { x: 0.25, y: 0.5, w: 0.5, h: 0.175 }
		await seed(page, { shapes: [{ ...labelledBase(), textBox }] })
		await click(page, BASE_SHAPE)
		// The bottom right handle shrinks the Base to the minimum, where it is a marker.
		await drag(page, { x: 516, y: 500 }, { x: 105, y: 105 })
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64, textBox })
		// The name is drawn below the ring, not in the stored box.
		const label = part(page, 'A', 'label')
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(68, 6)
		expect(Number(await label.getAttribute('width'))).toBeCloseTo(96, 6)
		// Grown back, the Base draws its label in the stored box again. The marker is 64 by 64 at
		// (88, 88) since the snap, so its bottom right handle is at (152, 152).
		await drag(page, { x: 152, y: 152 }, { x: 184, y: 184 })
		expect(await readShape(page, 'A')).toMatchObject({ w: 96, h: 96, textBox })
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(24, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(48, 6)
	})
})

// ------------------------------------ A shape without a text box hugs its text

test.describe('A shape without a text box hugs its text', () => {
	/** Selects a shape alone by a click inside it, then its label by a click on the letters. */
	async function selectLabel(page: Page, id: string, at: { x: number; y: number }) {
		await click(page, at)
		expect(await selectedIds(page)).toEqual([id])
		await click(page, await textPoint(page, id))
		await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
	}

	test('The box hugs the text after the first edit', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		const shape = await readShape(page, id)
		const area = await areaOf(page, id)
		await selectLabel(page, id, { x: HERE.x, y: HERE.y })
		const box = await boxDoc(page)
		// The drawn font size is the one the default area gives the label, the left edge of the box
		// is the left edge of that area, and the letters lie in the box.
		expect(await fontSizeOf(page, id)).toBe(
			await fitFor(page, 'Ops', shape.w, shape.h, 'crewGovernance'),
		)
		expect(box.x).toBeCloseTo(shape.x + area.x, 3)
		expect(box.y).toBeCloseTo(shape.y + area.y, 3)
		expect(await lettersInBox(page, id, box)).toBe(true)
		// It hugs the text: it is smaller than the default area on both sides.
		expect(box.w).toBeLessThan(area.w)
		expect(box.h).toBeLessThan(area.h)
		// The auto box is computed, never stored.
		expect(shape.textBox).toBeUndefined()
	})

	test('The box hugs a centred label', async ({ page }) => {
		const cases = [
			// The text of a centred kind carries the centre marker, as the app writes it.
			{
				id: 'A',
				at: { x: 400, y: 300 },
				shape: { ...labelledBase('A', { x: 100, y: 100 }), text: '::center:: Payments' },
			},
			{
				id: 'T',
				at: { x: 700, y: 140 },
				shape: {
					id: 'T',
					kind: 'turf',
					x: 600,
					y: 60,
					w: 393,
					h: 112,
					text: '::center:: Field',
				},
			},
			{
				id: 'F',
				at: { x: 670, y: 400 },
				shape: {
					id: 'F',
					kind: 'forumRegional',
					x: 600,
					y: 300,
					w: 143,
					h: 226,
					text: '::center:: Chapter',
				},
			},
		] as const
		await seed(page, { shapes: cases.map((c) => c.shape) })
		for (const c of cases) {
			await selectLabel(page, c.id, c.at)
			const box = await boxDoc(page)
			const shape = await readShape(page, c.id)
			const area = await areaOf(page, c.id)
			// Centred on the vertical axis of the shape, at the top of the default area, and
			// narrower and lower than it.
			expect(box.x + box.w / 2).toBeCloseTo(shape.x + area.x + area.w / 2, 3)
			expect(box.y).toBeCloseTo(shape.y + area.y, 3)
			expect(box.w).toBeLessThan(area.w)
			expect(box.h).toBeLessThan(area.h)
			expect(await lettersInBox(page, c.id, box)).toBe(true)
			expect(shape.textBox).toBeUndefined()
		}
	})

	test('The box of a vertical bar hugs its text', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'E',
					kind: 'crewExperience',
					x: 200,
					y: 100,
					w: 56,
					h: 266,
					text: '::center:: Design',
				},
			],
		})
		await selectLabel(page, 'E', { x: 228, y: 200 })
		const box = await boxDoc(page)
		const shape = await readShape(page, 'E')
		const area = await areaOf(page, 'E')
		expect(box.x + box.w / 2).toBeCloseTo(shape.x + area.x + area.w / 2, 3)
		expect(box.y).toBeCloseTo(shape.y + area.y, 3)
		// Above the disc of the pictogram.
		const icon = part(page, 'E', 'icon')
		const iconTop = shape.y + Number(await icon.getAttribute('y'))
		expect(box.y + box.h).toBeLessThanOrEqual(iconTop)
		expect(await lettersInBox(page, 'E', box)).toBe(true)
	})

	test('The name of an avatar hugs its name', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'V', kind: 'avatar', x: 400, y: 300, w: 20, h: 20, text: 'Alice' }],
		})
		await selectLabel(page, 'V', { x: 410, y: 310 })
		const box = await boxDoc(page)
		const shape = await readShape(page, 'V')
		const letters = await lettersOf(page, 'V')
		if (!letters) throw new Error('no name is drawn')
		// One line high, centred under the disc, narrower than the 96-unit field of its kind.
		expect(box.h).toBeCloseTo(10.4, 6)
		expect(box.x + box.w / 2).toBeCloseTo(shape.x + shape.w / 2, 3)
		expect(box.w).toBeLessThan(96)
		expect(box.w).toBeLessThanOrEqual(96)
		expect(await lettersInBox(page, 'V', box)).toBe(true)
		expect(shape.textBox).toBeUndefined()
	})

	test('The tight box of every kind can be moved at once', async ({ page }) => {
		const shapes = [
			labelledBase('A', { x: 100, y: 100 }),
			{
				id: 'T',
				kind: 'turf',
				x: 600,
				y: 60,
				w: 393,
				h: 112,
				text: '::center:: Field',
			},
			{
				id: 'F',
				kind: 'forumRegional',
				x: 100,
				y: 500,
				w: 143,
				h: 226,
				text: '::center:: Chapter',
			},
			// A vertical bar widened by the user: a 56-wide bar leaves its 24-wide box only 16 units
			// to move, and the scenario drags it 20.
			{
				id: 'E',
				kind: 'crewExperience',
				x: 300,
				y: 480,
				w: 200,
				h: 200,
				text: '::center:: L',
			},
			{ id: 'V', kind: 'avatar', x: 600, y: 500, w: 20, h: 20, text: 'Alice' },
		]
		const at: Record<string, { x: number; y: number }> = {
			A: { x: 308, y: 300 },
			T: { x: 700, y: 140 },
			F: { x: 170, y: 600 },
			E: { x: 328, y: 560 },
			V: { x: 610, y: 510 },
		}
		await seed(page, { shapes })
		for (const shape of shapes) {
			const selectAt = at[shape.id]
			if (!selectAt) throw new Error(`no press point for ${shape.id}`)
			await selectLabel(page, shape.id, selectAt)
			const before = await boxDoc(page)
			const font = await fontSizeOf(page, shape.id)
			const from = await textPoint(page, shape.id)
			await drag(page, from, { x: from.x + 20, y: from.y })
			const after = await boxDoc(page)
			// The box is further right, keeps its size, and its text keeps its size and its place.
			expect(after.x).toBeCloseTo(before.x + 20, 3)
			expect(after.y).toBeCloseTo(before.y, 6)
			expect(after.w).toBeCloseTo(before.w, 6)
			expect(after.h).toBeCloseTo(before.h, 6)
			expect(await fontSizeOf(page, shape.id)).toBe(font)
			expect((await readShape(page, shape.id)).textBox).toBeDefined()
		}
	})

	test('The box follows a later text change', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		await selectLabel(page, id, { x: HERE.x, y: HERE.y })
		const first = (await boxDoc(page)).w
		// Open the label again and append a word.
		const at = await toScreen(page, await textPoint(page, id))
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.press('End')
		await page.keyboard.type(' and Platform')
		await page.keyboard.press('Escape')
		await click(page, await textPoint(page, id))
		const shape = await readShape(page, id)
		const box = await boxDoc(page)
		expect(shape.text).toBe('Ops and Platform')
		expect(box.w).toBeGreaterThan(first)
		expect(await lettersInBox(page, id, box)).toBe(true)
		expect(shape.textBox).toBeUndefined()
	})

	test('A manual box stops following the text', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const at = await crewText(page)
		await drag(page, at, { x: at.x + 40, y: at.y })
		const moved = (await readShape(page, 'C')).textBox
		expect(moved).toBeDefined()
		// Open the label, type a longer text, and leave: the box keeps the numbers it was given.
		const from = await toScreen(page, await textPoint(page, 'C'))
		await page.mouse.dblclick(from.x, from.y)
		await page.keyboard.press('End')
		await page.keyboard.type(' and Platform')
		await page.keyboard.press('Escape')
		const shape = await readShape(page, 'C')
		expect(shape.text).toBe('Ops and Platform')
		expect(shape.textBox).toEqual(moved)
		// The box stopped following the text: it kept the numbers it was given.
		await click(page, await textPoint(page, 'C'))
		const box = await boxDoc(page)
		expect(box.x).toBeCloseTo(100 + (moved?.x ?? 0) * 452, 6)
	})

	test('The reset gives the auto box back', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...crew(),
					text: 'Ops and Platform',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		await click(page, CREW_SHAPE)
		expect((await readShape(page, 'C')).textBox).toBeDefined()
		await page.getByTestId('reset-text-box').click()
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
		// The box hugs the text again.
		await click(page, await crewText(page))
		const box = await boxDoc(page)
		const area = await areaOf(page, 'C')
		expect(box.x).toBeCloseTo(100 + area.x, 3)
		expect(box.w).toBeLessThan(area.w)
		expect(await lettersInBox(page, 'C', box)).toBe(true)
	})

	test('The box never exceeds the default area', async ({ page }) => {
		await seed(page, { shapes: [{ ...crew(), text: words(30) }] })
		await selectLabel(page, 'C', CREW_SHAPE)
		const box = await boxDoc(page)
		const shape = await readShape(page, 'C')
		const area = await areaOf(page, 'C')
		expect(box.x).toBeGreaterThanOrEqual(shape.x + area.x - 1)
		expect(box.y).toBeGreaterThanOrEqual(shape.y + area.y - 1)
		// No wider and no higher than the area, which ends before the disc of the pictogram.
		expect(box.w).toBeLessThanOrEqual(area.w + 1)
		expect(box.h).toBeLessThanOrEqual(area.h + 1)
		expect(box.x + box.w).toBeLessThanOrEqual(shape.x + area.x + area.w + 1)
	})

	test('The box follows a resized shape', async ({ page }) => {
		await seed(page, { shapes: [{ ...crew(), text: words(20) }] })
		await selectLabel(page, 'C', CREW_SHAPE)
		const first = (await boxDoc(page)).w
		// The shape is the only selected one: its handles resize it to twice its width.
		await drag(page, { x: 552, y: 144 }, { x: 752, y: 144 })
		expect((await readShape(page, 'C')).w).toBeCloseTo(652, 6)
		await click(page, await textPoint(page, 'C'))
		const box = await boxDoc(page)
		expect(box.w).toBeGreaterThan(first)
		expect(await lettersInBox(page, 'C', box)).toBe(true)
	})

	test('The auto box is not an undo step', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		await selectLabel(page, id, { x: HERE.x, y: HERE.y })
		// The box that hugged the text added no step: the first undo empties the label, the second
		// removes the Crew.
		await undo(page)
		expect((await readShape(page, id)).text ?? '').toBe('')
		await undo(page)
		const shapes = await page.evaluate(() => window.__e2e?.readDocument().shapes ?? [])
		expect(shapes.find((s) => s.id === id)).toBeUndefined()
	})
})

// ------------------------------------ The text box stays inside the shape

test.describe('The text box stays inside the shape and keeps a minimum size', () => {
	test('A moved box stays inside the shape', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const before = await boxDoc(page)
		await drag(page, await crewText(page), { x: 3000, y: 3000 })
		const after = await boxDoc(page)
		expect(after.x + after.w).toBeCloseTo(552, 6)
		expect(after.y + after.h).toBeCloseTo(144, 6)
		expect(after.w).toBeCloseTo(before.w, 6)
		expect(after.h).toBeCloseTo(before.h, 6)
	})

	test('The box keeps a minimum width and a minimum height', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'r', -1000, 0)
		let box = await boxDoc(page)
		expect(box.w).toBeCloseTo(24, 6)
		await dragBoxHandle(page, 'b', 0, -1000)
		box = await boxDoc(page)
		expect(box.h).toBeCloseTo(10.4, 6)
	})

	test('A resize that leaves the shape stops at the edge', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'P', kind: 'crewPlatform', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 150, y: 130 })
		await click(page, await textPoint(page, 'P'))
		await dragBoxHandle(page, 'br', 1000, 1000)
		const box = await boxDoc(page)
		expect(box.x).toBeCloseTo(104, 6)
		expect(box.y).toBeCloseTo(102, 6)
		expect(box.x + box.w).toBeCloseTo(552, 6)
		expect(box.y + box.h).toBeCloseTo(144, 6)
	})
})

// ------------------------------------ A click on the text

test.describe('A click on the text of a single selected shape selects its text box', () => {
	test('A click on the text of an unselected shape selects the shape', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await click(page, await crewText(page))
		expect(await selectedIds(page)).toEqual(['C'])
		expect((await textBoxOf(page)).box).toBeNull()
	})

	test('A click on the text of the selected shape selects the text box', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const read = await textBoxOf(page)
		expect([...(read.handles ?? [])].sort()).toEqual(['b', 'bl', 'br', 'l', 'r', 't', 'tl', 'tr'])
		// The outline is in the accent colour of the selection.
		const outline = page.getByTestId('board').locator('[data-text-box] [data-part="outline"]')
		expect(await outline.getAttribute('stroke')).toBe('#2f80ed')
		expect(await selectedIds(page)).toEqual(['C'])
		// The box hugs the letters of the label: it is no larger than them plus the padding of the
		// kind, and it is smaller than the default area of the bar (4, 2, 400, 40).
		const box = await boxDoc(page)
		const letters = await lettersOf(page, 'C')
		if (!letters) throw new Error('no text is drawn')
		expect(box.x).toBeLessThanOrEqual(letters.x + 1)
		expect(box.x + box.w).toBeGreaterThanOrEqual(letters.x + letters.w - 1)
		expect(box.y).toBeLessThanOrEqual(letters.y + 1)
		expect(box.y + box.h).toBeGreaterThanOrEqual(letters.y + letters.h - 1)
		expect(box.w).toBeLessThan(400)
		expect(box.h).toBeLessThan(40)
	})

	test('A click beside the text selects the shape only', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await click(page, CREW_SHAPE)
		expect(await selectedIds(page)).toEqual(['C'])
		// The empty part of the label area, to the right of the text: the box hugs the text, so it
		// is not there, and the click selects the shape only.
		await click(page, { x: 400, y: 120 })
		expect(await selectedIds(page)).toEqual(['C'])
		expect((await textBoxOf(page)).box).toBeNull()
	})

	test('The toolbar of the shape stays while the text box is selected', async ({ page }) => {
		await seed(page, { shapes: [labelledBase()] })
		await selectBaseTextBox(page)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
		const ids = await page
			.getByTestId('base-toolbar')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The nine buttons of an empty Base (spec `base-toolbar`, `base-marker`), the three of the
		// text size control (change text-size) and the lock button that ends every bar (change
		// lock-button-placement).
		expect(ids.length).toBe(13)
		expect(ids.at(-1)).toBe('lock-button')
		expect(
			await page.getByTestId('base-toolbar').locator('[data-testid^="text-box-handle"]').count(),
		).toBe(0)
		expect((await textBoxOf(page)).handles.length).toBe(8)
	})

	test('Selecting the text box adds no undo step', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		const textAt = await textPoint(page, id)
		await click(page, textAt)
		expect((await textBoxOf(page)).box).not.toBeNull()
		await undo(page)
		expect((await readShape(page, id)).text ?? '').toBe('')
		await undo(page)
		const shapes = await page.evaluate(() => window.__e2e?.readDocument().shapes ?? [])
		expect(shapes.find((s) => s.id === id)).toBeUndefined()
	})

	test('A shift-click does not select the text box', async ({ page }) => {
		await seed(page, {
			shapes: [crew(), { id: 'T', kind: 'turf', x: 700, y: 100, w: 393, h: 112, text: 'Field' }],
		})
		await click(page, CREW_SHAPE)
		await click(page, { x: 800, y: 150 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'T'])
		await click(page, await crewText(page), { shift: true })
		expect(await selectedIds(page)).toEqual(['T'])
		expect((await textBoxOf(page)).box).toBeNull()
	})

	test('A press on the shape outside the text box moves the shape', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await drag(page, { x: 200, y: 101 }, { x: 260, y: 101 })
		expect((await readShape(page, 'C')).x).toBeCloseTo(160, 6)
		expect((await textBoxOf(page)).box).toBeNull()
		const label = part(page, 'C', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(4, 6)
	})

	test('A click elsewhere clears the text box selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turf', x: 100, y: 100, w: 393, h: 112, text: 'Field' }],
		})
		await click(page, { x: 200, y: 180 })
		await click(page, await textPoint(page, 'T'))
		expect((await textBoxOf(page)).box).not.toBeNull()
		await click(page, { x: 1100, y: 650 })
		expect(await selectedIds(page)).toEqual([])
		expect((await textBoxOf(page)).box).toBeNull()
	})

	test('Escape clears the text box selection', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'F', kind: 'forumRegional', x: 100, y: 100, w: 143, h: 226, text: 'Field' }],
		})
		await click(page, { x: 170, y: 220 })
		expect(await selectedIds(page)).toEqual(['F'])
		await click(page, await textPoint(page, 'F'))
		expect((await textBoxOf(page)).box).not.toBeNull()
		const steps = (await readHistory(page)).undo
		await pressEscape(page)
		expect((await textBoxOf(page)).box).toBeNull()
		expect(await selectedIds(page)).toEqual(['F'])
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A double click on the text still edits it', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const at = await toScreen(page, await crewText(page))
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('C')
		await expect(page.getByTestId('text-editor-input')).toContainText('Ops')
	})

	test('Enter still edits the text', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('C')
	})

	test('A click on the name of an avatar selects its text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'V', kind: 'avatar', x: 400, y: 300, w: 20, h: 20, text: 'Alice' }],
		})
		await expect(page.getByTestId('text-V')).toBeVisible()
		await click(page, { x: 410, y: 310 })
		expect(await selectedIds(page)).toEqual(['V'])
		await click(page, { x: 410, y: 329 })
		expect((await textBoxOf(page)).handles.length).toBe(8)
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('A click on the name of a marker selects no text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'A', kind: 'base', x: 100, y: 100, w: 64, h: 64, text: 'Sales' }],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		const at = await textPoint(page, 'A')
		await click(page, at)
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await textBoxOf(page)).box).toBeNull()
		expect((await textBoxOf(page)).handles).toEqual([])
	})
})

test.describe('Dragging inside the text box moves it', () => {
	test('The text box follows the pointer during the drag', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const at = await crewText(page)
		await press(page, at)
		await moveTo(page, { x: at.x + 40, y: at.y }, 6)
		const box = await boxDoc(page)
		expect(box.x).toBeCloseTo(144, 6)
		const label = part(page, 'C', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(44, 6)
		await release(page)
	})

	test('The shape does not move with the text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...crew(), textBox: { x: 0.3, y: 0.125, w: 0.5, h: 0.5 } }],
		})
		await selectCrewTextBox(page)
		const before = await boxDoc(page)
		await drag(page, { x: 350, y: 116 }, { x: 250, y: 116 })
		expect((await readShape(page, 'C')).x).toBeCloseTo(100, 6)
		const after = await boxDoc(page)
		expect(after.x).toBeCloseTo(before.x - 100, 6)
		expect(after.w).toBeCloseTo(before.w, 6)
	})

	test('The toolbar hides during the drag and is back after the drop', async ({ page }) => {
		await seed(page, { shapes: [labelledBase()] })
		await selectBaseTextBox(page)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
		const at = await baseText(page)
		await press(page, at)
		await moveTo(page, { x: at.x + 60, y: at.y }, 6)
		await expect(page.getByTestId('base-toolbar')).toHaveCount(0)
		await release(page)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
	})

	test('Escape cancels the move of the text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turf', x: 100, y: 100, w: 393, h: 112, text: 'Field' }],
		})
		await click(page, { x: 200, y: 180 })
		const at = await textPoint(page, 'T')
		await click(page, at)
		const before = await boxDoc(page)
		const steps = (await readHistory(page)).undo
		await press(page, at)
		await moveTo(page, { x: at.x + 50, y: at.y }, 6)
		await pressEscape(page)
		await release(page)
		const after = await boxDoc(page)
		expect(after).toEqual(before)
		expect((await readShape(page, 'T')).textBox).toBeUndefined()
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A move of the text box is one undo step', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const at = await crewText(page)
		await drag(page, at, { x: at.x + 100, y: at.y })
		const moved = (await readShape(page, 'C')).textBox
		expect(moved).toBeDefined()
		await undo(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		await redo(page)
		expect((await readShape(page, 'C')).textBox).toEqual(moved)
	})
})

// ------------------------------------ The eight handles

test.describe('The eight handles resize the text box', () => {
	test('A corner handle changes both sides', async ({ page }) => {
		// A box with height to grow into: the default box of a bar is 40 of its 44 units high.
		await seed(page, {
			shapes: [{ ...crew(), textBox: { x: 0.2, y: 0.1, w: 0.4, h: 0.4 } }],
		})
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'br', 40, 20)
		const box = await boxDoc(page)
		expect(box.x).toBeCloseTo(190.4, 6)
		expect(box.y).toBeCloseTo(104.4, 6)
		expect(box.w).toBeCloseTo(220.8, 6)
		expect(box.h).toBeCloseTo(37.6, 6)
	})

	test('An edge handle changes one side', async ({ page }) => {
		// A box the user placed: since `text-box-autofit` the box of a shape with none hugs its text,
		// so the 40-unit narrowing of the scenario needs a box with room to give.
		await seed(page, {
			shapes: [{ ...crew(), textBox: { x: 0.2, y: 0.1, w: 0.4, h: 0.4 } }],
		})
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'r', -40, 0)
		const box = await boxDoc(page)
		expect(box.w).toBeCloseTo(140.8, 6)
		expect(box.x).toBeCloseTo(190.4, 6)
		expect(box.h).toBeCloseTo(17.6, 6)
	})

	test('The fit follows the resize', async ({ page }) => {
		await seed(page, { shapes: [{ ...crew(), text: words(20) }] })
		await selectCrewTextBox(page)
		const before = await fontSizeOf(page, 'C')
		await dragBoxHandle(page, 'r', -250, 0)
		const narrowed = await fontSizeOf(page, 'C')
		expect(narrowed).not.toBeNull()
		expect(narrowed ?? 0).toBeLessThan(before ?? 0)
		const box = await textBoxOf(page)
		const label = await page.getByTestId('text-C').boundingBox()
		if (!box.box || !label) throw new Error('nothing drawn')
		expect(label.x).toBeCloseTo(box.box.x, 0)
		expect(label.width).toBeCloseTo(box.box.w, 0)
		expect(await page.getByTestId('text-C').evaluate((el) => getComputedStyle(el).overflow)).toBe(
			'hidden',
		)
		await dragBoxHandle(page, 'r', 250, 0)
		expect(await fontSizeOf(page, 'C')).toBeGreaterThan(narrowed ?? 0)
	})

	test('The shape keeps its size when the box is resized', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'br', 40, 20)
		await dragBoxHandle(page, 'tl', -20, -10)
		const shape = await readShape(page, 'C')
		expect(boxOf(shape)).toEqual({ x: 100, y: 100, w: 452, h: 44 })
	})

	test('Shift and Alt change nothing', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turf', x: 100, y: 100, w: 393, h: 112, text: 'Field' }],
		})
		await click(page, { x: 200, y: 180 })
		await click(page, await textPoint(page, 'T'))
		const handle = await textBoxHandle(page, 'br').boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		if (!handle || !board) throw new Error('no handle')
		const camera = await page.evaluate(() => window.__e2e?.readCamera())
		if (!camera) throw new Error('no camera')
		const at = {
			x: (handle.x + handle.width / 2 - board.x) / camera.zoom + camera.x,
			y: (handle.y + handle.height / 2 - board.y) / camera.zoom + camera.y,
		}
		const to = { x: at.x + 30, y: at.y + 10 }
		await dragWith(page, at, to, 'Shift')
		const withShift = (await readShape(page, 'T')).textBox
		expect(withShift).toBeDefined()
		await undo(page)
		await dragWith(page, at, to, 'Alt')
		const withAlt = (await readShape(page, 'T')).textBox
		expect(withAlt).toBeDefined()
		expect(withShift).toEqual(withAlt)
	})

	test('Escape cancels the resize and the fit', async ({ page }) => {
		await seed(page, { shapes: [{ ...crew(), text: words(20) }] })
		await selectCrewTextBox(page)
		const font = await fontSizeOf(page, 'C')
		const handle = await textBoxHandle(page, 'r').boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		if (!handle || !board) throw new Error('no handle')
		const camera = await page.evaluate(() => window.__e2e?.readCamera())
		if (!camera) throw new Error('no camera')
		const at = {
			x: (handle.x + handle.width / 2 - board.x) / camera.zoom + camera.x,
			y: (handle.y + handle.height / 2 - board.y) / camera.zoom + camera.y,
		}
		const steps = (await readHistory(page)).undo
		await press(page, at)
		await moveTo(page, { x: at.x - 200, y: at.y }, 6)
		await pressEscape(page)
		await release(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		expect(await fontSizeOf(page, 'C')).toBe(font)
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A resize of the text box is one undo step', async ({ page }) => {
		await seed(page, { shapes: [{ ...crew(), text: words(12) }] })
		await selectCrewTextBox(page)
		const font = await fontSizeOf(page, 'C')
		await dragBoxHandle(page, 'br', 40, 20)
		const box = (await readShape(page, 'C')).textBox
		expect(box).toBeDefined()
		await undo(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		expect(await fontSizeOf(page, 'C')).toBe(font)
		await redo(page)
		expect((await readShape(page, 'C')).textBox).toEqual(box)
	})
})

// ------------------------------------ The text is fitted to the text box

test.describe('The text is fitted to the text box and never grows the shape', () => {
	test('The label is fitted to the text box', async ({ page }) => {
		const text = words(20)
		await seed(page, { shapes: [{ ...crew(), text }] })
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'br', -120, -10)
		const shape = await readShape(page, 'C')
		const box = shape.textBox
		if (!box) throw new Error('no box')
		const expected = await page.evaluate(
			([t, w, h, b]) =>
				window.__e2e?.fit(
					'crewGovernance',
					t as string,
					w as number,
					h as number,
					undefined,
					b as { x: number; y: number; w: number; h: number },
				) ?? null,
			[text, shape.w, shape.h, box] as const,
		)
		expect(await fontSizeOf(page, 'C')).toBe(expected)
		const drawn = await textBoxOf(page)
		const label = await page.getByTestId('text-C').boundingBox()
		if (!drawn.box || !label) throw new Error('nothing drawn')
		expect(label.x).toBeCloseTo(drawn.box.x, 0)
		expect(label.y).toBeCloseTo(drawn.box.y, 0)
		expect(label.width).toBeCloseTo(drawn.box.w, 0)
		expect(label.height).toBeCloseTo(drawn.box.h, 0)
		expect(await page.getByTestId('text-C').evaluate((el) => getComputedStyle(el).overflow)).toBe(
			'hidden',
		)
	})

	test('A label larger than the box is cut at the smallest size', async ({ page }) => {
		// A text larger than the default area: the tight box is the area itself, so the box is
		// selected by a click in the area (the letters lie far below it).
		await seed(page, { shapes: [{ ...crew(), text: words(300) }] })
		await click(page, CREW_SHAPE)
		await click(page, { x: 300, y: 120 })
		await dragBoxHandle(page, 'r', -1000, 0)
		expect(await fontSizeOf(page, 'C')).toBe(8)
		const box = await textBoxOf(page)
		const label = await page.getByTestId('text-C').boundingBox()
		if (!box.box || !label) throw new Error('nothing drawn')
		expect(label.x).toBeCloseTo(box.box.x, 0)
		expect(label.width).toBeCloseTo(box.box.w, 0)
		expect(await page.getByTestId('text-C').evaluate((el) => getComputedStyle(el).overflow)).toBe(
			'hidden',
		)
		expect(boxOf(await readShape(page, 'C'))).toEqual({ x: 100, y: 100, w: 452, h: 44 })
	})

	test('A text box over the pictogram is allowed', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'P', kind: 'crewPlatform', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 150, y: 130 })
		// The box hugs "Ops": it is widened first, so that it can cover the 28-unit pictogram, then
		// dragged to the right end of the bar.
		await click(page, await textPoint(page, 'P'))
		await dragBoxHandle(page, 'r', 100, 0)
		const at = await textPoint(page, 'P')
		await drag(page, at, { x: at.x + 400, y: at.y })
		const box = await textBoxOf(page)
		// The document rectangle is absolute: the bar starts at x = 100, so its right edge is 552.
		expect((box.document?.x ?? 0) + (box.document?.w ?? 0)).toBeCloseTo(552, 6)
		// The pictogram sits between x = 416 and 444 from the bar: the box covers it.
		const icon = part(page, 'P', 'icon')
		const iconX = 100 + Number(await icon.getAttribute('x'))
		expect(iconX).toBeGreaterThanOrEqual(box.document?.x ?? 0)
		expect(iconX + Number(await icon.getAttribute('width'))).toBeLessThanOrEqual(
			(box.document?.x ?? 0) + (box.document?.w ?? 0),
		)
		expect((await readShape(page, 'P')).textBox).toBeDefined()
	})

	test('An empty label draws nothing', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...labelledBase(), textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.2 } }],
		})
		await click(page, BASE_SHAPE)
		await page.keyboard.press('Enter')
		await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
		await page.keyboard.press('Backspace')
		await page.keyboard.press('Escape')
		const written = (await readShape(page, 'A')).text ?? ''
		expect(written === '' || written === '::center::').toBe(true)
		expect(await letterBox(page, 'A')).toBeNull()
		await expect(page.getByTestId('text-A')).not.toContainText(/[^\s]/)
	})

	test('An empty text has no box to select', async ({ page }) => {
		// A Base with no text at all, even with a stored box (a file written by hand): nothing is
		// drawn and a click in its label area selects the Base only.
		await seed(page, {
			shapes: [
				{ ...labelledBase(), text: undefined, textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.2 } },
			],
		})
		await click(page, BASE_SHAPE)
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await textBoxOf(page)).box).toBeNull()
		await click(page, { x: 300, y: 160 })
		expect(await selectedIds(page)).toEqual(['A'])
		expect((await textBoxOf(page)).box).toBeNull()
	})
})

// ------------------------------------ The name of an avatar

test.describe('The name of an avatar has a text box under its disc', () => {
	/** An avatar named "Alice" at (400, 300), optionally with a name box in document units. */
	const named = (textBox?: { x: number; y: number; w: number; h: number }) => ({
		id: 'V',
		kind: 'avatar',
		x: 400,
		y: 300,
		w: 20,
		h: 20,
		text: 'Alice',
		...(textBox && { textBox }),
	})

	async function selectNameBox(page: Page): Promise<void> {
		const shape = await readShape(page, 'V')
		const box = shape.textBox ?? { x: (shape.w - 96) / 2, y: shape.h + 4, w: 96, h: 10.4 }
		await click(page, { x: 410, y: 310 })
		await click(page, { x: shape.x + box.x + box.w / 2, y: shape.y + box.y + box.h / 2 })
		await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
	}

	test('The name box moves inside the rectangle of the disc and its field', async ({ page }) => {
		await seed(page, { shapes: [named({ x: -20, y: 24, w: 40, h: 10.4 })] })
		await selectNameBox(page)
		await drag(page, { x: 388, y: 329 }, { x: 3000, y: -3000 })
		const box = await boxDoc(page)
		expect(box.x + box.w).toBeCloseTo(458, 6)
		expect(box.y).toBeCloseTo(300, 6)
		expect(box.w).toBeCloseTo(40, 6)
		expect(box.h).toBeCloseTo(10.4, 6)
	})

	test('The name is resized in width only', async ({ page }) => {
		await seed(page, { shapes: [named({ x: -38, y: 24, w: 40, h: 10.4 })] })
		await selectNameBox(page)
		await dragBoxHandle(page, 'br', 30, 30)
		const box = await boxDoc(page)
		expect(box.w).toBeCloseTo(70, 6)
		expect(box.h).toBeCloseTo(10.4, 6)
		const text = page.getByTestId('text-V')
		const lines = await text.evaluate((el) => {
			const range = document.createRange()
			range.selectNodeContents(el)
			return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
		})
		expect(lines).toBe(1)
	})

	test('The name is cut at the width of its box', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...named({ x: -38, y: 24, w: 30, h: 10.4 }), text: 'Alexandra Martin' }],
		})
		await expect(page.getByTestId('text-V')).toBeVisible()
		const text = page.getByTestId('text-V')
		// The name is one line cut at the width of its box: the drawn element is 30 wide and
		// clips what does not fit.
		const lines = await text.evaluate((el) => {
			const range = document.createRange()
			range.selectNodeContents(el)
			return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
		})
		expect(lines).toBe(1)
		const drawn = await text.boundingBox()
		expect(drawn?.width).toBeCloseTo(30, 0)
		expect(await text.evaluate((el) => getComputedStyle(el).overflow)).toBe('hidden')
		expect(boxOf(await readShape(page, 'V'))).toEqual({ x: 400, y: 300, w: 20, h: 20 })
	})

	test('The clickable box follows the moved name', async ({ page }) => {
		await seed(page, { shapes: [named({ x: -8, y: 24, w: 96, h: 10.4 })] })
		// The name is centered in its box, 20 units right of the disc: (400 - 8 + 48, 329).
		await click(page, { x: 440, y: 329 })
		expect(await selectedIds(page)).toEqual(['V'])
		await click(page, { x: 400, y: 329 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('The name moves with its avatar', async ({ page }) => {
		await seed(page, { shapes: [named({ x: -8, y: 24, w: 96, h: 10.4 })] })
		const before = await page.getByTestId('text-V').boundingBox()
		await drag(page, { x: 410, y: 310 }, { x: 470, y: 310 })
		expect((await readShape(page, 'V')).x).toBeCloseTo(460, 6)
		const after = await page.getByTestId('text-V').boundingBox()
		expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(60, 0)
		expect((await readShape(page, 'V')).textBox).toEqual({ x: -8, y: 24, w: 96, h: 10.4 })
	})

	test('The avatar keeps its size', async ({ page }) => {
		await seed(page, { shapes: [named({ x: -38, y: 24, w: 40, h: 10.4 })] })
		await selectNameBox(page)
		await drag(page, { x: 394, y: 329 }, { x: 414, y: 329 })
		await dragBoxHandle(page, 'br', 20, 10)
		expect(boxOf(await readShape(page, 'V'))).toEqual({ x: 400, y: 300, w: 20, h: 20 })
	})
})

// ------------------------------------ The reset button

test.describe('A shape with a text box offers to reset it', () => {
	test('The Base toolbar shows the reset button only with a text box', async ({ page }) => {
		const id = await make(page, 'baseStronglyAligned', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Payments')
		await page.keyboard.press('Escape')
		await click(page, { x: 640, y: 360 })
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
		const shape = await readShape(page, id)
		const textAt = await textPoint(page, id)
		expect(shape.textBox).toBeUndefined()
		await click(page, textAt)
		await drag(page, textAt, { x: textAt.x + 40, y: textAt.y })
		await expect(page.getByTestId('reset-text-box')).toBeVisible()
		await expect(page.getByTestId('reset-text-box')).toHaveAttribute(
			'aria-label',
			'Reset text position',
		)
	})

	test('A marker offers no reset button', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...labelledBase('A', { x: 100, y: 100 }),
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		await click(page, BASE_SHAPE)
		await expect(page.getByTestId('reset-text-box')).toBeVisible()
		// Shrunk under the threshold, the Base is a marker: its text box does not apply.
		await drag(page, { x: 516, y: 500 }, { x: 105, y: 105 })
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
		await expect(page.getByTestId('reset-text-box')).toHaveCount(0)
		// Grown back, the button is there again: the four numbers were kept.
		await drag(page, { x: 152, y: 152 }, { x: 184, y: 184 })
		await expect(page.getByTestId('reset-text-box')).toBeVisible()
	})

	test('The Base toolbar resets the text box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...labelledBase('A', { x: 100, y: 100 }),
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		await click(page, BASE_SHAPE)
		await expect(page.getByTestId('reset-text-box')).toBeVisible()
		await page.getByTestId('reset-text-box').click()
		const shape = await readShape(page, 'A')
		expect(shape.textBox).toBeUndefined()
		const label = part(page, 'A', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(100, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(50, 6)
	})

	test('The shape style bar resets the text box of a free shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'R',
					kind: 'shapeRect',
					x: 300,
					y: 300,
					w: 160,
					h: 100,
					text: '::center:: Plan',
					textBox: { x: 0.05, y: 0.05, w: 0.4, h: 0.3 },
				},
			],
		})
		await click(page, { x: 440, y: 380 })
		expect(await selectedIds(page)).toEqual(['R'])
		const bar = page.getByTestId('shape-style-toolbar')
		await bar.getByTestId('reset-text-box').click()
		expect(await readShape(page, 'R')).not.toHaveProperty('textBox')
		const letters = await lettersOf(page, 'R')
		expect((letters?.x ?? 0) + (letters?.w ?? 0) / 2).toBeCloseTo(380, 0)
		// The block of lines is centred, not the glyphs: their rect is not centred in the line box
		// with every font (DejaVu Sans on Linux).
		const block = await lineBlockOf(page, 'R')
		expect((block?.y ?? 0) + (block?.h ?? 0) / 2).toBeCloseTo(350, 0)
		await expect(bar).toBeVisible()
		await expect(bar.getByTestId('reset-text-box')).toHaveCount(0)
	})

	test('The shape toolbar resets the text box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 100,
					y: 100,
					w: 452,
					h: 44,
					text: 'Ops',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
				},
				{
					id: 'F',
					kind: 'forumRegional',
					x: 700,
					y: 100,
					w: 143,
					h: 226,
					text: 'Field',
					textBox: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
				},
				{
					id: 'T',
					kind: 'turf',
					x: 100,
					y: 400,
					w: 393,
					h: 112,
					text: 'Field',
					textBox: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		for (const [id, at] of [
			['C', { x: 150, y: 130 }],
			['F', { x: 760, y: 200 }],
			['T', { x: 200, y: 480 }],
		] as const) {
			await click(page, at)
			expect(await selectedIds(page)).toEqual([id])
			await page.getByTestId('reset-text-box').click()
			expect((await readShape(page, id)).textBox).toBeUndefined()
		}
		const label = part(page, 'C', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(4, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(2, 6)
	})

	test('The avatar toolbar resets the name box', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'V',
					kind: 'avatar',
					x: 400,
					y: 300,
					w: 20,
					h: 20,
					text: 'Alice',
					textBox: { x: -8, y: 24, w: 96, h: 10.4 },
				},
			],
		})
		await click(page, { x: 410, y: 310 })
		await expect(page.getByTestId('avatar-toolbar')).toBeVisible()
		await page.getByTestId('reset-text-box').click()
		expect((await readShape(page, 'V')).textBox).toBeUndefined()
		const label = part(page, 'V', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(-38, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(24, 6)
	})

	test('The reset button follows the language', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...labelledBase('A', { x: 100, y: 100 }),
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		await click(page, BASE_SHAPE)
		await chooseLanguage(page, 'fr')
		await expect(page.getByTestId('reset-text-box')).toHaveAttribute(
			'aria-label',
			'Replacer le texte',
		)
		await chooseLanguage(page, 'en')
		await expect(page.getByTestId('reset-text-box')).toHaveAttribute(
			'aria-label',
			'Reset text position',
		)
	})

	test('Resetting is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...crew(), textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 } }],
		})
		await click(page, CREW_SHAPE)
		const before = (await readShape(page, 'C')).textBox
		const steps = (await readHistory(page)).undo
		await page.getByTestId('reset-text-box').click()
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect((await readShape(page, 'C')).textBox).toEqual(before)
		await redo(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
	})
})

// ------------------------ The text sits at the top, the middle or the bottom of its text frame

test.describe('The text sits at the top, the middle or the bottom of its text frame', () => {
	/** The Turf and the Experience Crew (vertical) and the Forum a label is typed in. */
	const turfField = { id: 'T', kind: 'turfTeamOfTeams', x: 100, y: 620, w: 594, h: 112 }
	const turfSentence = (text: string) => ({ ...turfField, text })

	const SHAPES = {
		turf: { ...turfField, text: 'Field' },
		forum: { id: 'F', kind: 'forumRegional', x: 100, y: 100, w: 143, h: 226, text: 'Plan' },
		experience: { id: 'E', kind: 'crewExperience', x: 100, y: 100, w: 56, h: 266, text: 'Plan' },
	}

	test('A label with no choice sits at the top', async ({ page }) => {
		await seed(page, {
			shapes: [labelledBase('A'), { ...turfField, text: 'Field', x: 600, y: 100 }],
		})
		expect((await readShape(page, 'A')).verticalAlign).toBeUndefined()
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
		// The lines start at the top of the default area: the padding and the leading above them,
		// and the rest of the area below.
		for (const id of ['A', 'T']) {
			const gaps = await labelGaps(page, id)
			expect(gaps.top, id).toBeLessThan(12)
			expect(gaps.bottom, id).toBeGreaterThan(gaps.top + 20)
		}
		// Explicitly top, the label is drawn at the same place.
		const none = (await labelGaps(page, 'A')).letters
		const top = (await gapsWith(page, labelledBase('A'), 'top')).letters
		expect(top.y).toBeCloseTo(none.y, 3)
	})

	test('The middle choice centres the label in the default area', async ({ page }) => {
		const gaps = await gapsWith(page, labelledBase('A'), 'middle')
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		expect(gaps.top).toBeGreaterThan(20)
	})

	test('The bottom choice puts the label at the bottom of the default area', async ({ page }) => {
		const top = await gapsWith(page, labelledBase('A'), 'top')
		const bottom = await gapsWith(page, labelledBase('A'), 'bottom')
		// The last line ends at the bottom of the area less the padding of the kind (and the
		// leading), which is the space the top choice leaves above its first line.
		expect(Math.abs(bottom.bottom - top.top)).toBeLessThanOrEqual(1)
		expect(bottom.letters.y).toBeGreaterThan(top.letters.y + 20)
	})

	test('Each choice moves the label of every kind that has it', async ({ page }) => {
		for (const [name, shape] of Object.entries(SHAPES)) {
			const ys: number[] = []
			for (const align of VALIGNS) {
				const gaps = await gapsWith(page, shape, align)
				ys.push(gaps.letters.y)
				// The label stays inside its shape.
				expect(gaps.letters.y, name).toBeGreaterThanOrEqual(shape.y)
				expect(gaps.letters.y + gaps.letters.h, name).toBeLessThanOrEqual(shape.y + shape.h)
			}
			expect(ys[1], name).toBeGreaterThan((ys[0] ?? 0) + 1)
			expect(ys[2], name).toBeGreaterThan((ys[1] ?? 0) + 1)
		}
	})

	test('The alignment keeps the fit and the wrapping', async ({ page }) => {
		const shape = turfSentence(words(20))
		const top = await gapsWith(page, shape, 'top')
		const size = await fontSizeOf(page, 'T')
		for (const align of ['middle', 'bottom'] as const) {
			const gaps = await gapsWith(page, shape, align)
			expect(await fontSizeOf(page, 'T')).toBe(size)
			expect(gaps.letters.w).toBeCloseTo(top.letters.w, 1)
			expect(gaps.letters.h).toBeCloseTo(top.letters.h, 1)
			expect(gaps.letters.x).toBeCloseTo(top.letters.x, 1)
			expect(gaps.letters.y).toBeGreaterThanOrEqual(top.letters.y - 0.5)
		}
	})

	test('The alignment keeps the horizontal alignment', async ({ page }) => {
		const left = { ...crew('C'), text: 'Ops' }
		const centred = { ...turfField, text: '::center:: Field' }
		for (const shape of [left, centred]) {
			const top = await gapsWith(page, shape, 'top')
			const bottom = await gapsWith(page, shape, 'bottom')
			expect(bottom.letters.x, shape.id).toBeCloseTo(top.letters.x, 1)
			expect(bottom.letters.w, shape.id).toBeCloseTo(top.letters.w, 1)
		}
		// The Crew label is still against the left edge of its area, the Turf one in the middle.
		const gaps = await gapsWith(page, left, 'bottom')
		expect(gaps.letters.x - gaps.frame.x).toBeLessThan(12)
		const turfGaps = await gapsWith(page, centred, 'bottom')
		const middle = turfGaps.frame.x + turfGaps.frame.w / 2
		expect(Math.abs(turfGaps.letters.x + turfGaps.letters.w / 2 - middle)).toBeLessThan(2)
	})

	test('A text taller than its frame stays at the top', async ({ page }) => {
		const shape = { ...crew('C'), text: words(300) }
		const top = await gapsWith(page, shape, 'top')
		const bottom = await gapsWith(page, shape, 'bottom')
		expect(bottom.letters.y).toBeCloseTo(top.letters.y, 1)
		// The text is cut at the bottom edge of the frame: it runs past it, and the Crew is
		// still 452 by 44.
		expect(bottom.bottom).toBeLessThanOrEqual(0.5)
		const read = await readShape(page, 'C')
		expect([read.w, read.h]).toEqual([452, 44])
	})

	test('The tight box follows the aligned text', async ({ page }) => {
		const top = await gapsWith(page, labelledBase('A'), 'top')
		await click(page, BASE_SHAPE)
		await click(page, await baseText(page))
		const topBox = await boxDoc(page)
		await seed(page, { shapes: [{ ...labelledBase('A'), verticalAlign: 'bottom' }] })
		await pressEscape(page)
		await selectBaseTextBox(page)
		const box = await boxDoc(page)
		expect(await lettersInBox(page, 'A', box)).toBe(true)
		// It lies at the bottom of the default area, with the size it had with the top choice.
		const frame = top.frame
		expect(box.y + box.h).toBeCloseTo(frame.y + frame.h, 1)
		expect(box.w).toBeCloseTo(topBox.w, 1)
		expect(box.h).toBeCloseTo(topBox.h, 1)
		expect(box.y).toBeGreaterThan(topBox.y + 20)
		expect((await readShape(page, 'A')).textBox).toBeUndefined()
	})

	test('Choosing a value moves the tight box', async ({ page }) => {
		const ys: number[] = []
		for (const align of VALIGNS) {
			await seed(page, { shapes: [{ ...labelledBase('A'), verticalAlign: align }] })
			await pressEscape(page)
			await selectBaseTextBox(page)
			const box = await boxDoc(page)
			expect(await lettersInBox(page, 'A', box)).toBe(true)
			expect((await readShape(page, 'A')).textBox).toBeUndefined()
			ys.push(box.y)
		}
		expect(ys[1]).toBeGreaterThan((ys[0] ?? 0) + 1)
		expect(ys[2]).toBeGreaterThan((ys[1] ?? 0) + 1)
	})

	test('The first drag of an aligned box moves nothing', async ({ page }) => {
		await seed(page, { shapes: [{ ...labelledBase('A'), verticalAlign: 'bottom' }] })
		await selectBaseTextBox(page)
		const before = await lettersOf(page, 'A')
		const at = await baseText(page)
		await press(page, at)
		await moveTo(page, { x: at.x + 4, y: at.y }, 2)
		await release(page)
		const box = (await readShape(page, 'A')).textBox
		expect(box).toBeDefined()
		const after = await lettersOf(page, 'A')
		if (!before || !after) throw new Error('no letters')
		// The text keeps its height; the move of 4 pixels is horizontal only.
		expect(after.y).toBeCloseTo(before.y, 1)
		expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(5)
		expect(await lettersInBox(page, 'A', await boxDoc(page))).toBe(true)
	})

	test('A larger manual box aligns the text inside it', async ({ page }) => {
		// "Field" is about 26 units high with its padding: a box twice as high.
		const textBox = { x: 0.1, y: 0.1, w: 0.5, h: 52 / 112 }
		const base = { ...turfField, text: 'Field', y: 100, textBox }
		const top = await gapsWith(page, base, 'top')
		const middle = await gapsWith(page, base, 'middle')
		expect(Math.abs(middle.top - middle.bottom)).toBeLessThanOrEqual(1)
		const bottom = await gapsWith(page, base, 'bottom')
		expect(Math.abs(bottom.bottom - top.top)).toBeLessThanOrEqual(1)
		// The box has not moved.
		expect(bottom.frame).toEqual(top.frame)
		expect((await readShape(page, 'T')).textBox).toEqual(textBox)
	})

	test('Moving the box keeps the alignment', async ({ page }) => {
		const textBox = { x: 0.1, y: 0.1, w: 0.5, h: 52 / 112 }
		await seed(page, {
			shapes: [{ ...turfField, y: 100, text: 'Field', textBox, verticalAlign: 'bottom' }],
		})
		const before = await labelGaps(page, 'T')
		// At the bottom of its box, which is twice as high as the text.
		expect(before.bottom).toBeLessThan(before.top)
		await click(page, { x: 600, y: 190 })
		await click(page, await textPoint(page, 'T'))
		const at = await textPoint(page, 'T')
		await drag(page, at, { x: at.x, y: at.y + 40 })
		const after = await labelGaps(page, 'T')
		expect(after.frame.y).toBeGreaterThan(before.frame.y + 1)
		expect(after.bottom).toBeCloseTo(before.bottom, 1)
		expect((await readShape(page, 'T')).verticalAlign).toBe('bottom')
	})

	test('The reset keeps the alignment', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...labelledBase('A'),
					textBox: { x: 0.25, y: 0.5, w: 0.5, h: 0.2 },
					verticalAlign: 'bottom',
				},
			],
		})
		await click(page, BASE_SHAPE)
		await page.getByTestId('reset-text-box').click()
		const shape = await readShape(page, 'A')
		expect(shape.textBox).toBeUndefined()
		expect(shape.verticalAlign).toBe('bottom')
		// The box hugs the text again, at the bottom of the default area.
		const frame = await labelFrame(page, 'A')
		await click(page, await textPoint(page, 'A'))
		const box = await boxDoc(page)
		expect(box.y + box.h).toBeCloseTo(frame.y + frame.h, 1)
		expect(await lettersInBox(page, 'A', box)).toBe(true)
	})

	test('A resized shape keeps the alignment', async ({ page }) => {
		const shape = { ...turfField, y: 100, text: 'Field' }
		const top = await gapsWith(page, shape, 'top')
		await seed(page, { shapes: [{ ...shape, verticalAlign: 'bottom' }] })
		await click(page, { x: 300, y: 150 })
		await drag(page, { x: 694, y: 212 }, { x: 694, y: 324 })
		expect((await readShape(page, 'T')).h).toBeGreaterThan(200)
		const gaps = await labelGaps(page, 'T')
		expect(Math.abs(gaps.bottom - top.top)).toBeLessThanOrEqual(1)
		expect(gaps.letters.y).toBeGreaterThan(top.letters.y + 30)
	})

	test('The editor places the text as the drawing does', async ({ page }) => {
		await seed(page, { shapes: [{ ...labelledBase('A'), verticalAlign: 'middle' }] })
		const drawn = await lettersOf(page, 'A')
		const centred = await labelGaps(page, 'A')
		expect(Math.abs(centred.top - centred.bottom)).toBeLessThanOrEqual(1)
		await click(page, BASE_SHAPE)
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		const open = await editorLetters(page)
		await page.keyboard.press('Escape')
		const closed = await lettersOf(page, 'A')
		if (!drawn || !open || !closed) throw new Error('no letters')
		expect(Math.abs(open.y - drawn.y)).toBeLessThanOrEqual(1.5)
		expect(Math.abs(closed.y - drawn.y)).toBeLessThanOrEqual(1.5)
		expect(Math.abs(open.x - drawn.x)).toBeLessThanOrEqual(1.5)
	})

	test('A Post-it, a free text and a name carry no alignment', async ({ page }) => {
		const shapes = [
			{ id: 'P', kind: 'postIt', x: 100, y: 100, w: 200, h: 200, text: 'Note' },
			{ id: 'X', kind: 'text', x: 400, y: 100, w: 200, h: 20.8, text: 'Free' },
			{
				id: 'V',
				kind: 'avatar',
				x: 700,
				y: 100,
				w: 40,
				h: 40,
				avatar: { face: 'grinning-face' },
				text: 'Alice',
			},
		]
		await seed(page, { shapes })
		const plain: Record<string, number> = {}
		for (const s of shapes) plain[s.id] = (await lettersOf(page, s.id))?.y ?? Number.NaN
		await seed(page, { shapes: shapes.map((s) => ({ ...s, verticalAlign: 'bottom' as const })) })
		for (const s of shapes) {
			expect((await lettersOf(page, s.id))?.y, s.id).toBeCloseTo(plain[s.id] ?? Number.NaN, 3)
		}
	})

	test('A marker ignores the alignment and keeps it', async ({ page }) => {
		await seed(page, { shapes: [{ ...labelledBase('A'), verticalAlign: 'bottom' }] })
		const label = part(page, 'A', 'label')
		const grown = await labelGaps(page, 'A')
		await click(page, BASE_SHAPE)
		await drag(page, { x: 516, y: 500 }, { x: 105, y: 105 })
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64, verticalAlign: 'bottom' })
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(68, 6)
		await drag(page, { x: 152, y: 152 }, { x: 516, y: 500 })
		const back = await readShape(page, 'A')
		expect(back.verticalAlign).toBe('bottom')
		const gaps = await labelGaps(page, 'A')
		expect(gaps.bottom).toBeLessThan(gaps.top)
		expect(gaps.letters.y).toBeGreaterThan(back.y + 20)
		expect(grown.bottom).toBeLessThan(grown.top)
	})
})

// ------------------------------------ the text box of a free shape (shapes-core)

/** A free shape of `kind` at (300, 300) holding `text`, centred as the app writes a label. */
const freeShape = (id: string, kind: string, w: number, h: number, text: string) => ({
	id,
	kind,
	x: 300,
	y: 300,
	w,
	h,
	// The text of a centred kind carries the centre marker, as the app writes it.
	text: `::center:: ${text}`,
})

/**
 * Selects a free shape with a click inside its figure away from its letters (two clicks at the
 * same place would be a double click, which opens the text), then its text box on its letters.
 */
async function selectFreeTextBox(page: Page, id: string, inside: { x: number; y: number }) {
	await click(page, inside)
	expect(await selectedIds(page)).toEqual([id])
	await click(page, await textPoint(page, id))
	await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
}

test.describe('A free shape has the text box of a label', () => {
	test('A click on the text of a selected free shape selects its text box', async ({ page }) => {
		await seed(page, { shapes: [freeShape('R', 'shapeRect', 160, 100, 'Plan')] })
		await selectFreeTextBox(page, 'R', { x: 310, y: 310 })
		const read = await textBoxOf(page)
		expect([...(read.handles ?? [])].sort()).toEqual(['b', 'bl', 'br', 'l', 'r', 't', 'tl', 'tr'])
		const outline = page.getByTestId('board').locator('[data-text-box] [data-part="outline"]')
		expect(await outline.getAttribute('stroke')).toBe('#2f80ed')
		expect(await selectedIds(page)).toEqual(['R'])
		const box = await boxDoc(page)
		const letters = await lettersOf(page, 'R')
		if (!letters) throw new Error('no text is drawn')
		expect(box.x).toBeLessThanOrEqual(letters.x + 1)
		expect(box.x + box.w).toBeGreaterThanOrEqual(letters.x + letters.w - 1)
		expect(box.w).toBeLessThan(160)
	})

	test('The text box of a free shape hugs its text in the middle', async ({ page }) => {
		await seed(page, { shapes: [freeShape('D', 'shapeDiamond', 140, 100, 'Plan')] })
		await selectFreeTextBox(page, 'D', { x: 370, y: 310 })
		const box = await boxDoc(page)
		expect(box.x + box.w / 2).toBeCloseTo(370, 0)
		expect(Math.abs(box.y + box.h / 2 - 350)).toBeLessThanOrEqual(1)
		expect(box.x).toBeGreaterThanOrEqual(335 - 1)
		expect(box.y).toBeGreaterThanOrEqual(325 - 1)
		expect(box.x + box.w).toBeLessThanOrEqual(405 + 1)
		expect(box.y + box.h).toBeLessThanOrEqual(375 + 1)
		expect((await readShape(page, 'D')).textBox).toBeUndefined()
	})

	test('The text box of a free shape is resized and refits its text', async ({ page }) => {
		await seed(page, { shapes: [freeShape('O', 'shapeOval', 160, 100, words(12))] })
		await selectFreeTextBox(page, 'O', { x: 310, y: 350 })
		const before = (await fontSizeOf(page, 'O')) ?? 0
		await dragBoxHandle(page, 'r', -40, 0)
		const narrowed = (await fontSizeOf(page, 'O')) ?? 0
		expect(narrowed).toBeLessThan(before)
		expect(await lettersInBox(page, 'O', await boxDoc(page))).toBe(true)
		await dragBoxHandle(page, 'r', 60, 0)
		const widened = (await fontSizeOf(page, 'O')) ?? 0
		expect(widened).toBeGreaterThan(narrowed)
		expect(await lettersInBox(page, 'O', await boxDoc(page))).toBe(true)
		expect(boxOf(await readShape(page, 'O'))).toEqual({ x: 300, y: 300, w: 160, h: 100 })
	})

	test('The text box of a free shape stays in its box', async ({ page }) => {
		await seed(page, { shapes: [freeShape('T', 'shapeTriangle', 120, 104, 'Risk')] })
		await selectFreeTextBox(page, 'T', { x: 360, y: 320 })
		const before = await boxDoc(page)
		const at = await textPoint(page, 'T')
		await drag(page, at, { x: at.x - 500, y: at.y - 500 })
		const after = await boxDoc(page)
		expect(after.x).toBeCloseTo(300, 0)
		expect(after.y).toBeCloseTo(300, 0)
		expect(after.w).toBeCloseTo(before.w, 0)
		expect(after.h).toBeCloseTo(before.h, 0)
	})

	test('The default area of a free shape follows a resize', async ({ page }) => {
		await seed(page, {
			shapes: [freeShape('D', 'shapeDiamond', 140, 100, 'Go')],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 370, y: 350 })
		expect(await selectedIds(page)).toEqual(['D'])
		await drag(page, { x: 440, y: 400 }, { x: 580, y: 500 })
		expect(boxOf(await readShape(page, 'D'))).toEqual({ x: 300, y: 300, w: 280, h: 200 })
		expect(await areaOf(page, 'D')).toEqual({ x: 70, y: 50, w: 140, h: 100 })
		const letters = await lettersOf(page, 'D')
		if (!letters) throw new Error('no text is drawn')
		expect(letters.x + letters.w / 2).toBeCloseTo(440, 0)
		expect(Math.abs(letters.y + letters.h / 2 - 400)).toBeLessThanOrEqual(2)
	})
})

test.describe('The text sits at the top, the middle or the bottom of its text frame', () => {
	test('A free shape with no choice centres its label', async ({ page }) => {
		await seed(page, { shapes: [freeShape('R', 'shapeRect', 160, 100, 'Plan')] })
		const gaps = await labelGaps(page, 'R')
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		expect((await readShape(page, 'R')).verticalAlign).toBeUndefined()
	})

	test('A free shape takes the top and the bottom choices', async ({ page }) => {
		await seed(page, { shapes: [freeShape('O', 'shapeOval', 160, 100, 'Plan')] })
		await click(page, { x: 380, y: 350 })
		expect(await selectedIds(page)).toEqual(['O'])
		await page.keyboard.press('Enter')
		await valignButton(page, 'top').click()
		await pressEscape(page)
		expect((await readShape(page, 'O')).verticalAlign).toBe('top')
		const top = await labelGaps(page, 'O')
		expect(top.top).toBeLessThan(12)
		expect(top.bottom).toBeGreaterThan(top.top + 20)
		await click(page, { x: 380, y: 350 })
		await page.keyboard.press('Enter')
		await valignButton(page, 'bottom').click()
		await pressEscape(page)
		expect((await readShape(page, 'O')).verticalAlign).toBe('bottom')
		const bottom = await labelGaps(page, 'O')
		expect(bottom.bottom).toBeLessThan(12)
		expect(bottom.top).toBeGreaterThan(bottom.bottom + 20)
	})
})

test.describe('The text is fitted to the text box and never grows the shape', () => {
	test('A label at an imposed size overflows its box and is not cut', async ({ page }) => {
		const textBox = { x: 4 / 452, y: 2 / 44, w: 120 / 452, h: 40 / 44 }
		await seed(page, { shapes: [{ ...crew(), text: words(20), textBox, fontSize: 20 }] })
		expect(await fontSizeOf(page, 'C')).toBe(20)
		expect(await textClipped(page, 'C')).toBe(false)
		const shape = await readShape(page, 'C')
		const box = await screenBoxOf(page, shape)
		const letters = await letterBox(page, 'C')
		if (!letters) throw new Error('no letters')
		expect(letters.y + letters.h).toBeGreaterThan(box.y + box.h + 20)
		expect([shape.w, shape.h]).toEqual([452, 44])
		expect(shape.textBox).toEqual(textBox)
	})

	test('A bottom aligned label overflows upwards', async ({ page }) => {
		const t = { ...turf('T', 100, 300, 594, 112), kind: 'turfTeamOfTeams' }
		await seed(page, {
			shapes: [{ ...t, text: words(20), verticalAlign: 'bottom', fontSize: 30 }],
		})
		expect(await fontSizeOf(page, 'T')).toBe(30)
		expect(await textClipped(page, 'T')).toBe(false)
		const frame = await screenBoxOf(page, await labelFrame(page, 'T'))
		const letters = await letterBox(page, 'T')
		if (!letters) throw new Error('no letters')
		// The first lines are above the top of the text frame, the last one ends inside it.
		expect(letters.y).toBeLessThan(frame.y - 5)
		expect(letters.y + letters.h).toBeLessThanOrEqual(frame.y + frame.h + 1)
	})
})

test.describe('The name of an avatar has a text box under its disc', () => {
	test('A name at an imposed size overflows its box and is not cut', async ({ page }) => {
		const textBox = { x: -5, y: 24, w: 30, h: 10.4 }
		await seed(page, {
			shapes: [
				{
					id: 'V',
					kind: 'avatar',
					x: 400,
					y: 300,
					w: 20,
					h: 20,
					text: 'Alexandra Martin',
					avatar: { face: 'grinning-face' },
					textBox,
					fontSize: 12,
				},
			],
		})
		expect(await fontSizeOf(page, 'V')).toBe(12)
		expect(await textClipped(page, 'V')).toBe(false)
		const field = await screenBoxOf(page, { x: 395, y: 324, w: 30, h: 10.4 })
		const letters = await letterBox(page, 'V')
		if (!letters) throw new Error('no letters')
		// One line, centred on the box: beyond both of its sides.
		expect(letters.h).toBeLessThan(12 * 1.3 * 1.5)
		expect(letters.x).toBeLessThan(field.x - 5)
		expect(letters.x + letters.w).toBeGreaterThan(field.x + field.w + 5)
		const left = field.x - letters.x
		const right = letters.x + letters.w - (field.x + field.w)
		expect(Math.abs(left - right)).toBeLessThan(4)
		const v = await readShape(page, 'V')
		expect([v.w, v.h]).toEqual([20, 20])
	})
})
