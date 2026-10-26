import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	boxOf,
	chooseLanguage,
	click,
	drag,
	editingId,
	fontSizeOf,
	letterBox,
	make,
	moveTo,
	openEditor,
	part,
	press,
	pressEscape,
	readHistory,
	readShape,
	redo,
	release,
	seed,
	selectedIds,
	textBoxHandle,
	textBoxOf,
	toScreen,
	undo,
	words,
} from './helpers'

/**
 * `text-box`: the optional box of the label of a Base, a Turf, a Crew and a Forum and of the name
 * of an avatar, the click that selects it, the eight handles, the two drags and the reset button.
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
const CREW_TEXT = { x: 300, y: 120 }
const BASE_SHAPE = { x: 400, y: 300 }
const BASE_TEXT = { x: 250, y: 180 }

/** Selects the Crew alone, then its text box with a click on the label. */
async function selectCrewTextBox(page: Page): Promise<void> {
	await click(page, CREW_SHAPE)
	expect(await selectedIds(page)).toEqual(['C'])
	await click(page, CREW_TEXT)
	await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
}

/** Selects the Base alone, then its text box with a click on the label. */
async function selectBaseTextBox(page: Page): Promise<void> {
	await click(page, BASE_SHAPE)
	expect(await selectedIds(page)).toEqual(['A'])
	await click(page, BASE_TEXT)
	await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
}

/** The document rectangle of the text box, as the drawing reports it. */
async function boxDoc(page: Page) {
	const read = await textBoxOf(page)
	if (!read.document) throw new Error('no text box is drawn')
	return read.document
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
		await drag(page, CREW_TEXT, { x: CREW_TEXT.x + 40, y: CREW_TEXT.y })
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
		await drag(page, BASE_TEXT, { x: BASE_TEXT.x, y: BASE_TEXT.y + 200 })
		const box = await boxDoc(page)
		expect(box.y).toBeCloseTo(350, 6)
		const label = part(page, 'A', 'label')
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(250, 6)
		expect(Number(await label.getAttribute('y'))).toBeGreaterThan(50)
	})
})

// ------------------------------------ The text box stays inside the shape

test.describe('The text box stays inside the shape and keeps a minimum size', () => {
	test('A moved box stays inside the shape', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		const before = await boxDoc(page)
		await drag(page, CREW_TEXT, { x: 3000, y: 3000 })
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
		await click(page, { x: 300, y: 120 })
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
		await click(page, CREW_TEXT)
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
	})

	test('The toolbar of the shape stays while the text box is selected', async ({ page }) => {
		await seed(page, { shapes: [labelledBase()] })
		await selectBaseTextBox(page)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
		const ids = await page
			.getByTestId('base-toolbar')
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids.length).toBe(14)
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
		const shape = await readShape(page, id)
		const textAt = { x: shape.x + 200, y: shape.y + 20 }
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
		await click(page, CREW_TEXT, { shift: true })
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
		await click(page, { x: 300, y: 120 })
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
		await click(page, { x: 170, y: 120 })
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
		const at = await toScreen(page, CREW_TEXT)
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
})

// ------------------------------------ Dragging inside the text box moves it

test.describe('Dragging inside the text box moves it', () => {
	test('The text box follows the pointer during the drag', async ({ page }) => {
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await press(page, CREW_TEXT)
		await moveTo(page, { x: CREW_TEXT.x + 40, y: CREW_TEXT.y }, 6)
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
		await press(page, BASE_TEXT)
		await moveTo(page, { x: BASE_TEXT.x + 60, y: BASE_TEXT.y }, 6)
		await expect(page.getByTestId('base-toolbar')).toHaveCount(0)
		await release(page)
		await expect(page.getByTestId('base-toolbar')).toBeVisible()
	})

	test('Escape cancels the move of the text box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'T', kind: 'turf', x: 100, y: 100, w: 393, h: 112, text: 'Field' }],
		})
		await click(page, { x: 200, y: 180 })
		await click(page, { x: 300, y: 120 })
		const before = await boxDoc(page)
		const steps = (await readHistory(page)).undo
		await press(page, { x: 300, y: 120 })
		await moveTo(page, { x: 350, y: 120 }, 6)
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
		await drag(page, CREW_TEXT, { x: CREW_TEXT.x + 100, y: CREW_TEXT.y })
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
		await seed(page, { shapes: [crew()] })
		await selectCrewTextBox(page)
		await dragBoxHandle(page, 'r', -40, 0)
		const box = await boxDoc(page)
		expect(box.w).toBeCloseTo(360, 6)
		expect(box.x).toBeCloseTo(104, 6)
		expect(box.h).toBeCloseTo(40, 6)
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
		await click(page, { x: 300, y: 120 })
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
		await seed(page, { shapes: [{ ...crew(), text: words(300) }] })
		await selectCrewTextBox(page)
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
		await click(page, { x: 300, y: 120 })
		await drag(page, { x: 300, y: 120 }, { x: 3000, y: 120 })
		const box = await textBoxOf(page)
		// The document rectangle is absolute: the bar starts at x = 100.
		expect(box.document?.x).toBeCloseTo(152, 6)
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
		const textAt = { x: shape.x + 150, y: shape.y + 80 }
		await click(page, textAt)
		await drag(page, textAt, { x: textAt.x + 40, y: textAt.y })
		await expect(page.getByTestId('reset-text-box')).toBeVisible()
		await expect(page.getByTestId('reset-text-box')).toHaveAttribute(
			'aria-label',
			'Reset text position',
		)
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
