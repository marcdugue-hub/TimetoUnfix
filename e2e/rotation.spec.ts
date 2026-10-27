import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	drag,
	dragRect,
	drawLasso,
	drawnOrder,
	fitFor,
	fontSizeOf,
	freeText,
	letterBox,
	moveTo,
	openEditor,
	postIt,
	press,
	pressEscape,
	readHistory,
	readShape,
	readShapes,
	release,
	rotateTo,
	rotationHandle,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turnedBounds,
	turnedCenterOf,
	turnedCorners,
} from './helpers'

/** A Governance Crew, a Business Model Forum, a Turf and an avatar, apart on the board. */
const OTHERS = {
	shapes: [
		{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44 },
		{ id: 'F', kind: 'forumBusinessModel', x: 700, y: 100, w: 143, h: 226 },
		{ id: 'T', kind: 'turf', x: 100, y: 300, w: 393, h: 112 },
		{ id: 'V', kind: 'avatar', x: 700, y: 400, w: 20, h: 20 },
	],
}

/** The eight resize handles the page draws. */
const handles = (page: Page) =>
	page.locator('[data-testid^="handle-"]:not([data-testid^="handle-hit-"])')

/** Clicks a document point and returns nothing: the selection is read by the caller. */
async function select(page: Page, at: { x: number; y: number }): Promise<void> {
	await click(page, at)
}

const close = (a: number, b: number, digits = 3) => {
	expect(Math.abs(a - b)).toBeLessThan(10 ** -digits)
}

/** A readout the test needs: a drawing or a measure that is missing fails the test here. */
function present<T>(value: T | null, what: string): T {
	if (value === null) throw new Error(`no ${what} was drawn`)
	return value
}

/** The angle of the drawn group of a shape, in degrees, read from its transform. */
async function drawnAngle(page: Page, id: string): Promise<number> {
	const transform = (await page.getByTestId(`shape-${id}`).getAttribute('transform')) ?? ''
	const match = /rotate\((-?[\d.]+)\)/.exec(transform)
	return match ? Number(match[1]) : 0
}

/** True when a document point is inside a rectangle given by its four corners. */
function inside(p: { x: number; y: number }, corners: { x: number; y: number }[]): boolean {
	let sign = 0
	for (let i = 0; i < corners.length; i++) {
		const a = present(corners[i] ?? null, 'corner')
		const b = present(corners[(i + 1) % corners.length] ?? null, 'corner')
		const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
		if (cross === 0) continue
		if (sign === 0) sign = Math.sign(cross)
		else if (sign !== Math.sign(cross)) return false
	}
	return true
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Only a Post-it and a free text rotate', () => {
	test('A selected Post-it shows the rotation handle', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await select(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(handles(page)).toHaveCount(8)
		const handle = present(await rotationHandle(page), 'rotation handle')
		expect(handle.shape).toBe('P')
		// Outside the bottom-left corner of the shape at (300, 500), below and left of it.
		expect(handle.x).toBeLessThan(300)
		expect(handle.y).toBeGreaterThan(500)
		await expect(page.getByTestId('rotate-handle')).toBeVisible()
	})

	test('A selected free text shows the rotation handle', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 300, { text: 'Plan' })] })
		await select(page, { x: 400, y: 310 })
		expect(await selectedIds(page)).toEqual(['T'])
		const handle = present(await rotationHandle(page), 'rotation handle')
		expect(handle.x).toBeLessThan(300)
		expect(handle.y).toBeGreaterThan(300 + 20.8)
	})

	test('A Crew shows no rotation handle', async ({ page }) => {
		await seed(page, OTHERS)
		for (const at of [
			{ x: 300, y: 120, id: 'C' },
			{ x: 760, y: 200, id: 'F' },
			{ x: 200, y: 350, id: 'T' },
			{ x: 710, y: 410, id: 'V' },
		]) {
			await select(page, at)
			expect(await selectedIds(page)).toEqual([at.id])
			expect(await rotationHandle(page)).toBeNull()
		}
	})

	test('An angle on a Crew is kept and not drawn', async ({ page }) => {
		// A file gives the Crew the angle 30: the document keeps it, the drawing ignores it.
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, angle: 30 }],
		})
		await select(page, { x: 400, y: 320 })
		expect(await selectedIds(page)).toEqual(['G'])
		expect((await readShape(page, 'G')).angle).toBe(30)
		expect(await rotationHandle(page)).toBeNull()
		// It is drawn upright, at its origin, with its label and its pictogram in their places.
		expect(await drawnAngle(page, 'G')).toBe(0)
		await expect(page.getByTestId('shape-G').locator('[data-part="icon"]')).toHaveCount(1)
		expect((await readShape(page, 'G')).angle).toBe(30)
	})
})

test.describe('The rotation handle of a selected note', () => {
	test('The handle sits 12 screen pixels outside the bottom-left corner', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		const handle = present(await rotationHandle(page), 'rotation handle')
		// The bottom-left corner is (300, 500) at 100 %.
		const distance = Math.hypot(handle.x - 300, handle.y - 500)
		close(distance, 12)
		expect(handle.x).toBeLessThan(300)
		expect(handle.y).toBeGreaterThan(500)
		// It is drawn where the core says, in screen pixels.
		const at = await toScreen(page, { x: handle.x, y: handle.y })
		const box = present(await page.getByTestId('rotate-handle').boundingBox(), 'handle box')
		close(box.x + box.width / 2 - at.x, 0, 0)
		close(box.y + box.height / 2 - at.y, 0, 0)
		await expect(handles(page)).toHaveCount(8)
	})

	test('The handle follows the corner when the shape turns', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 90)
		const corners = await turnedCorners(page, 'P')
		const bottomLeft = corners[3] as { x: number; y: number }
		const handle = present(await rotationHandle(page), 'rotation handle')
		close(Math.hypot(handle.x - bottomLeft.x, handle.y - bottomLeft.y), 12)
		// Not the corner of the axis-aligned bounding box of the turned outline.
		const bounds = await turnedBounds(page, 'P')
		const boxCorner = { x: bounds.x, y: bounds.y + bounds.h }
		expect(Math.hypot(handle.x - boxCorner.x, handle.y - boxCorner.y)).toBeGreaterThan(20)
		expect(inside({ x: handle.x, y: handle.y }, corners)).toBe(false)
	})

	test('The handle keeps its size at every zoom', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		const discAt = async () =>
			present(
				await page.getByTestId('rotate-handle').locator('circle').boundingBox(),
				'handle disc',
			)
		const at100 = await discAt()
		const handle100 = present(await rotationHandle(page), 'rotation handle')
		close(Math.hypot(handle100.x - 300, handle100.y - 500), 12)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const at200 = await discAt()
		close(at200.width, at100.width, 0)
		close(at200.height, at100.height, 0)
		const handle200 = present(await rotationHandle(page), 'rotation handle')
		const screen = await toScreen(page, { x: handle200.x, y: handle200.y })
		const corner = await toScreen(page, { x: 300, y: 500 })
		close(Math.hypot(screen.x - corner.x, screen.y - corner.y), 12)
	})

	test('The handle is hidden while the text is open', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await select(page, { x: 400, y: 400 })
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
		const at = await toScreen(page, { x: 400, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(1)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(0)
		await pressEscape(page)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
	})

	test('The handle is hidden for two shapes and for a kind that does not rotate', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				postIt('P', 300, 300, 200, 200),
				postIt('Q', 600, 300, 200, 200),
				bar('C', undefined, 100, 600, 452, 44),
			],
		})
		await select(page, { x: 400, y: 400 })
		await click(page, { x: 700, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
		expect(await rotationHandle(page)).toBeNull()
		await select(page, { x: 300, y: 620 })
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await rotationHandle(page)).toBeNull()
	})

	test('The handle is not shown while a gesture runs', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
		await press(page, { x: 400, y: 400 })
		await moveTo(page, { x: 500, y: 450 })
		await expect(page.getByTestId('rotate-handle')).toHaveCount(0)
		await release(page)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
		const handle = present(await rotationHandle(page), 'rotation handle')
		const s = await readShape(page, 'P')
		close(Math.hypot(handle.x - s.x, handle.y - (s.y + s.h)), 12)
	})
})

test.describe('Dragging the rotation handle turns the shape about its centre', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await select(page, { x: 400, y: 400 })
	})

	test('Dragging the handle turns the shape about its centre', async ({ page }) => {
		await rotateTo(page, 'P', 30)
		const after = await readShape(page, 'P')
		close(after.angle ?? 0, 30)
		expect(after.w).toBe(200)
		expect(after.h).toBe(200)
		const centre = await turnedCenterOf(page, 'P')
		close(centre.x, 400)
		close(centre.y, 400)
		close(await drawnAngle(page, 'P'), 30)
	})

	test('Shift snaps the angle to 15 degrees', async ({ page }) => {
		await rotateBy37(page)
		const s = await readShape(page, 'P')
		close(s.angle ?? 0, 30)
		close(await drawnAngle(page, 'P'), 30)
	})

	test('A double click on the handle resets the angle', async ({ page }) => {
		await rotateTo(page, 'P', 30)
		const centre = await turnedCenterOf(page, 'P')
		const steps = (await readHistory(page)).undo
		const handle = present(await rotationHandle(page), 'rotation handle')
		const at = await toScreen(page, { x: handle.x, y: handle.y })
		await page.mouse.dblclick(at.x, at.y)
		const s = await readShape(page, 'P')
		expect(s.angle).toBeUndefined()
		close(await drawnAngle(page, 'P'), 0)
		const after = await turnedCenterOf(page, 'P')
		close(after.x, centre.x)
		close(after.y, centre.y)
		expect((await readHistory(page)).undo).toBe(steps + 1)
	})

	test('Escape gives the angle back', async ({ page }) => {
		const before = await readShape(page, 'P')
		const steps = (await readHistory(page)).undo
		const handle = present(await rotationHandle(page), 'rotation handle')
		const centre = await turnedCenterOf(page, 'P')
		await press(page, { x: handle.x, y: handle.y })
		await moveTo(page, { x: centre.x, y: centre.y - 120 })
		expect((await readShape(page, 'P')).angle).toBeDefined()
		await pressEscape(page)
		expect(await readShape(page, 'P')).toEqual(before)
		await release(page)
		expect(await readShape(page, 'P')).toEqual(before)
		expect((await readHistory(page)).undo).toBe(steps)
		close(await drawnAngle(page, 'P'), 0)
	})

	test('A rotation changes nothing else in the shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ ...postIt('P', 200, 200, 200, 200, '**gras**'), parent: 'A' },
				bar('M', 'A', 100, 100, 200, 40),
			],
		})
		await select(page, { x: 300, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
		const before = await readShape(page, 'P')
		const order = await drawnOrder(page)
		const others = await readShapes(page)
		const centre = await turnedCenterOf(page, 'P')
		await rotateTo(page, 'P', 40)
		const after = await readShape(page, 'P')
		close(after.angle ?? 0, 40)
		expect(after.text).toBe(before.text)
		expect(after.w).toBe(before.w)
		expect(after.h).toBe(before.h)
		expect(after.fill).toBe(before.fill)
		expect(after.font).toBe(before.font)
		expect(after.parent).toBe('A')
		close((await turnedCenterOf(page, 'P')).x, centre.x)
		close((await turnedCenterOf(page, 'P')).y, centre.y)
		expect(await drawnOrder(page)).toEqual(order)
		for (const other of others.filter((s) => s.id !== 'P')) {
			expect((await readShapes(page)).find((s) => s.id === other.id)).toEqual(other)
		}
	})
})

/** Holds Shift at the press and drags the handle to a point 37 degrees clockwise. */
async function rotateBy37(page: Page): Promise<void> {
	const handle = present(await rotationHandle(page), 'rotation handle')
	const centre = await turnedCenterOf(page, 'P')
	const radius = Math.hypot(handle.x - centre.x, handle.y - centre.y)
	const start = Math.atan2(handle.y - centre.y, handle.x - centre.x)
	const end = start + (37 * Math.PI) / 180
	await page.keyboard.down('Shift')
	try {
		await drag(
			page,
			{ x: handle.x, y: handle.y },
			{ x: centre.x + radius * Math.cos(end), y: centre.y + radius * Math.sin(end) },
		)
	} finally {
		await page.keyboard.up('Shift')
	}
}

test.describe('A turned shape is drawn and taken by its turned outline', () => {
	test('The text of a turned Post-it is drawn turned', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Alpha')] })
		await select(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 30)
		close(await drawnAngle(page, 'P'), 30)
		// The letters are drawn inside the turned box, and at the font the same box gives upright.
		const corners = await turnedCorners(page, 'P')
		const screen = await Promise.all(corners.map((p) => toScreen(page, p)))
		const letters = present(await letterBox(page, 'P'), 'letters')
		expect(inside({ x: letters.x + letters.w / 2, y: letters.y + letters.h / 2 }, screen)).toBe(
			true,
		)
		expect(await fontSizeOf(page, 'P')).toBe(await fitFor(page, 'Alpha', 200, 200))
	})

	test('A lasso around the turned box selects the Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 45)
		const centre = await turnedCenterOf(page, 'P')
		// A loop around the turned outline only, 16 units away from it.
		const loop = (await turnedCorners(page, 'P')).map((p) => {
			const scale =
				(Math.hypot(p.x - centre.x, p.y - centre.y) + 16) /
				Math.hypot(p.x - centre.x, p.y - centre.y)
			return { x: centre.x + (p.x - centre.x) * scale, y: centre.y + (p.y - centre.y) * scale }
		})
		await click(page, { x: centre.x, y: centre.y - 300 })
		expect(await selectedIds(page)).toEqual([])
		await drawLasso(page, [...loop, loop[0] as { x: number; y: number }])
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A region over the empty corner of the bounding box takes nothing', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await select(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 45)
		const b = await turnedBounds(page, 'P')
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		// The top left corner of the bounding box is empty: the turned square is a diamond.
		await dragRect(page, { x: b.x + 2, y: b.y + 2 }, { x: b.x + 30, y: b.y + 30 })
		expect(await selectedIds(page)).toEqual([])
	})
})
