import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	avatar,
	bar,
	base,
	click,
	createShape,
	drag,
	openEditor,
	postIt,
	pressBehaviorSwitch,
	readHistory,
	readShape,
	readShapes,
	redo,
	seed,
	selectedIds,
	turf,
	undo,
} from './helpers'

/** The parent of a shape, or null when the document gives it none. */
async function parentOf(page: Page, id: string): Promise<string | null> {
	return (await readShape(page, id)).parent ?? null
}

/** The shapes of a kind, in paint order. */
async function ofKind(page: Page, kind: string) {
	return (await readShapes(page)).filter((s) => s.kind === kind)
}

test.describe('Membership of a created shape', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A Crew bar created inside a Base becomes its member', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		const made = (await ofKind(page, 'crewBar'))[0]
		expect(made?.parent).toBe('A')
	})

	test('A Crew bar created outside every Base has no parent', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'crewBar', { x: 900, y: 700 })
		const made = (await ofKind(page, 'crewBar'))[0]
		expect(made?.parent ?? null).toBeNull()
	})

	test('A Turf created inside a Base is not a member', async ({ page }) => {
		// The Turf is drawn on a Forum of the Base: the Forum is below it in the paint order, so
		// the Turf belongs to the Forum and not to the Base (nested-containment, design D8).
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				{ id: 'F', kind: 'forumMarket', parent: 'A', x: 150, y: 200, w: 143, h: 226 },
			],
		})
		await createShape(page, 'turfTeamOfTeams', { x: 220, y: 300 })
		const made = (await ofKind(page, 'turfTeamOfTeams'))[0]
		expect(made?.parent).toBe('F')
	})

	test('A Turf created inside a Base with nothing drawn below it is contained by it', async ({
		page,
	}) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'turfTeamOfTeams', { x: 308, y: 300 })
		const made = (await ofKind(page, 'turfTeamOfTeams'))[0]
		expect(made?.parent).toBe('A')
		const before = { x: made?.x, y: made?.y }
		await drag(page, { x: 308, y: 100 }, { x: 368, y: 130 })
		const after = await readShape(page, made?.id ?? '')
		expect((after.x ?? 0) - (before.x ?? 0)).toBeCloseTo(60, 0)
		expect((after.y ?? 0) - (before.y ?? 0)).toBeCloseTo(30, 0)
	})

	test('The new member follows its Base', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400)],
			settings: { nonOverlap: false },
		})
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		const made = (await ofKind(page, 'crewBar'))[0]
		await drag(page, { x: 308, y: 100 }, { x: 368, y: 130 })
		const after = await readShape(page, made?.id ?? '')
		expect((after.x ?? 0) - (made?.x ?? 0)).toBeCloseTo(60, 0)
		expect((after.y ?? 0) - (made?.y ?? 0)).toBeCloseTo(30, 0)
	})

	test('An avatar created on a Crew takes it for parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
			settings: { nonOverlap: false },
		})
		await createShape(page, 'avatar', { x: 300, y: 222 })
		const made = (await ofKind(page, 'avatar'))[0]
		expect(made?.parent).toBe('C')
		const before = { x: made?.x, y: made?.y }
		// A point of the bar away from the avatar.
		await drag(page, { x: 180, y: 222 }, { x: 180, y: 322 })
		const after = await readShape(page, made?.id ?? '')
		expect(after.x).toBe(before.x)
		expect((after.y ?? 0) - (before.y ?? 0)).toBeCloseTo(100, 0)
	})

	test('The topmost container under the center is the parent', async ({ page }) => {
		await seed(page, {
			shapes: [bar('B1', undefined, 200, 200, 452, 44), bar('B2', undefined, 300, 200, 452, 44)],
			settings: { nonOverlap: false },
		})
		await createShape(page, 'avatar', { x: 400, y: 222 })
		const made = (await ofKind(page, 'avatar'))[0]
		expect(made?.parent).toBe('B2')
		const before = { x: made?.x, y: made?.y }
		// Dragging the other bar does not move the avatar.
		await drag(page, { x: 250, y: 222 }, { x: 250, y: 122 })
		const after = await readShape(page, made?.id ?? '')
		expect(after.x).toBe(before.x)
		expect(after.y).toBe(before.y)
	})

	test('A Post-it created on a container has no parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400), bar('C', 'A', 150, 200, 300, 44)],
			settings: { nonOverlap: false },
		})
		await createShape(page, 'postIt', { x: 300, y: 222 })
		const made = (await ofKind(page, 'postIt'))[0]
		expect(made?.parent ?? null).toBeNull()
		const before = { x: made?.x, y: made?.y }
		await drag(page, { x: 180, y: 222 }, { x: 180, y: 322 })
		const after = await readShape(page, made?.id ?? '')
		expect(after.x).toBe(before.x)
		expect(after.y).toBe(before.y)
	})

	test('A Forum created on a Turf is not contained by the Turf', async ({ page }) => {
		// A Forum is drawn behind the Turf, so a Turf can never contain one.
		await seed(page, { shapes: [turf('T', 100, 100, 393, 200)], settings: { nonOverlap: false } })
		await createShape(page, 'forumMarket', { x: 300, y: 200 })
		const made = (await ofKind(page, 'forumMarket'))[0]
		expect(made?.parent ?? null).toBeNull()
	})

	test('A star created on a Crew takes it for parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), bar('C', 'A', 150, 200, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'starMaintenance', { x: 400, y: 222 })
		const made = (await ofKind(page, 'starMaintenance'))[0]
		expect(made?.parent).toBe('C')
		const before = made?.x ?? 0
		await drag(page, { x: 200, y: 222 }, { x: 260, y: 222 })
		expect((await ofKind(page, 'starMaintenance'))[0]?.x).toBe(before + 60)
	})

	test('A shape created over a star belongs to the container below', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				bar('C', 'A', 150, 200, 452, 44),
				{ id: 'S', kind: 'starMaintenance', parent: 'C', x: 386, y: 208, w: 28, h: 28 },
			],
			settings: { nonOverlap: true, guides: false },
		})
		await createShape(page, 'avatar', { x: 400, y: 222 })
		const made = (await ofKind(page, 'avatar'))[0]
		expect(made?.parent).toBe('C')
	})

	test('A Base created on another Base is contained by it', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await createShape(page, 'baseStronglyAligned', { x: 308, y: 250 })
		// The seeded Base is a Fully Integrated one and the created Base a Strongly Aligned one: the
		// two are Bases, and the created one is contained by the seeded one.
		const bases = (await readShapes(page)).filter((s) => s.kind.startsWith('base'))
		const [first, second] = bases
		expect(first?.id).toBe('A')
		expect(second?.parent).toBe('A')
		const before = { x: second?.x, y: second?.y }
		// Empty the selection first, so that the toolbar of the second Base is not under the press.
		await click(page, { x: 950, y: 650 })
		// The bottom of the outline of A, below the second Base.
		await drag(page, { x: 308, y: 500 }, { x: 368, y: 530 })
		const after = await readShape(page, second?.id ?? '')
		expect((after.x ?? 0) - (before.x ?? 0)).toBeCloseTo(60, 0)
		expect((after.y ?? 0) - (before.y ?? 0)).toBeCloseTo(30, 0)
	})
})

test.describe('The parent of a shape is recomputed when a move ends', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A shape dropped on another container changes its parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 500, 400),
				turf('T', 150, 150, 300, 100),
				bar('C', 'T', 200, 180, 200, 40),
			],
			settings: { nonOverlap: false },
		})
		await drag(page, { x: 300, y: 200 }, { x: 300, y: 380 })
		expect(await parentOf(page, 'C')).toBe('A')
	})

	test('A shape dropped outside every container has no parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 300, 300), bar('C', 'A', 150, 200, 200, 40)],
			settings: { nonOverlap: false },
		})
		await drag(page, { x: 250, y: 220 }, { x: 900, y: 700 })
		expect(await parentOf(page, 'C')).toBeNull()
	})

	test('A star dropped on a Crew bar changes its parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 400),
				bar('C', 'A', 150, 300, 200, 40),
				{ id: 'S', kind: 'starMaintenance', parent: 'A', x: 500, y: 150, w: 28, h: 28 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		expect(await parentOf(page, 'S')).toBe('A')
		await drag(page, { x: 514, y: 164 }, { x: 250, y: 320 })
		expect(await parentOf(page, 'S')).toBe('C')
		const before = await readShape(page, 'S')
		await drag(page, { x: 170, y: 320 }, { x: 230, y: 320 })
		expect((await readShape(page, 'S')).x).toBe(before.x + 60)
	})

	test('A star dragged off a Crew bar leaves it', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 100, 100, 300, 44),
				{ id: 'S', kind: 'starMaintenance', parent: 'C', x: 200, y: 108, w: 28, h: 28 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 214, y: 122 }, { x: 800, y: 500 })
		expect(await parentOf(page, 'S')).toBeNull()
		const moved = await readShape(page, 'S')
		await drag(page, { x: 120, y: 122 }, { x: 180, y: 122 })
		expect(await readShape(page, 'S')).toMatchObject({ x: moved.x, y: moved.y })
	})

	test('A Post-it dropped on a container keeps no parent', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 452, 44), postIt('P', 700, 700)],
			settings: { nonOverlap: false },
		})
		await drag(page, { x: 800, y: 800 }, { x: 300, y: 122 })
		expect(await parentOf(page, 'P')).toBeNull()
		const before = (await readShape(page, 'P')).x
		await drag(page, { x: 300, y: 122 }, { x: 300, y: 222 })
		expect((await readShape(page, 'P')).x).toBe(before)
	})

	test('Moving a container keeps the parent of its descendants', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 300, 300),
				base('B', 600, 100, 300, 300),
				bar('C', 'A', 150, 200, 200, 40),
				avatar('V', 200, 190, { parent: 'C', face: 'grinning-face' }),
			],
			settings: { nonOverlap: false },
		})
		await drag(page, { x: 160, y: 220 }, { x: 660, y: 220 })
		expect(await parentOf(page, 'C')).toBe('B')
		expect(await parentOf(page, 'V')).toBe('C')
	})

	test('A shape moved with its parent keeps its parent', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 300, 120), bar('C', 'T', 150, 120, 200, 40)],
			settings: { nonOverlap: false },
		})
		// Shift-click the bar after the Turf: both are selected.
		await click(page, { x: 390, y: 110 })
		await click(page, { x: 250, y: 140 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['T', 'C'])
		await drag(page, { x: 390, y: 110 }, { x: 390, y: 210 })
		expect(await parentOf(page, 'C')).toBe('T')
	})

	test('The new parent is undone with the move', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 300, 300),
				base('B', 600, 100, 300, 300),
				bar('C', 'A', 150, 200, 200, 40),
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 250, y: 220 }, { x: 750, y: 220 })
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'B', x: 650, y: 200 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'A', x: 150, y: 200 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'B', x: 650, y: 200 })
	})

	test('A Crew left in place takes the container below it', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 500),
				bar('X', 'A', 150, 150, 300, 200),
				bar('C', 'X', 300, 200, 100, 40),
			],
			settings: { nonOverlap: false, guides: false },
		})
		// The outer bar moves to the right and no longer covers the center of the inner one.
		await drag(page, { x: 200, y: 330 }, { x: 450, y: 330 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 400, y: 150 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 200, parent: 'A' })
	})

	test('A Crew left in place with nothing below it has no parent', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 300, 200), bar('C', 'X', 150, 150, 100, 40)],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 350, y: 250 }, { x: 850, y: 250 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 600, y: 100 })
		const kept = await readShape(page, 'C')
		expect(kept).toMatchObject({ x: 150, y: 150 })
		expect(kept.parent ?? null).toBeNull()
	})

	test('A Crew left in place keeps the moved Crew when it still covers it', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 300, 200), bar('C', 'X', 150, 150, 100, 40)],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 350, y: 250 }, { x: 360, y: 250 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 110, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 150, parent: 'X' })
	})

	test('An avatar of a Crew left in place keeps its parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('X', undefined, 100, 100, 300, 200),
				bar('C', 'X', 150, 150, 200, 100),
				avatar('V', 160, 160, { parent: 'C' }),
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 380, y: 280 }, { x: 880, y: 280 })
		expect(await readShape(page, 'X')).toMatchObject({ x: 600, y: 100 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 160, y: 160, parent: 'C' })
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
	})

	test('A Forum left in place takes the container below it', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 500),
				{ id: 'O', kind: 'forumMarket', parent: 'A', x: 150, y: 150, w: 300, h: 300 },
				{ id: 'I', kind: 'forumRegional', parent: 'O', x: 300, y: 250, w: 100, h: 100 },
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 200, y: 420 }, { x: 450, y: 420 })
		expect(await readShape(page, 'O')).toMatchObject({ x: 400, y: 150 })
		expect(await readShape(page, 'I')).toMatchObject({ x: 300, y: 250, parent: 'A' })
	})

	test('The detached parent is undone with the move', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 300, 200), bar('C', 'X', 150, 150, 100, 40)],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 350, y: 250 }, { x: 850, y: 250 })
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 150, parent: 'X' })
		await redo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 600, y: 100 })
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
	})
})
