import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	base,
	chooseLanguage,
	click,
	copyShortcut,
	drag,
	drawnOrder,
	duplicateShortcut,
	editingId,
	make,
	makeStar,
	moveTo,
	openEditor,
	outlineOf,
	part,
	pasteShortcut,
	press,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	redo,
	release,
	rotationHandleLocator,
	screenBox,
	seed,
	selectedIds,
	star,
	starToolbar,
	toScreen,
	undo,
	wheel,
} from './helpers'

/** Guides and the magnet are off: a drag lands where the pointer says (they have their own specs). */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

const KINDS = ['starMaintenance', 'starImprovement', 'starExtension', 'starDisruption'] as const
const FILLS = ['#c20606', '#c29506', '#1cc206', '#0633c2']
const LETTERS = ['M', 'I', 'E', 'D']

/** A Base `A` that holds a Crew bar `C`, away from the commands of the page. */
const CREW: Shape[] = [base('A', 300, 100, 600, 400), bar('C', 'A', 350, 200, 452, 44)]
/** The middle of that Crew bar, left of its middle, and a point of it that holds no star. */
const ON_BAR = { x: 600, y: 222 }
const BAR_GRIP = { x: 400, y: 222 }

const alertOf = (page: Page) => page.getByRole('alert')

/** The ids of the shapes that were not in `before`, in paint order. */
async function addedSince(page: Page, before: Shape[]): Promise<Shape[]> {
	const known = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !known.has(s.id))
}

/** The box of the star toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await starToolbar(page).boundingBox()
	if (!box) throw new Error('the star toolbar is not shown')
	return box
}

/** The test ids of the type buttons shown as pressed. */
async function pressedTypes(page: Page): Promise<string[]> {
	return starToolbar(page)
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
}

/** True when the toolbar is above `id`, centered on it, with a 12-pixel gap. */
async function expectAbove(page: Page, id: string): Promise<void> {
	const anchor = await screenBox(page, id)
	const box = await toolbarBox(page)
	expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
}

/** The middle of a star, in document units. */
function middle(s: Shape) {
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The four Investment Horizon stars are four rows of one table', () => {
	test('The table holds the four star kinds', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const stars = kinds.filter((d) => d.family === 'annotation' && !d.numbered)
		expect(stars.map((d) => d.key)).toEqual([...KINDS])
		expect(stars.map((d) => d.letter)).toEqual(LETTERS)
		expect(stars.map((d) => d.style.fill)).toEqual(FILLS)
		for (const d of stars) {
			expect(d.text, d.key).toBeUndefined()
			expect(d.primitive.type, d.key).toBe('star8')
		}
	})

	test('A Maintenance star is a red 8-point star with a white M', async ({ page }) => {
		const id = await make(page, 'starMaintenance', { x: 600, y: 400 })
		const body = part(page, id, 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('polygon')
		await expect(body).toHaveAttribute('fill', '#c20606')
		await expect(body).toHaveAttribute('stroke', '#000')
		// Eight points and the eight notches between them.
		const points = (await body.getAttribute('points')) ?? ''
		expect(points.trim().split(/\s+/)).toHaveLength(16)
		const letter = part(page, id, 'letter')
		await expect(letter).toHaveText('M')
		await expect(letter).toHaveAttribute('fill', '#ffffff')
	})

	test('The four stars differ by colour and letter', async ({ page }) => {
		await seed(page, {
			shapes: KINDS.map((kind, i) => star(`S${i}`, kind, 400 + i * 60, 300)),
		})
		for (const [i, kind] of KINDS.entries()) {
			await expect(part(page, `S${i}`, 'body'), kind).toHaveAttribute('fill', FILLS[i] ?? '')
			await expect(part(page, `S${i}`, 'letter'), kind).toHaveText(LETTERS[i] ?? '')
		}
	})

	test('The letters do not depend on the language', async ({ page }) => {
		await seed(page, { shapes: [star('S', 'starExtension', 400, 300)] })
		await chooseLanguage(page, 'en')
		await expect(part(page, 'S', 'letter')).toHaveText('E')
		await chooseLanguage(page, 'fr')
		await expect(part(page, 'S', 'letter')).toHaveText('E')
		await expect(part(page, 'S', 'body')).toHaveAttribute('fill', '#1cc206')
	})

	test('A star has no text', async ({ page }) => {
		await seed(page, { shapes: [star('S', 'starMaintenance', 400, 300)] })
		const at = await toScreen(page, { x: 414, y: 314 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		await click(page, { x: 414, y: 314 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'S')).text).toBeUndefined()
		await expect(page.getByTestId('shape-S').locator('[data-part="label"]')).toHaveCount(0)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(0)
	})

	test('A star casts the shadow and does not rotate', async ({ page }) => {
		// The shadows switch is on by default.
		await seed(page, { shapes: [star('S', 'starMaintenance', 400, 300)] })
		await click(page, { x: 414, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		// Since `image-shadow-rotation` the shape casts the shadow of every element (the name of the
		// scenario is kept, which the validator requires).
		const surface = page.getByTestId('shape-S').locator('[data-part="surface"]')
		await expect(surface).toHaveCount(1)
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		expect(await surface.locator('[data-part="body"]').count()).toBeGreaterThan(0)
		await expect(rotationHandleLocator(page)).toHaveCount(0)
	})
})

test.describe('A star is created small and keeps its square', () => {
	test('A star is created at 28 by 28', async ({ page }) => {
		await armTool(page, 'starMaintenance')
		await click(page, { x: 600, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'starMaintenance', x: 586, y: 386, w: 28, h: 28 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	/** A selected star at (400, 300), 28 by 28, with the guides off. */
	async function selectedStar(page: Page): Promise<void> {
		await seed(page, { shapes: [star('S', 'starMaintenance', 400, 300)], settings: FREE })
		await click(page, { x: 414, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
	}

	test('A corner handle keeps the square', async ({ page }) => {
		await selectedStar(page)
		await drag(page, { x: 428, y: 328 }, { x: 468, y: 338 })
		const s = await readShape(page, 'S')
		expect(s.w).toBeCloseTo(s.h, 9)
		expect(s.w).toBeGreaterThan(28)
		expect([s.x, s.y]).toEqual([400, 300])
	})

	test('An edge handle keeps the square', async ({ page }) => {
		await selectedStar(page)
		await drag(page, { x: 428, y: 314 }, { x: 448, y: 314 })
		const s = await readShape(page, 'S')
		expect([s.w, s.h]).toEqual([48, 48])
		expect(s.x).toBe(400)
		expect(s.y + s.h / 2).toBe(314)
	})

	test('A star stops at 16 by 16', async ({ page }) => {
		await selectedStar(page)
		await drag(page, { x: 428, y: 328 }, { x: 300, y: 200 })
		const s = await readShape(page, 'S')
		expect([s.x, s.y, s.w, s.h]).toEqual([400, 300, 16, 16])
	})

	test('Resizing a star is one undo step', async ({ page }) => {
		await selectedStar(page)
		await drag(page, { x: 428, y: 314 }, { x: 448, y: 314 })
		expect(await readHistory(page)).toMatchObject({ undo: 1 })
		await undo(page)
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28 })
		await redo(page)
		expect(await readShape(page, 'S')).toMatchObject({ w: 48, h: 48 })
	})

	test('A size command leaves a star as it is', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 400, 200, 300, 44), star('S', 'starMaintenance', 800, 400)],
			settings: FREE,
		})
		await click(page, { x: 450, y: 222 })
		await click(page, { x: 814, y: 414 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'S'])
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28 })
		expect(await readShape(page, 'C')).toMatchObject({ w: 300, h: 44 })
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('A star is contained like an avatar and is placed freely', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
	})

	test('A star dropped on a Crew bar follows it', async ({ page }) => {
		const id = await make(page, 'starMaintenance', ON_BAR)
		const before = await readShape(page, id)
		expect(before.parent).toBe('C')
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 100, y: BAR_GRIP.y })
		const after = await readShape(page, id)
		expect(after.parent).toBe('C')
		expect(after.x).toBe(before.x + 100)
		expect(after.y).toBe(before.y)
	})

	test('A star does not follow a Crew bar below its own', async ({ page }) => {
		// A second bar, drawn after C and overlapping its lower half: the star centre lies on both.
		await seed(page, {
			shapes: [...CREW, bar('D', 'A', 350, 230, 452, 44)],
			settings: FREE,
		})
		const id = await make(page, 'starMaintenance', { x: 600, y: 236 })
		expect((await readShape(page, id)).parent).toBe('D')
		const before = await readShape(page, id)
		// The part of C that D does not cover.
		await drag(page, { x: 400, y: 215 }, { x: 500, y: 215 })
		expect((await readShape(page, 'C')).x).toBe(450)
		const after = await readShape(page, id)
		expect([after.x, after.y]).toEqual([before.x, before.y])
	})

	test('A star is placed freely', async ({ page }) => {
		const barBefore = await readShape(page, 'C')
		// 200 units right of the name of the bar.
		const id = await make(page, 'starMaintenance', { x: 350 + 4 + 200, y: 222 })
		expect(await readShape(page, id)).toMatchObject({ x: 554 - 14, y: 222 - 14 })
		expect(await readShape(page, 'C')).toEqual(barBefore)
	})

	test('Several stars on one Crew', async ({ page }) => {
		const first = await makeStar(page, 'starMaintenance', { x: 500, y: 222 })
		const second = await makeStar(page, 'starImprovement', { x: 560, y: 222 })
		expect((await readShape(page, first)).parent).toBe('C')
		expect((await readShape(page, second)).parent).toBe('C')
		await expect(alertOf(page)).toHaveCount(0)
		const before = [await readShape(page, first), await readShape(page, second)]
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x, y: BAR_GRIP.y + 60 })
		const after = [await readShape(page, first), await readShape(page, second)]
		for (const [i, s] of after.entries()) {
			expect(s.y, String(i)).toBe((before[i]?.y ?? 0) + 60)
		}
	})

	test('A star is hit on its whole surface', async ({ page }) => {
		await seed(page, { shapes: [...CREW, star('S', 'starMaintenance', 590, 208, { parent: 'C' })] })
		await click(page, { x: 604, y: 222 })
		expect(await selectedIds(page)).toEqual(['S'])
		await click(page, { x: 400, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		// A corner of the box, outside the points of the figure, still selects the star.
		await click(page, { x: 591.5, y: 209.5 })
		expect(await selectedIds(page)).toEqual(['S'])
	})

	test('A star dragged out of its Crew changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starMaintenance', 590, 208, { parent: 'C' })],
			settings: FREE,
		})
		await drag(page, { x: 604, y: 222 }, { x: 604, y: 400 })
		expect(await readShape(page, 'S')).toMatchObject({ parent: 'A', y: 386 })
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 40, y: BAR_GRIP.y })
		expect(await readShape(page, 'S')).toMatchObject({ parent: 'A', x: 590, y: 386 })
	})

	test('A star is drawn in front of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'K', kind: 'crewCapability', x: 400, y: 300, w: 136, h: 128 }],
			settings: FREE,
		})
		const id = await make(page, 'starMaintenance', { x: 468, y: 364 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(id)).toBeGreaterThan(order.indexOf('K'))
		expect((await drawnOrder(page)).indexOf(id)).toBeGreaterThan(
			(await drawnOrder(page)).indexOf('K'),
		)
		await click(page, { x: 468, y: 364 })
		expect(await selectedIds(page)).toEqual([id])
	})
})

test.describe('A star takes no part in the footprint of a Base', () => {
	test('The footprint of a Base ignores a star', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				base('B', 500, 100, 200, 200),
				// Overhanging the outline of A on the right, a member of A.
				star('S', 'starMaintenance', 280, 190, { parent: 'A' }),
			],
			settings: FREE,
		})
		const grip = outlineOf(await readShape(page, 'A'))
		await drag(page, grip, { x: grip.x + 400, y: grip.y })
		const a = await readShape(page, 'A')
		// The outlines touch (300 is the contact), the star did not stop the Base before.
		expect(a.x).toBeGreaterThan(298)
		expect(a.x).toBeLessThanOrEqual(300.001)
		expect((await readShape(page, 'S')).x).toBeCloseTo(280 + (a.x - 100), 6)
	})

	test('A star keeps its size when its Base is resized', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				star('S', 'starMaintenance', 300, 250, { parent: 'A' }),
			],
			settings: FREE,
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		await drag(page, { x: 516, y: 500 }, { x: 616, y: 550 })
		expect((await readShape(page, 'A')).w).toBe(516)
		expect(await readShape(page, 'S')).toMatchObject({ w: 28, h: 28, parent: 'A' })
	})
})

test.describe('The Annotations tile creates a Maintenance star', () => {
	test('The Annotations tile creates a Maintenance star', async ({ page }) => {
		await armTool(page, 'starMaintenance')
		await click(page, { x: 700, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'starMaintenance', w: 28, h: 28 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	test('Pressing the Annotations tile twice creates nothing', async ({ page }) => {
		await armTool(page, 'starMaintenance')
		await armTool(page, 'starMaintenance')
		await click(page, { x: 700, y: 400 })
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Creating a star is one undo step', async ({ page }) => {
		await armTool(page, 'starMaintenance')
		await click(page, { x: 700, y: 400 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('Selecting one star shows its toolbar', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [star('S', 'starMaintenance', 600, 400)], settings: FREE })
	})

	test('The toolbar appears on selection', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await expect(starToolbar(page)).toBeVisible()
		const ids = await starToolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The four types, then the Lock button that ends every bar (change lock-button-placement).
		expect(ids).toEqual([...KINDS.map((k) => `star-type-${k}`), 'lock-button'])
		expect(await selectedIds(page)).toEqual(['S'])
		await expectAbove(page, 'S')
	})

	test('The button of the current kind is pressed', async ({ page }) => {
		await seed(page, {
			shapes: [star('S', 'starMaintenance', 600, 400), star('T', 'starDisruption', 700, 400)],
			settings: FREE,
		})
		await click(page, { x: 614, y: 414 })
		expect(await pressedTypes(page)).toEqual(['star-type-starMaintenance'])
		await click(page, { x: 714, y: 414 })
		expect(await pressedTypes(page)).toEqual(['star-type-starDisruption'])
	})

	test('The toolbar goes under the star when there is no room', async ({ page }) => {
		// Far enough right of the commands of the page, which overlay the top left of the board.
		await seed(page, { shapes: [star('S', 'starMaintenance', 700, 0)], settings: FREE })
		await click(page, { x: 714, y: 14 })
		const anchor = await screenBox(page, 'S')
		const box = await toolbarBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + 12))).toBeLessThanOrEqual(1)
	})

	test('The toolbar stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		if (!board) throw new Error('the board is not drawn')
		// A star whose box ends 4 units from the right edge of the board.
		const x = board.width - 32
		await seed(page, { shapes: [star('S', 'starMaintenance', x, 300)], settings: FREE })
		await click(page, { x: x + 14, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		const box = await toolbarBox(page)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The toolbar leaves the top handles reachable', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const anchor = await screenBox(page, 'S')
		const box = await toolbarBox(page)
		expect(anchor.y - (box.y + box.height)).toBeGreaterThanOrEqual(12 - 1)
		// Four screen pixels above the middle of the top edge: the top handle, not the toolbar.
		const at = await toScreen(page, { x: 614, y: 400 })
		await page.mouse.move(at.x, at.y - 4)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y - 40, { steps: 8 })
		await page.mouse.up()
		const s = await readShape(page, 'S')
		expect(s.h).toBeGreaterThan(28)
		expect(s.w).toBeCloseTo(s.h, 9)
		expect(await selectedIds(page)).toEqual(['S'])
	})

	test('The toolbar has no visible text', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const buttons = starToolbar(page).locator('button')
		// The four types and the Lock button (change lock-button-placement).
		await expect(buttons).toHaveCount(5)
		for (let i = 0; i < 5; i++) {
			const button = buttons.nth(i)
			const label = (await button.getAttribute('aria-label'))?.trim()
			expect(label).not.toBe('')
			expect(((await button.innerText()) ?? '').trim()).toBe('')
			await button.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label ?? '')
			await page.mouse.move(0, 0)
		}
		await expect(starToolbar(page)).toHaveAttribute('aria-label', 'Star type')
	})

	test('The toolbar is not shown for another kind', async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
		await click(page, BAR_GRIP)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(starToolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starMaintenance', 590, 208, { parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 604, y: 222 })
		await click(page, BAR_GRIP, { shift: true })
		expect(await selectedIds(page)).toEqual(['S', 'C'])
		await expect(starToolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown with no selection', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await expect(starToolbar(page)).toHaveCount(0)
	})

	test('The toolbar hides during a drag and follows the star after the drop', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await press(page, { x: 614, y: 414 })
		await moveTo(page, { x: 714, y: 464 })
		await expect(starToolbar(page)).toHaveCount(0)
		await release(page)
		await expect(starToolbar(page)).toBeVisible()
		await expectAbove(page, 'S')
	})

	test('The toolbar follows the camera', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		const camera = await readCamera(page)
		await wheel(page, { x: 900, y: 600 }, { x: 120, y: 60 })
		await expect.poll(async () => (await readCamera(page)).x).not.toBe(camera.x)
		await expectAbove(page, 'S')
	})

	test('A press on the toolbar keeps the selection', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await page.getByTestId('star-type-starImprovement').click()
		expect(await selectedIds(page)).toEqual(['S'])
		await expect(starToolbar(page)).toBeVisible()
	})

	test('The toolbar works with the keyboard', async ({ page }) => {
		await click(page, { x: 614, y: 414 })
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'star-type-starExtension') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('star-type-starExtension')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'S')).kind).toBe('starExtension')
	})
})

test.describe('The type buttons change the kind in place', () => {
	test('A button changes the type in place', async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
		const id = await make(page, 'starMaintenance', ON_BAR)
		const before = await readShape(page, id)
		await page.getByTestId('star-type-starDisruption').click()
		const after = await readShape(page, id)
		expect(after.kind).toBe('starDisruption')
		expect([after.id, after.x, after.y, after.w, after.h, after.parent]).toEqual([
			before.id,
			before.x,
			before.y,
			before.w,
			before.h,
			before.parent,
		])
		await expect(part(page, id, 'body')).toHaveAttribute('fill', '#0633c2')
		await expect(part(page, id, 'letter')).toHaveText('D')
		// Its place in the paint order is the same.
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', id])
	})

	test('The four buttons reach the four kinds', async ({ page }) => {
		const id = await make(page, 'starMaintenance', { x: 600, y: 400 })
		for (const [kind, index] of [
			['starImprovement', 1],
			['starExtension', 2],
			['starDisruption', 3],
			['starMaintenance', 0],
		] as const) {
			await page.getByTestId(`star-type-${kind}`).click()
			expect((await readShape(page, id)).kind).toBe(kind)
			await expect(part(page, id, 'body')).toHaveAttribute('fill', FILLS[index] ?? '')
			expect(await pressedTypes(page)).toEqual([`star-type-${kind}`])
		}
	})

	test('A type change is one undo step', async ({ page }) => {
		const id = await make(page, 'starMaintenance', { x: 600, y: 400 })
		const steps = (await readHistory(page)).undo
		await page.getByTestId('star-type-starExtension').click()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, id)).toMatchObject({ kind: 'starMaintenance' })
		await redo(page)
		expect(await readShape(page, id)).toMatchObject({ kind: 'starExtension', id })
	})

	test('Pressing the current type adds no step', async ({ page }) => {
		await make(page, 'starMaintenance', { x: 600, y: 400 })
		await page.getByTestId('star-type-starMaintenance').click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('A star keeps its parent when its type changes', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starMaintenance', 590, 208, { parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 604, y: 222 })
		await page.getByTestId('star-type-starImprovement').click()
		expect((await readShape(page, 'S')).parent).toBe('C')
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 100, y: BAR_GRIP.y })
		expect(await readShape(page, 'S')).toMatchObject({
			kind: 'starImprovement',
			x: 690,
			parent: 'C',
		})
	})
})

test.describe('Copy, paste and duplicate keep the stars', () => {
	test('Copying a Crew copies its stars', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 200, 452, 44),
				star('I', 'starImprovement', 420, 208, { parent: 'C' }),
				star('D', 'starDisruption', 500, 208, { parent: 'C' }),
			],
			settings: FREE,
		})
		await click(page, { x: 320, y: 222 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 600, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const copyBar = added.find((s) => s.kind === 'crewBar')
		const stars = added.filter((s) => s.kind.startsWith('star'))
		expect(stars.map((s) => s.kind).sort()).toEqual(['starDisruption', 'starImprovement'])
		if (!copyBar) throw new Error('no Crew bar was pasted')
		for (const copy of stars) {
			const original = await readShape(page, copy.kind === 'starDisruption' ? 'D' : 'I')
			expect(copy.parent).toBe(copyBar.id)
			expect(copy.x - copyBar.x).toBeCloseTo(original.x - 300, 6)
			expect(copy.y - copyBar.y).toBeCloseTo(original.y - 200, 6)
		}
		// The originals have not moved.
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'I')).toMatchObject({ x: 420, y: 208 })
	})

	test('Duplicating a star keeps its kind and size', async ({ page }) => {
		await seed(page, { shapes: [], settings: FREE })
		const id = await makeStar(page, 'starExtension', { x: 600, y: 400 })
		// The star is selected, 28 by 28 at (586, 386): its right edge to 40 by 40.
		await drag(page, { x: 614, y: 400 }, { x: 626, y: 400 })
		expect(await readShape(page, id)).toMatchObject({ w: 40, h: 40 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy, ...rest] = await addedSince(page, before)
		expect(rest).toEqual([])
		expect(copy).toMatchObject({ kind: 'starExtension', w: 40, h: 40 })
		expect(await selectedIds(page)).toEqual([copy?.id])
	})

	test('Pasting a star is one undo step', async ({ page }) => {
		const id = await makeStar(page, 'starMaintenance', { x: 600, y: 400 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 800, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		expect(await addedSince(page, before)).toHaveLength(1)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual([id])
	})

	test('Pasting a star on a Crew gives it that parent', async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
		const id = await makeStar(page, 'starImprovement', { x: 600, y: 400 })
		expect((await readShape(page, id)).parent).toBe('A')
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, ON_BAR)
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ kind: 'starImprovement', parent: 'C' })
	})
})

test.describe('Creating, moving and changing a star are covered by undo and redo', () => {
	test('Undo and redo of a move that changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starMaintenance', 590, 208, { parent: 'C' })],
			settings: FREE,
		})
		const start = await readShape(page, 'S')
		await drag(page, { x: 604, y: 222 }, { x: 604, y: 400 })
		const moved = await readShape(page, 'S')
		expect(moved.parent).toBe('A')
		await undo(page)
		expect(await readShape(page, 'S')).toMatchObject({ x: start.x, y: start.y, parent: 'C' })
		await redo(page)
		expect(await readShape(page, 'S')).toMatchObject({ x: moved.x, y: moved.y, parent: 'A' })
	})

	test('Undo and redo of a deletion', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starExtension', 590, 208, { parent: 'C' })],
			settings: FREE,
		})
		const original = await readShape(page, 'S')
		await click(page, { x: 604, y: 222 })
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('S')
		await undo(page)
		const restored = await readShape(page, 'S')
		expect(restored).toMatchObject({
			id: 'S',
			kind: 'starExtension',
			x: original.x,
			y: original.y,
			w: 28,
			h: 28,
			parent: 'C',
		})
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', 'S'])
		await redo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('S')
	})

	test('Selecting a star adds no step', async ({ page }) => {
		const id = await make(page, 'starMaintenance', { x: 600, y: 400 })
		await click(page, { x: 900, y: 600 })
		await click(page, middle(await readShape(page, id)))
		expect(await selectedIds(page)).toEqual([id])
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})
