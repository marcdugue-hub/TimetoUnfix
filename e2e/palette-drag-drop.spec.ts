import { expect, type Page, test } from '@playwright/test'
import {
	armTool,
	bar,
	base,
	boxOf,
	click,
	defaultSizeOf,
	drag,
	dragButton,
	dragTile,
	editingId,
	ghostBox,
	openEditor,
	PALETTE_COMMANDS,
	paletteTiles,
	pressedTools,
	readDocument,
	readGuides,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
} from './helpers'

/** A client point well inside the board, clear of the palette and the toolbars. */
const DROP = { x: 640, y: 380 }

/** The client centre of a shape as the camera draws it. */
async function screenCenterOf(page: Page, id: string) {
	const s = (await readShapes(page)).find((shape) => shape.id === id)
	if (!s) throw new Error(`no shape ${id}`)
	return toScreen(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
}

test.describe('A palette tile can be dragged onto the board', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
	})

	test('A tile dropped on the board creates its element', async ({ page }) => {
		await dragTile(page, 'crewBar', DROP)
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		const [created] = shapes
		if (!created) throw new Error('no shape')
		expect(created.kind).toBe('crewBar')
		const size = await defaultSizeOf(page, 'crewBar')
		expect({ w: created.w, h: created.h }).toEqual(size)
		const center = await screenCenterOf(page, created.id)
		expect(Math.abs(center.x - DROP.x)).toBeLessThanOrEqual(1)
		expect(Math.abs(center.y - DROP.y)).toBeLessThanOrEqual(1)
		expect(await selectedIds(page)).toEqual([created.id])
		expect(await pressedTools(page)).toEqual([])
	})

	test('A drag keeps the armed tool', async ({ page }) => {
		await armTool(page, 'postIt')
		await dragTile(page, 'crewBar', DROP)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['crewBar'])
		expect(await pressedTools(page)).toEqual(['postIt'])
		await expect(page.getByTestId('palette-postIt')).toHaveAttribute('aria-pressed', 'true')
	})

	test('A drag from the armed tile keeps it armed', async ({ page }) => {
		await armTool(page, 'crewBar')
		await dragTile(page, 'crewBar', DROP)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewBar'])
		expect(await pressedTools(page)).toEqual(['crewBar'])
	})

	test('A short press on a tile still arms its tool', async ({ page }) => {
		const tile = page.getByTestId('palette-postIt')
		await tile.scrollIntoViewIfNeeded()
		const box = await tile.boundingBox()
		if (!box) throw new Error('no Post-it tile')
		const x = box.x + box.width / 2
		const y = box.y + box.height / 2
		await page.mouse.move(x, y)
		await page.mouse.down()
		await page.mouse.move(x + 2, y, { steps: 2 })
		await page.mouse.up()
		expect(await pressedTools(page)).toEqual(['postIt'])
		await expect(tile).toHaveAttribute('aria-pressed', 'true')
		expect(await readShapes(page)).toEqual([])
	})

	test('A command button cannot be dragged', async ({ page }) => {
		for (const testId of PALETTE_COMMANDS) {
			await dragButton(page, testId, DROP, { hold: true })
			expect(await ghostBox(page), testId).toBeNull()
			await page.mouse.up()
		}
		expect(await readShapes(page)).toEqual([])
		await expect(page.getByRole('dialog')).toHaveCount(0)
		expect(await page.evaluate(() => window.__e2e?.importCount())).toBe(0)
	})

	test('Every placement tile can be dragged', async ({ page }) => {
		const kinds = await paletteTiles(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
		)
		expect(kinds.length).toBeGreaterThan(20)
		for (const kind of kinds) {
			await dragTile(page, kind, DROP)
			const shapes = await readShapes(page)
			expect(
				shapes.map((s) => s.kind),
				kind,
			).toEqual([kind])
			// A kind whose text opens on creation is closed first, so that the undo reaches the drop.
			if ((await editingId(page)) !== null) await page.keyboard.press('Escape')
			await undo(page)
			await expect.poll(() => readShapes(page), kind).toEqual([])
		}
	})
})

/** Drops the tile of `kind` at a document point, through its client point. */
async function dropAt(page: Page, kind: string, at: { x: number; y: number }): Promise<void> {
	await dragTile(page, kind, await toScreen(page, at))
}

/** The one shape of the document that is not among `seeded`. */
async function createdShape(page: Page, seeded: string[]) {
	const fresh = (await readShapes(page)).filter((s) => !seeded.includes(s.id))
	expect(fresh).toHaveLength(1)
	const [shape] = fresh
	if (!shape) throw new Error('no shape created')
	return shape
}

test.describe('A dropped element is placed like a click placement', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A drop is exact when the camera is moved and zoomed', async ({ page }) => {
		await seed(page, { shapes: [] })
		await setCamera(page, { x: -317, y: 143, zoom: 1.5 })
		await dragTile(page, 'crewBar', DROP)
		const created = await createdShape(page, [])
		const center = await screenCenterOf(page, created.id)
		expect(Math.abs(center.x - DROP.x)).toBeLessThanOrEqual(1)
		expect(Math.abs(center.y - DROP.y)).toBeLessThanOrEqual(1)
		expect({ w: created.w, h: created.h }).toEqual(await defaultSizeOf(page, 'crewBar'))
	})

	test('A dropped Crew lands on the grid with the magnet on', async ({ page }) => {
		await seed(page, { shapes: [], settings: { nonOverlap: true, snap: true, guides: false } })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		// The default box (452 by 44) centred on (700, 300) starts at (474, 278), between two dots.
		await dropAt(page, 'crewBar', { x: 700, y: 300 })
		const created = await createdShape(page, [])
		expect({ x: created.x, y: created.y }).toEqual({ x: 480, y: 280 })
	})

	test('A dropped Crew snaps to an alignment guide', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 452, 44)] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		// The default box centred on (329, 300) starts at x = 103: 3 screen pixels from the bar.
		await dropAt(page, 'crewBar', { x: 329, y: 300 })
		const created = await createdShape(page, ['C'])
		expect(created.x).toBe(100)
	})

	test('A Crew dropped on a Base becomes its member', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 300, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await dropAt(page, 'crewBar', { x: 250, y: 250 })
		const created = await createdShape(page, ['A'])
		expect(created.parent).toBe('A')
		// The bar moves with its Base.
		await drag(page, { x: 250, y: 140 }, { x: 350, y: 140 })
		await expect.poll(async () => (await readShape(page, created.id)).x).toBe(created.x + 100)
	})

	test('An avatar dropped on a Crew takes it for parent', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await dropAt(page, 'avatar', { x: 300, y: 122 })
		const created = await createdShape(page, ['C'])
		expect(created.kind).toBe('avatar')
		expect(created.parent).toBe('C')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C', created.id])
	})

	test('A dropped Base keeps clear of another Base', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 300, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const at = { x: 380, y: 250 }
		await dropAt(page, 'baseStronglyAligned', at)
		const dropped = await createdShape(page, ['A'])
		// It touches no other Base.
		const overlaps =
			dropped.x < 400 &&
			dropped.x + dropped.w > 100 &&
			dropped.y < 400 &&
			dropped.y + dropped.h > 100
		expect(overlaps).toBe(false)
		// The same place as a click placement at that point.
		if ((await editingId(page)) !== null) await page.keyboard.press('Escape')
		await undo(page)
		await expect.poll(() => readShapes(page)).toHaveLength(1)
		await armTool(page, 'baseStronglyAligned')
		await click(page, at)
		const clicked = await createdShape(page, ['A'])
		expect(boxOf(dropped)).toEqual(boxOf(clicked))
	})

	test('A Post-it dropped on a container has no parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 300, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await dropAt(page, 'postIt', { x: 250, y: 250 })
		const created = await createdShape(page, ['A'])
		expect(created.kind).toBe('postIt')
		expect(created.parent).toBeUndefined()
		expect(await editingId(page)).toBe(created.id)
	})
})

/** The client centre of the palette, where a dragged tile is released to cancel. */
async function overPalette(page: Page) {
	const box = await page.getByTestId('palette').boundingBox()
	if (!box) throw new Error('no palette')
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test.describe('A ghost previews the drop', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A ghost follows the pointer over the board', async ({ page }) => {
		await seed(page, { shapes: [] })
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const before = await readHistory(page)
		await dragTile(page, 'crewBar', DROP, { hold: true })
		const ghost = await ghostBox(page)
		if (!ghost) throw new Error('no ghost drawn')
		const size = await defaultSizeOf(page, 'crewBar')
		// The box Chromium reports includes the 2 px stroke.
		expect(Math.abs(ghost.w - size.w * 2)).toBeLessThanOrEqual(3)
		expect(Math.abs(ghost.h - size.h * 2)).toBeLessThanOrEqual(3)
		expect(Math.abs(ghost.x + ghost.w / 2 - DROP.x)).toBeLessThanOrEqual(1.5)
		expect(Math.abs(ghost.y + ghost.h / 2 - DROP.y)).toBeLessThanOrEqual(1.5)
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		const back = await overPalette(page)
		await page.mouse.move(back.x, back.y, { steps: 5 })
		await page.mouse.up()
	})

	test('The ghost shows the guide of the drop', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 452, 44)] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		// The default box centred on (329, 300) starts at x = 103: 3 screen pixels from the bar.
		await dragTile(page, 'crewBar', await toScreen(page, { x: 329, y: 300 }), { hold: true })
		const ghost = await ghostBox(page)
		if (!ghost) throw new Error('no ghost drawn')
		const edge = await toScreen(page, { x: 100, y: 100 })
		expect(Math.abs(ghost.x - edge.x)).toBeLessThanOrEqual(1.5)
		const lines = (await readGuides(page)).lines
		expect(lines.some((l) => l.axis === 'vertical' && l.at === 100)).toBe(true)
		const back = await overPalette(page)
		await page.mouse.move(back.x, back.y, { steps: 5 })
		await page.mouse.up()
	})

	test('No ghost over the palette', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 452, 44)] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await dragTile(page, 'crewBar', await toScreen(page, { x: 329, y: 300 }), { hold: true })
		expect(await ghostBox(page)).not.toBeNull()
		expect((await readGuides(page)).lines).not.toEqual([])
		const back = await overPalette(page)
		await page.mouse.move(back.x, back.y, { steps: 5 })
		expect(await ghostBox(page)).toBeNull()
		expect((await readGuides(page)).lines).toEqual([])
		await page.mouse.up()
	})
})

test.describe('A drag that does not end on the board creates nothing', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Escape cancels the drag', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 100, 100, 452, 44)] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await click(page, { x: 300, y: 122 })
		await armTool(page, 'postIt')
		const selected = await selectedIds(page)
		expect(selected).toEqual(['C'])
		const before = await readHistory(page)
		await dragTile(page, 'crewBar', DROP, { escape: true })
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C'])
		expect(await ghostBox(page)).toBeNull()
		expect(await readHistory(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(selected)
		expect(await pressedTools(page)).toEqual(['postIt'])
	})

	test('A release over the palette creates nothing', async ({ page }) => {
		await seed(page, { shapes: [] })
		const before = await readHistory(page)
		await dragTile(page, 'crewBar', await overPalette(page), { via: [DROP] })
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		expect(await pressedTools(page)).toEqual([])
		expect(await ghostBox(page)).toBeNull()
	})

	test('A release over a toolbar creates nothing', async ({ page }) => {
		await seed(page, { shapes: [] })
		const before = await readHistory(page)
		const zoom = await page.getByTestId('zoom-controls').boundingBox()
		if (!zoom) throw new Error('no zoom controls')
		const over = { x: zoom.x + zoom.width / 2, y: zoom.y + zoom.height / 2 }
		await dragTile(page, 'crewBar', over, { via: [DROP] })
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		expect(await ghostBox(page)).toBeNull()
	})

	test('A release outside the window creates nothing', async ({ page }) => {
		await seed(page, { shapes: [] })
		const before = await readHistory(page)
		const size = page.viewportSize()
		if (!size) throw new Error('no viewport')
		await dragTile(page, 'crewBar', { x: size.width + 40, y: DROP.y }, { via: [DROP] })
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual(before)
		expect(await ghostBox(page)).toBeNull()
	})
})

/**
 * The renders of the board page so far (change `online-pan-fluidity`, design D5), read through a
 * cast so that a hook without the reader fails the assertion, not the compiler.
 */
function renders(page: Page): Promise<number | undefined> {
	return page.evaluate(() =>
		(window.__e2e as unknown as { renders?: () => number } | undefined)?.renders?.(),
	)
}

test.describe('Dragging a tile keeps the board fluid', () => {
	test('Dragging a tile does not render the board page', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
		const back = await overPalette(page)
		/** The renders of one drag of `steps` moves over the board, released over the palette. */
		const rendersOfDrag = async (steps: number) => {
			const before = await renders(page)
			expect(typeof before).toBe('number')
			await dragTile(page, 'crewBar', back, { via: [DROP], steps })
			return ((await renders(page)) ?? 0) - (before ?? 0)
		}
		const few = await rendersOfDrag(4)
		const many = await rendersOfDrag(40)
		expect(many).toBeLessThanOrEqual(few)
		expect(await readShapes(page)).toEqual([])
	})
})

test.describe('One drop is one undo step', () => {
	test('Undo removes the dropped element and redo brings it back', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [base('A', 100, 100, 300, 300)],
			settings: { nonOverlap: true, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		const before = await readDocument(page)
		const history = await readHistory(page)
		await dropAt(page, 'crewBar', { x: 250, y: 250 })
		const dropped = await createdShape(page, ['A'])
		expect(dropped.parent).toBe('A')
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await undo(page)
		// The document as before the drop; the id counter is never given back, so no id is reused.
		await expect.poll(() => readShapes(page)).toEqual(before.shapes)
		expect((await readHistory(page)).undo).toBe(history.undo)
		await redo(page)
		await expect.poll(() => readShapes(page).then((s) => s.length)).toBe(2)
		const back = await readShape(page, dropped.id)
		expect({ ...boxOf(back), parent: back.parent }).toEqual({
			...boxOf(dropped),
			parent: 'A',
		})
	})
})
