import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Group, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	avatar,
	bar,
	base,
	click,
	connector,
	createShape,
	currentPage,
	cutShortcut,
	deletePage,
	drag,
	dragRect,
	drawLasso,
	drawnOrder,
	editingId,
	keyCanceled,
	modifier,
	moveTo,
	openEditor,
	paged,
	pageGroups,
	pasteText,
	postIt,
	press,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readRoute,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	seed,
	selectAllShortcut,
	selectedIds,
	switchPage,
	toScreen,
	turf,
	undo,
	watchClipboard,
	wheel,
} from './helpers'

/** A group of the fixture; a nested group names its parent. */
function group(id: string, parent?: string): Group {
	return parent === undefined ? { id } : { id, parent }
}

/** The same shape, in a group. */
function inGroup(shape: Shape, id: string): Shape {
	return { ...shape, group: id }
}

/**
 * `a` and `b` are the inner group `i` of the outer group `o`, `t` is the other child of `o` and
 * `f` is a free bar. Centers: a (360, 220), b (360, 320), t (450, 470), f (760, 220).
 */
const NESTED: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'i'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'i'),
		inGroup(turf('t', 300, 420, 300, 100), 'o'),
		bar('f', undefined, 700, 200, 120, 40),
	],
	groups: [group('o'), group('i', 'o')],
}

const A = { x: 360, y: 220 }
const B = { x: 360, y: 320 }
const F = { x: 760, y: 220 }

/** A press of a shape with a keyboard modifier, kept in document coordinates. */
async function dragShapeBy(
	page: Page,
	delta: { x: number; y: number },
	grab: { x: number; y: number },
): Promise<void> {
	const a = await toScreen(page, grab)
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	const b = await toScreen(page, { x: grab.x + delta.x, y: grab.y + delta.y })
	await page.mouse.move(b.x, b.y, { steps: 10 })
	await page.mouse.up()
}

/** A click, at least a double-click interval after the previous one, so that it never doubles. */
async function clickAlone(page: Page, at: { x: number; y: number }): Promise<void> {
	await page.waitForTimeout(500)
	await click(page, at)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, NESTED)
})

test.describe('A group is the unit of the selection', () => {
	test('A click on a shape of a group selects the whole group', async ({ page }) => {
		await click(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
	})

	test('A click on a shape outside every group selects the shape alone', async ({ page }) => {
		await click(page, F)
		expect(await selectedIds(page)).toEqual(['f'])
	})

	test('A click inside an already selected group goes down one level', async ({ page }) => {
		await click(page, A)
		await clickAlone(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
	})

	test('A click at the last level selects the shape alone', async ({ page }) => {
		await click(page, A)
		await clickAlone(page, A)
		await clickAlone(page, A)
		expect(await selectedIds(page)).toEqual(['a'])
	})

	test('A click on a shape of an inner group selects the outermost group first', async ({
		page,
	}) => {
		await click(page, B)
		await clickAlone(page, B)
		await clickAlone(page, B)
		expect(await selectedIds(page)).toEqual(['b'])
		await clickAlone(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
	})

	test('A Shift-click adds the whole group at the end of the selection', async ({ page }) => {
		await click(page, F)
		await click(page, A, { shift: true })
		expect(await selectedIds(page)).toEqual(['f', 'a', 'b', 't'])
	})

	test('A Shift-click removes the whole group from the selection', async ({ page }) => {
		await click(page, F)
		await click(page, A, { shift: true })
		await click(page, B, { shift: true })
		expect(await selectedIds(page)).toEqual(['f'])
	})

	test('A rectangle that reaches a shape selects its whole group', async ({ page }) => {
		await dragRect(page, { x: 280, y: 150 }, { x: 340, y: 260 })
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
	})

	test('A region selection of a group is live', async ({ page }) => {
		await press(page, { x: 280, y: 150 })
		await moveTo(page, { x: 340, y: 260 })
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
		await release(page)
	})

	test('A group leaves the selection when the rectangle retreats', async ({ page }) => {
		await press(page, { x: 280, y: 150 })
		await moveTo(page, { x: 340, y: 260 })
		await moveTo(page, { x: 200, y: 150 })
		expect(await selectedIds(page)).toEqual([])
		await release(page)
	})

	test('A lasso that reaches a shape selects its whole group', async ({ page }) => {
		await drawLasso(page, [
			{ x: 280, y: 180 },
			{ x: 280, y: 270 },
			{ x: 440, y: 270 },
			{ x: 440, y: 180 },
		])
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
	})

	test('A click on empty canvas clears a selected group', async ({ page }) => {
		await click(page, A)
		await click(page, { x: 900, y: 600 })
		expect(await selectedIds(page)).toEqual([])
	})
})

/**
 * Two separate groups `g1` (`a`, `b`) and `g2` (`c`, `d`), far apart. Centers: a (360, 220),
 * b (360, 320), c (760, 220), d (760, 320).
 */
const TWO_GROUPS: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'g1'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'g1'),
		inGroup(bar('c', undefined, 700, 200, 120, 40), 'g2'),
		inGroup(bar('d', undefined, 700, 300, 120, 40), 'g2'),
	],
	groups: [group('g1'), group('g2')],
}

/** The box of the union of the screen boxes of `ids`, in client pixels. */
async function unionOf(page: Page, ids: string[]) {
	const boxes = await Promise.all(
		ids.map(async (id) => {
			const s = await readShape(page, id)
			const at = await toScreen(page, { x: s.x, y: s.y })
			const zoom = (await readCamera(page)).zoom
			return { x: at.x, y: at.y, w: s.w * zoom, h: s.h * zoom }
		}),
	)
	const left = Math.min(...boxes.map((b) => b.x))
	const top = Math.min(...boxes.map((b) => b.y))
	const right = Math.max(...boxes.map((b) => b.x + b.w))
	const bottom = Math.max(...boxes.map((b) => b.y + b.h))
	return { x: left, y: top, w: right - left, h: bottom - top }
}

test.describe('A selected group is drawn with one dashed outline', () => {
	test('A selected group draws one dashed outline around its box', async ({ page }) => {
		await click(page, A)
		const outline = page.getByTestId('group-outline-o')
		await expect(outline).toHaveCount(1)
		const box = await outline.boundingBox()
		const union = await unionOf(page, ['a', 'b', 't'])
		expect(Math.abs((box?.x ?? 0) - union.x)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.y ?? 0) - union.y)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.width ?? 0) - union.w)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.height ?? 0) - union.h)).toBeLessThanOrEqual(1)
		await expect(outline).toHaveAttribute('stroke-dasharray', '6 4')
		await expect(outline).toHaveAttribute('fill', 'none')
	})

	test('Each selected outermost group draws its own dashed outline', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await expect(page.getByTestId('group-outline-g1')).toHaveCount(1)
		await expect(page.getByTestId('group-outline-g2')).toHaveCount(1)
		await expect(page.locator('[data-testid^="group-outline-"]')).toHaveCount(2)
	})

	test('A selected inner group draws its own dashed outline', async ({ page }) => {
		await click(page, A)
		await clickAlone(page, A)
		await expect(page.getByTestId('group-outline-i')).toHaveCount(1)
		await expect(page.getByTestId('group-outline-o')).toHaveCount(0)
		// The Turf of the outer group is not selected: no per-shape outline either.
		await expect(page.getByTestId('selection-t')).toHaveCount(0)
	})

	test('A dashed outline keeps its width at every zoom', async ({ page }) => {
		await click(page, A)
		const before = await page.getByTestId('group-outline-o').boundingBox()
		await wheel(page, A, { y: -100 }, { ctrl: true })
		await expect(page.getByTestId('group-outline-o')).toHaveCount(1)
		const outline = page.getByTestId('group-outline-o')
		await expect(outline).toHaveAttribute('stroke-width', '1')
		const after = await outline.boundingBox()
		const zoom = (await readCamera(page)).zoom
		expect(zoom).toBeGreaterThan(1)
		expect((after?.width ?? 0) / (before?.width ?? 1)).toBeCloseTo(zoom, 1)
	})

	test('A selected group offers no resize handles', async ({ page }) => {
		await click(page, A)
		expect(await page.getByTestId('handle-t').count()).toBe(0)
		const before = await readShape(page, 'a')
		await dragShapeBy(page, { x: 60, y: 30 }, { x: 310, y: 202 })
		const after = await readShape(page, 'a')
		expect(after.x - before.x).toBeCloseTo(60, 0)
		expect(after.y - before.y).toBeCloseTo(30, 0)
		expect(after.w).toBe(before.w)
		expect(after.h).toBe(before.h)
	})

	test('Enter with a group selected opens nothing', async ({ page }) => {
		await seed(page, {
			shapes: [
				inGroup(postIt('p', 300, 200, 200, 200), 'g'),
				inGroup(postIt('q', 600, 200, 200, 200), 'g'),
			],
			groups: [group('g')],
		})
		await click(page, { x: 400, y: 300 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
	})

	test('A double click inside a group opens the text of the shape under the pointer', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				inGroup(postIt('p', 300, 200, 200, 200), 'g'),
				inGroup(postIt('q', 600, 200, 200, 200), 'g'),
			],
			groups: [group('g')],
		})
		await click(page, { x: 400, y: 300 })
		const at = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('p')
		expect(await selectedIds(page)).toEqual(['p'])
	})

	test('The toolbar of a single shape is hidden for a group', async ({ page }) => {
		await seed(page, {
			shapes: [
				inGroup(avatar('v', 300, 200), 'g'),
				inGroup(bar('a', undefined, 400, 200, 120, 40), 'g'),
			],
			groups: [group('g')],
		})
		await click(page, { x: 460, y: 220 })
		await expect(page.getByTestId('avatar-toolbar')).toHaveCount(0)
	})
})

/**
 * The group `g` holds the two bars `a` and `b` only: removing one leaves a group of one child.
 * Centers: a (360, 220), b (360, 320).
 */
const GROUP_OF_TWO: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'g'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'g'),
	],
	groups: [group('g')],
}

/** Selects `a` alone: the group first, then its bar by a second click. */
async function selectAAlone(page: Page): Promise<void> {
	await click(page, A)
	await page.waitForTimeout(500)
	await click(page, A)
	expect(await selectedIds(page)).toEqual(['a'])
}

const groupsOf = async (page: Page) => (await readDocument(page)).groups ?? []
const groupOf = async (page: Page, id: string) => (await readShape(page, id)).group

test.describe('A group keeps at least two children', () => {
	test('Deleting a shape of a group dissolves a group left with one child', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await selectAAlone(page)
		await page.keyboard.press('Delete')
		expect(await groupsOf(page)).toHaveLength(0)
		expect(await groupOf(page, 'b')).toBeUndefined()
	})

	test('Undo of a deletion gives the dissolved group back', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await selectAAlone(page)
		await page.keyboard.press('Delete')
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		expect(await groupOf(page, 'a')).toBe('g')
		expect(await groupOf(page, 'b')).toBe('g')
		await redo(page)
		expect(await groupsOf(page)).toHaveLength(0)
		expect(await readShape(page, 'a').catch(() => null)).toBeNull()
	})

	test('Cutting a shape of a group dissolves a group left with one child', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await selectAAlone(page)
		await cutShortcut(page)
		expect(await groupsOf(page)).toHaveLength(0)
		expect(await groupOf(page, 'b')).toBeUndefined()
	})

	test('Deleting every shape of a group removes its groups', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		await page.keyboard.press('Delete')
		expect(await groupsOf(page)).toHaveLength(0)
		expect(await readDocument(page)).toMatchObject({ shapes: [] })
	})

	test('A pasted fragment does not create a group of one child', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		const text = JSON.stringify({
			ttufx: 'clipboard',
			version: 1,
			shapes: [
				{
					id: 'c0',
					kind: 'crewBar',
					x: 700,
					y: 500,
					w: 120,
					h: 40,
					group: 'gone',
				},
			],
		})
		await pasteText(page, text)
		const doc = await readDocument(page)
		expect(doc.groups?.map((g) => g.id) ?? []).toEqual(['g'])
		const pasted = doc.shapes.filter((s) => s.id !== 'a' && s.id !== 'b')
		expect(pasted).toHaveLength(1)
		expect(pasted[0]?.group).toBeUndefined()
	})
})

/** The group `g` holds the two bars `a` and `b` and the Turf `t`. */
const MOVING_GROUP: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'g'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'g'),
		inGroup(turf('t', 300, 400, 300, 80), 'g'),
	],
	groups: [group('g')],
}

/** The group `g` holds the Base `A` and the Turf `T`; `M` is a member of `A` outside the group. */
const BASE_IN_GROUP: Document = {
	shapes: [
		inGroup(base('A', 300, 200, 200, 200), 'g'),
		inGroup(turf('T', 300, 450, 200, 60), 'g'),
		bar('M', 'A', 350, 280, 100, 40),
	],
	groups: [group('g')],
}

/** The group `g` holds the Base `A` and its member `M`, whose center is inside `A`. */
const MEMBER_IN_GROUP: Document = {
	shapes: [
		inGroup(base('A', 300, 200, 200, 200), 'g'),
		inGroup(bar('M', 'A', 350, 280, 100, 40), 'g'),
	],
	groups: [group('g')],
}

const near = (a: number, b: number, tolerance = 1) => Math.abs(a - b) <= tolerance

test.describe('Moving a group moves all of its shapes', () => {
	test('Dragging a group moves every shape of the group', async ({ page }) => {
		await seed(page, MOVING_GROUP)
		await dragShapeBy(page, { x: 100, y: 40 }, A)
		expect(await readShape(page, 'a')).toMatchObject({ x: 400, y: 240 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 400, y: 340 })
		expect(await readShape(page, 't')).toMatchObject({ x: 400, y: 440 })
	})

	test('A Base in a group carries its members with it', async ({ page }) => {
		await seed(page, BASE_IN_GROUP)
		await dragShapeBy(page, { x: 60, y: 0 }, { x: 400, y: 220 })
		const a = await readShape(page, 'A')
		const m = await readShape(page, 'M')
		const t = await readShape(page, 'T')
		expect(near(a.x, 360)).toBe(true)
		expect(near(t.x, 360)).toBe(true)
		expect(near(m.x, 410)).toBe(true)
		expect(near(m.y, 280)).toBe(true)
	})

	test('A member of a Base in a group is not moved twice', async ({ page }) => {
		await seed(page, MEMBER_IN_GROUP)
		await dragShapeBy(page, { x: 0, y: 50 }, { x: 400, y: 220 })
		const a = await readShape(page, 'A')
		const m = await readShape(page, 'M')
		expect(near(a.y, 250)).toBe(true)
		expect(near(m.y, 330)).toBe(true)
	})

	test('Escape puts every shape of the group back', async ({ page }) => {
		await seed(page, MOVING_GROUP)
		await press(page, A)
		await moveTo(page, { x: A.x + 100, y: A.y + 40 })
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 300, y: 300 })
		expect(await readShape(page, 't')).toMatchObject({ x: 300, y: 400 })
	})

	test('Dragging a group is one undo step', async ({ page }) => {
		await seed(page, MOVING_GROUP)
		await dragShapeBy(page, { x: 100, y: 40 }, A)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 300, y: 300 })
		expect(await readShape(page, 't')).toMatchObject({ x: 300, y: 400 })
	})

	test('Selecting a group does not move it', async ({ page }) => {
		await seed(page, MOVING_GROUP)
		await click(page, A)
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 300, y: 300 })
		expect(await readShape(page, 't')).toMatchObject({ x: 300, y: 400 })
		expect((await readHistory(page)).undo).toBe(0)
	})
})

/** The group shortcut and the ungroup shortcut, as the user presses them. */
async function groupKey(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+g`)
}
async function ungroupKey(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Shift+g`)
}

/** Two free bars `a` and `b`, far from any group. */
const TWO_FREE: Document = {
	shapes: [bar('a', undefined, 300, 200, 120, 40), bar('b', undefined, 300, 300, 120, 40)],
}

/** The group `g` holds the Base `A` with its member `M`, and the Turf `T`. */
const _GROUP_WITH_MEMBER: Document = {
	shapes: [
		inGroup(base('A', 300, 200, 200, 200), 'g'),
		inGroup(turf('T', 300, 450, 200, 60), 'g'),
		bar('M', 'A', 350, 280, 100, 40),
	],
	groups: [group('g')],
}

test.describe('Grouping the selection', () => {
	test('Grouping does not ask the browser to find', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await watchClipboard(page)
		await groupKey(page)
		expect(await keyCanceled(page, 'g')).toBe(true)
	})

	test('Grouping two shapes makes one group', async ({ page }) => {
		await seed(page, TWO_FREE)
		await click(page, A)
		await click(page, { x: 360, y: 320 }, { shift: true })
		await groupKey(page)
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(1)
		expect((await readShape(page, 'a')).group).toBe(groups[0]?.id)
		expect((await readShape(page, 'b')).group).toBe(groups[0]?.id)
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
		expect(await readShape(page, 'b')).toMatchObject({ x: 300, y: 300 })
	})

	test('Grouping keeps the same shapes selected', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, A)
		await click(page, F, { shift: true })
		const before = await selectedIds(page)
		await groupKey(page)
		expect(await selectedIds(page)).toEqual(before)
	})

	test('Grouping a group and a shape nests the group', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, A)
		await click(page, F, { shift: true })
		await groupKey(page)
		const outer = (await groupsOf(page)).find(
			(g) => g.parent === undefined && g.id !== 'o' && g.id !== 'i',
		)
		expect(outer).toBeDefined()
		expect((await groupsOf(page)).find((g) => g.id === 'o')?.parent).toBe(outer?.id)
		// A click on a bar still selects the two bars, the Turf and the free bar.
		await page.waitForTimeout(500)
		await click(page, { x: 900, y: 600 })
		await click(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 'f', 't'])
	})

	test('A descended inner group is grouped with another unit', async ({ page }) => {
		await seed(page, {
			shapes: [
				inGroup(bar('a', undefined, 300, 200, 120, 40), 'i'),
				inGroup(bar('b', undefined, 300, 300, 120, 40), 'i'),
				inGroup(turf('t', 300, 400, 300, 60), 'o'),
				inGroup(turf('u', 300, 500, 300, 60), 'o'),
				bar('f', undefined, 700, 200, 120, 40),
			],
			groups: [group('o'), group('i', 'o')],
		})
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		await click(page, F, { shift: true })
		await groupKey(page)
		const groups = await groupsOf(page)
		const outer = groups.find((g) => g.parent === undefined && g.id !== 'o' && g.id !== 'i')
		expect(outer).toBeDefined()
		expect(groups.find((g) => g.id === 'i')?.parent).toBe(outer?.id)
		// The outer group keeps its Turf and survives with two children.
		expect(groups.some((g) => g.id === 'o')).toBe(true)
		expect((await readShape(page, 't')).group).toBe('o')
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 'f'])
	})

	test('A group may mix a Base, its member and a free shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 300, 200, 200, 200),
				bar('M', 'A', 350, 280, 100, 40),
				turf('T', 300, 450, 200, 60),
			],
		})
		await click(page, { x: 300, y: 300 })
		await click(page, { x: 400, y: 480 }, { shift: true })
		await groupKey(page)
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(1)
		expect((await readShape(page, 'A')).group).toBe(groups[0]?.id)
		expect((await readShape(page, 'T')).group).toBe(groups[0]?.id)
		expect((await readShape(page, 'M')).group).toBeUndefined()
		expect((await readShape(page, 'M')).parent).toBe('A')
	})

	test('The Group button of the palette creates the group', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await page.getByTestId('compose-group').click()
		expect(await groupsOf(page)).toHaveLength(3)
	})

	test('Grouping is one undo step', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await groupKey(page)
		await undo(page)
		expect(await groupsOf(page)).toHaveLength(2)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Redo gives the same group back', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await groupKey(page)
		const after = await groupsOf(page)
		await undo(page)
		await redo(page)
		expect(await groupsOf(page)).toEqual(after)
	})

	test('Grouping fewer than two units does nothing', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		await click(page, A)
		await groupKey(page)
		expect(await groupsOf(page)).toHaveLength(2)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Grouping does not change the paint order', async ({ page }) => {
		await seed(page, TWO_GROUPS)
		const before = await drawnOrder(page)
		await click(page, A)
		await click(page, { x: 760, y: 220 }, { shift: true })
		await groupKey(page)
		expect(await drawnOrder(page)).toEqual(before)
	})
})

test.describe('Ungrouping the selection', () => {
	test('Ungrouping frees the shapes', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, A)
		await ungroupKey(page)
		expect(await groupsOf(page)).toHaveLength(0)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
	})

	test('Ungrouping removes one outer level only', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, A)
		await ungroupKey(page)
		const groups = await groupsOf(page)
		expect(groups.map((g) => g.id)).toEqual(['i'])
		expect(groups[0]?.parent).toBeUndefined()
		expect((await readShape(page, 'a')).group).toBe('i')
		expect((await readShape(page, 't')).group).toBeUndefined()
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b', 't'])
	})

	test('Ungrouping a descended inner group frees its children', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		await ungroupKey(page)
		const groups = await groupsOf(page)
		expect(groups.map((g) => g.id)).toEqual(['o'])
		expect((await readShape(page, 'a')).group).toBe('o')
		expect((await readShape(page, 'b')).group).toBe('o')
		expect((await readShape(page, 't')).group).toBe('o')
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		expect(await readShape(page, 'a')).toMatchObject({ x: 300, y: 200 })
	})

	test('Ungrouping needs a whole selected group', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		expect(await selectedIds(page)).toEqual(['a'])
		await ungroupKey(page)
		expect(await groupsOf(page)).toHaveLength(1)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('The Ungroup button of the palette removes the group', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, A)
		await page.getByTestId('compose-ungroup').click()
		expect(await groupsOf(page)).toHaveLength(0)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
	})

	test('Ungrouping is one undo step', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, A)
		await ungroupKey(page)
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		expect((await readShape(page, 'a')).group).toBe('g')
		await redo(page)
		expect(await groupsOf(page)).toHaveLength(0)
	})

	test('Ungrouping with nothing to ungroup does nothing', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, F)
		await ungroupKey(page)
		expect(await groupsOf(page)).toHaveLength(2)
		expect((await readHistory(page)).undo).toBe(0)
	})
})

test.describe('A group belongs to one page', () => {
	const TWO_BARS = [bar('p', undefined, 100, 100, 300, 44), bar('q', undefined, 100, 300, 300, 44)]

	test('A group stays on its page', async ({ page }) => {
		await seed(
			page,
			paged(
				[bar('a', undefined, 100, 100, 300, 44)],
				[{ id: 'p2', name: 'Page 2', shapes: TWO_BARS }],
			),
		)
		await switchPage(page, 'p2')
		await selectAllShortcut(page)
		await groupKey(page)
		expect(await pageGroups(page, 'p2')).toHaveLength(1)
		await switchPage(page, 'page-0')
		expect((await readDocument(page)).groups ?? []).toEqual([])
		await click(page, { x: 250, y: 122 })
		expect(await selectedIds(page)).toEqual(['a'])
	})

	test('Group ids are unique across the pages', async ({ page }) => {
		await seed(page, paged(TWO_BARS, [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await selectAllShortcut(page)
		await groupKey(page)
		await switchPage(page, 'p2')
		await createShape(page, 'crewBar', { x: 400, y: 200 })
		await createShape(page, 'crewBar', { x: 400, y: 500 })
		await selectAllShortcut(page)
		await groupKey(page)
		const first = await pageGroups(page, 'page-0')
		const second = await pageGroups(page, 'p2')
		expect(first).toHaveLength(1)
		expect(second).toHaveLength(1)
		expect(second[0]?.id).not.toBe(first[0]?.id)
	})

	test('Deleting a page deletes its groups', async ({ page }) => {
		await seed(page, paged([], [{ id: 'p2', name: 'Page 2', shapes: TWO_BARS }]))
		await switchPage(page, 'p2')
		await selectAllShortcut(page)
		await groupKey(page)
		await deletePage(page, 'p2')
		const doc = await readDocument(page)
		expect(doc.groups ?? []).toEqual([])
		expect((doc.pages ?? []).flatMap((p) => p.groups ?? [])).toEqual([])
	})

	test('Undoing a grouping made on another page', async ({ page }) => {
		await seed(page, paged(TWO_BARS, [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await selectAllShortcut(page)
		await groupKey(page)
		await switchPage(page, 'p2')
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect((await readDocument(page)).groups ?? []).toEqual([])
		expect((await readShapes(page)).map((s) => s.group ?? null)).toEqual([null, null])
	})
})

test.describe('A free shape is grouped like any shape', () => {
	const oval = { id: 'O', kind: 'shapeOval', x: 300, y: 200, w: 160, h: 100 } as Shape
	const rect = { id: 'R', kind: 'shapeRect', x: 300, y: 400, w: 160, h: 100 } as Shape

	test('Two free shapes grouped move together', async ({ page }) => {
		await seed(page, { shapes: [oval, rect], settings: { nonOverlap: true, guides: false } })
		await click(page, { x: 380, y: 250 })
		await click(page, { x: 380, y: 450 }, { shift: true })
		expect([...(await selectedIds(page))].sort()).toEqual(['O', 'R'])
		await groupKey(page)
		await drag(page, { x: 380, y: 250 }, { x: 460, y: 250 })
		expect((await readShape(page, 'O')).x).toBe(380)
		expect((await readShape(page, 'R')).x).toBe(380)
		await undo(page)
		expect((await readShape(page, 'O')).x).toBe(300)
		expect((await readShape(page, 'R')).x).toBe(300)
	})

	test('A click on a grouped free shape selects its group', async ({ page }) => {
		await seed(page, {
			shapes: [
				inGroup({ id: 'D', kind: 'shapeDiamond', x: 300, y: 200, w: 140, h: 100 } as Shape, 'g'),
				inGroup(bar('C', undefined, 300, 400, 200, 40), 'g'),
			],
			groups: [group('g')],
		})
		await click(page, { x: 370, y: 250 })
		expect([...(await selectedIds(page))].sort()).toEqual(['C', 'D'])
	})

	test('A double click edits a free shape of a group', async ({ page }) => {
		await seed(page, {
			shapes: [
				inGroup({ id: 'T', kind: 'shapeTriangle', x: 300, y: 200, w: 120, h: 104 } as Shape, 'g'),
				inGroup(bar('C', undefined, 300, 400, 200, 40), 'g'),
			],
			groups: [group('g')],
		})
		await click(page, { x: 360, y: 280 })
		expect([...(await selectedIds(page))].sort()).toEqual(['C', 'T'])
		const at = await toScreen(page, { x: 360, y: 280 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('T')
		expect(await selectedIds(page)).toEqual(['T'])
		await page.keyboard.type('Risk')
		await pressEscape(page)
		expect((await readShape(page, 'T')).text).toContain('Risk')
	})
})

test.describe('A connector is grouped like any shape', () => {
	type Ends = {
		from: { x: number; y: number; shape?: string }
		to: { x: number; y: number; shape?: string }
	}
	const ends = async (page: Page, id: string) =>
		((await readShape(page, id)) as unknown as { connector: Ends }).connector

	const inGroup = (s: Shape, members: string[]): Shape =>
		members.includes(s.id) ? { ...s, group: 'g' } : s
	const joined = (members: string[]): Document =>
		({
			shapes: [
				rect('A', 100, 100),
				rect('B', 400, 300),
				connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			].map((s) => inGroup(s, members)),
			groups: [group('g')],
			settings: { nonOverlap: false, guides: false },
		}) as Document

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector grouped with its elements moves with them', async ({ page }) => {
		await seed(page, joined(['A', 'B', 'k']))
		const route = await readRoute(page, 'k')
		await drag(page, { x: 180, y: 150 }, { x: 260, y: 150 })
		expect((await readShape(page, 'A')).x).toBe(180)
		expect((await readShape(page, 'B')).x).toBe(480)
		expect(await readRoute(page, 'k')).toEqual(route.map((p) => ({ x: p.x + 80, y: p.y })))
		const e = await ends(page, 'k')
		expect([e.from.shape, e.to.shape]).toEqual(['A', 'B'])
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readShape(page, 'B')).x).toBe(400)
		expect(await readRoute(page, 'k')).toEqual(route)
	})

	test('A click on a grouped connector selects its group', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...bar('C', undefined, 100, 500, 200, 44), group: 'g' },
				{ ...connector('k', { x: 300, y: 300 }, { x: 500, y: 300 }), group: 'g' },
			],
			groups: [group('g')],
		})
		await click(page, { x: 400, y: 302 })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'k'])
	})

	test('An end attached outside the group stays on its element', async ({ page }) => {
		await seed(page, joined(['A', 'k']))
		await drag(page, { x: 180, y: 150 }, { x: 180, y: 250 })
		expect((await readShape(page, 'A')).y).toBe(200)
		expect((await readShape(page, 'B')).y).toBe(300)
		const e = await ends(page, 'k')
		expect(e.from).toMatchObject({ shape: 'A', x: 260, y: 250 })
		expect(e.to).toMatchObject({ shape: 'B', x: 400, y: 350 })
	})
})
