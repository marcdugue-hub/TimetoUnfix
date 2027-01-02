import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	bar,
	base,
	click,
	copyShortcut,
	drag,
	drawnOrder,
	duplicateShortcut,
	editingId,
	make,
	makeTeam,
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
	TEAM_TILE_KIND,
	team,
	teamFigure,
	teamToolbar,
	toScreen,
	undo,
	wheel,
} from './helpers'

/** Guides and the magnet are off: a drag lands where the pointer says (they have their own specs). */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

const KINDS = ['teamSteady', 'teamDynamic', 'teamMission', 'teamLiquid'] as const
/** The two axes of the cards, in the order of the kinds: a dashed circle, long arrows. */
const DASHED = [false, true, false, true]
const LONG = [true, true, false, false]

/** A Base `A` that holds a Crew bar `C`, away from the commands of the page. */
const CREW: Shape[] = [base('A', 300, 100, 600, 400), bar('C', 'A', 350, 200, 452, 44)]
/** The middle of that Crew bar, left of its name, and a point of it that holds no stamp. */
const ON_BAR = { x: 600, y: 222 }
const BAR_GRIP = { x: 400, y: 222 }

const alertOf = (page: Page) => page.getByRole('alert')

/** The shapes that were not in `before`, in paint order. */
async function addedSince(page: Page, before: Shape[]): Promise<Shape[]> {
	const known = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !known.has(s.id))
}

/** The box of the team toolbar in client pixels. */
async function toolbarBox(page: Page) {
	const box = await teamToolbar(page).boundingBox()
	if (!box) throw new Error('the team toolbar is not shown')
	return box
}

/** The test ids of the type buttons shown as pressed. */
async function pressedTypes(page: Page): Promise<string[]> {
	return teamToolbar(page)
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

/** The middle of a stamp, in document units. */
function middle(s: Shape) {
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The four Teaming Options are four rows of one table', () => {
	test('The table holds the four team kinds', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const teams = kinds.filter((d) => d.family === 'teaming')
		expect(teams.map((d) => d.key)).toEqual([...KINDS])
		for (const [i, d] of teams.entries()) {
			expect(d.text, d.key).toBeUndefined()
			expect(d.primitive, d.key).toEqual({
				type: 'team',
				dashed: DASHED[i],
				longArrows: LONG[i],
			})
		}
	})

	test('A Steady Team is a plain circle with long arrows', async ({ page }) => {
		const id = await make(page, 'teamSteady', { x: 600, y: 400 })
		const circle = part(page, id, 'team-circle')
		expect(await circle.evaluate((n) => n.tagName.toLowerCase())).toBe('circle')
		await expect(circle).toHaveAttribute('stroke', '#000')
		await expect(circle).toHaveAttribute('fill', '#fff')
		await expect(circle).not.toHaveAttribute('stroke-dasharray', /.+/)
		const figure = await teamFigure(page, id)
		expect(figure.dashed).toBe(false)
		expect(figure.dots).toBe(4)
		// Two arrows that run from the circle to the left and the right edges of the box: 17.5 each.
		expect(figure.sides).toEqual(['left', 'right'])
		expect(figure.arrows[0]).toBeCloseTo(17.5, 9)
		expect(figure.arrows[1]).toBeCloseTo(17.5, 9)
		const box = await screenBox(page, id)
		const [left, right] = await Promise.all(
			['left', 'right'].map((side) =>
				page
					.getByTestId(`shape-${id}`)
					.locator(`[data-part="team-arrow"][data-side="${side}"]`)
					.boundingBox(),
			),
		)
		expect(Math.abs((left?.x ?? 0) - box.x)).toBeLessThanOrEqual(1)
		expect(Math.abs((right?.x ?? 0) + (right?.width ?? 0) - (box.x + box.w))).toBeLessThanOrEqual(1)
	})

	test('The four stamps differ by boundary and arrow length', async ({ page }) => {
		await seed(page, {
			shapes: KINDS.map((kind, i) => team(`T${i}`, kind, 400 + i * 80, 300)),
		})
		for (const [i, kind] of KINDS.entries()) {
			const figure = await teamFigure(page, `T${i}`)
			expect(figure.dashed, kind).toBe(DASHED[i])
			expect(figure.dots, kind).toBe(4)
			expect(figure.arrows[0], kind).toBeCloseTo(LONG[i] ? 17.5 : 7, 9)
			const dash = await part(page, `T${i}`, 'team-circle').getAttribute('stroke-dasharray')
			if (DASHED[i]) expect(dash, kind).toMatch(/\d/)
			else expect(dash, kind).toBeNull()
		}
	})

	test('A short arrow is shorter than a long one', async ({ page }) => {
		await seed(page, {
			shapes: [team('S', 'teamSteady', 400, 300), team('M', 'teamMission', 500, 300)],
		})
		const steady = await teamFigure(page, 'S')
		const mission = await teamFigure(page, 'M')
		expect(steady.arrows[0]).toBeCloseTo(steady.arrows[1] ?? Number.NaN, 9)
		expect(mission.arrows[0]).toBeCloseTo(mission.arrows[1] ?? Number.NaN, 9)
		for (const length of mission.arrows)
			expect(length).toBeCloseTo(0.4 * (steady.arrows[0] ?? 0), 9)
	})

	test('A team stamp has no text', async ({ page }) => {
		await seed(page, { shapes: [team('T', 'teamSteady', 400, 300)] })
		const at = await toScreen(page, { x: 428, y: 314 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		await click(page, { x: 428, y: 314 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'T')).text).toBeUndefined()
		await expect(page.getByTestId('shape-T').locator('[data-part="label"]')).toHaveCount(0)
		await expect(page.getByTestId('text-editor-input')).toHaveCount(0)
	})

	test('A team stamp casts the shadow and does not rotate', async ({ page }) => {
		// The shadows switch is on by default.
		await seed(page, { shapes: [team('T', 'teamSteady', 400, 300)] })
		await click(page, { x: 428, y: 314 })
		expect(await selectedIds(page)).toEqual(['T'])
		// Since `image-shadow-rotation` the shape casts the shadow of every element (the name of the
		// scenario is kept, which the validator requires).
		const surface = page.getByTestId('shape-T').locator('[data-part="surface"]')
		await expect(surface).toHaveCount(1)
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		expect(await surface.locator('[data-part="team-circle"]').count()).toBeGreaterThan(0)
		expect(await surface.locator('[data-part="team-dot"]').count()).toBeGreaterThan(0)
		expect(await surface.locator('[data-part="team-arrow"]').count()).toBeGreaterThan(0)
		await expect(rotationHandleLocator(page)).toHaveCount(0)
	})
})

test.describe('A team stamp is created small and keeps its two to one ratio', () => {
	test('A team stamp is created at 56 by 28', async ({ page }) => {
		await armTool(page, 'teamSteady')
		await click(page, { x: 600, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'teamSteady', x: 572, y: 386, w: 56, h: 28 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	/** A selected stamp at (400, 300), 56 by 28, with the guides off. */
	async function selectedTeam(page: Page): Promise<void> {
		await seed(page, { shapes: [team('T', 'teamSteady', 400, 300)], settings: FREE })
		await click(page, { x: 428, y: 314 })
		expect(await selectedIds(page)).toEqual(['T'])
	}

	test('A corner handle keeps the ratio', async ({ page }) => {
		await selectedTeam(page)
		await drag(page, { x: 456, y: 328 }, { x: 496, y: 338 })
		const s = await readShape(page, 'T')
		expect(s.w).toBeCloseTo(2 * s.h, 9)
		expect(s.w).toBeGreaterThan(56)
		expect([s.x, s.y]).toEqual([400, 300])
	})

	test('A side handle keeps the ratio', async ({ page }) => {
		await selectedTeam(page)
		await drag(page, { x: 456, y: 314 }, { x: 476, y: 314 })
		const s = await readShape(page, 'T')
		expect([s.w, s.h]).toEqual([76, 38])
		expect(s.x).toBe(400)
		expect(s.y + s.h / 2).toBe(314)
	})

	test('A top or bottom handle keeps the ratio', async ({ page }) => {
		await selectedTeam(page)
		await drag(page, { x: 428, y: 328 }, { x: 428, y: 338 })
		const s = await readShape(page, 'T')
		expect([s.w, s.h]).toEqual([76, 38])
		expect(s.y).toBe(300)
		expect(s.x + s.w / 2).toBe(428)
	})

	test('A team stamp stops at 32 by 16', async ({ page }) => {
		await selectedTeam(page)
		await drag(page, { x: 456, y: 328 }, { x: 300, y: 200 })
		const s = await readShape(page, 'T')
		expect([s.x, s.y, s.w, s.h]).toEqual([400, 300, 32, 16])
	})

	test('Resizing a team stamp is one undo step', async ({ page }) => {
		await selectedTeam(page)
		await drag(page, { x: 456, y: 314 }, { x: 476, y: 314 })
		expect(await readHistory(page)).toMatchObject({ undo: 1 })
		await undo(page)
		expect(await readShape(page, 'T')).toMatchObject({ w: 56, h: 28 })
		await redo(page)
		expect(await readShape(page, 'T')).toMatchObject({ w: 76, h: 38 })
	})

	test('A size command leaves a team stamp as it is', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 400, 200, 300, 44), team('T', 'teamSteady', 800, 400)],
			settings: FREE,
		})
		await click(page, { x: 450, y: 222 })
		await click(page, { x: 828, y: 414 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['C', 'T'])
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'T')).toMatchObject({ w: 56, h: 28 })
		expect(await readShape(page, 'C')).toMatchObject({ w: 300, h: 44 })
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('A team stamp is contained like an avatar and is placed freely', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
	})

	test('A team stamp dropped on a Crew bar follows it', async ({ page }) => {
		const id = await make(page, 'teamSteady', ON_BAR)
		const before = await readShape(page, id)
		expect(before.parent).toBe('C')
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 100, y: BAR_GRIP.y })
		const after = await readShape(page, id)
		expect(after.parent).toBe('C')
		expect(after.x).toBe(before.x + 100)
		expect(after.y).toBe(before.y)
	})

	test('A team stamp does not follow a Crew bar below its own', async ({ page }) => {
		// A second bar, drawn after C and overlapping its lower half: the stamp centre lies on both.
		await seed(page, {
			shapes: [...CREW, bar('D', 'A', 350, 230, 452, 44)],
			settings: FREE,
		})
		const id = await make(page, 'teamSteady', { x: 600, y: 236 })
		expect((await readShape(page, id)).parent).toBe('D')
		const before = await readShape(page, id)
		// The part of C that D does not cover.
		await drag(page, { x: 400, y: 215 }, { x: 500, y: 215 })
		expect((await readShape(page, 'C')).x).toBe(450)
		const after = await readShape(page, id)
		expect([after.x, after.y]).toEqual([before.x, before.y])
	})

	test('A team stamp is placed freely', async ({ page }) => {
		const barBefore = await readShape(page, 'C')
		// 200 units right of the name of the bar.
		const id = await make(page, 'teamSteady', { x: 350 + 4 + 200, y: 222 })
		expect(await readShape(page, id)).toMatchObject({ x: 554 - 28, y: 222 - 14 })
		expect(await readShape(page, 'C')).toEqual(barBefore)
	})

	test('Several team stamps on one Crew', async ({ page }) => {
		const first = await makeTeam(page, 'teamSteady', { x: 500, y: 222 })
		const second = await makeTeam(page, 'teamLiquid', { x: 600, y: 222 })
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

	test('A team stamp is hit on its whole surface', async ({ page }) => {
		await seed(page, { shapes: [...CREW, team('T', 'teamSteady', 572, 208, { parent: 'C' })] })
		// The middle of the stamp, then the corner of its box, outside the circle and the arrows.
		await click(page, { x: 600, y: 222 })
		expect(await selectedIds(page)).toEqual(['T'])
		await click(page, { x: 400, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		await click(page, { x: 573.5, y: 209.5 })
		expect(await selectedIds(page)).toEqual(['T'])
		expect(await selectedIds(page)).not.toContain('C')
	})

	test('A team stamp dragged out of its Crew changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, team('T', 'teamSteady', 572, 208, { parent: 'C' })],
			settings: FREE,
		})
		await drag(page, { x: 600, y: 222 }, { x: 600, y: 400 })
		expect(await readShape(page, 'T')).toMatchObject({ parent: 'A', y: 386 })
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 40, y: BAR_GRIP.y })
		expect(await readShape(page, 'T')).toMatchObject({ parent: 'A', x: 572, y: 386 })
	})

	test('A team stamp is drawn in front of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'K', kind: 'crewCapability', x: 400, y: 300, w: 136, h: 128 }],
			settings: FREE,
		})
		const id = await make(page, 'teamSteady', { x: 468, y: 364 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(id)).toBeGreaterThan(order.indexOf('K'))
		expect((await drawnOrder(page)).indexOf(id)).toBeGreaterThan(
			(await drawnOrder(page)).indexOf('K'),
		)
		await click(page, { x: 468, y: 364 })
		expect(await selectedIds(page)).toEqual([id])
	})
})

test.describe('A team stamp takes no part in the footprint of a Base', () => {
	test('The footprint of a Base ignores a team stamp', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				base('B', 500, 100, 200, 200),
				// Overhanging the outline of A on the right, a member of A.
				team('T', 'teamSteady', 270, 190, { parent: 'A' }),
			],
			settings: FREE,
		})
		const grip = outlineOf(await readShape(page, 'A'))
		await drag(page, grip, { x: grip.x + 400, y: grip.y })
		const a = await readShape(page, 'A')
		// The outlines touch (300 is the contact), the stamp did not stop the Base before.
		expect(a.x).toBeGreaterThan(298)
		expect(a.x).toBeLessThanOrEqual(300.001)
		expect((await readShape(page, 'T')).x).toBeCloseTo(270 + (a.x - 100), 6)
	})

	test('A team stamp keeps its size when its Base is resized', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), team('T', 'teamSteady', 300, 250, { parent: 'A' })],
			settings: FREE,
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		await drag(page, { x: 516, y: 500 }, { x: 616, y: 550 })
		expect((await readShape(page, 'A')).w).toBe(516)
		expect(await readShape(page, 'T')).toMatchObject({ w: 56, h: 28, parent: 'A' })
	})
})

test.describe('The Annotations group offers a Steady Team tile', () => {
	test('The Steady Team tile creates a Steady Team', async ({ page }) => {
		await armTool(page, TEAM_TILE_KIND)
		await click(page, { x: 700, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'teamSteady', w: 56, h: 28 })
		expect(await selectedIds(page)).toEqual([shapes[0]?.id])
		expect(await pressedTools(page)).toEqual([])
	})

	test('Pressing the Steady Team tile twice creates nothing', async ({ page }) => {
		await armTool(page, TEAM_TILE_KIND)
		await armTool(page, TEAM_TILE_KIND)
		await click(page, { x: 700, y: 400 })
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Creating a team stamp is one undo step', async ({ page }) => {
		await armTool(page, TEAM_TILE_KIND)
		await click(page, { x: 700, y: 400 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('Selecting one team stamp shows its toolbar', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [team('T', 'teamSteady', 600, 400)], settings: FREE })
	})

	test('The team toolbar appears on selection', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		await expect(teamToolbar(page)).toBeVisible()
		const ids = await teamToolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		// The four types, then the Lock button that ends every bar (change lock-button-placement).
		expect(ids).toEqual([...KINDS.map((k) => `team-type-${k}`), 'lock-button'])
		expect(await selectedIds(page)).toEqual(['T'])
		await expectAbove(page, 'T')
	})

	test('The button of the current kind is pressed', async ({ page }) => {
		await seed(page, {
			shapes: [team('T', 'teamSteady', 600, 400), team('L', 'teamLiquid', 700, 400)],
			settings: FREE,
		})
		await click(page, { x: 628, y: 414 })
		expect(await pressedTypes(page)).toEqual(['team-type-teamSteady'])
		await click(page, { x: 728, y: 414 })
		expect(await pressedTypes(page)).toEqual(['team-type-teamLiquid'])
	})

	test('The team toolbar goes under the stamp when there is no room', async ({ page }) => {
		// Far enough right of the commands of the page, which overlay the top left of the board.
		await seed(page, { shapes: [team('T', 'teamSteady', 700, 0)], settings: FREE })
		await click(page, { x: 728, y: 14 })
		const anchor = await screenBox(page, 'T')
		const box = await toolbarBox(page)
		expect(Math.abs(box.y - (anchor.y + anchor.h + 12))).toBeLessThanOrEqual(1)
	})

	test('The team toolbar stays inside the board', async ({ page }) => {
		const board = await page.getByTestId('board-area').boundingBox()
		if (!board) throw new Error('the board is not drawn')
		// A stamp whose box ends 4 units from the right edge of the board.
		const x = board.width - 60
		await seed(page, { shapes: [team('T', 'teamSteady', x, 300)], settings: FREE })
		await click(page, { x: x + 28, y: 314 })
		expect(await selectedIds(page)).toEqual(['T'])
		const box = await toolbarBox(page)
		expect(box.x).toBeGreaterThanOrEqual(board.x + 8 - 1)
		expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width - 8 + 1)
	})

	test('The team toolbar leaves the top handles reachable', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		const anchor = await screenBox(page, 'T')
		const box = await toolbarBox(page)
		expect(anchor.y - (box.y + box.height)).toBeGreaterThanOrEqual(12 - 1)
		// Four screen pixels above the middle of the top edge: the top handle, not the toolbar.
		const at = await toScreen(page, { x: 628, y: 400 })
		await page.mouse.move(at.x, at.y - 4)
		await page.mouse.down()
		await page.mouse.move(at.x, at.y - 40, { steps: 8 })
		await page.mouse.up()
		const s = await readShape(page, 'T')
		expect(s.h).toBeGreaterThan(28)
		expect(s.w).toBeCloseTo(2 * s.h, 9)
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('The team toolbar has no visible text', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		const buttons = teamToolbar(page).locator('button')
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
		await expect(teamToolbar(page)).toHaveAttribute('aria-label', 'Teaming option')
	})

	test('The team toolbar is not shown for another kind', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, star('S', 'starMaintenance', 700, 208, { parent: 'C' })],
			settings: FREE,
		})
		await click(page, BAR_GRIP)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(teamToolbar(page)).toHaveCount(0)
		await click(page, { x: 714, y: 222 })
		expect(await selectedIds(page)).toEqual(['S'])
		await expect(teamToolbar(page)).toHaveCount(0)
		await expect(starToolbar(page)).toBeVisible()
	})

	test('The star toolbar is not shown for a team stamp', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		await expect(teamToolbar(page)).toBeVisible()
		await expect(starToolbar(page)).toHaveCount(0)
		await expect(page.getByTestId('badge-toolbar')).toHaveCount(0)
	})

	test('The team toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, team('T', 'teamSteady', 572, 208, { parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 600, y: 222 })
		await click(page, BAR_GRIP, { shift: true })
		expect(await selectedIds(page)).toEqual(['T', 'C'])
		await expect(teamToolbar(page)).toHaveCount(0)
	})

	test('The team toolbar is not shown with no selection', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		await expect(teamToolbar(page)).toHaveCount(0)
	})

	test('The team toolbar hides during a drag and follows the stamp after the drop', async ({
		page,
	}) => {
		await click(page, { x: 628, y: 414 })
		await press(page, { x: 628, y: 414 })
		await moveTo(page, { x: 728, y: 464 })
		await expect(teamToolbar(page)).toHaveCount(0)
		await release(page)
		await expect(teamToolbar(page)).toBeVisible()
		await expectAbove(page, 'T')
	})

	test('The team toolbar follows the camera', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		const camera = await readCamera(page)
		await wheel(page, { x: 900, y: 600 }, { x: 120, y: 60 })
		await expect.poll(async () => (await readCamera(page)).x).not.toBe(camera.x)
		await expectAbove(page, 'T')
	})

	test('A press on the team toolbar keeps the selection', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		await page.getByTestId('team-type-teamDynamic').click()
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(teamToolbar(page)).toBeVisible()
	})

	test('The team toolbar works with the keyboard', async ({ page }) => {
		await click(page, { x: 628, y: 414 })
		await page.keyboard.press('Tab')
		for (let i = 0; i < 20; i++) {
			const focused = await page.evaluate(
				() => document.activeElement?.getAttribute('data-testid') ?? '',
			)
			if (focused === 'team-type-teamMission') break
			await page.keyboard.press('Tab')
		}
		expect(
			await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''),
		).toBe('team-type-teamMission')
		await page.keyboard.press('Enter')
		expect((await readShape(page, 'T')).kind).toBe('teamMission')
	})
})

test.describe('The team type buttons change the kind in place', () => {
	test('A button changes the team type in place', async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
		const id = await make(page, 'teamSteady', ON_BAR)
		const before = await readShape(page, id)
		await page.getByTestId('team-type-teamLiquid').click()
		const after = await readShape(page, id)
		expect(after.kind).toBe('teamLiquid')
		expect([after.id, after.x, after.y, after.w, after.h, after.parent]).toEqual([
			before.id,
			before.x,
			before.y,
			before.w,
			before.h,
			before.parent,
		])
		const figure = await teamFigure(page, id)
		expect(figure.dashed).toBe(true)
		expect(figure.arrows[0]).toBeCloseTo(7, 9)
		// Its place in the paint order is the same.
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', id])
	})

	test('The four buttons give the four drawings', async ({ page }) => {
		const id = await make(page, 'teamSteady', { x: 600, y: 400 })
		for (const [kind, dashed, long] of [
			['teamDynamic', true, true],
			['teamMission', false, false],
			['teamLiquid', true, false],
			['teamSteady', false, true],
		] as const) {
			await page.getByTestId(`team-type-${kind}`).click()
			expect((await readShape(page, id)).kind).toBe(kind)
			const figure = await teamFigure(page, id)
			expect(figure.dashed, kind).toBe(dashed)
			expect(figure.arrows[0], kind).toBeCloseTo(long ? 17.5 : 7, 9)
			expect(figure.arrows[1], kind).toBeCloseTo(long ? 17.5 : 7, 9)
			expect(await pressedTypes(page)).toEqual([`team-type-${kind}`])
		}
	})

	test('A team type change is one undo step', async ({ page }) => {
		const id = await make(page, 'teamSteady', { x: 600, y: 400 })
		const steps = (await readHistory(page)).undo
		await page.getByTestId('team-type-teamMission').click()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, id)).toMatchObject({ kind: 'teamSteady', id })
		await redo(page)
		expect(await readShape(page, id)).toMatchObject({ kind: 'teamMission', id })
	})

	test('Pressing the current team type adds no step', async ({ page }) => {
		await make(page, 'teamSteady', { x: 600, y: 400 })
		await page.getByTestId('team-type-teamSteady').click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('A team stamp keeps its parent when its type changes', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, team('T', 'teamSteady', 572, 208, { parent: 'C' })],
			settings: FREE,
		})
		await click(page, { x: 600, y: 222 })
		await page.getByTestId('team-type-teamDynamic').click()
		expect((await readShape(page, 'T')).parent).toBe('C')
		await drag(page, BAR_GRIP, { x: BAR_GRIP.x + 100, y: BAR_GRIP.y })
		expect(await readShape(page, 'T')).toMatchObject({
			kind: 'teamDynamic',
			x: 672,
			parent: 'C',
		})
	})

	test('A type change keeps the size', async ({ page }) => {
		await seed(page, { shapes: [team('T', 'teamSteady', 400, 300)], settings: FREE })
		await click(page, { x: 428, y: 314 })
		await drag(page, { x: 456, y: 314 }, { x: 484, y: 314 })
		expect(await readShape(page, 'T')).toMatchObject({ w: 84, h: 42 })
		await page.getByTestId('team-type-teamDynamic').click()
		expect(await readShape(page, 'T')).toMatchObject({ kind: 'teamDynamic', w: 84, h: 42 })
		const figure = await teamFigure(page, 'T')
		expect(figure.arrows[0]).toBeCloseTo(26.25, 9)
	})
})

test.describe('Copy, paste and duplicate keep the team stamps', () => {
	test('Copying a Crew copies its team stamps', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 200, 452, 44),
				team('D', 'teamDynamic', 420, 208, { parent: 'C' }),
				team('L', 'teamLiquid', 500, 208, { parent: 'C' }),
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
		const teams = added.filter((s) => s.kind.startsWith('team'))
		expect(teams.map((s) => s.kind).sort()).toEqual(['teamDynamic', 'teamLiquid'])
		if (!copyBar) throw new Error('no Crew bar was pasted')
		for (const copy of teams) {
			const original = await readShape(page, copy.kind === 'teamLiquid' ? 'L' : 'D')
			expect(copy.parent).toBe(copyBar.id)
			expect(copy.x - copyBar.x).toBeCloseTo(original.x - 300, 6)
			expect(copy.y - copyBar.y).toBeCloseTo(original.y - 200, 6)
		}
		// The originals have not moved.
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'D')).toMatchObject({ x: 420, y: 208 })
	})

	test('Duplicating a team stamp keeps its kind and size', async ({ page }) => {
		await seed(page, { shapes: [], settings: FREE })
		const id = await makeTeam(page, 'teamMission', { x: 600, y: 400 })
		// The stamp is selected, 56 by 28 at (572, 386): its right edge to 84 by 42.
		await drag(page, { x: 628, y: 400 }, { x: 656, y: 400 })
		expect(await readShape(page, id)).toMatchObject({ w: 84, h: 42 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy, ...rest] = await addedSince(page, before)
		expect(rest).toEqual([])
		expect(copy).toMatchObject({ kind: 'teamMission', w: 84, h: 42 })
		expect(await selectedIds(page)).toEqual([copy?.id])
	})

	test('Pasting a team stamp is one undo step', async ({ page }) => {
		const id = await makeTeam(page, 'teamSteady', { x: 600, y: 400 })
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, { x: 800, y: 500 })
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		expect(await addedSince(page, before)).toHaveLength(1)
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual([id])
	})

	test('Pasting a team stamp on a Crew gives it that parent', async ({ page }) => {
		await seed(page, { shapes: [...CREW], settings: FREE })
		const id = await makeTeam(page, 'teamDynamic', { x: 600, y: 400 })
		expect((await readShape(page, id)).parent).toBe('A')
		const before = await readShapes(page)
		await copyShortcut(page)
		const target = await toScreen(page, ON_BAR)
		await page.mouse.move(target.x, target.y)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ kind: 'teamDynamic', parent: 'C' })
	})
})

test.describe('Creating, moving and changing a team stamp are covered by undo and redo', () => {
	test('Undo and redo of a team stamp move that changes parent', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, team('T', 'teamSteady', 572, 208, { parent: 'C' })],
			settings: FREE,
		})
		const start = await readShape(page, 'T')
		await drag(page, { x: 600, y: 222 }, { x: 600, y: 400 })
		const moved = await readShape(page, 'T')
		expect(moved.parent).toBe('A')
		await undo(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: start.x, y: start.y, parent: 'C' })
		await redo(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: moved.x, y: moved.y, parent: 'A' })
	})

	test('Undo and redo of a team stamp deletion', async ({ page }) => {
		await seed(page, {
			shapes: [...CREW, team('T', 'teamMission', 572, 208, { parent: 'C' })],
			settings: FREE,
		})
		const original = await readShape(page, 'T')
		await click(page, { x: 600, y: 222 })
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('T')
		await undo(page)
		const restored = await readShape(page, 'T')
		expect(restored).toMatchObject({
			id: 'T',
			kind: 'teamMission',
			x: original.x,
			y: original.y,
			w: 56,
			h: 28,
			parent: 'C',
		})
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['A', 'C', 'T'])
		await redo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain('T')
	})

	test('Selecting a team stamp adds no step', async ({ page }) => {
		const id = await make(page, 'teamSteady', { x: 600, y: 400 })
		await click(page, { x: 900, y: 600 })
		await click(page, middle(await readShape(page, id)))
		expect(await selectedIds(page)).toEqual([id])
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})
