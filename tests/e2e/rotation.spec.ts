import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	addCard,
	attachmentOf,
	bar,
	base,
	buildTtufx,
	cardBanner,
	cardPicture,
	click,
	connectionHandlePoints,
	connector,
	connectorIds,
	cornersOfBox,
	drag,
	dragRect,
	drawFrom,
	drawLasso,
	drawnOrder,
	duplicateShortcut,
	fitFor,
	fontSizeOf,
	freeText,
	images,
	importImages,
	letterBox,
	moveTo,
	openEditor,
	openFile,
	pictureOf,
	png200x100,
	pngOf,
	postIt,
	press,
	pressEscape,
	readConnectionHandles,
	readDocument,
	readHistory,
	readRoute,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	rotateBy,
	rotateTo,
	rotationHandle,
	saveFile,
	seed,
	seedAsset,
	selectedIds,
	setCamera,
	sha256,
	toScreen,
	turf,
	turnedBounds,
	turnedCenterOf,
	turnedCorners,
	turnedPoint,
	undo,
	viewCenter,
} from './helpers'

/** An image of `w` by `h` turned by `angle` about the point `centre`, with no asset. */
function turnedImage(
	id: string,
	centre: { x: number; y: number },
	w: number,
	h: number,
	angle: number,
): Shape & { w: number; h: number } {
	const t = angle / (180 / Math.PI)
	const x = centre.x - ((w / 2) * Math.cos(t) - (h / 2) * Math.sin(t))
	const y = centre.y - ((w / 2) * Math.sin(t) + (h / 2) * Math.cos(t))
	return { id, kind: 'image', x, y, w, h, angle }
}

/** An opaque PNG of 200 by 200, as the file chooser gets it. */
const square200 = () => ({ name: 'square.png', mimeType: 'image/png', buffer: pngOf(200, 200) })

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

// The requirement was "Only a Post-it, a free text, an image and a card rotate": since `shapes-core`
// the four free shapes rotate too, and the requirement is renamed (same intention).
test.describe('Only a Post-it, a free text, an image, a card and a free shape rotate', () => {
	test('A selected free shape shows the rotation handle', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'O', kind: 'shapeOval', x: 200, y: 150, w: 160, h: 100 },
				{ id: 'R', kind: 'shapeRect', x: 600, y: 150, w: 160, h: 100 },
				{ id: 'D', kind: 'shapeDiamond', x: 200, y: 400, w: 140, h: 100 },
				{ id: 'T', kind: 'shapeTriangle', x: 600, y: 400, w: 120, h: 104 },
			],
		})
		for (const id of ['O', 'R', 'D', 'T']) {
			const s = await readShape(page, id)
			await select(page, { x: s.x + s.w / 2, y: s.y + s.h * 0.75 })
			expect(await selectedIds(page)).toEqual([id])
			await expect(handles(page)).toHaveCount(8)
			const handle = present(await rotationHandle(page), 'rotation handle')
			expect(handle.shape).toBe(id)
			close(Math.hypot(handle.x - s.x, handle.y - (s.y + s.h)), 12)
			expect(handle.x).toBeLessThan(s.x)
			expect(handle.y).toBeGreaterThan(s.y + s.h)
		}
	})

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

	test('A selected image shows the rotation handle', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		expect(await selectedIds(page)).toEqual([image.id])
		await expect(handles(page)).toHaveCount(8)
		const handle = present(await rotationHandle(page), 'rotation handle')
		expect(handle.shape).toBe(image.id)
		close(Math.hypot(handle.x - image.x, handle.y - (image.y + image.h)), 12)
		expect(handle.x).toBeLessThan(image.x)
		expect(handle.y).toBeGreaterThan(image.y + image.h)
	})

	test('A selected card shows the rotation handle', async ({ page }) => {
		const card = await addCard(page)
		expect(await selectedIds(page)).toEqual([card.id])
		await expect(handles(page)).toHaveCount(8)
		const handle = present(await rotationHandle(page), 'rotation handle')
		expect(handle.shape).toBe(card.id)
		close(Math.hypot(handle.x - card.x, handle.y - (card.y + card.h)), 12)
		expect(handle.x).toBeLessThan(card.x)
		expect(handle.y).toBeGreaterThan(card.y + card.h)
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

	test('A turned image is drawn turned with its picture', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		await rotateTo(page, image.id, 30, { shift: true })
		close((await readShape(page, image.id)).angle ?? 0, 30)
		close(await drawnAngle(page, image.id), 30)
		const picture = pictureOf(page, image.id)
		await expect(picture).toHaveAttribute('width', '200')
		await expect(picture).toHaveAttribute('height', '100')
		await expect(picture).toHaveAttribute('data-state', 'loaded')
	})

	test('A turned card keeps its banner under its picture', async ({ page }) => {
		const card = await addCard(page)
		await rotateTo(page, card.id, 90, { shift: true })
		close((await readShape(page, card.id)).angle ?? 0, 90)
		close(await drawnAngle(page, card.id), 90)
		// In the frame of the card the strip is under the picture.
		await expect(cardPicture(page, card.id)).toHaveAttribute('height', '200')
		close(Number(await cardBanner(page, card.id).getAttribute('y')), 200)
		// On the screen, the edge that was the bottom of the card is now on its left.
		const strip = present(await cardBanner(page, card.id).boundingBox(), 'banner')
		const picture = present(await cardPicture(page, card.id).boundingBox(), 'picture')
		expect(strip.x + strip.width / 2).toBeLessThan(picture.x + picture.width / 2)
		expect(strip.x + strip.width).toBeLessThanOrEqual(picture.x + 1)
	})

	test('A click on the empty corner of a turned image takes nothing', async ({ page }) => {
		await seed(page, { shapes: [turnedImage('I', { x: 500, y: 300 }, 200, 200, 45)] })
		// Inside the axis-aligned box of the diamond, outside the diamond.
		await click(page, { x: 500 + 120, y: 300 - 120 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('A click inside the turned outline of an image hits it', async ({ page }) => {
		await seed(page, { shapes: [turnedImage('I', { x: 500, y: 300 }, 200, 200, 45)] })
		// Inside the diamond, outside the box of the image upright.
		await click(page, { x: 500 - 5, y: 300 + 130 })
		expect(await selectedIds(page)).toEqual(['I'])
	})

	test('A turned image shows its outline and handles on its turned box', async ({ page }) => {
		await seed(page, { shapes: [turnedImage('I', { x: 500, y: 300 }, 200, 100, 45)] })
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['I'])
		const outline = page.getByTestId('selection-I')
		await expect(outline).toHaveAttribute('transform', /rotate\(45\)/)
		const s = await readShape(page, 'I')
		const at = {
			tl: [0, 0],
			t: [0.5, 0],
			tr: [1, 0],
			r: [1, 0.5],
			br: [1, 1],
			b: [0.5, 1],
			bl: [0, 1],
			l: [0, 0.5],
		} as const
		for (const [name, [col, row]] of Object.entries(at)) {
			const want = await toScreen(page, turnedPoint(s, { x: s.w * col, y: s.h * row }))
			const box = present(await page.getByTestId(`handle-${name}`).boundingBox(), name)
			close(box.x + box.width / 2, want.x, 0)
			close(box.y + box.height / 2, want.y, 0)
		}
		const corners = cornersOfBox(s)
		const bottomLeft = corners[3] as { x: number; y: number }
		const handle = present(await rotationHandle(page), 'rotation handle')
		close(Math.hypot(handle.x - bottomLeft.x, handle.y - bottomLeft.y), 12)
		expect(inside({ x: handle.x, y: handle.y }, corners)).toBe(false)
	})
})

test.describe('An image and a card turn like a note', () => {
	test('Dragging the handle turns an image about its centre', async ({ page }) => {
		await importImages(page, [square200()])
		const image = (await images(page))[0] as Shape
		const centre = await turnedCenterOf(page, image.id)
		await rotateTo(page, image.id, 30)
		close((await readShape(page, image.id)).angle ?? 0, 30, 0)
		close(await drawnAngle(page, image.id), (await readShape(page, image.id)).angle ?? 0)
		const after = await turnedCenterOf(page, image.id)
		close(after.x, centre.x)
		close(after.y, centre.y)
	})

	test('Shift snaps the angle of a card', async ({ page }) => {
		const card = await addCard(page)
		await rotateBy(page, card.id, 37, { shift: true })
		close((await readShape(page, card.id)).angle ?? 0, 30)
		close(await drawnAngle(page, card.id), 30)
	})

	test('Turning an image is one undo step', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		const before = await readShape(page, image.id)
		const steps = await readHistory(page)
		await rotateTo(page, image.id, 30, { shift: true })
		const turned = await readShape(page, image.id)
		expect(turned.angle).toBe(30)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
		await undo(page)
		const undone = await readShape(page, image.id)
		expect(undone.angle).toBeUndefined()
		expect([undone.x, undone.y]).toEqual([before.x, before.y])
		close(await drawnAngle(page, image.id), 0)
		await redo(page)
		const redone = await readShape(page, image.id)
		expect(redone.angle).toBe(30)
		expect([redone.x, redone.y]).toEqual([turned.x, turned.y])
		close(await drawnAngle(page, image.id), 30)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
	})

	test('Turning a card is one undo step', async ({ page }) => {
		const card = await addCard(page)
		const before = await readShape(page, card.id)
		const steps = await readHistory(page)
		await rotateTo(page, card.id, 45, { shift: true })
		const turned = await readShape(page, card.id)
		expect(turned.angle).toBe(45)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
		await undo(page)
		const undone = await readShape(page, card.id)
		expect(undone.angle).toBeUndefined()
		expect([undone.x, undone.y]).toEqual([before.x, before.y])
		close(await drawnAngle(page, card.id), 0)
		await redo(page)
		expect((await readShape(page, card.id)).angle).toBe(45)
		close(await drawnAngle(page, card.id), 45)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
	})

	test('Escape gives an image its angle back', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		const before = await readShape(page, image.id)
		const steps = (await readHistory(page)).undo
		const handle = present(await rotationHandle(page), 'rotation handle')
		const centre = await turnedCenterOf(page, image.id)
		await press(page, { x: handle.x, y: handle.y })
		await moveTo(page, { x: centre.x, y: centre.y - 120 })
		expect((await readShape(page, image.id)).angle).toBeDefined()
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, image.id)).toEqual(before)
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A double click on the handle of an image resets its angle', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		await rotateTo(page, image.id, 30, { shift: true })
		const centre = await turnedCenterOf(page, image.id)
		const steps = (await readHistory(page)).undo
		const handle = present(await rotationHandle(page), 'rotation handle')
		const at = await toScreen(page, { x: handle.x, y: handle.y })
		await page.mouse.dblclick(at.x, at.y)
		expect((await readShape(page, image.id)).angle).toBeUndefined()
		close(await drawnAngle(page, image.id), 0)
		const after = await turnedCenterOf(page, image.id)
		close(after.x, centre.x)
		close(after.y, centre.y)
		expect((await readHistory(page)).undo).toBe(steps + 1)
	})

	test('The angle of an image and of a card survives a save and an open', async ({ page }) => {
		const picture = new Uint8Array(png200x100().buffer)
		const id = sha256(picture)
		const image = turnedImage('I', { x: 300, y: 300 }, 200, 100, 30)
		const card = { ...turnedImage('K', { x: 700, y: 300 }, 200, 214, 300), kind: 'card' }
		const first = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{ ...image, asset: id },
						{ ...card, asset: id },
					],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			}),
		)
		const saved = await saveFile(first)
		const opened = await openFile(first, saved.bytes, saved.name)
		for (const [shape, angle] of [
			[image, 30],
			[card, 300],
		] as const) {
			const s = await readShape(opened, shape.id)
			close(s.angle ?? 0, angle)
			close(await drawnAngle(opened, shape.id), angle)
			await expect(pictureOf(opened, shape.id)).toHaveAttribute('data-state', 'loaded')
			const centre = await turnedCenterOf(opened, shape.id)
			const was = turnedPoint(shape, { x: shape.w / 2, y: shape.h / 2 })
			close(centre.x, was.x)
			close(centre.y, was.y)
		}
	})

	test('A duplicate keeps the angle of an image', async ({ page }) => {
		const picture = new Uint8Array(png200x100().buffer)
		const id = sha256(picture)
		await seed(page, {
			shapes: [{ ...turnedImage('I', { x: 400, y: 300 }, 200, 100, 30), asset: id }],
		})
		await seedAsset(page, 'image/png', picture)
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['I'])
		await duplicateShortcut(page)
		const copies = (await images(page)).filter((s) => s.id !== 'I')
		expect(copies).toHaveLength(1)
		const copy = copies[0] as Shape
		expect(copy.angle).toBe(30)
		expect(copy.asset).toBe(id)
		close(await drawnAngle(page, copy.id), 30)
		close(await drawnAngle(page, 'I'), 30)
		expect((await readDocument(page)).assets).toHaveLength(1)
	})

	test('A resize of a turned image keeps its ratio', async ({ page }) => {
		await seed(page, { shapes: [turnedImage('I', { x: 500, y: 300 }, 200, 100, 45)] })
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['I'])
		const before = await readShape(page, 'I')
		const corner = turnedPoint(before, { x: before.w, y: before.h })
		// Along the right side of the image, in its own frame (down when upright), 40 pixels.
		const t = 45 / (180 / Math.PI)
		const to = { x: corner.x - 40 * Math.sin(t), y: corner.y + 40 * Math.cos(t) }
		await drag(page, corner, to)
		const after = await readShape(page, 'I')
		expect(after.h).toBeGreaterThan(100)
		close(after.w / after.h, 2)
		close(after.x, before.x, 1)
		close(after.y, before.y, 1)
		expect(after.angle).toBe(45)
	})

	test('A turned image keeps its parent', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x - 300, c.y - 200, 600, 400)] })
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		expect(image.parent).toBe('T')
		await rotateTo(page, image.id, 60, { shift: true })
		const turned = await readShape(page, image.id)
		close(turned.angle ?? 0, 60)
		// The Turf is dragged by a point of its own, away from the image.
		await drag(page, { x: c.x - 280, y: c.y + 180 }, { x: c.x - 180, y: c.y + 180 })
		const after = await readShape(page, image.id)
		expect(after.parent).toBe('T')
		close(after.angle ?? 0, 60)
		close(after.x, turned.x + 100)
		close(after.y, turned.y)
	})

	test('A turned card dropped on a Turf belongs to it', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, { shapes: [turf('T', c.x + 300, c.y - 200, 400, 400)] })
		const card = await addCard(page)
		expect((await readShape(page, card.id)).parent).toBeUndefined()
		await rotateTo(page, card.id, 30, { shift: true })
		const centre = await turnedCenterOf(page, card.id)
		await drag(page, centre, { x: c.x + 500, y: c.y })
		const after = await readShape(page, card.id)
		expect(after.parent).toBe('T')
		close(after.angle ?? 0, 30)
	})
})

test.describe('A free shape turns like a note', () => {
	test('Shift on a corner of a turned rectangle makes a square in its frame', async ({ page }) => {
		// A rectangle of 160 by 100 turned by 30 degrees about (500, 300).
		const r = { ...turnedImage('R', { x: 500, y: 300 }, 160, 100, 30), kind: 'shapeRect' }
		await seed(page, { shapes: [r], settings: { nonOverlap: true, guides: false } })
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['R'])
		const t = (30 * Math.PI) / 180
		const [sin, cos] = [Math.sin(t), Math.cos(t)]
		// The bottom right corner, dragged 40 along the width of the shape and 10 along its height.
		const corner = { x: r.x + 160 * cos - 100 * sin, y: r.y + 160 * sin + 100 * cos }
		const to = { x: corner.x + 40 * cos - 10 * sin, y: corner.y + 40 * sin + 10 * cos }
		await page.keyboard.down('Shift')
		await drag(page, corner, to)
		await page.keyboard.up('Shift')
		const s = await readShape(page, 'R')
		expect(s.w).toBeCloseTo(200, 1)
		expect(s.h).toBeCloseTo(200, 1)
		expect(s.angle).toBe(30)
	})
})

test.describe('A free shape turns like a note', () => {
	/** Creates a free shape with its tile and a click, and returns its id (it is selected). */
	async function create(page: Page, kind: string, at = { x: 500, y: 400 }): Promise<string> {
		await page.getByTestId(`palette-${kind}`).click()
		await click(page, at)
		const id = (await selectedIds(page))[0]
		if (!id) throw new Error(`no ${kind} was created`)
		return id
	}

	test('Dragging the handle turns a triangle about its centre', async ({ page }) => {
		const id = await create(page, 'shapeTriangle')
		const centre = await turnedCenterOf(page, id)
		await rotateTo(page, id, 90)
		close((await readShape(page, id)).angle ?? 0, 90, 0)
		close(await drawnAngle(page, id), (await readShape(page, id)).angle ?? 0)
		const after = await turnedCenterOf(page, id)
		close(after.x, centre.x)
		close(after.y, centre.y)
		// The apex, the middle of the top side of the box, is now right of the centre.
		const s = await readShape(page, id)
		const t = ((s.angle ?? 0) * Math.PI) / 180
		const apex = { x: s.x + (s.w / 2) * Math.cos(t), y: s.y + (s.w / 2) * Math.sin(t) }
		expect(apex.x).toBeGreaterThan(after.x + 40)
	})

	test('Shift snaps the angle of a diamond', async ({ page }) => {
		const id = await create(page, 'shapeDiamond')
		await rotateBy(page, id, 37, { shift: true })
		close((await readShape(page, id)).angle ?? 0, 30)
		close(await drawnAngle(page, id), 30)
	})

	test('Turning a free shape is one undo step', async ({ page }) => {
		const id = await create(page, 'shapeRect')
		const before = await readShape(page, id)
		const steps = await readHistory(page)
		await rotateTo(page, id, 45, { shift: true })
		const turned = await readShape(page, id)
		expect(turned.angle).toBe(45)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
		await undo(page)
		const undone = await readShape(page, id)
		expect(undone.angle).toBeUndefined()
		expect([undone.x, undone.y]).toEqual([before.x, before.y])
		close(await drawnAngle(page, id), 0)
		await redo(page)
		expect((await readShape(page, id)).angle).toBe(45)
		close(await drawnAngle(page, id), 45)
		expect((await readHistory(page)).undo).toBe(steps.undo + 1)
	})

	test('A turned diamond is hit by its turned figure', async ({ page }) => {
		// A diamond of 100 by 100 turned by 45 degrees about (500, 300): a square with sides
		// parallel to the screen, its corners 35.36 units from the centre on each axis.
		const diamond = { ...turnedImage('D', { x: 500, y: 300 }, 100, 100, 45), kind: 'shapeDiamond' }
		await seed(page, { shapes: [diamond] })
		await click(page, { x: 500 - 30.36, y: 300 - 30.36 })
		expect(await selectedIds(page)).toEqual(['D'])
	})

	test('The label of a turned free shape turns with it', async ({ page }) => {
		const upright = {
			id: 'R',
			kind: 'shapeRect',
			x: 420,
			y: 250,
			w: 160,
			h: 100,
			text: '::center:: Plan',
		}
		await seed(page, { shapes: [upright] })
		const size = await fontSizeOf(page, 'R')
		const turned = {
			...turnedImage('R', { x: 500, y: 300 }, 160, 100, 30),
			kind: 'shapeRect',
			text: '::center:: Plan',
		}
		await seed(page, { shapes: [turned] })
		close(await drawnAngle(page, 'R'), 30)
		expect(await fontSizeOf(page, 'R')).toBe(size)
		// The letters lie inside the turned box, about its centre.
		const corners = await turnedCorners(page, 'R')
		const letters = present(await letterBox(page, 'R'), 'letters')
		const board = present(await page.getByTestId('board').boundingBox(), 'board')
		const camera = await page.evaluate(() => window.__e2e?.readCamera())
		const zoom = camera?.zoom ?? 1
		const centre = {
			x: (letters.x + letters.w / 2 - board.x) / zoom + (camera?.x ?? 0),
			y: (letters.y + letters.h / 2 - board.y) / zoom + (camera?.y ?? 0),
		}
		expect(inside(centre, corners)).toBe(true)
		expect(Math.hypot(centre.x - 500, centre.y - 300)).toBeLessThan(6)
	})

	test('The angle of a free shape survives a save and an open', async ({ page }) => {
		const oval = { ...turnedImage('O', { x: 500, y: 300 }, 160, 100, 60), kind: 'shapeOval' }
		await seed(page, { shapes: [oval] })
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes, saved.name)
		const s = await readShape(opened, 'O')
		close(s.angle ?? 0, 60)
		close(await drawnAngle(opened, 'O'), 60)
		const centre = await turnedCenterOf(opened, 'O')
		close(centre.x, 500)
		close(centre.y, 300)
	})
})

test.describe('A connector follows a turned element', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 100),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
			settings: { nonOverlap: false, guides: false },
		} as Parameters<typeof seed>[1])
	})

	test('Turning an element turns the end of its connector', async ({ page }) => {
		await click(page, { x: 480, y: 150 })
		expect(await selectedIds(page)).toEqual(['B'])
		const handle = await rotationHandle(page)
		if (!handle) throw new Error('no rotation handle')
		// A quarter turn clockwise about the centre (480, 150), with Shift, without releasing.
		const to = { x: 480 - (handle.y - 150), y: 150 + (handle.x - 480) }
		await page.keyboard.down('Shift')
		await drag(page, handle, to, { release: false })
		const route = await readRoute(page, 'k')
		const last = route[route.length - 1]
		const before = route[route.length - 2]
		expect(last?.x).toBeCloseTo(480, 2)
		expect(last?.y).toBeCloseTo(70, 2)
		// The last segment arrives vertically from above.
		expect(before?.x).toBeCloseTo(480, 2)
		expect(before?.y ?? 0).toBeLessThan(70)
		for (let i = 1; i < route.length; i++) {
			const [a, b] = [route[i - 1], route[i]]
			if (a && b) expect(Math.abs(a.x - b.x) < 1e-6 || Math.abs(a.y - b.y) < 1e-6).toBe(true)
		}
		await page.mouse.up()
		await page.keyboard.up('Shift')
	})

	test('A turn and its connector are undone together', async ({ page }) => {
		await click(page, { x: 480, y: 150 })
		await rotateTo(page, 'B', 90, { shift: true })
		expect((await readShape(page, 'B')).angle).toBe(90)
		const turned = await readRoute(page, 'k')
		expect(turned[turned.length - 1]?.x).toBeCloseTo(480, 2)
		expect(turned[turned.length - 1]?.y).toBeCloseTo(70, 2)
		await undo(page)
		expect((await readShape(page, 'B')).angle).toBeUndefined()
		expect(await readRoute(page, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 400, y: 150 },
		])
		await redo(page)
		expect((await readShape(page, 'B')).angle).toBe(90)
		expect(await readRoute(page, 'k')).toEqual(turned)
	})

	test('A connector shows no rotation handle', async ({ page }) => {
		await click(page, { x: 330, y: 150 })
		expect(await selectedIds(page)).toEqual(['k'])
		expect(await rotationHandle(page)).toBeNull()
		expect((await readShape(page, 'k')).angle).toBeUndefined()
	})
})

/**
 * Spec `rotation` (change `connectors-draw`): the connection handles turn with a turned shape, hide
 * while it turns, and the rotation handle keeps its meaning.
 */
test.describe('The connection handles turn with the element', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The connection handles of a turned element turn with it', async ({ page }) => {
		// A rectangle of 160 by 100 at (100, 100) turned by 90 degrees about its centre (180, 150).
		await seed(page, {
			shapes: [{ ...rect('A', 230, 70), angle: 90 }],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await connectionHandlePoints(page)).toEqual([
			['A', 'top', 244, 150],
			['A', 'right', 180, 244],
			['A', 'bottom', 116, 150],
			['A', 'left', 180, 56],
		])
	})

	test('The connection handles hide while the element turns', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100)],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 200, y: 200 })
		const handles = page.locator('[data-part="connection-handle"]')
		await expect(handles).toHaveCount(4)
		const handle = await rotationHandle(page)
		if (!handle) throw new Error('no rotation handle')
		const centre = { x: 200, y: 200 }
		const radius = Math.hypot(handle.x - centre.x, handle.y - centre.y)
		const end = Math.atan2(handle.y - centre.y, handle.x - centre.x) + Math.PI / 2
		await drag(
			page,
			{ x: handle.x, y: handle.y },
			{ x: centre.x + radius * Math.cos(end), y: centre.y + radius * Math.sin(end) },
			{ release: false },
		)
		await expect(handles).toHaveCount(0)
		await release(page)
		expect(Math.round((await readShape(page, 'P')).angle ?? 0)).toBe(90)
		await expect(handles).toHaveCount(4)
		// Turned by 90 degrees, the top anchor faces right: its handle is 14 outside (300, 200).
		const top = (await connectionHandlePoints(page))[0]
		if (!top) throw new Error('no connection handle')
		expect(top[1]).toBe('top')
		expect(Math.abs(top[2] - 314)).toBeLessThan(0.5)
		expect(Math.abs(top[3] - 200)).toBeLessThan(0.5)
	})
})

test.describe('The connection handles turn with the element', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector drawn from a turned element starts on its turned anchor', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...rect('A', 230, 70), angle: 90 }],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 180, y: 150 })
		await drawFrom(page, { x: 244, y: 150 }, { x: 600, y: 150 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		expect(await attachmentOf(page, k, 'from')).toBe('A:top')
		const route = await readRoute(page, k)
		expect(route.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
			[230, 150],
			[600, 150],
		])
	})

	test('A press on the rotation handle still turns', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100)],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 200, y: 200 })
		await rotateTo(page, 'P', 30)
		expect(Math.round((await readShape(page, 'P')).angle ?? 0)).toBe(30)
		expect(await connectorIds(page)).toEqual([])
	})

	test('The rotation handle wins over a connection handle', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 4000, 3000, 60, 60)],
			settings: { nonOverlap: false, guides: false },
		})
		await setCamera(page, { x: 0, y: 0, zoom: 0.1 })
		// At 10 %, the Post-it is 6 screen pixels wide, at (400, 300) on the screen.
		await click(page, { x: 4030, y: 3030 })
		expect(await selectedIds(page)).toEqual(['P'])
		const rotate = await rotationHandle(page)
		const left = (await readConnectionHandles(page)).find((h) => h.anchor === 'left')
		if (!rotate || !left) throw new Error('no handle')
		const half = { x: (rotate.x + left.x) / 2, y: (rotate.y + left.y) / 2 }
		const centre = { x: 4030, y: 3030 }
		const r = Math.hypot(half.x - centre.x, half.y - centre.y)
		const start = Math.atan2(half.y - centre.y, half.x - centre.x)
		const end = start + Math.PI / 2
		await drag(page, half, { x: centre.x + r * Math.cos(end), y: centre.y + r * Math.sin(end) })
		expect((await readShape(page, 'P')).angle ?? 0).not.toBe(0)
		expect(await connectorIds(page)).toEqual([])
	})
})
