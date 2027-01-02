import { expect, test } from '@playwright/test'
import { SYSTEM_STACK } from '../../apps/editor/src/app/text/fonts'
import type { Document, Group, Input, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	armTool,
	avatar,
	bar,
	base,
	buildTtufx,
	choosePostItColor,
	click,
	connector,
	copiedFragment,
	copiedText,
	copyShortcut,
	copyTextOf,
	currentPage,
	curveAB,
	cutShortcut,
	drag,
	drawnOrder,
	duplicateShortcut,
	editingId,
	editorText,
	elbowAB,
	eventLog,
	fileAlert,
	fontFamilyOf,
	fontSizeOf,
	freeText,
	keyCanceled,
	labelGaps,
	moveCaret,
	moveTo,
	openEditor,
	openEditorInFrench,
	openFile,
	outlineDistance,
	outlineOf,
	paged,
	pageShapes,
	part,
	pasteData,
	pasteShortcut,
	pasteText,
	png200x100,
	postIt,
	press,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	rect,
	redo,
	release,
	rotateTo,
	SPEC_PATH,
	SPEC_ROUTE,
	seed,
	selectedIds,
	setCamera,
	switchPage,
	textBoxOf,
	textColorOf,
	textPoint,
	toScreen,
	turf,
	turnedCenterOf,
	undo,
	WORLD,
	watchClipboard,
} from './helpers'
import { setDocumentColors } from './helpers/document-colors'

const SYSTEM_FIRST = SYSTEM_STACK
const A_OUTLINE = { x: 100, y: 200 }
const ON_F1 = { x: 750, y: 520 }
const ON_F2 = { x: 950, y: 520 }
const ON_T = { x: 500, y: 650 }
const ON_M1 = { x: 200, y: 200 }
const EMPTY = { x: 1100, y: 650 }

/** WORLD, two free Crew bars and a Turf: a Base with two members, two Bases, loose shapes. */
const DOC: Document = {
	...WORLD,
	shapes: [
		...WORLD.shapes,
		turf('T', 400, 600, 200, 100),
		bar('f1', undefined, 700, 500, 100, 40),
		bar('f2', undefined, 900, 500, 100, 40),
	],
}

const DOC_RULE_OFF: Document = { ...DOC, settings: { nonOverlap: false } }

/** The Base `A` holding the Turf `T`, which holds the Crew bar `C`, which holds the avatar `V`. */
const TREE: Document = {
	shapes: [
		base('A', 100, 100, 400, 400),
		{ ...turf('T', 150, 150, 240, 100), parent: 'A' },
		bar('C', 'T', 180, 170, 200, 40),
		avatar('V', 220, 170, { parent: 'C' }),
	],
}

/** A point of the Turf `T`, above the Crew bar it holds. */
const ON_TREE_TURF = { x: 360, y: 160 }
/** A point of the Crew bar `C`, away from the avatar it holds. */
const ON_TREE_BAR = { x: 350, y: 190 }

/** The Base `A` alone, holding the Turf `T2` that holds the bar `C2` which overhangs it. */
const OVERHANG: Document = {
	shapes: [
		base('A', 100, 100, 200, 200),
		{ ...turf('T2', 110, 110, 100, 50), parent: 'A' },
		bar('C2', 'T2', 20, 40, 150, 40),
	],
}

/** The same shape, in a group. */
function inGroup(shape: Shape, id: string): Shape {
	return { ...shape, group: id }
}

/** The group `g` holds the two bars `ga` and `gb`, with the Turf `gt`. */
const GROUPED: Document = {
	shapes: [
		inGroup(bar('ga', undefined, 300, 200, 120, 40), 'g'),
		inGroup(bar('gb', undefined, 300, 300, 120, 40), 'g'),
		inGroup(turf('gt', 300, 400, 300, 80), 'g'),
	],
	groups: [{ id: 'g' }],
}

/** The group `g` holds two bars only, so removing one leaves the group with one child. */
const GROUP_OF_TWO: Document = {
	shapes: [
		inGroup(bar('ga', undefined, 300, 200, 120, 40), 'g'),
		inGroup(bar('gb', undefined, 300, 300, 120, 40), 'g'),
	],
	groups: [{ id: 'g' }],
}

/** The Base `A` holds `m1`, which shares the group `g` with `f` outside the Base. */
const HALF_GROUP: Document = {
	shapes: [
		base('A', 100, 100),
		inGroup(bar('m1', 'A', 150, 180, 100, 40), 'g'),
		inGroup(bar('f', undefined, 700, 500, 100, 40), 'g'),
	],
	groups: [{ id: 'g' }],
}

/** The outer group `o` holds the inner group `i` (`ia`, `ib`) and the Turf `ot`. */
const NESTED: Document = {
	shapes: [
		inGroup(bar('ia', undefined, 300, 200, 120, 40), 'i'),
		inGroup(bar('ib', undefined, 300, 300, 120, 40), 'i'),
		inGroup(turf('ot', 300, 400, 300, 80), 'o'),
	],
	groups: [{ id: 'o' }, { id: 'i', parent: 'o' }],
}

const groupsOf = async (page: import('@playwright/test').Page): Promise<Group[]> =>
	(await readDocument(page)).groups ?? []
const groupOf = async (page: import('@playwright/test').Page, id: string) =>
	(await readShape(page, id)).group

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, DOC)
	await watchClipboard(page)
})

const count = async (page: import('@playwright/test').Page) => (await readShapes(page)).length

/** The ids of the document that were not in `before`, in paint order. */
async function addedSince(page: import('@playwright/test').Page, before: Shape[]) {
	const known = new Set(before.map((s) => s.id))
	return (await readShapes(page)).filter((s) => !known.has(s.id))
}

/** The document point under the pointer at the last paste, from what the page sent the core. */
async function lastPasteInDocument(page: import('@playwright/test').Page) {
	const log: Input[] = await eventLog(page)
	const paste = [...log].reverse().find((e) => e.type === 'paste')
	if (paste?.type !== 'paste') throw new Error('no paste was recorded')
	const cam = await readCamera(page)
	return { x: paste.x / cam.zoom + cam.x, y: paste.y / cam.zoom + cam.y }
}

function centerOfBox(shapes: Shape[]) {
	const x0 = Math.min(...shapes.map((s) => s.x))
	const y0 = Math.min(...shapes.map((s) => s.y))
	const x1 = Math.max(...shapes.map((s) => s.x + s.w))
	const y1 = Math.max(...shapes.map((s) => s.y + s.h))
	return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
}

/** Moves the pointer over the board without pressing, as the user does before a paste. */
async function hover(page: import('@playwright/test').Page, at: { x: number; y: number }) {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
}

test.describe('Duplicating the selection', () => {
	test('Duplicate makes an offset copy', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy, ...rest] = await addedSince(page, before)
		expect(rest).toEqual([])
		expect(copy).toMatchObject({ kind: 'crewBar', x: 724, y: 524, w: 100, h: 40 })
	})

	test('The copy replaces the selection', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		expect(await selectedIds(page)).toEqual((await addedSince(page, before)).map((s) => s.id))
	})

	test('Duplicating several shapes keeps their layout', async ({ page }) => {
		await click(page, ON_F1)
		await click(page, ON_F2, { shift: true })
		await click(page, ON_T, { shift: true })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies.map((s) => [s.kind, s.x, s.y]).sort()).toEqual([
			['crewBar', 724, 524],
			['crewBar', 924, 524],
			['turf', 424, 624],
		])
		expect((await selectedIds(page)).sort()).toEqual(copies.map((s) => s.id).sort())
	})

	test('Duplicating a Base duplicates its members', async ({ page }) => {
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies).toHaveLength(3)
		const copyBase = copies.find((s) => s.kind === 'base')
		expect(copyBase).toBeDefined()
		const members = copies.filter((s) => s.kind === 'crewBar')
		expect(members).toHaveLength(2)
		for (const m of members) expect(m.parent).toBe(copyBase?.id)
		expect(await selectedIds(page)).toEqual([copyBase?.id])
	})

	test('A copy of a Crew brings its avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 300, 300, 44),
				avatar('V1', 400, 302, { parent: 'C' }),
				avatar('V2', 500, 302, { parent: 'C' }),
			],
		})
		await click(page, { x: 350, y: 320 })
		expect(await selectedIds(page)).toEqual(['C'])
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies.map((s) => s.kind).sort()).toEqual(['avatar', 'avatar', 'crewBar'])
		const copyBar = copies.find((s) => s.kind === 'crewBar') as Shape
		const avatars = copies.filter((s) => s.kind === 'avatar')
		for (const person of avatars) expect(person.parent).toBe(copyBar.id)
		// The originals have not moved and have not changed.
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
		// Only the new bar is selected.
		expect(await selectedIds(page)).toEqual([copyBar.id])
	})

	test('A duplicate by drag holds the whole subtree', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 300, 300, 44),
				avatar('V1', 400, 302, { parent: 'C' }),
				avatar('V2', 500, 302, { parent: 'C' }),
				// A free bar, to give the clipboard a content the drag must leave alone.
				bar('F', undefined, 900, 600, 100, 40),
			],
		})
		await click(page, { x: 950, y: 620 })
		await copyShortcut(page)
		const copied = await copiedText(page)
		expect(copied).not.toBeNull()

		const before = await readShapes(page)
		const at = await toScreen(page, { x: 320, y: 320 })
		await page.keyboard.down('Alt')
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 200, at.y, { steps: 12 })
		await page.mouse.up()
		await page.keyboard.up('Alt')

		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const copy = added.find((s) => s.kind === 'crewBar') as Shape
		const people = added.filter((s) => s.kind === 'avatar')
		expect(people).toHaveLength(2)
		for (const person of people) expect(person.parent).toBe(copy.id)
		// The original bar and its avatars have not moved and have not changed.
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
		// A duplicate by drag writes nothing on the clipboard.
		expect(await copiedText(page)).toBe(copied)
	})

	test('A copy of a Turf brings its Crews and their avatars', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TREE_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies.map((s) => s.kind).sort()).toEqual(['avatar', 'crewBar', 'turf'])
		const copyTurf = copies.find((s) => s.kind === 'turf') as Shape
		const copyBar = copies.find((s) => s.kind === 'crewBar') as Shape
		const copyAvatar = copies.find((s) => s.kind === 'avatar') as Shape
		expect(copyBar.parent).toBe(copyTurf.id)
		expect(copyAvatar.parent).toBe(copyBar.id)
		// The copies are 24 units right and down, as one group.
		expect(copyTurf).toMatchObject({ x: 174, y: 174 })
		expect(copyBar).toMatchObject({ x: 204, y: 194 })
		expect(copyAvatar).toMatchObject({ x: 244, y: 194 })
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
		expect(await selectedIds(page)).toEqual([copyTurf.id])
	})

	test('A shape selected with its container is copied once', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TREE_TURF)
		await click(page, ON_TREE_BAR, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'T'])
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies.filter((s) => s.kind === 'turf')).toHaveLength(1)
		expect(copies.filter((s) => s.kind === 'crewBar')).toHaveLength(1)
		expect(copies.filter((s) => s.kind === 'avatar')).toHaveLength(1)
		const copyTurf = copies.find((s) => s.kind === 'turf') as Shape
		const copyBar = copies.find((s) => s.kind === 'crewBar') as Shape
		expect(copyBar.parent).toBe(copyTurf.id)
	})

	test('A copied Base keeps its whole tree beside the Bases it would overlap', async ({ page }) => {
		await seed(page, OVERHANG)
		// The left extreme of the Base, away from its Turf and from that Turf's bar.
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		expect(copies).toHaveLength(3)
		// No part of the copied tree, the bar two levels down included, meets the Base it would
		// have overlapped.
		for (const copy of copies) {
			for (const other of before.filter((s) => s.kind === 'base')) {
				expect(outlineDistance(copy, other)).toBeGreaterThan(15.9)
			}
		}
		// The group stands right of the Base it would overlap (its outline ends at 300) and its top
		// edge is on the top edge of that Base's footprint: the bar C2, at y = 40.
		const a = await readShape(page, 'A')
		const c2 = await readShape(page, 'C2')
		expect(Math.min(...copies.map((s) => s.x))).toBeCloseTo(a.x + a.w + 16, 3)
		expect(Math.min(...copies.map((s) => s.y))).toBeCloseTo(c2.y, 3)
		// The whole group moved as one rigid body: the offsets are those of the originals.
		const [t, c] = await Promise.all(['T2', 'C2'].map((id) => readShape(page, id)))
		const copyBase = copies.find((s) => s.kind === 'base') as Shape
		const copyTurf = copies.find((s) => s.kind === 'turf') as Shape
		const copyBar = copies.find((s) => s.kind === 'crewBar') as Shape
		if (!t || !c) throw new Error('the original tree is not in the document')
		expect(copyTurf.x - copyBase.x).toBeCloseTo(t.x - a.x, 6)
		expect(copyTurf.y - copyBase.y).toBeCloseTo(t.y - a.y, 6)
		expect(copyBar.x - copyTurf.x).toBeCloseTo(c.x - t.x, 6)
		expect(copyBar.y - copyTurf.y).toBeCloseTo(c.y - t.y, 6)
	})

	test('A copy of a Base is placed beside the Bases it would overlap', async ({ page }) => {
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		const copyBase = copies.find((s) => s.kind === 'base') as Shape
		for (const other of before.filter((s) => s.kind === 'base')) {
			expect(outlineDistance(copyBase, other)).toBeGreaterThan(15.9)
		}
		for (const m of copies.filter((s) => s.parent)) {
			for (const other of before.filter((s) => s.kind === 'base' || s.parent)) {
				expect(outlineDistance(m, other)).toBeGreaterThan(15.9)
			}
		}
		// The copy of A meets A and then B: it goes right of B (700) on A's top line (100).
		expect(Math.min(...copies.map((s) => s.x))).toBeCloseTo(700 + 16, 3)
		expect(Math.min(...copies.map((s) => s.y))).toBeCloseTo(100, 3)
		// The same offset from its members as the original.
		const a = await readShape(page, 'A')
		for (const [orig, m] of [
			['m1', copies.find((s) => s.w === 100 && s.parent)],
			['o1', copies.find((s) => s.w === 280 && s.parent)],
		] as const) {
			const o = await readShape(page, orig)
			expect((m?.x ?? 0) - copyBase.x).toBeCloseTo(o.x - a.x, 6)
			expect((m?.y ?? 0) - copyBase.y).toBeCloseTo(o.y - a.y, 6)
		}
	})

	test('The rule off leaves the copy at the offset', async ({ page }) => {
		await seed(page, DOC_RULE_OFF)
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copyBase = (await addedSince(page, before)).find((s) => s.kind === 'base')
		expect(copyBase).toMatchObject({ x: 124, y: 124 })
	})

	test('A copied member stays in its Base', async ({ page }) => {
		await click(page, ON_M1)
		await duplicateShortcut(page)
		const [id] = await selectedIds(page)
		expect((await readShape(page, id ?? '')).parent).toBe('A')
	})

	test('A copied member that leaves its Base has no parent', async ({ page }) => {
		await click(page, ON_M1)
		for (let i = 0; i < 3; i++) await duplicateShortcut(page)
		const [id] = await selectedIds(page)
		expect((await readShape(page, id ?? '')).parent ?? null).toBeNull()
	})

	test('A copy keeps the text and the face', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 100, 100, 200, 200, '# Plan\n**gras**'),
				avatar('V', 400, 100, { face: 'alien', lead: true, text: 'Alice' }),
			],
			settings: { nonOverlap: true },
		})
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 420, y: 120 }, { shift: true })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copies = await addedSince(page, before)
		const note = copies.find((s) => s.kind === 'postIt') as Shape
		const person = copies.find((s) => s.kind === 'avatar') as Shape
		expect(note.text).toBe('# Plan\n**gras**')
		expect(person.text).toBe('Alice')
		expect(person.avatar).toEqual({ face: 'alien', lead: true })
		const drawn = page.getByTestId(`shape-${person.id}`)
		await expect(drawn).toHaveAttribute('data-face', 'alien')
		await expect(drawn).toHaveAttribute('data-role', 'lead')
	})

	test('A copy keeps the fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#a6a6a6' })] })
		await click(page, outlineOf(await readShape(page, 'A')))
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ kind: 'base', fill: '#a6a6a6' })
		if (!copy) throw new Error('no copy was added')
		await expect(part(page, copy.id, 'fill')).toHaveAttribute('fill', '#a6a6a6')
	})

	test('A copy has a new id', async ({ page }) => {
		await click(page, ON_F1)
		await duplicateShortcut(page)
		const [first] = await selectedIds(page)
		await page.keyboard.press('Delete')
		await click(page, { x: 720, y: 510 })
		await duplicateShortcut(page)
		const [second] = await selectedIds(page)
		const ids = (await readShapes(page)).map((s) => s.id)
		expect(second).not.toBe(first)
		expect(new Set(ids).size).toBe(ids.length)
	})

	test('A copy goes in front of its original', async ({ page }) => {
		await click(page, ON_F1)
		await duplicateShortcut(page)
		const [copy] = await selectedIds(page)
		const order = await drawnOrder(page)
		expect(order.indexOf(copy ?? '')).toBeGreaterThan(order.indexOf('f1'))
	})

	test('Duplicate is one undo step', async ({ page }) => {
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await duplicateShortcut(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo brings back the same copy', async ({ page }) => {
		await click(page, A_OUTLINE)
		await duplicateShortcut(page)
		const after = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
	})

	test('Duplicate with nothing selected does nothing', async ({ page }) => {
		const before = await readDocument(page)
		await duplicateShortcut(page)
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('Duplicate during a drag does nothing', async ({ page }) => {
		const n = await count(page)
		await press(page, ON_F1)
		await moveTo(page, { x: ON_F1.x + 30, y: ON_F1.y })
		await duplicateShortcut(page)
		expect(await count(page)).toBe(n)
		await moveTo(page, { x: ON_F1.x + 60, y: ON_F1.y })
		await release(page)
		expect((await readShape(page, 'f1')).x).toBeCloseTo(760, 6)
	})

	test('Duplicate while a text is open does nothing', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)], settings: { nonOverlap: true } })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await duplicateShortcut(page)
		expect(await count(page)).toBe(1)
	})

	test('Duplicate does not bookmark the page', async ({ page }) => {
		await click(page, ON_F1)
		await duplicateShortcut(page)
		expect(await keyCanceled(page, 'd')).toBe(true)
	})

	test('A duplicated group gets a new group id', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, { x: 360, y: 220 })
		await duplicateShortcut(page)
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(2)
		const newGroup = groups.find((g) => g.id !== 'g')
		expect(newGroup).toBeDefined()
		const bars = (await readShapes(page)).filter((s) => s.kind === 'crewBar')
		expect(bars).toHaveLength(4)
		const copied = bars.filter((s) => s.id !== 'ga' && s.id !== 'gb')
		expect(copied.every((s) => s.group === newGroup?.id)).toBe(true)
	})

	test('A duplicated group is selected as a whole', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, { x: 360, y: 220 })
		await duplicateShortcut(page)
		const selected = await selectedIds(page)
		expect(selected).toHaveLength(3)
		const originals = ['ga', 'gb', 'gt']
		expect(selected.every((id) => !originals.includes(id))).toBe(true)
		const newGroup = (await groupsOf(page)).find((g) => g.id !== 'g')?.id
		expect(newGroup).toBeDefined()
		for (const id of selected) expect(await groupOf(page, id)).toBe(newGroup)
	})
})

test.describe('A copy keeps the angle', () => {
	test('A duplicate keeps the angle', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 30)
		const original = await readShape(page, 'P')
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was added')
		expect(copy.angle ?? 0).toBeCloseTo(30, 2)
		// Drawn turned by the same angle, 24 document units right and down from its original.
		const transform = (await page.getByTestId(`shape-${copy.id}`).getAttribute('transform')) ?? ''
		expect(Number(/rotate\((-?[\d.]+)\)/.exec(transform)?.[1] ?? 0)).toBeCloseTo(30, 1)
		expect(copy.x).toBeCloseTo(original.x + 24, 1)
		expect(copy.y).toBeCloseTo(original.y + 24, 1)
		expect((await readShape(page, 'P')).angle ?? 0).toBeCloseTo(30, 2)
	})

	test('A pasted shape keeps the angle', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 30)
		const original = await readShape(page, 'P')
		const before = await readShapes(page)
		await copyShortcut(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(copy.angle ?? 0).toBeCloseTo(30, 2)
		const at = await lastPasteInDocument(page)
		const centre = await turnedCenterOf(page, copy.id)
		expect(centre.x).toBeCloseTo(at.x, 1)
		expect(centre.y).toBeCloseTo(at.y, 1)
		// The original keeps its angle and its place.
		const kept = await readShape(page, 'P')
		expect(kept.angle ?? 0).toBeCloseTo(30, 2)
		expect(kept.x).toBe(original.x)
		expect(kept.y).toBe(original.y)
	})
})

test.describe('Copying and cutting shapes', () => {
	test('Copy puts the shapes on the clipboard', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes).toHaveLength(1)
		expect(fragment?.shapes[0]).toMatchObject({ kind: 'crewBar', w: 100, h: 40 })
	})

	test('Copy changes nothing in the session', async ({ page }) => {
		await armTool(page, 'crewBar')
		await click(page, EMPTY)
		const [created] = await selectedIds(page)
		const camera = await readCamera(page)
		await copyShortcut(page)
		expect(await selectedIds(page)).toEqual([created])
		expect(await readCamera(page)).toEqual(camera)
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === created)).toBe(false)
	})

	test('Copying a Base copies its members', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes).toHaveLength(3)
		const root = fragment?.shapes.find((s) => s.kind === 'base')
		const members = fragment?.shapes.filter((s) => s.kind === 'crewBar') ?? []
		expect(members).toHaveLength(2)
		for (const m of members) expect(m.parent).toBe(root?.id)
	})

	test('Copying a Crew copies its avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 300, 300, 44),
				avatar('V1', 400, 302, { parent: 'C' }),
				avatar('V2', 500, 302, { parent: 'C' }),
			],
		})
		await click(page, { x: 350, y: 320 })
		expect(await selectedIds(page)).toEqual(['C'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes).toHaveLength(3)
		const root = fragment?.shapes.find((s) => s.kind === 'crewBar')
		const avatars = fragment?.shapes.filter((s) => s.kind === 'avatar') ?? []
		expect(avatars).toHaveLength(2)
		for (const person of avatars) expect(person.parent).toBe(root?.id)
	})

	test('Copying a Turf copies its whole tree', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TREE_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes.map((s) => s.kind)).toEqual(['turf', 'crewBar', 'avatar'])
		const [turf, bar, person] = fragment?.shapes ?? []
		expect(bar?.parent).toBe(turf?.id)
		expect(person?.parent).toBe(bar?.id)
	})

	test('A copy and a cut of the same selection carry the same shapes', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TREE_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		const copied = await copiedFragment(page)
		await cutShortcut(page)
		const cut = await copiedFragment(page)
		/** The kinds with the index of each parent among the shapes. */
		const structure = (fragment: Awaited<ReturnType<typeof copiedFragment>>) => {
			const ids = fragment?.shapes.map((s) => s.id) ?? []
			return (fragment?.shapes ?? []).map((s) => [
				s.kind,
				s.parent === undefined ? -1 : ids.indexOf(s.parent),
			])
		}
		expect(structure(cut)).toEqual(structure(copied))
	})

	test('The copy holds the fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#bfbfbf' })] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]).toMatchObject({ kind: 'base', fill: '#bfbfbf' })
	})

	test('The copy holds no ids and no settings', async ({ page }) => {
		await armTool(page, 'crewBar')
		await click(page, EMPTY)
		const [created] = await selectedIds(page)
		await copyShortcut(page)
		const text = (await copiedText(page)) ?? ''
		expect(text).not.toBe('')
		expect(text).not.toContain(created ?? 'never')
		for (const absent of ['settings', 'nonOverlap', 'nextId', 'assets']) {
			expect(text).not.toContain(absent)
		}
		const ids = (await readShapes(page)).map((s) => s.id)
		for (const id of ids) expect(text).not.toContain(`"${id}"`)
	})

	test('Copy with nothing selected leaves the clipboard', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await click(page, EMPTY)
		expect(await selectedIds(page)).toEqual([])
		await copyShortcut(page)
		await hover(page, { x: 400, y: 450 })
		const n = await count(page)
		await pasteShortcut(page)
		expect(await count(page)).toBe(n + 1)
		expect((await readShapes(page)).at(-1)).toMatchObject({ kind: 'crewBar', w: 100 })
	})

	test('Cut removes the selection and fills the clipboard', async ({ page }) => {
		await click(page, ON_F1)
		await cutShortcut(page)
		expect((await readShapes(page)).some((s) => s.id === 'f1')).toBe(false)
		expect((await copiedFragment(page))?.shapes).toHaveLength(1)
	})

	test('Cut is one undo step', async ({ page }) => {
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await cutShortcut(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Cut with nothing selected does nothing', async ({ page }) => {
		const before = await readDocument(page)
		await cutShortcut(page)
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('The copy of a group holds its group', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, { x: 360, y: 220 })
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment).not.toBeNull()
		expect(fragment?.groups).toHaveLength(1)
		expect(fragment?.groups?.[0]?.id).toBe('g0')
		expect(fragment?.shapes.every((s) => s.group === 'g0')).toBe(true)
	})

	test('A copy holds only the groups whose children are all inside it', async ({ page }) => {
		await seed(page, HALF_GROUP)
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes).toHaveLength(2)
		expect(fragment?.groups).toHaveLength(0)
		expect(fragment?.shapes.every((s) => s.group === undefined)).toBe(true)
	})

	test('A cut shape of a group normalizes the group', async ({ page }) => {
		await seed(page, GROUP_OF_TWO)
		await click(page, { x: 360, y: 220 })
		await page.waitForTimeout(500)
		await click(page, { x: 360, y: 220 })
		expect(await selectedIds(page)).toEqual(['ga'])
		await cutShortcut(page)
		expect((await readShapes(page)).some((s) => s.id === 'ga')).toBe(false)
		expect(await groupsOf(page)).toHaveLength(0)
		expect(await groupOf(page, 'gb')).toBeUndefined()
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes).toHaveLength(1)
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		expect(await groupOf(page, 'ga')).toBe('g')
	})

	test('Copy while a text is open belongs to the text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)], settings: { nonOverlap: true } })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await page.keyboard.press(`${(await isMacKey(page)) ? 'Meta' : 'Control'}+a`)
		await copyShortcut(page)
		// The text went to the clipboard and not a shape: pasting it into the text adds it again.
		expect(await copiedFragment(page)).toBeNull()
		await moveCaret(page, 'ArrowRight')
		await pasteShortcut(page)
		expect((await editorText(page))?.split('\n').filter(Boolean)).toEqual(['Plan', 'Plan'])
		expect(await count(page)).toBe(1)
	})
})

async function isMacKey(page: import('@playwright/test').Page): Promise<boolean> {
	return page.evaluate(() => /Mac/i.test(navigator.platform))
}

test.describe('Pasting shapes', () => {
	test('Paste creates the copied shape at the pointer', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		// A different document point at each zoom: two pastes at the same centre cascade since
		// `keyboard-edit`, and this test is about the conversion of the pointer, not the cascade.
		for (const [zoom, point] of [
			[1, { x: 600, y: 450 }],
			[2, { x: 500, y: 400 }],
		] as const) {
			await setCamera(page, { x: 300, y: 300, zoom })
			await hover(page, point)
			const before = await readShapes(page)
			await pasteShortcut(page)
			const [copy] = await addedSince(page, before)
			const at = await lastPasteInDocument(page)
			expect((copy?.x ?? 0) + (copy?.w ?? 0) / 2).toBeCloseTo(at.x, 2)
			expect((copy?.y ?? 0) + (copy?.h ?? 0) / 2).toBeCloseTo(at.y, 2)
			expect(copy).toMatchObject({ kind: 'crewBar', w: 100, h: 40 })
		}
	})

	test('Paste without a pointer on the board uses the center', async ({ context, page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		const second = await context.newPage()
		await openEditor(second)
		await pasteShortcut(second)
		const [copy] = await readShapes(second)
		const box = await second.getByTestId('board').boundingBox()
		const cam = await readCamera(second)
		expect((copy?.x ?? 0) + (copy?.w ?? 0) / 2).toBeCloseTo(
			(box?.width ?? 0) / 2 / cam.zoom + cam.x,
			2,
		)
		expect((copy?.y ?? 0) + (copy?.h ?? 0) / 2).toBeCloseTo(
			(box?.height ?? 0) / 2 / cam.zoom + cam.y,
			2,
		)
	})

	test('Pasting a Turf brings its Crews and their avatars', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TREE_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 650 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(added.map((s) => s.kind).sort()).toEqual(['avatar', 'crewBar', 'turf'])
		const pastedTurf = added.find((s) => s.kind === 'turf') as Shape
		const pastedBar = added.find((s) => s.kind === 'crewBar') as Shape
		const pastedAvatar = added.find((s) => s.kind === 'avatar') as Shape
		expect(pastedBar.parent).toBe(pastedTurf.id)
		expect(pastedAvatar.parent).toBe(pastedBar.id)
		// The center of the box that holds the three is under the pointer.
		const at = await lastPasteInDocument(page)
		const center = centerOfBox(added)
		expect(center.x).toBeCloseTo(at.x, 2)
		expect(center.y).toBeCloseTo(at.y, 2)
		expect(await selectedIds(page)).toEqual([pastedTurf.id])
	})

	test('A copy with an unknown parent joins the container under its center', async ({ page }) => {
		// A text this application never writes: a bar whose parent is not among the copies.
		const text = copyTextOf([
			{ id: 'c0', kind: 'crewBar', parent: 'gone', x: 0, y: 0, w: 100, h: 40 },
		])
		const before = await readShapes(page)
		// Inside the ellipse of the Base A, away from its members.
		await hover(page, { x: 150, y: 140 })
		await pasteText(page, text)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(1)
		expect(added[0]?.parent).toBe('A')
	})

	test('A copy whose parent comes after it is pasted without it', async ({ page }) => {
		// The Turf is drawn before the Crews: its parent, a bar, is pasted after it.
		const text = copyTextOf([
			{ id: 'c0', kind: 'turf', parent: 'c1', x: 0, y: 0, w: 200, h: 100 },
			{ id: 'c1', kind: 'crewBar', x: 0, y: 0, w: 100, h: 40 },
		])
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 650 })
		await pasteText(page, text)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(2)
		const order = added.map((s) => s.id)
		for (const shape of added) {
			if (shape.parent === undefined) continue
			const at = order.indexOf(shape.parent)
			expect(at).toBeGreaterThanOrEqual(0)
			expect(at).toBeLessThan(order.indexOf(shape.id))
		}
	})

	test('A copy written by an older build is pasted with its parents', async ({ page }) => {
		// The version-1 text of a build that wrote no groups: a Turf, the bar it holds and the
		// avatar the bar holds, each naming the shape before it.
		const text = copyTextOf([
			{ id: 'c0', kind: 'turf', x: 0, y: 0, w: 200, h: 100 },
			{ id: 'c1', kind: 'crewBar', parent: 'c0', x: 20, y: 30, w: 100, h: 40 },
			{ id: 'c2', kind: 'avatar', parent: 'c1', x: 40, y: 30, w: 40, h: 40 },
		])
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 650 })
		await pasteText(page, text)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(3)
		const [turf, bar, person] = added
		expect(turf?.kind).toBe('turf')
		expect(bar?.parent).toBe(turf?.id)
		expect(person?.parent).toBe(bar?.id)
	})

	test('The pasted shapes replace the selection', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await click(page, A_OUTLINE)
		const before = await readShapes(page)
		await hover(page, { x: 400, y: 450 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(await selectedIds(page)).toEqual(added.map((s) => s.id))
		expect(added).toHaveLength(1)
	})

	test('Pasting a Base brings its members and selects the Base', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 800, y: 350 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		const root = added.find((s) => s.kind === 'base')
		expect(added).toHaveLength(3)
		for (const m of added.filter((s) => s.kind === 'crewBar')) expect(m.parent).toBe(root?.id)
		expect(await selectedIds(page)).toEqual([root?.id])
	})

	test('The pasted layout is kept', async ({ page }) => {
		await click(page, ON_F1)
		await click(page, ON_F2, { shift: true })
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 400, y: 450 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(2)
		const [a, b] = [...added].sort((p, q) => p.x - q.x)
		expect((b?.x ?? 0) - (a?.x ?? 0)).toBeCloseTo(200, 6)
		const at = await lastPasteInDocument(page)
		const c = centerOfBox(added)
		expect(c.x).toBeCloseTo(at.x, 2)
		expect(c.y).toBeCloseTo(at.y, 2)
	})

	test('A pasted Base keeps its fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#d4d4d4' })] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await copyShortcut(page)
		await click(page, EMPTY)
		await hover(page, { x: 800, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ kind: 'base', fill: '#d4d4d4' })
		if (!copy) throw new Error('no copy was pasted')
		await expect(part(page, copy.id, 'fill')).toHaveAttribute('fill', '#d4d4d4')
	})

	test('A pasted Base is placed beside the Bases it would overlap', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const before = await readShapes(page)
		// Over the Base B, away from its outline.
		await hover(page, { x: 600, y: 200 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		const root = added.find((s) => s.kind === 'base') as Shape
		for (const other of before.filter((s) => s.kind === 'base')) {
			expect(outlineDistance(root, other)).toBeGreaterThan(15.9)
		}
		// The group stands right of B (its outline ends at 700) and its top edge is on the top edge
		// of B's footprint.
		const b = await readShape(page, 'B')
		expect(Math.min(...added.map((s) => s.x))).toBeCloseTo(b.x + b.w + 16, 3)
		expect(Math.min(...added.map((s) => s.y))).toBeCloseTo(b.y, 3)
	})

	test('A pasted Base that meets another goes further right on the top line', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200), base('B', 500, 140, 200, 200)] })
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const before = await readShapes(page)
		// Over the left Base, low enough that the copy would not start on the top line by itself.
		await hover(page, { x: 200, y: 280 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		const [a, b] = await Promise.all([readShape(page, 'A'), readShape(page, 'B')])
		expect(Math.min(...added.map((s) => s.x))).toBeCloseTo(b.x + b.w + 16, 3)
		// The top line is the one of the left Base, whose footprint was met first.
		expect(Math.min(...added.map((s) => s.y))).toBeCloseTo(a.y, 3)
	})

	test('A pasted Crew bar over a Base joins it', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 600, y: 200 })
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy?.parent).toBe('B')
	})

	test('Paste works from another window', async ({ context, page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		const second = await context.newPage()
		await openEditor(second)
		await hover(second, { x: 400, y: 300 })
		await pasteShortcut(second)
		const shapes = await readShapes(second)
		expect(shapes).toHaveLength(1)
		expect(shapes[0]).toMatchObject({ kind: 'crewBar', w: 100, h: 40 })
	})

	test('Paste works in another document', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				avatar('V', 190, 200, { parent: 'A', face: 'alien', lead: true, text: 'Alice' }),
				bar('m1', 'A', 150, 150, 100, 40),
			],
			settings: { nonOverlap: true },
		})
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [turf('T', 10, 10, 50, 50)] } }),
		)
		await hover(opened, { x: 600, y: 400 })
		await pasteShortcut(opened)
		const shapes = await readShapes(opened)
		const root = shapes.find((s) => s.kind === 'base')
		const person = shapes.find((s) => s.kind === 'avatar')
		expect(shapes).toHaveLength(4)
		expect(person?.parent).toBe(root?.id)
		expect(person?.avatar).toEqual({ face: 'alien', lead: true })
		expect(person?.text).toBe('Alice')
		expect(shapes.find((s) => s.kind === 'crewBar')?.parent).toBe(root?.id)
	})

	test('Ids of the copy are not reused', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, { x: 400, y: 450 })
		await pasteShortcut(page)
		const [first] = await selectedIds(page)
		await pasteShortcut(page)
		const [second] = await selectedIds(page)
		expect(new Set([first, second, 'f1']).size).toBe(3)
	})

	test('A text that is not a copy is ignored', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readDocument(page)
		// A text that claims to be a copy of this application and is cut in the middle: it is not
		// pasted, and it is not pasted as a text either (`paste-external`: the sentence "hello" is
		// no longer ignored, it becomes a free Text).
		const whole = copyTextOf([{ id: 'c0', kind: 'crewBar', x: 0, y: 0, w: 100, h: 40 }])
		await pasteText(page, whole.slice(0, Math.floor(whole.length / 2)))
		expect(await readDocument(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('A copy with an unknown kind is ignored', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readDocument(page)
		const shapes = [
			{ id: 'c0', kind: 'crewBar', x: 0, y: 0, w: 10, h: 10 },
			{ id: 'c1', kind: 'noSuchKind', x: 0, y: 0, w: 10, h: 10 },
		]
		await pasteText(page, JSON.stringify({ ttufx: 'clipboard', version: 1, shapes }))
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('A copy that is too large is ignored', async ({ page }) => {
		const shapes = Array.from({ length: 10_001 }, (_, i) => ({
			id: `c${i}`,
			kind: 'crewBar',
			x: i,
			y: 0,
			w: 10,
			h: 10,
		}))
		const before = await readDocument(page)
		await pasteText(page, JSON.stringify({ ttufx: 'clipboard', version: 1, shapes }))
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('Paste is one undo step', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 800, y: 350 })
		await pasteShortcut(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(before.map((s) => s.id))
	})

	test('Redo brings back the same pasted shapes', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		await hover(page, { x: 800, y: 350 })
		await pasteShortcut(page)
		const after = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
	})

	test('Paste while a text is open belongs to the text', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await seed(page, { shapes: [postIt('P', 100, 100)], settings: { nonOverlap: true } })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await pasteShortcut(page)
		expect(await count(page)).toBe(1)
	})

	test('A pasted group gets a new group id', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, { x: 360, y: 220 })
		await copyShortcut(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(2)
		const newGroup = groups.find((g) => g.id !== 'g')
		expect(newGroup).toBeDefined()
		const selected = await selectedIds(page)
		expect(selected).toHaveLength(3)
		for (const id of selected) expect(await groupOf(page, id)).toBe(newGroup?.id)
	})

	test('A pasted nested group keeps the nesting', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, { x: 360, y: 220 })
		await copyShortcut(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(4)
		const roots = groups.filter((g) => g.parent === undefined && g.id !== 'o')
		expect(roots).toHaveLength(1)
		const pastedRoot = roots[0]?.id
		const inner = groups.find((g) => g.parent === pastedRoot)
		expect(inner).toBeDefined()
		const selected = await selectedIds(page)
		expect(selected).toHaveLength(3)
		const inInner = []
		for (const id of selected) if ((await groupOf(page, id)) === inner?.id) inInner.push(id)
		expect(inInner).toHaveLength(2)
		const inRoot = []
		for (const id of selected) if ((await groupOf(page, id)) === pastedRoot) inRoot.push(id)
		expect(inRoot).toHaveLength(1)
	})

	test('Cut and paste moves a shape', async ({ page }) => {
		await click(page, ON_F1)
		await cutShortcut(page)
		await hover(page, { x: 400, y: 450 })
		await pasteShortcut(page)
		const bars = (await readShapes(page)).filter((s) => s.kind === 'crewBar' && !s.parent)
		expect(bars.filter((s) => s.id !== 'f2')).toHaveLength(1)
		const at = await lastPasteInDocument(page)
		const moved = bars.find((s) => s.id !== 'f2') as Shape
		expect(moved.x + moved.w / 2).toBeCloseTo(at.x, 2)
		expect((await readHistory(page)).undo).toBe(2)
	})
})

test.describe('Pasting the same copy again cascades', () => {
	/** A point of free board, far from every shape of DOC. */
	const P = { x: 400, y: 450 }
	const OTHER = { x: 600, y: 300 }

	/** The bar the last paste added, its id and its place. */
	async function lastPaste(page: import('@playwright/test').Page) {
		const id = (await selectedIds(page)).at(-1) ?? ''
		const shape = await readShape(page, id)
		return { id, x: shape.x, y: shape.y }
	}

	test('Three pastes at the same place cascade by 24', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		const before = await readShapes(page)
		await pasteShortcut(page)
		const first = await lastPaste(page)
		await pasteShortcut(page)
		const second = await lastPaste(page)
		await pasteShortcut(page)
		const third = await lastPaste(page)
		expect(await addedSince(page, before)).toHaveLength(3)
		expect(first.x).toBeCloseTo(P.x - 50, 3)
		expect(first.y).toBeCloseTo(P.y - 20, 3)
		expect(second.x - first.x).toBeCloseTo(24, 3)
		expect(second.y - first.y).toBeCloseTo(24, 3)
		expect(third.x - second.x).toBeCloseTo(24, 3)
		expect(third.y - second.y).toBeCloseTo(24, 3)
		expect(await readHistory(page)).toEqual({ undo: 3, redo: 0 })
	})

	test('A paste after the pointer moved starts again', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		const first = await lastPaste(page)
		await hover(page, OTHER)
		await pasteShortcut(page)
		const second = await lastPaste(page)
		await hover(page, P)
		await pasteShortcut(page)
		const third = await lastPaste(page)
		expect(first.x).toBeCloseTo(P.x - 50, 3)
		expect(second.x).toBeCloseTo(OTHER.x - 50, 3)
		expect(second.y).toBeCloseTo(OTHER.y - 20, 3)
		expect(third.x).toBeCloseTo(P.x - 50, 3)
		expect(third.y).toBeCloseTo(P.y - 20, 3)
	})

	test('Another copy resets the cascade', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		await pasteShortcut(page)
		const running = await lastPaste(page)
		expect(running.x).toBeCloseTo(P.x - 50 + 24, 3)
		// The Turf T, copied in the same session, starts the memory again.
		await click(page, ON_T)
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		const turf = await lastPaste(page)
		expect(turf.x).toBeCloseTo(P.x - 100, 3)
		expect(turf.y).toBeCloseTo(P.y - 50, 3)
		// And the bar, copied again, lands at the point with no offset.
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		const bar = await lastPaste(page)
		expect(bar.x).toBeCloseTo(P.x - 50, 3)
		expect(bar.y).toBeCloseTo(P.y - 20, 3)
	})

	test('Another command resets the cascade', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		const pasted = await lastPaste(page)
		// A drag of the pasted bar is another command: it changed the document.
		await drag(
			page,
			{ x: pasted.x + 50, y: pasted.y + 20 },
			{ x: pasted.x + 150, y: pasted.y + 20 },
		)
		expect((await readShape(page, pasted.id)).x).toBeCloseTo(pasted.x + 100, 3)
		await hover(page, P)
		await pasteShortcut(page)
		const again = await lastPaste(page)
		expect(again.id).not.toBe(pasted.id)
		expect(again.x).toBeCloseTo(P.x - 50, 3)
		expect(again.y).toBeCloseTo(P.y - 20, 3)
	})

	test('The cascade moves no shape already on the board', async ({ page }) => {
		const before = await readShapes(page)
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		const first = await lastPaste(page)
		await pasteShortcut(page)
		const second = await lastPaste(page)
		await pasteShortcut(page)
		// The third copy is 48 units from the first, and the two earlier copies have not moved
		// since their own paste.
		const third = await lastPaste(page)
		expect(third.x - first.x).toBeCloseTo(48, 3)
		expect(third.y - first.y).toBeCloseTo(48, 3)
		expect(await readShape(page, first.id)).toMatchObject({ x: first.x, y: first.y })
		expect(await readShape(page, second.id)).toMatchObject({ x: second.x, y: second.y })
		for (const original of before) expect(await readShape(page, original.id)).toEqual(original)
	})
})

test.describe('A copy keeps the layout mode of a free text', () => {
	/** Selects the free text T by a press in the middle of its box. */
	async function selectT(page: import('@playwright/test').Page): Promise<void> {
		const s = await readShape(page, 'T')
		await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
		expect(await selectedIds(page)).toEqual(['T'])
	}

	test('A duplicate of a fitted free text is fitted', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 100, 100, { h: 120.8, text: 'mot', fit: true })],
		})
		await selectT(page)
		const size = await fontSizeOf(page, 'T')
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy?.kind).toBe('text')
		expect(copy?.textFit).toBe(true)
		expect(copy?.text).toBe('mot')
		expect(copy?.w).toBe(200)
		expect(copy?.h).toBe(120.8)
		expect(await fontSizeOf(page, copy?.id ?? '')).toBe(size)
		expect((await readShape(page, 'T')).textFit).toBe(true)
	})

	test('A pasted free text keeps its mode', async ({ page }) => {
		await seed(page, {
			shapes: [freeText('T', 100, 100, { h: 120.8, text: 'mot', fit: true })],
		})
		await selectT(page)
		const size = await fontSizeOf(page, 'T')
		await copyShortcut(page)
		await hover(page, { x: 700, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [pasted] = await addedSince(page, before)
		expect(pasted?.textFit).toBe(true)
		expect(pasted?.h).toBe(120.8)
		expect(await fontSizeOf(page, pasted?.id ?? '')).toBe(size)
	})

	test('An auto free text copied stays auto', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'a b c d e f g h i j' })] })
		await selectT(page)
		await copyShortcut(page)
		await hover(page, { x: 700, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [pasted] = await addedSince(page, before)
		expect(pasted?.textFit).toBeUndefined()
		expect(pasted?.h).toBeCloseTo(20.8, 1)
		// More text in the copy: it stays in the auto mode and its height follows.
		await click(page, { x: 700, y: 500 })
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		await page.keyboard.insertText(' et beaucoup plus de mots pour la suite')
		await page.keyboard.press('Escape')
		const grown = await readShape(page, pasted?.id ?? '')
		expect(grown.textFit).toBeUndefined()
		expect(grown.h).toBeGreaterThan(20.8)
	})
})

test.describe('A copy keeps the disc color', () => {
	const palette = (page: import('@playwright/test').Page) => page.getByTestId('color-palette')

	test('A duplicate keeps the disc color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...base('A', 100, 100, 200, 200), iconFill: '#6c3faf' }],
			settings: { nonOverlap: false },
		})
		await click(page, A_OUTLINE)
		await duplicateShortcut(page)
		const bases = (await readShapes(page)).filter((s) => s.kind === 'base')
		expect(bases).toHaveLength(2)
		for (const shape of bases) expect(shape.iconFill).toBe('#6c3faf')
		const copy = bases.find((s) => s.id !== 'A')
		expect(copy).toBeDefined()
		await expect(page.getByTestId(`shape-${copy?.id}`)).toHaveAttribute('data-icon-fill', '#6c3faf')
	})

	test('The copy holds the disc color', async ({ page }) => {
		await seed(page, { shapes: [{ ...turf('T', 300, 200, 300, 112), iconFill: '#6c3faf' }] })
		await click(page, { x: 400, y: 250 })
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]?.iconFill).toBe('#6c3faf')
		expect((await copiedText(page)) ?? '').toContain('"iconFill":"#6c3faf"')
	})

	test('A pasted shape keeps the disc color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'G', kind: 'crewGovernance', x: 300, y: 200, w: 300, h: 44, iconFill: '#6c3faf' },
			],
		})
		await click(page, { x: 400, y: 220 })
		expect(await selectedIds(page)).toEqual(['G'])
		await copyShortcut(page)
		await click(page, { x: 900, y: 500 })
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).filter((s) => !before.some((b) => b.id === s.id))
		expect(pasted).toHaveLength(1)
		expect(pasted[0]?.iconFill).toBe('#6c3faf')
		await expect(page.getByTestId(`shape-${pasted[0]?.id}`)).toHaveAttribute(
			'data-icon-fill',
			'#6c3faf',
		)
	})

	test('A copy does not change the original', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await click(page, { x: 400, y: 220 })
		await duplicateShortcut(page)
		const copy = (await readShapes(page)).find((s) => s.id !== 'C')
		expect(copy).toBeDefined()
		await click(page, { x: (copy?.x ?? 0) + 150, y: (copy?.y ?? 0) + 22 })
		expect(await selectedIds(page)).toEqual([copy?.id])
		await page.getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		await page.getByTestId('color-000000').click()
		expect((await readShape(page, copy?.id ?? '')).iconFill).toBe('#000000')
		expect((await readShape(page, 'C')).iconFill).toBeUndefined()
		await expect(page.getByTestId('shape-C')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('A shape with no disc color copies as none', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)], settings: { nonOverlap: false } })
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		await click(page, { x: 900, y: 500 })
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).find((s) => !before.some((b) => b.id === s.id))
		expect(pasted?.iconFill).toBeUndefined()
		await click(page, {
			x: (pasted?.x ?? 0) + (pasted?.w ?? 0) / 2,
			y: (pasted?.y ?? 0) + (pasted?.h ?? 0) / 2,
		})
		expect(await selectedIds(page)).toEqual([pasted?.id])
		await page.getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		expect(
			await palette(page)
				.locator('button[aria-pressed="true"]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(['color-ffffff'])
	})
})

// ------------------------------------------ the font and the text color of a copy (text-style)

function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

test.describe('A copy keeps the font and the text color', () => {
	test('A duplicate keeps the font and the color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...postIt('P', 300, 300, 200, 200, 'Plan'), font: 'caveat', textColor: '#6c3faf' },
			],
		})
		await click(page, { x: 400, y: 400 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy).toMatchObject({ font: 'caveat', textColor: '#6c3faf' })
		if (!copy) throw new Error('no copy')
		expect(firstFamily(await fontFamilyOf(page, copy.id))).toBe('Caveat')
		expect(await textColorOf(page, copy.id)).toBe(rgb('6c3faf'))
	})

	test('The copy holds the font and the color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 300,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
					font: 'lora',
					textColor: '#6c3faf',
				},
			],
		})
		await click(page, { x: 500, y: 320 })
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]).toMatchObject({ font: 'lora', textColor: '#6c3faf' })
	})

	test('A pasted shape keeps the font and the color', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('A', 100, 100, 200, 200),
					font: 'caveat',
					textColor: '#6c3faf',
					text: 'Sales',
				},
			],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		await copyShortcut(page)
		await click(page, EMPTY)
		await hover(page, { x: 800, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(firstFamily(await fontFamilyOf(page, copy.id))).toBe('Caveat')
		expect(await textColorOf(page, copy.id)).toBe(rgb('6c3faf'))
	})

	test('A copy does not change the original', async ({ page }) => {
		await seed(page, { shapes: [{ ...bar('C', undefined, 300, 300, 300, 44), text: 'Ops' }] })
		await click(page, { x: 400, y: 320 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-000000').click()
		const original = await readShape(page, 'C')
		expect(original.font).toBeUndefined()
		expect(original.textColor).toBeUndefined()
		expect(firstFamily(await fontFamilyOf(page, 'C'))).toBe(firstFamily(SYSTEM_FIRST))
		expect((await readShape(page, copy.id)).font).toBe('caveat')
	})

	test('A shape with no style copies as none', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		await copyShortcut(page)
		await click(page, EMPTY)
		await hover(page, { x: 800, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(copy.font).toBeUndefined()
		expect(copy.textColor).toBeUndefined()
		expect(firstFamily(await fontFamilyOf(page, copy.id))).toBe(firstFamily(SYSTEM_FIRST))
		expect(await textColorOf(page, copy.id)).toBe(rgb('1f1f1f'))
	})
})

// ------------------------------------ A copy keeps the text box

test.describe('A copy keeps the text box', () => {
	test('A duplicate keeps the text box', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				{
					id: 'A',
					kind: 'base',
					x: 100,
					y: 100,
					w: 416,
					h: 400,
					text: 'Payments',
					textBox: { x: 0.25, y: 0.125, w: 0.5, h: 0.175 },
				},
			],
		})
		await click(page, { x: 400, y: 300 })
		await duplicateShortcut(page)
		const copy = (await readShapes(page)).find((s) => s.id !== 'A' && s.kind === 'base')
		expect(copy).toBeDefined()
		expect(copy?.textBox).toEqual({ x: 0.25, y: 0.125, w: 0.5, h: 0.175 })
		const label = part(page, copy?.id ?? '', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(0.25 * 416, 6)
		expect(Number(await label.getAttribute('width'))).toBeCloseTo(0.5 * 416, 6)
	})

	test('The copy holds the text box', async ({ page }) => {
		await openEditor(page)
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
			],
		})
		await click(page, { x: 150, y: 130 })
		await watchClipboard(page)
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]?.textBox).toEqual({ x: 0.2, y: 0.1, w: 0.5, h: 0.5 })
	})

	test('A pasted shape keeps the text box', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				{
					id: 'T',
					kind: 'turf',
					x: 100,
					y: 100,
					w: 393,
					h: 112,
					text: 'Field',
					textBox: { x: 0.2, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		await click(page, { x: 200, y: 180 })
		await watchClipboard(page)
		await copyShortcut(page)
		const at = await toScreen(page, { x: 700, y: 500 })
		await page.mouse.move(at.x, at.y)
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).find((s) => s.id !== 'T' && s.kind === 'turf')
		expect(pasted).toBeDefined()
		expect(pasted?.textBox).toEqual({ x: 0.2, y: 0.1, w: 0.5, h: 0.5 })
		const label = part(page, pasted?.id ?? '', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(0.2 * 393, 6)
	})

	test('A copy of a Base member keeps its text box', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400 },
				{
					id: 'C',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 180,
					w: 200,
					h: 40,
					text: 'Ops',
					textBox: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
				},
			],
		})
		await click(page, { x: 400, y: 300 })
		await duplicateShortcut(page)
		const shapes = await readShapes(page)
		const copyBase = shapes.find((s) => s.id !== 'A' && s.kind === 'base' && s.id !== 'C')
		expect(copyBase).toBeDefined()
		const copyMember = shapes.find((s) => s.parent === copyBase?.id)
		expect(copyMember).toBeDefined()
		expect(copyMember?.textBox).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 })
	})

	test('A copy does not change the original', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 150, y: 130 })
		await duplicateShortcut(page)
		const copyId = (await selectedIds(page))[0]
		if (!copyId) throw new Error('the duplicate is not selected')
		expect(copyId).not.toBe('C')
		const textAt = await textPoint(page, copyId)
		await click(page, textAt)
		await drag(page, textAt, { x: textAt.x + 40, y: textAt.y })
		expect((await readShape(page, copyId)).textBox).toBeDefined()
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		// The original still hugs its own text: its box is the tight box, not the one of the copy.
		// The copy lies on the original, so it is moved away first (its box selection cleared).
		await page.keyboard.press('Escape')
		const copy = await readShape(page, copyId)
		const grab = { x: copy.x + 10, y: copy.y + 40 }
		await drag(page, grab, { x: grab.x, y: grab.y + 120 })
		await click(page, { x: 150, y: 130 })
		expect(await selectedIds(page)).toEqual(['C'])
		await click(page, await textPoint(page, 'C'))
		const box = (await textBoxOf(page)).document
		if (!box) throw new Error('the original has no box')
		const copyBox = await readShape(page, copyId)
		expect(copyBox.textBox).toBeDefined()
		expect(box.w).toBeLessThan(400)
		expect(box.x).toBeCloseTo(104, 3)
	})

	test('A shape with no text box copies as none', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400, text: 'Payments' }],
		})
		await click(page, { x: 400, y: 300 })
		await watchClipboard(page)
		await copyShortcut(page)
		const at = await toScreen(page, { x: 900, y: 700 })
		await page.mouse.move(at.x, at.y)
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).find((s) => s.id !== 'A' && s.kind === 'base')
		expect(pasted).toBeDefined()
		expect(pasted?.textBox).toBeUndefined()
		const label = part(page, pasted?.id ?? '', 'label')
		expect(Number(await label.getAttribute('x'))).toBeCloseTo(100, 6)
		expect(Number(await label.getAttribute('y'))).toBeCloseTo(50, 6)
		// It hugs its own text where it is pasted: no box was copied, and the tight box is drawn.
		if (!pasted) throw new Error('no copy was pasted')
		await click(page, { x: pasted.x + pasted.w / 2, y: pasted.y + pasted.h / 2 })
		expect(await selectedIds(page)).toEqual([pasted.id])
		await click(page, await textPoint(page, pasted.id))
		const box = (await textBoxOf(page)).document
		if (!box) throw new Error('the pasted Base has no box')
		expect(box.w).toBeLessThan(216)
	})
})

test.describe('Copy, paste and duplicate carry the whole tree', () => {
	/** The left extreme of the Base of `TREE`, at mid height of its 400 by 400 box. */
	const TREE_OUTLINE = { x: 100, y: 300 }
	/** A free Crew bar at the right of the Base, and the same Base. */
	const FREE: Document = {
		shapes: [base('A', 100, 100, 400, 400), bar('f', undefined, 700, 500, 100, 40)],
	}

	test('A copy of a Base carries its Turf and the Crew bar inside it', async ({ page }) => {
		await seed(page, TREE)
		await watchClipboard(page)
		await click(page, TREE_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes.map((s) => s.kind)).toEqual(['base', 'turf', 'crewBar', 'avatar'])
	})

	test('A copy of a Turf carries its Crew bar and its avatar', async ({ page }) => {
		await seed(page, TREE)
		await watchClipboard(page)
		await click(page, ON_TREE_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes.map((s) => s.kind)).toEqual(['turf', 'crewBar', 'avatar'])
	})

	test('A cut of a Base whose child holds an avatar brings the avatar back when it is pasted', async ({
		page,
	}) => {
		await seed(page, TREE)
		await watchClipboard(page)
		await click(page, TREE_OUTLINE)
		await cutShortcut(page)
		expect(await count(page)).toBe(0)
		expect((await copiedFragment(page))?.shapes).toHaveLength(4)
		const before = await readHistory(page)
		expect(before).toEqual({ undo: 1, redo: 0 })
		await hover(page, { x: 900, y: 650 })
		await pasteShortcut(page)
		expect(await count(page)).toBe(4)
		const shapes = await readShapes(page)
		const pastedCrew = shapes.find((s) => s.kind === 'crewBar')
		const pastedAvatar = shapes.find((s) => s.kind === 'avatar')
		expect(pastedAvatar?.parent).toBe(pastedCrew?.id)
		// The cut and the paste are two steps.
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
	})

	test('A pasted shape with no parent among the copies takes the parent its place gives', async ({
		page,
	}) => {
		await seed(page, FREE)
		await watchClipboard(page)
		await click(page, { x: 750, y: 520 })
		expect(await selectedIds(page)).toEqual(['f'])
		await copyShortcut(page)
		// The pointer is over the Base: the pasted bar joins it.
		await hover(page, { x: 300, y: 300 })
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).filter((s) => s.id !== 'f' && s.kind === 'crewBar')
		expect(pasted).toHaveLength(1)
		expect(pasted[0]?.parent).toBe('A')
		// The copy of a Crew bar goes on top of the copied one when it is pasted over it: the
		// pasted bar then takes it as parent, the topmost container under its center.
		await hover(page, { x: 750, y: 520 })
		await pasteShortcut(page)
		const twice = (await readShapes(page)).filter((s) => s.kind === 'crewBar')
		expect(twice).toHaveLength(3)
		const last = twice.find((s) => s.parent === 'f' || s.parent === pasted[0]?.id)
		expect(last).toBeDefined()
	})
})

// --------------------------------------------- the color of a Post-it in a copy (postit-colors)

test.describe('A copy keeps the color of a Post-it', () => {
	/** The centre of a shape, in document units, as the gesture helpers take it. */
	async function centreOf(page: import('@playwright/test').Page, id: string) {
		const s = await readShape(page, id)
		return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
	}

	test('A duplicate keeps the color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fill: '#c7e9b8' }],
		})
		await click(page, await centreOf(page, 'P'))
		expect(await selectedIds(page)).toEqual(['P'])
		await duplicateShortcut(page)
		const notes = (await readShapes(page)).filter((s) => s.kind === 'postIt')
		expect(notes).toHaveLength(2)
		for (const note of notes) expect(note.fill).toBe('#c7e9b8')
		const copy = notes.find((s) => s.id !== 'P')
		expect(copy).toBeDefined()
		await expect(part(page, copy?.id ?? '', 'body')).toHaveAttribute('fill', '#c7e9b8')
	})

	test('The copy holds the color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fill: '#bfdcf5' }],
		})
		await click(page, await centreOf(page, 'P'))
		expect(await selectedIds(page)).toEqual(['P'])
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]?.fill).toBe('#bfdcf5')
		expect((await copiedText(page)) ?? '').toContain('"fill":"#bfdcf5"')
	})

	test('A pasted Post-it keeps the color', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 200, 200, 200, 'Plan'), fill: '#ffd1dc' }],
		})
		await click(page, await centreOf(page, 'P'))
		await copyShortcut(page)
		await click(page, { x: 900, y: 600 })
		const before = await readShapes(page)
		await hover(page, { x: 900, y: 600 })
		await pasteShortcut(page)
		const pasted = (await readShapes(page)).find((s) => !before.some((b) => b.id === s.id))
		expect(pasted?.fill).toBe('#ffd1dc')
		await expect(part(page, pasted?.id ?? '', 'body')).toHaveAttribute('fill', '#ffd1dc')
	})

	test('A copy does not change the original', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 200, 200, 200, 'Plan')] })
		await click(page, await centreOf(page, 'P'))
		await duplicateShortcut(page)
		const copy = (await readShapes(page)).find((s) => s.id !== 'P')
		expect(copy).toBeDefined()
		await click(page, await centreOf(page, copy?.id ?? ''))
		expect(await selectedIds(page)).toEqual([copy?.id])
		await choosePostItColor(page, 'grey')
		expect((await readShape(page, copy?.id ?? '')).fill).toBe('#dcdcdc')
		expect((await readShape(page, 'P')).fill).toBeUndefined()
		await expect(part(page, 'P', 'body')).toHaveAttribute('fill', '#fff3a0')
		await expect(part(page, 'P', 'body')).toHaveAttribute('stroke', '#d9c24a')
	})
})

// ------------------------------------------ one legend per document (legend)

test.describe('A document holds one legend, so a legend is not pasted or duplicated beside it', () => {
	/** A Crew bar `C`, a Governance Crew bar `G` and a legend `L` (300 by 112, two rows). */
	const LEGEND_DOC: Document = {
		shapes: [
			bar('C', undefined, 100, 300, 200, 44),
			{ id: 'G', kind: 'crewGovernance', x: 100, y: 400, w: 200, h: 44 },
			{ id: 'L', kind: 'legend', x: 700, y: 200, w: 300, h: 112 },
		],
		settings: { nonOverlap: true, guides: false },
	}
	const ON_C = { x: 200, y: 322 }
	const ON_LEGEND = { x: 850, y: 256 }
	const legendsIn = async (page: import('@playwright/test').Page) =>
		(await readShapes(page)).filter((s) => s.kind === 'legend')

	test.beforeEach(async ({ page }) => {
		await seed(page, LEGEND_DOC)
		await watchClipboard(page)
	})

	test('Copy holds the legend and no rows', async ({ page }) => {
		await click(page, ON_LEGEND)
		expect(await selectedIds(page)).toEqual(['L'])
		await copyShortcut(page)
		const text = (await copiedText(page)) ?? ''
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes.map((s) => s.kind)).toEqual(['legend'])
		expect(text).not.toContain('Value Stream')
		expect(text).not.toContain('Governance')
		expect(text).not.toContain('crewBar')
	})

	test('A legend is not pasted beside the existing one', async ({ page }) => {
		await click(page, ON_LEGEND)
		await copyShortcut(page)
		const steps = (await readHistory(page)).undo
		await hover(page, { x: 400, y: 600 })
		await pasteShortcut(page)
		expect(await legendsIn(page)).toHaveLength(1)
		expect(await count(page)).toBe(3)
		expect(await selectedIds(page)).toEqual(['L'])
		expect((await readHistory(page)).undo).toBe(steps)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})

	test('A legend is not duplicated beside the existing one', async ({ page }) => {
		await click(page, ON_LEGEND)
		const steps = (await readHistory(page)).undo
		await duplicateShortcut(page)
		expect(await legendsIn(page)).toHaveLength(1)
		expect(await count(page)).toBe(3)
		expect(await selectedIds(page)).toEqual(['L'])
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('Duplicating the legend with Alt held adds nothing', async ({ page }) => {
		const from = await toScreen(page, ON_LEGEND)
		await page.keyboard.down('Alt')
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		await page.mouse.move(from.x - 120, from.y + 40, { steps: 10 })
		await page.mouse.up()
		await page.keyboard.up('Alt')
		const found = await legendsIn(page)
		expect(found).toHaveLength(1)
		expect(found[0]).toMatchObject({ id: 'L', x: 580, y: 240 })
		expect(await count(page)).toBe(3)
	})

	test('The other shapes of a copy are pasted', async ({ page }) => {
		await click(page, ON_C)
		await click(page, ON_LEGEND, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'L'])
		await copyShortcut(page)
		const before = await readShapes(page)
		await hover(page, { x: 500, y: 600 })
		await pasteShortcut(page)
		const added = await addedSince(page, before)
		expect(added.map((s) => s.kind)).toEqual(['crewBar'])
		expect(await legendsIn(page)).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([added[0]?.id])
	})

	test('The other shapes of a selection are duplicated', async ({ page }) => {
		await click(page, ON_C)
		await click(page, ON_LEGEND, { shift: true })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const added = await addedSince(page, before)
		expect(added).toHaveLength(1)
		expect(added[0]).toMatchObject({ kind: 'crewBar', x: 124, y: 324 })
		expect(await legendsIn(page)).toHaveLength(1)
	})

	test('Cut and paste moves the legend', async ({ page }) => {
		await click(page, ON_LEGEND)
		await cutShortcut(page)
		expect(await legendsIn(page)).toHaveLength(0)
		await hover(page, { x: 500, y: 550 })
		await pasteShortcut(page)
		const found = await legendsIn(page)
		expect(found).toHaveLength(1)
		const at = await lastPasteInDocument(page)
		const legend = found[0] as Shape
		expect(Math.abs(legend.x + legend.w / 2 - at.x)).toBeLessThan(0.01)
		expect(Math.abs(legend.y + legend.h / 2 - at.y)).toBeLessThan(0.01)
		expect(await selectedIds(page)).toEqual([legend.id])
		const rows = await page
			.getByTestId(`shape-${legend.id}`)
			.locator('[data-part="legend-row"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-row')))
		expect(rows).toEqual(['crewBar', 'crewGovernance'])
	})

	test('A legend pasted into another document lists that document', async ({ page }) => {
		await click(page, ON_LEGEND)
		await copyShortcut(page)
		const text = (await copiedText(page)) ?? ''
		await seed(page, {
			shapes: [{ id: 'F', kind: 'forumMarket', x: 100, y: 200, w: 143, h: 226 }],
			settings: { nonOverlap: true, guides: false },
		})
		await hover(page, { x: 700, y: 400 })
		await pasteText(page, text)
		const found = await legendsIn(page)
		expect(found).toHaveLength(1)
		const rows = await page
			.getByTestId(`shape-${found[0]?.id}`)
			.locator('[data-part="legend-row"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-row')))
		expect(rows).toEqual(['forumMarket'])
	})
})

// ---------------------------------------------------------------- pasting what the application did not copy

/** The document point under the pointer at the last paste of a text, from what the page sent. */
async function lastTextPasteInDocument(page: import('@playwright/test').Page) {
	const log: Input[] = await eventLog(page)
	const paste = [...log].reverse().find((e) => e.type === 'pasteText')
	if (paste?.type !== 'pasteText') throw new Error('no paste of a text was recorded')
	const cam = await readCamera(page)
	return { x: paste.x / cam.zoom + cam.x, y: paste.y / cam.zoom + cam.y }
}

/** The free Texts the last paste added. */
async function texts(page: import('@playwright/test').Page, before: Shape[]) {
	return (await addedSince(page, before)).filter((s) => s.kind === 'text')
}

test.describe('Pasting what this application did not copy', () => {
	/** A point of free board, far from every shape of DOC. */
	const P = { x: 400, y: 450 }

	test('A plain text becomes a free Text under the pointer', async ({ page }) => {
		for (const [zoom, point] of [
			[1, { x: 600, y: 450 }],
			[2, { x: 500, y: 400 }],
		] as const) {
			await setCamera(page, { x: 300, y: 300, zoom })
			await hover(page, point)
			const before = await readShapes(page)
			await pasteData(page, { text: 'Plan de la semaine' })
			const added = await addedSince(page, before)
			expect(added).toHaveLength(1)
			const [pasted] = added as [Shape]
			expect(pasted).toMatchObject({ kind: 'text', text: 'Plan de la semaine' })
			const at = await lastTextPasteInDocument(page)
			expect(pasted.x + pasted.w / 2).toBeCloseTo(at.x, 2)
			expect(pasted.y + pasted.h / 2).toBeCloseTo(at.y, 2)
			expect(await selectedIds(page)).toEqual([pasted.id])
		}
	})

	test('A pasted text without a pointer on the board uses the center', async ({ context }) => {
		const second = await context.newPage()
		await openEditor(second)
		await pasteData(second, { text: 'Plan' })
		const [pasted] = await readShapes(second)
		const box = await second.getByTestId('board').boundingBox()
		const cam = await readCamera(second)
		expect(pasted).toMatchObject({ kind: 'text', text: 'Plan' })
		expect((pasted?.x ?? 0) + (pasted?.w ?? 0) / 2).toBeCloseTo(
			(box?.width ?? 0) / 2 / cam.zoom + cam.x,
			2,
		)
		expect((pasted?.y ?? 0) + (pasted?.h ?? 0) / 2).toBeCloseTo(
			(box?.height ?? 0) / 2 / cam.zoom + cam.y,
			2,
		)
	})

	test('Line breaks make paragraphs', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Un\r\nDeux\nTrois' })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe('Un\nDeux\nTrois')
		expect(
			await page
				.getByTestId(`text-${pasted?.id}`)
				.locator('p')
				.evaluateAll((ps) => ps.map((p) => p.textContent)),
		).toEqual(['Un', 'Deux', 'Trois'])
	})

	test('A blank line between paragraphs is kept', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Un\n\nDeux\n' })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe('Un\n\nDeux')
		expect(
			await page
				.getByTestId(`text-${pasted?.id}`)
				.locator('p')
				.evaluateAll((ps) => ps.map((p) => p.textContent)),
		).toEqual(['Un', '', 'Deux'])
	})

	test('Format characters are pasted as typed', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		// None of these lines is a construct of Markdown (paste-markdown): they stay as typed.
		const lines = ['a # b', '2 * 3 = 6', '-tiret', '++plus++', '::center:: x']
		await pasteData(page, { text: lines.join('\n') })
		const [pasted] = await texts(page, before)
		// Written after a backslash in the document, drawn as the characters they are.
		expect(pasted?.text).toBe('a # b\n2 \\* 3 = 6\n\\-tiret\n\\+\\+plus\\+\\+\n\\::center:: x')
		const drawn = page.getByTestId(`text-${pasted?.id}`)
		expect(await drawn.locator('p').evaluateAll((ps) => ps.map((p) => p.textContent))).toEqual(
			lines,
		)
		expect(await drawn.locator('h1, h2, h3, li, strong, em, u, s, a').count()).toBe(0)
		expect(
			await drawn.locator('p').evaluateAll((ps) => ps.map((p) => getComputedStyle(p).textAlign)),
		).toEqual(['left', 'left', 'left', 'left', 'left'])
	})

	test('A pasted text replaces the selection', async ({ page }) => {
		await click(page, ON_F1)
		expect(await selectedIds(page)).toEqual(['f1'])
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Plan' })
		const [pasted] = await texts(page, before)
		expect(await selectedIds(page)).toEqual([pasted?.id])
	})

	test('A pasted text belongs to the container under its center', async ({ page }) => {
		await hover(page, { x: 600, y: 200 })
		const before = await readShapes(page)
		await pasteData(page, { text: 'Plan' })
		const [pasted] = await texts(page, before)
		expect(pasted?.parent).toBe('B')
	})

	/** A text of `n` characters made of short words, so that it wraps like prose. */
	const prose = (n: number) => 'mot '.repeat(Math.ceil(n / 4)).slice(0, n)

	test('A text of 10 000 characters is pasted whole', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: prose(10_000) })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toHaveLength(10_000)
		expect(pasted?.text).toBe(prose(10_000))
		expect(await fileAlert(page)).toBeNull()
	})

	test('A longer text is cut with a message', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: prose(12_000) })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe(prose(10_000))
		expect(await fileAlert(page)).toBe('The text was cut to 10 000 characters.')
	})

	test('The cut message goes away', async ({ page }) => {
		await hover(page, P)
		await pasteData(page, { text: prose(12_000) })
		expect(await fileAlert(page)).not.toBeNull()
		await pasteData(page, { text: 'Plan' })
		expect(await fileAlert(page)).toBeNull()
	})

	test('The cut message is written in the interface language', async ({ browser }) => {
		const context = await browser.newContext({ locale: 'fr-FR' })
		try {
			const french = await context.newPage()
			await openEditorInFrench(french)
			await pasteData(french, { text: prose(12_000) })
			expect(await fileAlert(french)).toBe('Le texte a été coupé à 10 000 caractères.')
		} finally {
			await context.close()
		}
	})

	test('HTML is read as its plain text', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		// A copy of code (paste-markdown): a code editor's HTML is read from its plain text.
		await pasteData(page, {
			text: 'const a = 2 * 3;',
			html: '<div style="color: #cccccc;font-family: Menlo, monospace;font-size: 30px;white-space: pre;"><div><span style="color: #569cd6;">const</span><span style="color: #9cdcfe;"> a = </span><span style="color: #b5cea8;font-weight: bold;">2 * 3</span><span>;</span></div></div>',
		})
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe('const a = 2 \\* 3;')
		const drawn = page.getByTestId(`text-${pasted?.id}`)
		expect(await drawn.locator('p').evaluateAll((ps) => ps.map((p) => p.textContent))).toEqual([
			'const a = 2 * 3;',
		])
		expect(await drawn.locator('strong, em, u, s, a').count()).toBe(0)
		expect(pasted?.textColor).toBeUndefined()
		expect(pasted?.font).toBeUndefined()
	})

	test('HTML without plain text pastes nothing', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readDocument(page)
		// An HTML that gives no text (paste-markdown): an HTML with a text now pastes it.
		await pasteData(page, { html: '<img src="https://unfix.com/a.png">' })
		expect(await readDocument(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test('HTML is read for its formatting', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, {
			text: 'Bonjour le lien',
			html: '<b>Bonjour</b> <a href="https://example.com">le lien</a>',
		})
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe('**Bonjour** [le lien](https://example.com)')
		const drawn = page.getByTestId(`text-${pasted?.id}`)
		await expect(drawn.locator('strong')).toHaveText('Bonjour')
		await expect(drawn.locator('a')).toHaveText('le lien')
	})

	test('HTML without plain text pastes its text', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { html: '<b>Bonjour</b>' })
		const added = await addedSince(page, before)
		expect(added).toHaveLength(1)
		expect(added[0]).toMatchObject({ kind: 'text', text: '**Bonjour**' })
	})

	test('HTML that gives no text falls back on the plain text', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Plan', html: '<img src="https://unfix.com/a.png">' })
		const added = await addedSince(page, before)
		expect(added.map((s) => [s.kind, s.text])).toEqual([['text', 'Plan']])
	})

	test('A picture keeps priority over a formatted text', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Plan', html: '<b>Plan</b>', files: [png200x100()] })
		const added = await addedSince(page, before)
		expect(added.map((s) => s.kind)).toEqual(['image'])
	})

	test('The markers of the format are not counted', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		const letters = 'a'.repeat(10_000)
		await pasteData(page, { text: `**${letters}**` })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe(`**${letters}**`)
		await expect(page.getByTestId(`text-${pasted?.id}`).locator('strong')).toHaveCount(1)
		expect(await fileAlert(page)).toBeNull()
	})

	test('A long formatted HTML is cut with a message', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		const letters = 'a'.repeat(12_000)
		await pasteData(page, { text: letters, html: `<b>${letters}</b>` })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe(`**${'a'.repeat(10_000)}**`)
		expect(await fileAlert(page)).toBe('The text was cut to 10 000 characters.')
	})

	test('A formatted paste is one undo step', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { html: '<h2>Plan</h2><ul><li><i>Un</i></li></ul>' })
		const [pasted] = await texts(page, before)
		expect(pasted?.text).toBe('**Plan**\n- *Un*')
		await undo(page)
		expect(await texts(page, before)).toEqual([])
		await redo(page)
		const [again] = await texts(page, before)
		expect(again?.text).toBe('**Plan**\n- *Un*')
		// Undo and redo select nothing (undo-redo, "Duplicate, paste and cut are undo steps").
		expect(await selectedIds(page)).toEqual([])
	})

	test('A blank text pastes nothing', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readDocument(page)
		await pasteData(page, { text: '   \n\n' })
		expect(await readDocument(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['f1'])
		expect(await fileAlert(page)).toBeNull()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})

	test("The application's own copy keeps priority over a picture and a text", async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		const text = (await copiedText(page)) ?? ''
		const before = await readShapes(page)
		await hover(page, P)
		await pasteData(page, { text, html: '<b>Plan</b>', files: [png200x100()] })
		const added = await addedSince(page, before)
		expect(added.map((s) => s.kind)).toEqual(['crewBar'])
	})

	test('Pasting the same text twice cascades', async ({ page }) => {
		await hover(page, P)
		const before = await readShapes(page)
		await pasteData(page, { text: 'Plan' })
		await pasteData(page, { text: 'Plan' })
		const [first, second] = await texts(page, before)
		expect((second?.x ?? 0) - (first?.x ?? 0)).toBeCloseTo(24, 3)
		expect((second?.y ?? 0) - (first?.y ?? 0)).toBeCloseTo(24, 3)
	})

	test('A paste of a text resets the cascade of shapes', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await hover(page, P)
		await pasteShortcut(page)
		await pasteShortcut(page)
		const cascaded = await readShape(page, (await selectedIds(page)).at(-1) ?? '')
		await pasteData(page, { text: 'Plan' })
		await pasteShortcut(page)
		const again = await readShape(page, (await selectedIds(page)).at(-1) ?? '')
		expect(cascaded.x).toBeCloseTo(P.x - 50 + 24, 3)
		expect(again.x).toBeCloseTo(P.x - 50, 3)
		expect(again.y).toBeCloseTo(P.y - 20, 3)
	})

	test('A paste of a text while a text is open belongs to the open text', async ({
		context,
		page,
	}) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write'])
		await seed(page, { shapes: [postIt('P', 100, 100)], settings: { nonOverlap: true } })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		await page.evaluate(() => navigator.clipboard.writeText('Plan'))
		await pasteShortcut(page)
		expect(await count(page)).toBe(1)
		expect(await editorText(page)).toContain('Plan')
	})

	test('Nothing is pasted in the laser mode', async ({ page }) => {
		await page.getByTestId('laser-tile').click()
		await expect(page.getByTestId('laser-tile')).toHaveAttribute('aria-pressed', 'true')
		const before = await readDocument(page)
		await pasteData(page, { text: 'Plan' })
		await pasteData(page, { files: [png200x100()] }, { imports: false })
		await page.waitForTimeout(200)
		expect(await readDocument(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		expect(await fileAlert(page)).toBeNull()
	})
})

// ------------------------------------------ the vertical alignment of a copy (text-vertical-align)

test.describe('A copy keeps the vertical alignment', () => {
	const TURF = {
		id: 'T',
		kind: 'turfTeamOfTeams',
		x: 300,
		y: 300,
		w: 594,
		h: 112,
		text: 'Field',
	}

	test('A duplicate keeps the vertical alignment', async ({ page }) => {
		await seed(page, { shapes: [{ ...TURF, verticalAlign: 'bottom' }] })
		await click(page, { x: 400, y: 380 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy')
		expect(copy.verticalAlign).toBe('bottom')
		const gaps = await labelGaps(page, copy.id)
		expect(gaps.bottom).toBeLessThan(gaps.top)
	})

	test('The copy holds the vertical alignment', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 300,
					y: 300,
					w: 452,
					h: 44,
					text: 'Ops',
					verticalAlign: 'middle',
				},
			],
		})
		await click(page, { x: 500, y: 320 })
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]).toMatchObject({ verticalAlign: 'middle' })
	})

	test('A pasted shape keeps the vertical alignment', async ({ page }) => {
		const forum = { id: 'F', kind: 'forumRegional', x: 300, y: 200, w: 143, h: 226, text: 'Plan' }
		await seed(page, { shapes: [{ ...forum, verticalAlign: 'bottom' }] })
		await click(page, { x: 370, y: 300 })
		await copyShortcut(page)
		await click(page, EMPTY)
		await hover(page, { x: 800, y: 300 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		const original = await labelGaps(page, 'F')
		const pasted = await labelGaps(page, copy.id)
		expect(copy.verticalAlign).toBe('bottom')
		expect(pasted.bottom).toBeCloseTo(original.bottom, 1)
		expect(pasted.top).toBeCloseTo(original.top, 1)
	})

	test('A copy of a Base member keeps its alignment', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
				{
					id: 'C',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 300,
					w: 303,
					h: 44,
					text: 'Ops',
					verticalAlign: 'middle',
				},
			],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const added = await addedSince(page, before)
		const crew = added.find((s) => s.kind === 'crewGovernance')
		expect(crew?.verticalAlign).toBe('middle')
	})

	test('A copy does not change the original', async ({ page }) => {
		await seed(page, { shapes: [TURF] })
		await click(page, { x: 400, y: 380 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy')
		await page.keyboard.press('Enter')
		await page.getByTestId('text-valign-bottom').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, copy.id)).verticalAlign).toBe('bottom')
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
		const gaps = await labelGaps(page, 'T')
		expect(gaps.top).toBeLessThan(gaps.bottom)
	})

	test('A shape with the default copies as the default', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned' })],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		await copyShortcut(page)
		await click(page, EMPTY)
		await hover(page, { x: 900, y: 300 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(copy.verticalAlign).toBeUndefined()
	})
})

test.describe('Copying, cutting, pasting and duplicating act on the current page', () => {
	/** A Base `A` and a Crew bar `c` on the first page; the second page `p2` holds a Base `B`. */
	const PAGES = paged(
		[base('A', 100, 100), bar('c', undefined, 600, 100, 300, 44)],
		[{ id: 'p2', name: 'Page 2', shapes: [base('B', 400, 300, 416, 400)] }],
	)
	const ON_A = { x: 130, y: 200 }
	const ON_C = { x: 750, y: 122 }

	test.beforeEach(async ({ page }) => {
		await seed(page, PAGES)
	})

	test('A copy pastes into another page with new ids', async ({ page }) => {
		await click(page, ON_A)
		await copyShortcut(page)
		const first = await readShapes(page)
		await switchPage(page, 'p2')
		await hover(page, { x: 1200, y: 200 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy?.kind).toBe('base')
		expect(copy?.id).not.toBe('A')
		const at = await lastPasteInDocument(page)
		expect((copy?.x ?? 0) + (copy?.w ?? 0) / 2).toBeCloseTo(at.x, 2)
		expect((copy?.y ?? 0) + (copy?.h ?? 0) / 2).toBeCloseTo(at.y, 2)
		expect(await selectedIds(page)).toEqual([copy?.id])
		expect(await pageShapes(page, 'page-0')).toEqual(first)
	})

	test('A cut moves a shape to another page', async ({ page }) => {
		await click(page, ON_C)
		await cutShortcut(page)
		await switchPage(page, 'p2')
		await hover(page, { x: 1200, y: 200 })
		await pasteShortcut(page)
		expect((await pageShapes(page, 'page-0')).map((s) => s.id)).toEqual(['A'])
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['base', 'crewBar'])
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['B'])
	})

	test('A duplicate stays on its page', async ({ page }) => {
		await click(page, ON_C)
		await duplicateShortcut(page)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['base', 'crewBar', 'crewBar'])
		expect((await pageShapes(page, 'p2')).map((s) => s.id)).toEqual(['B'])
	})

	test('A paste takes its parent among the shapes of its page', async ({ page }) => {
		await click(page, ON_C)
		await copyShortcut(page)
		await switchPage(page, 'p2')
		await hover(page, { x: 600, y: 500 })
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		expect(copy?.parent).toBe('B')
	})

	test('The cascade does not follow a switch', async ({ page }) => {
		await click(page, ON_C)
		await copyShortcut(page)
		await hover(page, { x: 1200, y: 600 })
		await pasteShortcut(page)
		await pasteShortcut(page)
		await switchPage(page, 'p2')
		const before = await readShapes(page)
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		const at = await lastPasteInDocument(page)
		expect((copy?.x ?? 0) + (copy?.w ?? 0) / 2).toBeCloseTo(at.x, 2)
		expect((copy?.y ?? 0) + (copy?.h ?? 0) / 2).toBeCloseTo(at.y, 2)
	})
})

test.describe('A paste on another page is an undo step of that page', () => {
	/**
	 * The first page holds the group `g` of the Crew bar `ga` and the Post-it `gp`, and the Crew bar
	 * `c` alone; `p2` is empty.
	 */
	const PAGES = paged(
		[
			inGroup(bar('ga', undefined, 300, 200, 120, 40), 'g'),
			inGroup(postIt('gp', 300, 300, 200, 200), 'g'),
			bar('c', undefined, 700, 100, 300, 44),
		],
		[{ id: 'p2', name: 'Page 2', shapes: [] }],
		{ groups: [{ id: 'g' }] },
	)
	const ON_GA = { x: 360, y: 220 }
	const ON_C = { x: 850, y: 122 }

	test.beforeEach(async ({ page }) => {
		await seed(page, PAGES)
	})

	/** Selects what is at `at` on the first page, copies it, switches to `p2` and pastes there. */
	async function copyAndPasteOnSecond(
		page: import('@playwright/test').Page,
		at: { x: number; y: number },
	): Promise<Shape[]> {
		await click(page, at)
		await copyShortcut(page)
		await switchPage(page, 'p2')
		await hover(page, { x: 800, y: 400 })
		await pasteShortcut(page)
		return readShapes(page)
	}

	test('A group copied on one page is pasted as a group on another', async ({ page }) => {
		const first = await readShapes(page)
		const firstGroups = await groupsOf(page)
		await click(page, ON_GA)
		expect((await selectedIds(page)).sort()).toEqual(['ga', 'gp'])
		await copyShortcut(page)
		await switchPage(page, 'p2')
		await hover(page, { x: 800, y: 400 })
		await pasteShortcut(page)
		const pasted = await readShapes(page)
		expect(pasted.map((s) => s.kind)).toEqual(['crewBar', 'postIt'])
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(1)
		const group = groups[0]?.id
		expect(group).not.toBe('g')
		for (const shape of pasted) {
			expect(shape.group).toBe(group)
			expect(['ga', 'gp']).not.toContain(shape.id)
		}
		const at = await lastPasteInDocument(page)
		const center = centerOfBox(pasted)
		expect(center.x).toBeCloseTo(at.x, 2)
		expect(center.y).toBeCloseTo(at.y, 2)
		expect((await selectedIds(page)).sort()).toEqual(pasted.map((s) => s.id).sort())
		expect(await pageShapes(page, 'page-0')).toEqual(first)
		const doc = await readDocument(page)
		expect(doc.pages?.find((p) => p.id === 'page-0')?.groups).toEqual(firstGroups)
	})

	test('Undoing a paste on another page', async ({ page }) => {
		const first = await readShapes(page)
		const pasted = await copyAndPasteOnSecond(page, ON_C)
		expect(pasted.map((s) => s.kind)).toEqual(['crewBar'])
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect(await readShapes(page)).toEqual([])
		expect(await pageShapes(page, 'page-0')).toEqual(first)
		await redo(page)
		expect(await currentPage(page)).toBe('p2')
		const back = await readShapes(page)
		expect(back.map((s) => s.kind)).toEqual(['crewBar'])
		expect(back[0]?.id).toBe(pasted[0]?.id)
		// Undo and redo select nothing (`undo-redo`, "Duplicating, pasting and cutting are undo steps").
		expect(await selectedIds(page)).toEqual([])
	})

	test('Undoing a paste from the page of the copy', async ({ page }) => {
		const first = await readShapes(page)
		expect(await copyAndPasteOnSecond(page, ON_C)).toHaveLength(1)
		await switchPage(page, 'page-0')
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect(await readShapes(page)).toEqual([])
		expect(await pageShapes(page, 'page-0')).toEqual(first)
	})
})

test.describe('A copied connector keeps the attachments it can', () => {
	type Ends = {
		from: { x: number; y: number; shape?: string }
		to: { x: number; y: number; shape?: string }
	}
	const ends = async (page: import('@playwright/test').Page, id: string) =>
		((await readShape(page, id)) as unknown as { connector: Ends }).connector

	/** Rectangles A at (100, 100) and B at (400, 300) joined by k, the magnet and guides off. */
	const joined: Document = {
		shapes: [
			rect('A', 100, 100),
			rect('B', 400, 300),
			connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
		],
		settings: { nonOverlap: false, guides: false },
	} as Document

	const ids = async (page: import('@playwright/test').Page) =>
		(await readShapes(page)).map((s) => s.id)
	const added = async (page: import('@playwright/test').Page, before: string[]) =>
		(await ids(page)).filter((id) => !before.includes(id))
	const kindOf = async (page: import('@playwright/test').Page, id: string) =>
		(await readShape(page, id)).kind

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, joined)
	})

	const selectAllThree = async (page: import('@playwright/test').Page) => {
		await drag(page, { x: 570, y: 410 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
	}

	test('A duplicate of two joined elements and their connector stays joined', async ({ page }) => {
		await selectAllThree(page)
		const before = await ids(page)
		const original = await readShape(page, 'k')
		await duplicateShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const k = fresh[2] ?? ''
		expect(await kindOf(page, k)).toBe('connector')
		const e = await ends(page, k)
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		expect([e.from.x, e.from.y]).toEqual([284, 174])
		expect([e.to.x, e.to.y]).toEqual([424, 374])
		expect(await readShape(page, 'k')).toEqual(original)
	})

	test('A connector duplicated alone has free ends', async ({ page }) => {
		await click(page, { x: 330, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		const before = await ids(page)
		await duplicateShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(1)
		const e = await ends(page, fresh[0] ?? '')
		expect(e.from).toEqual({ x: 284, y: 174 })
		expect(e.to).toEqual({ x: 424, y: 374 })
	})

	test('A copy of a connector with one of its elements keeps that end', async ({ page }) => {
		await click(page, { x: 180, y: 150 })
		await click(page, { x: 330, y: 250 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'k'])
		await copyShortcut(page)
		const before = await ids(page)
		await hover(page, { x: 900, y: 700 })
		await pasteShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(2)
		const [a, k] = [fresh[0] ?? '', fresh[1] ?? '']
		const pasted = await readShape(page, a)
		const [dx, dy] = [pasted.x - 100, pasted.y - 100]
		const e = await ends(page, k)
		expect(e.from).toMatchObject({ shape: a, x: 260 + dx, y: 150 + dy })
		expect(e.to).toEqual({ x: 400 + dx, y: 350 + dy })
	})

	test('Copying joined shapes copies no connector', async ({ page }) => {
		await click(page, { x: 180, y: 150 })
		await click(page, { x: 480, y: 350 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await copyShortcut(page)
		const before = await ids(page)
		await hover(page, { x: 900, y: 700 })
		await pasteShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(2)
		for (const id of fresh) expect(await kindOf(page, id)).toBe('shapeRect')
	})

	test('A copy pasted on another page keeps its attachments', async ({ page }) => {
		await seed(page, {
			...paged(joined.shapes, [{ id: 'page-5', name: 'Page 2', shapes: [] }]),
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await selectAllThree(page)
		await copyShortcut(page)
		const first = await readShapes(page)
		await switchPage(page, 'page-5')
		await hover(page, { x: 600, y: 400 })
		await pasteShortcut(page)
		const fresh = await ids(page)
		expect(fresh).toHaveLength(3)
		for (const id of fresh) expect(['A', 'B', 'k']).not.toContain(id)
		const e = await ends(page, fresh[2] ?? '')
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		expect(await pageShapes(page, 'page-0')).toEqual(first)
	})

	test('A cut deletes the connectors of the cut shapes', async ({ page }) => {
		await click(page, { x: 180, y: 150 })
		expect(await selectedIds(page)).toEqual(['A'])
		const history = await readHistory(page)
		await cutShortcut(page)
		expect(await ids(page)).toEqual(['B'])
		expect((await readHistory(page)).undo).toBe(history.undo + 1)
		await hover(page, { x: 900, y: 700 })
		await pasteShortcut(page)
		const fresh = await added(page, ['B'])
		expect(fresh).toHaveLength(1)
		expect(await kindOf(page, fresh[0] ?? '')).toBe('shapeRect')
	})

	test('An Alt drag of joined elements keeps them joined', async ({ page }) => {
		await selectAllThree(page)
		const originals = await Promise.all(['A', 'B', 'k'].map((id) => readShape(page, id)))
		const before = await ids(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 180, y: 150 }, { x: 380, y: 150 })
		await page.keyboard.up('Alt')
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const e = await ends(page, fresh[2] ?? '')
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		expect(await Promise.all(['A', 'B', 'k'].map((id) => readShape(page, id)))).toEqual(originals)
		await undo(page)
		expect(await ids(page)).toEqual(before)
	})

	test('An end that names no copied shape is pasted free', async ({ page }) => {
		await seed(page, { shapes: [] })
		const k = {
			...connector('c0', { x: 300, y: 300 }, { x: 500, y: 400 }),
			x: 300,
			y: 300,
			w: 200,
			h: 100,
		}
		k.connector.to = { x: 500, y: 400, shape: 'c9', anchor: 'left' }
		await hover(page, { x: 600, y: 600 })
		await pasteText(page, copyTextOf([k as Shape]))
		const fresh = await ids(page)
		expect(fresh).toHaveLength(1)
		const e = await ends(page, fresh[0] ?? '')
		const pasted = await readShape(page, fresh[0] ?? '')
		expect(e.to.shape).toBeUndefined()
		// The end keeps its point, moved by the offset of the paste with the start.
		expect(e.to.x - e.from.x).toBe(200)
		expect(e.to.y - e.from.y).toBe(100)
		expect([pasted.x, pasted.y]).toEqual([e.from.x, e.from.y])
		expect(await fileAlert(page)).toBeNull()
	})
})

test.describe('A copy keeps the document color references it can', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const skyPostIt = (): Shape => ({
		...postIt('P', 300, 300, 200, 200, 'Plan'),
		textColor: '#336699',
		colorRefs: { textColor: 2 },
	})

	test('The copy holds the references', async ({ page }) => {
		await seed(page, { shapes: [skyPostIt()], documentColors: SKY })
		await click(page, { x: 400, y: 400 })
		await copyShortcut(page)
		const fragment = await copiedFragment(page)
		expect(fragment?.shapes[0]).toMatchObject({
			textColor: '#336699',
			colorRefs: { textColor: 2 },
		})
		expect(await copiedText(page)).not.toContain('documentColors')
	})

	test('Paste within the document keeps the reference', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...rect('R', 300, 300), stroke: '#336699', colorRefs: { stroke: 2 } }],
			documentColors: SKY,
		})
		await click(page, { x: 380, y: 350 })
		await copyShortcut(page)
		await hover(page, { x: 700, y: 500 })
		await pasteShortcut(page)
		const [copy] = await selectedIds(page)
		expect(copy).not.toBe('R')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		await expect(part(page, copy ?? '', 'body')).toHaveAttribute('stroke', '#aa3300')
	})

	test('Duplicate keeps the reference', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...turf('T', 300, 200, 393, 112), iconFill: '#336699', colorRefs: { iconFill: 2 } },
			],
			documentColors: SKY,
		})
		await click(page, { x: 500, y: 250 })
		expect(await selectedIds(page)).toEqual(['T'])
		await duplicateShortcut(page)
		const [copy] = await selectedIds(page)
		expect(copy).not.toBe('T')
		expect(await readShape(page, copy ?? '')).toMatchObject({
			iconFill: '#336699',
			colorRefs: { iconFill: 2 },
		})
	})

	test('Paste into a document whose slot differs drops the reference', async ({ page }) => {
		await seed(page, { shapes: [skyPostIt()], documentColors: SKY })
		await click(page, { x: 400, y: 400 })
		await copyShortcut(page)
		const other = {
			...postIt('Q', 100, 100, 200, 200, 'Other'),
			textColor: '#aa3300',
			colorRefs: { textColor: 2 },
		}
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [other], documentColors: [{ slot: 2, hex: '#aa3300' }] } }),
		)
		await hover(opened, { x: 700, y: 500 })
		await pasteShortcut(opened)
		const [copy] = await selectedIds(opened)
		const pasted = await readShape(opened, copy ?? '')
		expect(pasted.textColor).toBe('#336699')
		expect(pasted).not.toHaveProperty('colorRefs')
		await expect.poll(() => textColorOf(opened, copy ?? '')).toBe('rgb(51, 102, 153)')
		expect(await readShape(opened, 'Q')).toMatchObject({
			textColor: '#aa3300',
			colorRefs: { textColor: 2 },
		})
	})

	test('Paste into a document with the same slot keeps the reference', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...connector('L', { x: 300, y: 300 }, { x: 600, y: 300 }),
					stroke: '#336699',
					colorRefs: { stroke: 2 },
				},
			],
			documentColors: SKY,
		})
		await click(page, { x: 450, y: 300 })
		expect(await selectedIds(page)).toEqual(['L'])
		await copyShortcut(page)
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [], documentColors: SKY } }),
		)
		await hover(opened, { x: 700, y: 500 })
		await pasteShortcut(opened)
		const [copy] = await selectedIds(opened)
		expect(await readShape(opened, copy ?? '')).toMatchObject({
			stroke: '#336699',
			colorRefs: { stroke: 2 },
		})
	})
})

test.describe('The text size travels with its element', () => {
	test('Copy and paste keep the size', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 300, 300, 200, 200, 'Plan'), fontSize: 24 }] })
		await click(page, { x: 400, y: 400 })
		const before = await readShapes(page)
		await copyShortcut(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(copy.fontSize).toBe(24)
		expect(await fontSizeOf(page, copy.id)).toBe(24)
	})

	test('Duplicate keeps the size', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'C',
					kind: 'crewGovernance',
					x: 300,
					y: 300,
					w: 303,
					h: 44,
					text: 'Ops',
					fontSize: 20,
				},
			],
		})
		await click(page, { x: 450, y: 322 })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no duplicate')
		expect(copy.fontSize).toBe(20)
	})

	test('A pasted element with no size holds none', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
		const before = await readShapes(page)
		await copyShortcut(page)
		await hover(page, { x: 900, y: 500 })
		await pasteShortcut(page)
		const [copy] = await addedSince(page, before)
		if (!copy) throw new Error('no copy was pasted')
		expect(copy.fontSize).toBeUndefined()
	})
})

test.describe('A copied connector keeps its edited path', () => {
	type Route = [number, number][]
	const routeOf = async (page: import('@playwright/test').Page, id: string): Promise<Route> =>
		((await readShape(page, id)) as unknown as { connector: { points: Route } }).connector.points
	const ends = async (page: import('@playwright/test').Page, id: string) =>
		(
			(await readShape(page, id)) as unknown as {
				connector: { from: { shape?: string }; to: { shape?: string } }
			}
		).connector
	const ids = async (page: import('@playwright/test').Page) =>
		(await readShapes(page)).map((s) => s.id)
	const added = async (page: import('@playwright/test').Page, before: string[]) =>
		(await ids(page)).filter((id) => !before.includes(id))
	/** `route` moved by (`dx`, `dy`), each point within a hundredth of `got`. */
	const expectShifted = (got: Route, route: Route, dx: number, dy: number) => {
		expect(got).toHaveLength(route.length)
		for (const [i, [x, y]] of route.entries()) {
			expect(Math.abs((got[i]?.[0] ?? 0) - (x + dx)), `x of ${i}`).toBeLessThanOrEqual(0.01)
			expect(Math.abs((got[i]?.[1] ?? 0) - (y + dy)), `y of ${i}`).toBeLessThanOrEqual(0.01)
		}
	}
	const SPEC: Route = SPEC_ROUTE.map((p): [number, number] => [p.x, p.y])

	/** A and B joined by the edited curve k of the specs, all three selected; magnet, guides off. */
	const allThree = async (page: import('@playwright/test').Page) => {
		await seed(page, {
			shapes: [rect('A', 100, 100), rect('B', 380, 260), curveAB('k', SPEC_PATH)],
			settings: { nonOverlap: false, guides: false, snap: false },
		} as Document)
		await drag(page, { x: 570, y: 410 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
	}

	test('A duplicate keeps the edited curve', async ({ page }) => {
		const curve = connector('k', { x: 300, y: 300 }, { x: 500, y: 300 }, 'curve')
		curve.connector.path = {
			start: [50, 0],
			end: [-50, 0],
			knots: [{ x: 400, y: 200, in: [-25, 0], out: [25, 0] }],
		}
		await seed(page, {
			shapes: [curve],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 359.38, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		const original = await readShape(page, 'k')
		const route = await routeOf(page, 'k')
		expect(route).toHaveLength(7)
		const before = await ids(page)
		await duplicateShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(1)
		expectShifted(await routeOf(page, fresh[0] ?? ''), route, 24, 24)
		expect(await readShape(page, 'k')).toEqual(original)
	})

	test('Copy and paste keep the edited curve', async ({ page }) => {
		await allThree(page)
		await copyShortcut(page)
		expect(await copiedText(page)).toContain('"path"')
		const before = await ids(page)
		await hover(page, { x: 900, y: 700 })
		await pasteShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const k = fresh[2] ?? ''
		const e = await ends(page, k)
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		const a = await readShape(page, fresh[0] ?? '')
		const [dx, dy] = [a.x - 100, a.y - 100]
		expect(dx !== 0 || dy !== 0).toBe(true)
		expectShifted(await routeOf(page, k), SPEC, dx, dy)
	})

	test('An Alt drag on another shape keeps the edited curve', async ({ page }) => {
		await allThree(page)
		const original = await readShape(page, 'k')
		const before = await ids(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 180, y: 130 }, { x: 380, y: 130 })
		await page.keyboard.up('Alt')
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const k = fresh[2] ?? ''
		const e = await ends(page, k)
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		expectShifted(await routeOf(page, k), SPEC, 200, 0)
		expect(await readShape(page, 'k')).toEqual(original)
	})
})

test.describe('A copied connector keeps its edited right-angle route', () => {
	type Route = [number, number][]
	const routeOf = async (page: import('@playwright/test').Page, id: string): Promise<Route> =>
		((await readShape(page, id)) as unknown as { connector: { points: Route } }).connector.points
	const waypointsOf = async (page: import('@playwright/test').Page, id: string) =>
		((await readShape(page, id)) as unknown as { connector: { waypoints?: Route } }).connector
			.waypoints
	const ends = async (page: import('@playwright/test').Page, id: string) =>
		(
			(await readShape(page, id)) as unknown as {
				connector: { from: { shape?: string }; to: { shape?: string } }
			}
		).connector
	const ids = async (page: import('@playwright/test').Page) =>
		(await readShapes(page)).map((s) => s.id)
	const added = async (page: import('@playwright/test').Page, before: string[]) =>
		(await ids(page)).filter((id) => !before.includes(id))
	const shifted = (route: Route, dx: number, dy: number): Route =>
		route.map(([x, y]): [number, number] => [x + dx, y + dy])
	/** The manual route with one inserted point (330, 220) between A and B. */
	const INSERTED: Route = [
		[330, 150],
		[330, 220],
		[330, 350],
	]
	const ROUTE: Route = [[260, 150], ...INSERTED, [400, 350]]

	/** A and B joined by the edited right-angle connector k, all three selected; magnet off. */
	const allThree = async (page: import('@playwright/test').Page) => {
		await seed(page, {
			shapes: [rect('A', 100, 100), rect('B', 400, 300), elbowAB('k', INSERTED)],
			settings: { nonOverlap: false, guides: false, snap: false },
		} as Document)
		expect(await routeOf(page, 'k')).toEqual(ROUTE)
		await drag(page, { x: 590, y: 430 }, { x: 90, y: 90 })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B', 'k'])
	}

	test('A duplicate keeps the edited right-angle route', async ({ page }) => {
		const elbow = connector('k', { x: 300, y: 300 }, { x: 500, y: 300 })
		elbow.connector.waypoints = [
			[300, 200],
			[500, 200],
		]
		await seed(page, {
			shapes: [elbow],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 300, y: 270 })
		expect(await selectedIds(page)).toEqual(['k'])
		const original = await readShape(page, 'k')
		const route = await routeOf(page, 'k')
		expect(route).toEqual([
			[300, 300],
			[300, 200],
			[500, 200],
			[500, 300],
		])
		const before = await ids(page)
		await duplicateShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(1)
		expect(await routeOf(page, fresh[0] ?? '')).toEqual(shifted(route, 24, 24))
		expect(await readShape(page, 'k')).toEqual(original)
	})

	test('Copy and paste keep the edited right-angle route', async ({ page }) => {
		await allThree(page)
		await copyShortcut(page)
		expect(await copiedText(page)).toContain('"waypoints"')
		const before = await ids(page)
		await hover(page, { x: 900, y: 700 })
		await pasteShortcut(page)
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const k = fresh[2] ?? ''
		const e = await ends(page, k)
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		const a = await readShape(page, fresh[0] ?? '')
		const [dx, dy] = [a.x - 100, a.y - 100]
		expect(dx !== 0 || dy !== 0).toBe(true)
		expect(await waypointsOf(page, k)).toContainEqual([330 + dx, 220 + dy])
		expect(await routeOf(page, k)).toEqual(shifted(ROUTE, dx, dy))
	})

	test('An Alt drag on another shape keeps the edited right-angle route', async ({ page }) => {
		await allThree(page)
		const original = await readShape(page, 'k')
		const before = await ids(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 180, y: 130 }, { x: 380, y: 130 })
		await page.keyboard.up('Alt')
		const fresh = await added(page, before)
		expect(fresh).toHaveLength(3)
		const k = fresh[2] ?? ''
		const e = await ends(page, k)
		expect([e.from.shape, e.to.shape]).toEqual([fresh[0], fresh[1]])
		expect(await routeOf(page, k)).toEqual(shifted(ROUTE, 200, 0))
		expect(await readShape(page, 'k')).toEqual(original)
	})
})
