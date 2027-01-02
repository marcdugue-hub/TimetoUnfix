import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	avatar,
	bar,
	base,
	buildTtufxV2,
	click,
	connector,
	createShape,
	currentPage,
	deletePage,
	drag,
	dragShapeBy,
	eventLog,
	freeText,
	importImages,
	lastPressInDocument,
	leftOf,
	make,
	makeStar,
	makeTeam,
	makeTurf,
	moveTo,
	openEditor,
	openFile,
	outlineOf,
	paged,
	pageShapes,
	png200x100,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	seed,
	selectedIds,
	setCamera,
	switchPage,
	turf,
	undo,
	WORLD,
	wheel,
} from './helpers'

/** Kinds of the shapes in paint order. */
async function kindsInOrder(page: import('@playwright/test').Page): Promise<string[]> {
	return (await readShapes(page)).map((s) => s.kind)
}

test.describe('Creating a shape with an armed tool', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Choosing a kind arms the tool', async ({ page }) => {
		await armTool(page, 'crewBar')
		expect(await pressedTools(page)).toEqual(['crewBar'])
		await expect(page.getByTestId('palette-crewBar')).toHaveAttribute('aria-pressed', 'true')
	})

	test('Choosing another kind replaces the tool', async ({ page }) => {
		await armTool(page, 'crewBar')
		await armTool(page, 'turfTeamOfTeams')
		expect(await pressedTools(page)).toEqual(['turfTeamOfTeams'])
	})

	test('A click creates a shape centered on the pointer', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(1)
		const made = shapes[0]
		expect(made).toMatchObject({ kind: 'crewBar', w: 452, h: 44 })
		const at = await lastPressInDocument(page)
		expect(Math.abs((made?.x ?? 0) + 226 - at.x)).toBeLessThan(0.01)
		expect(Math.abs((made?.y ?? 0) + 22 - at.y)).toBeLessThan(0.01)
	})

	test('Creation is exact when the camera is moved and zoomed', async ({ page }) => {
		await seed(page, { shapes: [] })
		await wheel(page, { x: 400, y: 300 }, { x: 70, y: 120 })
		const panned = await readCamera(page)
		await setCamera(page, { ...panned, zoom: 2 })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const made = (await readShapes(page))[0]
		const at = await lastPressInDocument(page)
		expect(Math.abs((made?.x ?? 0) + 226 - at.x)).toBeLessThan(0.01)
		expect(Math.abs((made?.y ?? 0) + 22 - at.y)).toBeLessThan(0.01)
	})

	test('The tool disarms and the new shape is selected', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		expect(await pressedTools(page)).toEqual([])
		const made = (await readShapes(page))[0]
		expect(await selectedIds(page)).toEqual([made?.id])
		await expect(page.getByTestId(`selection-${made?.id}`)).toBeAttached()
	})

	test('A click on an existing shape creates instead of selecting', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await createShape(page, 'crewBar', leftOf(base('A', 100, 100)))
		expect(await readShapes(page)).toHaveLength(2)
		expect(await selectedIds(page)).not.toContain('A')
		expect(await selectedIds(page)).toHaveLength(1)
	})

	test('A press that becomes a drag creates nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await armTool(page, 'crewBar')
		await drag(page, { x: 600, y: 500 }, { x: 640, y: 500 })
		expect(await readShapes(page)).toHaveLength(1)
		expect(await pressedTools(page)).toEqual(['crewBar'])
	})

	test('A drag with the tool of a free shape draws it', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await armTool(page, 'shapeRect')
		await drag(page, { x: 600, y: 500 }, { x: 760, y: 600 })
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(2)
		expect(shapes.at(-1)).toMatchObject({ kind: 'shapeRect', x: 600, y: 500, w: 160, h: 100 })
		expect(await pressedTools(page)).toEqual([])
	})

	test('Escape disarms the tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		await pressEscape(page)
		await click(page, { x: 500, y: 400 })
		expect(await pressedTools(page)).toEqual([])
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('Pressing the armed tile disarms the tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewGovernance')
		expect(await pressedTools(page)).toEqual(['crewGovernance'])
		await armTool(page, 'crewGovernance')
		expect(await pressedTools(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		await click(page, { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('A disarmed tile creates nothing', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'text')
		await armTool(page, 'text')
		expect(await pressedTools(page)).toEqual([])
		await click(page, { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(0)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Creating one shape is one undo step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		await click(page, { x: 500, y: 400 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		expect((await eventLog(page)).some((e) => e.type === 'setTool')).toBe(true)
	})

	test('A created shape lands its top-left corner on the grid', async ({ page }) => {
		await seed(page, { shapes: [] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await armTool(page, 'crewBar')
		await click(page, { x: 600, y: 300 })
		const created = (await readShapes(page))[0]
		expect(created).toMatchObject({ kind: 'crewBar', x: 380, y: 280, w: 452, h: 44 })
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('Redo gives back the place of a created Base', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		// Left of the centre of A: the place kept by the step is the one of the top line.
		await createShape(page, 'baseStronglyAligned', { x: 250, y: 240 })
		const made = (await readShapes(page)).find((s) => s.kind === 'baseStronglyAligned')
		if (!made) throw new Error('no Base was created')
		// Right of A, on its top line: the place the non-overlap rule found.
		expect(made.x).toBeCloseTo(100 + 416 + 16, 3)
		expect(made.y).toBeCloseTo(100, 3)
		expect(await selectedIds(page)).toEqual([made.id])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toHaveLength(1)
		await redo(page)
		expect(await readShape(page, made.id)).toEqual(made)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})
})

test.describe('Created shapes take their place in the paint order', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A Turf goes behind existing bars', async ({ page }) => {
		await seed(page, { shapes: [bar('m', undefined, 100, 100, 200, 40)] })
		await createShape(page, 'turfTeamOfTeams', { x: 600, y: 400 })
		expect(await kindsInOrder(page)).toEqual(['turfTeamOfTeams', 'crewBar'])
		const drawn = await page
			.locator('[data-kind]')
			.evaluateAll((n) => n.map((x) => x.getAttribute('data-kind')))
		expect(drawn).toEqual(['turfTeamOfTeams', 'crewBar'])
	})

	test('A Crew bar goes in front of an existing Turf', async ({ page }) => {
		await seed(page, { shapes: [turf('t', 100, 100, 200, 100)] })
		await createShape(page, 'crewBar', { x: 600, y: 400 })
		expect(await kindsInOrder(page)).toEqual(['turf', 'crewBar'])
	})

	test('A star goes in front of existing Crews', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('v', undefined, 100, 100, 200, 40),
				{ id: 'k', kind: 'crewCapability', x: 400, y: 100, w: 136, h: 128 },
			],
		})
		await createShape(page, 'starMaintenance', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewBar', 'crewCapability', 'starMaintenance'])
	})

	test('A lifecycle badge goes in front of existing Crews', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('v', undefined, 100, 100, 200, 40),
				{ id: 'k', kind: 'crewCapability', x: 400, y: 100, w: 136, h: 128 },
			],
		})
		await createShape(page, 'lifecycleBadge', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewBar', 'crewCapability', 'lifecycleBadge'])
	})

	test('A Crew created later stays behind a lifecycle badge', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'b', kind: 'lifecycleBadge', x: 100, y: 100, w: 28, h: 28, number: 1 }],
		})
		await createShape(page, 'crewCapability', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewCapability', 'lifecycleBadge'])
	})

	test('A lifecycle badge created on a Turf takes it for parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), turf('T', 150, 300, 393, 112)],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'lifecycleBadge', { x: 300, y: 356 })
		const made = (await readShapes(page)).find((s) => s.kind === 'lifecycleBadge')
		expect(made?.parent).toBe('T')
		const before = made?.x ?? 0
		await drag(page, { x: 200, y: 356 }, { x: 260, y: 356 })
		const moved = (await readShapes(page)).find((s) => s.kind === 'lifecycleBadge')
		expect(moved?.x).toBe(before + 60)
	})

	test('A shape created over a lifecycle badge belongs to the container below', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				bar('C', 'A', 150, 200, 452, 44),
				{ id: 'S', kind: 'lifecycleBadge', parent: 'C', x: 386, y: 208, w: 28, h: 28, number: 1 },
			],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'avatar', { x: 400, y: 222 })
		const made = (await readShapes(page)).find((s) => s.kind === 'avatar')
		expect(made?.parent).toBe('C')
	})

	test('A lifecycle badge dropped on a Turf changes its parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				turf('T', 150, 300, 393, 112),
				{ id: 'S', kind: 'lifecycleBadge', parent: 'A', x: 500, y: 150, w: 28, h: 28, number: 1 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		expect((await readShape(page, 'S')).parent).toBe('A')
		await drag(page, { x: 514, y: 164 }, { x: 250, y: 330 })
		expect((await readShape(page, 'S')).parent).toBe('T')
		const before = await readShape(page, 'S')
		await drag(page, { x: 170, y: 390 }, { x: 230, y: 390 })
		expect((await readShape(page, 'S')).x).toBe(before.x + 60)
	})

	test('A lifecycle badge dragged off a Turf leaves it', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 393, 112),
				{ id: 'S', kind: 'lifecycleBadge', parent: 'T', x: 200, y: 108, w: 28, h: 28, number: 1 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 214, y: 122 }, { x: 800, y: 500 })
		expect((await readShape(page, 'S')).parent ?? null).toBeNull()
		const moved = await readShape(page, 'S')
		await drag(page, { x: 120, y: 190 }, { x: 180, y: 190 })
		expect(await readShape(page, 'S')).toMatchObject({ x: moved.x, y: moved.y })
	})

	test('A team stamp goes in front of existing Crews', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('v', undefined, 100, 100, 200, 40),
				{ id: 'k', kind: 'crewCapability', x: 400, y: 100, w: 136, h: 128 },
			],
		})
		await createShape(page, 'teamSteady', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewBar', 'crewCapability', 'teamSteady'])
	})

	test('A Crew created later stays behind a team stamp', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 't', kind: 'teamSteady', x: 100, y: 100, w: 56, h: 28 }],
		})
		await createShape(page, 'crewCapability', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewCapability', 'teamSteady'])
	})

	test('A team stamp created on a Crew takes it for parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), bar('C', 'A', 150, 200, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'teamSteady', { x: 400, y: 222 })
		const made = (await readShapes(page)).find((s) => s.kind === 'teamSteady')
		expect(made?.parent).toBe('C')
		const before = made?.x ?? 0
		await drag(page, { x: 200, y: 222 }, { x: 260, y: 222 })
		const moved = (await readShapes(page)).find((s) => s.kind === 'teamSteady')
		expect(moved?.x).toBe(before + 60)
	})

	test('A shape created over a team stamp belongs to the container below', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				bar('C', 'A', 150, 200, 452, 44),
				{ id: 'S', kind: 'teamSteady', parent: 'C', x: 372, y: 208, w: 56, h: 28 },
			],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'avatar', { x: 400, y: 222 })
		const made = (await readShapes(page)).find((s) => s.kind === 'avatar')
		expect(made?.parent).toBe('C')
	})

	test('A team stamp dropped on a Crew bar changes its parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				bar('C', 'A', 150, 200, 452, 44),
				{ id: 'S', kind: 'teamSteady', parent: 'A', x: 500, y: 350, w: 56, h: 28 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		expect((await readShape(page, 'S')).parent).toBe('A')
		await drag(page, { x: 528, y: 364 }, { x: 400, y: 222 })
		expect((await readShape(page, 'S')).parent).toBe('C')
		const before = await readShape(page, 'S')
		await drag(page, { x: 170, y: 222 }, { x: 230, y: 222 })
		expect((await readShape(page, 'S')).x).toBe(before.x + 60)
	})

	test('A team stamp dragged off a Crew bar leaves it', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 100, 100, 452, 44),
				{ id: 'S', kind: 'teamSteady', parent: 'C', x: 300, y: 108, w: 56, h: 28 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 328, y: 122 }, { x: 800, y: 500 })
		expect((await readShape(page, 'S')).parent ?? null).toBeNull()
		const moved = await readShape(page, 'S')
		await drag(page, { x: 120, y: 122 }, { x: 180, y: 122 })
		expect(await readShape(page, 'S')).toMatchObject({ x: moved.x, y: moved.y })
	})

	test('A Crew created later stays behind a star', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 's', kind: 'starMaintenance', x: 100, y: 100, w: 28, h: 28 }],
		})
		await createShape(page, 'crewCapability', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewCapability', 'starMaintenance'])
	})

	test('Shapes of the same kind stack in creation order', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 300, y: 300 })
		const first = (await readShapes(page))[0]?.id
		await createShape(page, 'crewBar', { x: 700, y: 500 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order[0]).toBe(first)
		expect(order).toHaveLength(2)
	})

	test('A created Post-it goes on top of the free stack', async ({ page }) => {
		await seed(page, {
			// The free text is the topmost free element: the Post-it still goes above it.
			shapes: [
				{ id: 'L', kind: 'legend', x: 100, y: 300, w: 300, h: 84 },
				freeText('X', 100, 100, { text: 'Plan' }),
			],
		})
		await importImages(page, [png200x100()])
		await createShape(page, 'postIt', { x: 800, y: 500 })
		await pressEscape(page)
		const kinds = await kindsInOrder(page)
		expect(kinds).toHaveLength(4)
		expect(kinds[3]).toBe('postIt')
		expect([...kinds.slice(0, 3)].sort()).toEqual(['image', 'legend', 'text'])
	})

	test('A Crew created later goes below every free element', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 100), freeText('X', 400, 100, { text: 'Plan' })],
		})
		await createShape(page, 'crewBar', { x: 800, y: 500 })
		expect(await kindsInOrder(page)).toEqual(['crewBar', 'postIt', 'text'])
	})
})

test.describe('Membership of a created shape', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
	})

	test('A Crew bar created inside a Base becomes its member', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		const made = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		expect(made?.parent).toBe('A')
	})

	test('A Crew bar created outside every Base has no parent', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 900, y: 600 })
		const made = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		expect(made?.parent ?? null).toBeNull()
	})

	test('A Turf created inside a Base is not a member', async ({ page }) => {
		// The Turf is drawn on a Forum of the Base, which is below it in the paint order: it
		// belongs to the Forum and not to the Base (nested-containment, design D8).
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				{ id: 'F', kind: 'forumMarket', parent: 'A', x: 150, y: 200, w: 143, h: 226 },
			],
		})
		await createShape(page, 'turfTeamOfTeams', { x: 220, y: 300 })
		const made = (await readShapes(page)).find((s) => s.kind === 'turfTeamOfTeams')
		expect(made?.parent).toBe('F')
	})

	test('A Turf created inside a Base with nothing drawn below it is contained by it', async ({
		page,
	}) => {
		await createShape(page, 'turfTeamOfTeams', { x: 308, y: 300 })
		const made = (await readShapes(page)).find((s) => s.kind === 'turfTeamOfTeams')
		expect(made?.parent).toBe('A')
	})

	test('The new member follows its Base', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		const before = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		// The top of the outline: the new bar is wider than the Base and covers its left side.
		await dragShapeBy(page, 'A', { x: 60, y: 30 }, { x: 308, y: 100 })
		const after = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(60, 0)
		expect((after?.y ?? 0) - (before?.y ?? 0)).toBeCloseTo(30, 0)
	})
})

test.describe('Created shapes have the default size of their kind', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
	})

	for (const [name, kind, w, h] of [
		// The Base tile creates a Strongly Aligned Base, and the Turf tile a Team of Teams Turf.
		['A Base', 'baseStronglyAligned', 416, 400],
		['A Crew bar', 'crewBar', 452, 44],
		['A Team of Teams Turf', 'turfTeamOfTeams', 393, 112],
		['A post-it', 'postIt', 200, 200],
	] as const) {
		test(`${name} is created at its default size`, async ({ page }) => {
			await createShape(page, kind, { x: 500, y: 400 })
			expect((await readShapes(page))[0]).toMatchObject({ kind, w, h })
		})
	}

	test('A star is created at its default size', async ({ page }) => {
		for (const [i, kind] of [
			'starMaintenance',
			'starImprovement',
			'starExtension',
			'starDisruption',
		].entries()) {
			const id = await makeStar(page, kind, { x: 500 + i * 80, y: 400 })
			expect(await readShape(page, id), kind).toMatchObject({ kind, w: 28, h: 28 })
		}
	})

	test('A lifecycle badge is created at its default size', async ({ page }) => {
		const id = await make(page, 'lifecycleBadge', { x: 500, y: 400 })
		expect(await readShape(page, id)).toMatchObject({ kind: 'lifecycleBadge', w: 28, h: 28 })
	})

	test('A teaming option is created at its default size', async ({ page }) => {
		for (const [i, kind] of ['teamSteady', 'teamDynamic', 'teamMission', 'teamLiquid'].entries()) {
			const id = await makeTeam(page, kind, { x: 500 + i * 100, y: 400 })
			expect(await readShape(page, id), kind).toMatchObject({ kind, w: 56, h: 28 })
		}
	})

	test('Every Turf type has the same default size', async ({ page }) => {
		for (const kind of ['turfTeamOfTeams', 'turfHouse', 'turfProductArea', 'turfBusinessUnit']) {
			const id = await makeTurf(page, kind, { x: 500, y: 400 })
			expect(await readShape(page, id), kind).toMatchObject({ kind, w: 393, h: 112 })
		}
	})
})

test.describe('Deleting shapes', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, WORLD)
	})

	const ids = async (page: Page) => (await readShapes(page)).map((s) => s.id)

	test('Delete removes the selected shape', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['m1'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A', 'B', 'C', 'o1'])
		await expect(page.getByTestId('shape-m1')).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Backspace removes the selected shape', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Backspace')
		expect(await ids(page)).toEqual(['A', 'B', 'C', 'o1'])
		await expect(page.getByTestId('shape-m1')).toHaveCount(0)
	})

	test('Deleting a Base deletes its members', async ({ page }) => {
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['B', 'C'])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Deleting a Crew deletes the avatars it contains', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				bar('C', 'A', 150, 200, 300, 44),
				avatar('V1', 180, 190, { parent: 'C' }),
				avatar('V2', 220, 190, { parent: 'C' }),
			],
		})
		// The right end of the bar, away from both avatars.
		await click(page, { x: 420, y: 222 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A'])
		await expect(page.getByTestId('shape-C')).toHaveCount(0)
		await expect(page.getByTestId('shape-V1')).toHaveCount(0)
		await expect(page.getByTestId('shape-V2')).toHaveCount(0)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Deleting a Turf deletes its Crews and their avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 500, 450),
				{ ...turf('T', 130, 160, 400, 150), parent: 'A' },
				bar('C', 'T', 150, 200, 300, 44),
				avatar('V', 200, 190, { parent: 'C' }),
			],
		})
		// The top band of the Turf, above the bar and away from the outline of the Base.
		await click(page, { x: 160, y: 180 })
		expect(await selectedIds(page)).toEqual(['T'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A'])
		await expect(page.getByTestId('shape-T')).toHaveCount(0)
		await expect(page.getByTestId('shape-C')).toHaveCount(0)
		await expect(page.getByTestId('shape-V')).toHaveCount(0)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual([
			expect.objectContaining({ id: 'A' }),
			expect.objectContaining({ id: 'T', parent: 'A' }),
			expect.objectContaining({ id: 'C', parent: 'T' }),
			expect.objectContaining({ id: 'V', parent: 'C' }),
		])
	})

	test('Deleting a member leaves its Base', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Delete')
		const left = await ids(page)
		expect(left).toContain('A')
		expect(left).toContain('o1')
		expect(left).not.toContain('m1')
	})

	test('Deleting a selection is one step', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 200, y: 245 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['m1', 'o1'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A', 'B', 'C'])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Delete with nothing selected does nothing', async ({ page }) => {
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A', 'B', 'C', 'm1', 'o1'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('Delete during a drag does nothing', async ({ page }) => {
		await press(page, { x: 500, y: 200 })
		await moveTo(page, { x: 540, y: 200 })
		await page.keyboard.press('Delete')
		expect(await ids(page)).toHaveLength(5)
		await moveTo(page, { x: 580, y: 200 })
		await release(page)
		expect((await readShape(page, 'B')).x).toBeCloseTo(580, 0)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})
})

test.describe('Shape ids are issued by the document', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A created shape has a fresh id', async ({ page }) => {
		await seed(page, WORLD)
		await createShape(page, 'crewBar', { x: 900, y: 600 })
		const all = (await readShapes(page)).map((s) => s.id)
		expect(new Set(all).size).toBe(all.length)
		expect(all).toHaveLength(WORLD.shapes.length + 1)
	})

	test('A deleted id is not reused', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const first = (await readShapes(page))[0]?.id
		await page.keyboard.press('Delete')
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const second = (await readShapes(page))[0]?.id
		expect(second).toBeDefined()
		expect(second).not.toBe(first)
	})

	test('Redo gives back the same id', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const made = (await readShapes(page))[0]
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
		await redo(page)
		expect((await readShapes(page))[0]).toEqual(made)
	})

	test('A loaded id never collides', async ({ page }) => {
		await seed(page, { shapes: [base('base-1', 100, 100)] })
		await createShape(page, 'baseStronglyAligned', { x: 900, y: 600 })
		const all = (await readShapes(page)).map((s) => s.id)
		expect(all).toHaveLength(2)
		expect(all.filter((id) => id === 'base-1')).toHaveLength(1)
	})

	test('Ids are repeatable', async ({ page }) => {
		const start = { shapes: [base('A', 100, 100)] }
		await seed(page, start)
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		await createShape(page, 'turfTeamOfTeams', { x: 800, y: 500 })
		await click(page, { x: 308, y: 300 })
		await page.keyboard.press('Delete')
		await createShape(page, 'crewBar', { x: 900, y: 650 })
		const first = (await readShapes(page)).map((s) => s.id)
		const log = await eventLog(page)

		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await seed(page, start)
		await page.evaluate((events) => window.__e2e?.replay(events), log)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(first)
	})
})

// -------------------------------------------------- the membership of a marker (base-marker)

/** The bottom right handle of `id`, in document units. */
async function bottomRight(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x + s.w, y: s.y + s.h }
}

/** Selects a shape by a press on its drawn outline, away from the handles. */
async function selectShape(page: Page, id: string): Promise<void> {
	await click(page, outlineOf(await readShape(page, id)))
	expect(await selectedIds(page)).toEqual([id])
}

test.describe('The membership of a marker', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A Base shrunk into a marker takes the container under it as parent', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 400, 400), base('A', 150, 150, 200, 200)],
		})
		await selectShape(page, 'A')
		await drag(page, await bottomRight(page, 'A'), { x: 190, y: 190 })
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64, parent: 'T' })
		// The marker follows the Turf.
		const before = await readShape(page, 'A')
		await dragShapeBy(page, 'T', { x: 30, y: 20 }, { x: 480, y: 130 })
		const after = await readShape(page, 'A')
		expect(after.x).toBeCloseTo(before.x + 30, 6)
		expect(after.y).toBeCloseTo(before.y + 20, 6)
	})

	test('A marker dropped on a Base follows it', async ({ page }) => {
		await seed(page, { shapes: [base('B', 300, 200, 200, 200), base('M', 100, 100, 64, 64)] })
		await selectShape(page, 'M')
		await dragShapeBy(page, 'M', { x: 268, y: 168 }, outlineOf(await readShape(page, 'M')))
		expect(await readShape(page, 'M')).toMatchObject({ parent: 'B' })
		const before = await readShape(page, 'M')
		// The centre of the Base is under the marker: the press is left of it, on the Base alone.
		await dragShapeBy(page, 'B', { x: 20, y: 10 }, { x: 350, y: 300 })
		const after = await readShape(page, 'M')
		expect(after.x).toBeCloseTo(before.x + 20, 6)
		expect(after.y).toBeCloseTo(before.y + 10, 6)
	})

	test('A marker dropped on a Turf follows it', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 300, 300), base('M', 100, 100, 64, 64)] })
		await selectShape(page, 'M')
		await dragShapeBy(page, 'M', { x: 318, y: 218 }, outlineOf(await readShape(page, 'M')))
		expect(await readShape(page, 'M')).toMatchObject({ parent: 'T' })
		const before = await readShape(page, 'M')
		await dragShapeBy(page, 'T', { x: 20, y: 10 }, { x: 560, y: 430 })
		const after = await readShape(page, 'M')
		expect(after.x).toBeCloseTo(before.x + 20, 6)
		expect(after.y).toBeCloseTo(before.y + 10, 6)
	})

	test('A marker dropped on a Crew follows it', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewGovernance', x: 300, y: 200, w: 300, h: 100 },
				base('M', 100, 100, 64, 64),
			],
		})
		await selectShape(page, 'M')
		await dragShapeBy(page, 'M', { x: 318, y: 118 }, outlineOf(await readShape(page, 'M')))
		expect(await readShape(page, 'M')).toMatchObject({ parent: 'C' })
		const before = await readShape(page, 'M')
		await dragShapeBy(page, 'C', { x: 20, y: 10 }, { x: 560, y: 220 })
		const after = await readShape(page, 'M')
		expect(after.x).toBeCloseTo(before.x + 20, 6)
		expect(after.y).toBeCloseTo(before.y + 10, 6)
	})

	test('A marker dropped on a Forum follows it', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'F', kind: 'forumMarket', x: 300, y: 200, w: 143, h: 226 },
				base('M', 100, 100, 64, 64),
			],
		})
		await selectShape(page, 'M')
		// The centre of the marker lands on the card.
		await dragShapeBy(page, 'M', { x: 239, y: 181 }, outlineOf(await readShape(page, 'M')))
		expect(await readShape(page, 'M')).toMatchObject({ parent: 'F' })
		const before = await readShape(page, 'M')
		await dragShapeBy(page, 'F', { x: 20, y: 10 }, { x: 370, y: 360 })
		const after = await readShape(page, 'M')
		expect(after.x).toBeCloseTo(before.x + 20, 6)
		expect(after.y).toBeCloseTo(before.y + 10, 6)
	})

	test('A shape created on a marker belongs to the container below', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), { ...base('M', 250, 250, 64, 64), parent: 'A' }],
		})
		await armTool(page, 'crewBar')
		await click(page, { x: 282, y: 282 })
		const made = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		expect(made?.parent).toBe('A')
	})

	test('A Base grown back contains again', async ({ page }) => {
		// The outer shape is a Base, below the marker in the paint order: a grown Base takes the
		// place of its layer and is the topmost container there again (spec `base-marker`, design
		// D3; a Turf is drawn in front of a Base, so it would be the container of a shape drawn on
		// both — see the note of the decision record).
		await seed(page, {
			shapes: [base('O', 100, 100, 500, 500), base('M', 200, 200, 64, 64)],
		})
		await selectShape(page, 'M')
		await drag(page, await bottomRight(page, 'M'), { x: 296, y: 296 })
		expect(await readShape(page, 'M')).toMatchObject({ w: 96, h: 96, parent: 'O' })
		await armTool(page, 'crewBar')
		await click(page, { x: 248, y: 248 })
		const made = (await readShapes(page)).find((s) => s.kind === 'crewBar')
		expect(made?.parent).toBe('M')
	})
})

test.describe('Shapes are created, contained and deleted on the current page', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A shape created on a page is on that page', async ({ page }) => {
		await seed(page, paged([], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		expect(await kindsInOrder(page)).toEqual(['baseStronglyAligned'])
		expect(await pageShapes(page, 'page-0')).toEqual([])
	})

	test('A shape created over a Base of another page has no parent', async ({ page }) => {
		await seed(page, paged([base('A', 100, 100)], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'crewBar', { x: 200, y: 200 })
		expect((await readShapes(page))[0]?.parent ?? null).toBeNull()
	})

	test('Deleting a Base deletes the members of its page only', async ({ page }) => {
		await seed(
			page,
			paged(
				[base('A', 100, 100), bar('m', 'A', 150, 180, 100, 40)],
				[{ id: 'p2', name: 'Page 2', shapes: [bar('n', undefined, 150, 180, 100, 40)] }],
			),
		)
		await click(page, { x: 110, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		expect((await pageShapes(page, 'p2')).map((s) => s.id)).toEqual(['n'])
	})

	test('A new shape is on top of its page', async ({ page }) => {
		await seed(
			page,
			paged(
				[postIt('top', 900, 900)],
				[
					{
						id: 'p2',
						name: 'Page 2',
						shapes: [bar('b1', undefined, 0, 0, 300, 44), postIt('b2', 0, 200)],
					},
				],
			),
		)
		await switchPage(page, 'p2')
		await createShape(page, 'postIt', { x: 900, y: 600 })
		await page.keyboard.press('Escape')
		const shapes = await readShapes(page)
		expect(shapes).toHaveLength(3)
		expect(shapes[2]?.kind).toBe('postIt')
		expect(shapes[2]?.id).not.toBe('top')
	})
})

test.describe('Shape ids are unique across the pages', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A shape created on another page has a fresh id', async ({ page }) => {
		await seed(
			page,
			paged(
				[{ id: 'base-3', kind: 'baseStronglyAligned', x: 0, y: 0, w: 416, h: 400 }],
				[{ id: 'p2', name: 'Page 2', shapes: [] }],
				{ nextId: 3 },
			),
		)
		await switchPage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		expect((await readShapes(page))[0]?.id).not.toBe('base-3')
	})

	test('A loaded id on another page never collides', async ({ page }) => {
		const file = buildTtufxV2(
			[
				{ id: 'p1', name: 'Page 1', shapes: [] },
				{ id: 'p2', name: 'Page 2', shapes: [base('crewBar-1', 0, 0, 416, 400)] },
			],
			{ nextId: 1 },
		)
		const opened = await openFile(page, file)
		expect(await currentPage(opened)).toBe('p1')
		await createShape(opened, 'crewBar', { x: 400, y: 300 })
		expect((await readShapes(opened))[0]?.id).not.toBe('crewBar-1')
	})

	test('A deleted page frees no id', async ({ page }) => {
		await seed(page, paged([], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		const first = (await readShapes(page))[0]?.id
		await deletePage(page, 'p2')
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 300 })
		expect((await readShapes(page))[0]?.id).not.toBe(first)
	})
})

test.describe('Deleting an element deletes the connectors attached to it', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	const ids = async (page: Page) => (await readShapes(page)).map((s) => s.id)

	/** Rectangles A, B and C in a row, joined by k1 from A to B and k2 from B to C. */
	const threeJoined = async (page: Page) =>
		seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 100),
				rect('C', 700, 100),
				connector('k1', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
				connector('k2', { shape: 'B', anchor: 'right' }, { shape: 'C', anchor: 'left' }),
			],
			settings: { nonOverlap: false, guides: false },
		} as Parameters<typeof seed>[1])

	/** Rectangles A at (100, 100) and B at (400, 300) joined from the right of A to the left of B. */
	const twoJoined = async (page: Page) =>
		seed(page, {
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
			settings: { nonOverlap: false, guides: false },
		} as Parameters<typeof seed>[1])

	test('Deleting an element deletes its connectors in one step', async ({ page }) => {
		await threeJoined(page)
		await click(page, { x: 480, y: 180 })
		expect(await selectedIds(page)).toEqual(['B'])
		const history = await readHistory(page)
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A', 'C'])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
	})

	test('Undo gives back the element and its connectors', async ({ page }) => {
		await threeJoined(page)
		const before = await readShapes(page)
		await click(page, { x: 480, y: 180 })
		await page.keyboard.press('Delete')
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		await redo(page)
		expect(await ids(page)).toEqual(['A', 'C'])
	})

	test('Deleting a container deletes the connectors of its members', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 600, 400),
				bar('C1', 'B', 200, 250, 100, 44),
				bar('C2', 'B', 450, 250, 100, 44),
				postIt('P', 900, 200),
				connector('k1', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' }),
				connector('k2', { shape: 'C2', anchor: 'right' }, { shape: 'P', anchor: 'left' }),
			],
		})
		await click(page, { x: 400, y: 450 })
		expect(await selectedIds(page)).toEqual(['B'])
		const history = await readHistory(page)
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['P'])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
	})

	test('A connector is deleted alone', async ({ page }) => {
		await twoJoined(page)
		const rects = await Promise.all(['A', 'B'].map((id) => readShape(page, id)))
		await click(page, { x: 330, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.keyboard.press('Backspace')
		expect(await ids(page)).toEqual(['A', 'B'])
		expect(await Promise.all(['A', 'B'].map((id) => readShape(page, id)))).toEqual(rects)
		await undo(page)
		const k = (await readShape(page, 'k')) as {
			connector?: { from: { shape?: string }; to: { shape?: string } }
		}
		expect([k.connector?.from.shape, k.connector?.to.shape]).toEqual(['A', 'B'])
	})

	test('A connector deleted with both its elements is deleted once', async ({ page }) => {
		await twoJoined(page)
		await drag(page, { x: 570, y: 410 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
		const history = await readHistory(page)
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await undo(page)
		expect(await ids(page)).toEqual(['A', 'B', 'k'])
		const k = (await readShape(page, 'k')) as {
			connector?: { from: { shape?: string }; to: { shape?: string } }
		}
		expect([k.connector?.from.shape, k.connector?.to.shape]).toEqual(['A', 'B'])
	})

	test('A free end over a deleted element keeps its connector', async ({ page }) => {
		await seed(page, {
			shapes: [
				rect('A', 100, 100),
				postIt('P', 500, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { x: 600, y: 400 }),
			],
		})
		await click(page, { x: 650, y: 350 })
		expect(await selectedIds(page)).toEqual(['P'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A', 'k'])
		const k = (await readShape(page, 'k')) as {
			connector?: { from: { shape?: string }; to: { x: number; y: number; shape?: string } }
		}
		expect(k.connector?.from.shape).toBe('A')
		expect(k.connector?.to).toEqual({ x: 600, y: 400 })
	})
})
