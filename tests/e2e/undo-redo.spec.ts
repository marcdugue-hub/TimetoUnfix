import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { SYSTEM_STACK } from '../../apps/editor/src/app/text/fonts'
import type { Document, Group, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	AUTO_ROUTE,
	armTool,
	avatar,
	BASES_ONLY,
	bar,
	base,
	boardBackground,
	chooseBackground,
	chooseFill,
	chooseFrameRatio,
	chooseLanguage,
	choosePostItColor,
	click,
	copyShortcut,
	createPage,
	createShape,
	currentPage,
	curveAB,
	cutShortcut,
	deletePage,
	drag,
	dragRect,
	dragShapeBy,
	drawFrom,
	drawLasso,
	drawnOrder,
	duplicatePage,
	duplicateShortcut,
	ELBOW_AB,
	editingId,
	editorSelection,
	editorText,
	elbowAB,
	fontFamilyOf,
	fontSizeOf,
	frame,
	jpeg300x200,
	labelGaps,
	make,
	markerOf,
	modifier,
	moveTo,
	openBackgroundDialog,
	openEditor,
	openFile,
	openPageList,
	openPanel,
	openProperties,
	outlineOf,
	pageAction,
	pageCreateRow,
	paged,
	pagedWithBackgrounds,
	pageIds,
	pageList,
	pageNames,
	pageShapes,
	part,
	pasteData,
	pasteShortcut,
	pasteText,
	png200x100,
	postIt,
	presentShortcut,
	press,
	pressBehaviorSwitch,
	pressEscape,
	pressedTools,
	propertiesAuthor,
	propertiesTitle,
	readCamera,
	readDocument,
	readGuides,
	readHistory,
	readPresentation,
	readRoute,
	readSequence,
	readShape,
	readShapes,
	readTextSizes,
	redo,
	redoCtrlY,
	release,
	renamePage,
	reorderPage,
	rotateTo,
	rotationHandle,
	SPEC_PATH,
	SPEC_ROUTE,
	saveFile,
	seed,
	selectAllShortcut,
	selectedIds,
	setCamera,
	setProperties,
	setTextSizes,
	sizePlus,
	slideButton,
	switchPage,
	textColorOf,
	textFile,
	textPoint,
	toScreen,
	turf,
	turnedCenterOf,
	typeRowSize,
	undo,
	valignButton,
	WORLD,
	watchClipboard,
	wheel,
	words,
} from './helpers'
import { readDocumentColors, setDocumentColors } from './helpers/document-colors'

/** A group of the fixture, and the same shape in a group. */
function group(id: string, parent?: string): Group {
	return parent === undefined ? { id } : { id, parent }
}
function inGroup(shape: Shape, id: string): Shape {
	return { ...shape, group: id }
}

/** Two free bars `a` (300, 200) and `b` (300, 300), far from the Bases of WORLD. */
const TWO_FREE: Document = {
	shapes: [bar('a', undefined, 300, 200, 120, 40), bar('b', undefined, 300, 300, 120, 40)],
}

/** The same two bars, in the group `g`. */
const GROUPED: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'g'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'g'),
	],
	groups: [group('g')],
}

/** The outer group `o` holds the inner group `i` (`a`, `b`) and the two Turfs `t` and `u`. */
const NESTED: Document = {
	shapes: [
		inGroup(bar('a', undefined, 300, 200, 120, 40), 'i'),
		inGroup(bar('b', undefined, 300, 300, 120, 40), 'i'),
		inGroup(turfAt('t', 300, 400), 'o'),
		inGroup(turfAt('u', 300, 500), 'o'),
	],
	groups: [group('o'), group('i', 'o')],
}
function turfAt(id: string, x: number, y: number): Shape {
	return { id, kind: 'turf', x, y, w: 300, h: 60 }
}

const A = { x: 360, y: 220 }
const groupShortcut = async (page: Page) => {
	const mod = await modifier(page)
	await page.keyboard.press(`${mod}+g`)
}
const _ungroupShortcut = async (page: Page) => {
	const mod = await modifier(page)
	await page.keyboard.press(`${mod}+Shift+g`)
}
const groupsOf = async (page: Page) => (await readDocument(page)).groups ?? []

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

const xy = async (page: import('@playwright/test').Page, id: string) => {
	const s = await readShape(page, id)
	return [s.x, s.y]
}

/**
 * Presses on a document point with Alt held, drags to another and releases; with `cancel`, presses
 * Escape while the button is still down, as the user does to abandon a duplicate drag.
 */
async function altDrag(
	page: Page,
	from: { x: number; y: number },
	to: { x: number; y: number },
	opts: { cancel?: boolean } = {},
): Promise<void> {
	const a = await toScreen(page, from)
	const b = await toScreen(page, to)
	await page.keyboard.down('Alt')
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	await page.mouse.move(b.x, b.y, { steps: 12 })
	if (opts.cancel) await pressEscape(page)
	await page.mouse.up()
	await page.keyboard.up('Alt')
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, WORLD)
})

test.describe('One gesture is one undo step', () => {
	test('Undo restores a moved Base and its members', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 170 })
		expect(await xy(page, 'A')).toEqual([130, 70])
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		expect(await xy(page, 'm1')).toEqual([150, 180])
		expect(await xy(page, 'o1')).toEqual([60, 230])
	})

	test('Undo of a stopped move restores the start', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, B_OUTLINE)
		expect((await readShape(page, 'A')).x).toBeLessThan(500)
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('Redo restores the exact stopped position', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, B_OUTLINE)
		const stopped = await xy(page, 'A')
		await undo(page)
		await redo(page)
		expect(await xy(page, 'A')).toEqual(stopped)
		const [a, b] = await Promise.all([readShape(page, 'A'), readShape(page, 'B')])
		expect(b.x - (a.x + a.w)).toBeGreaterThanOrEqual(-1e-6)
	})

	test('Undo restores a nested tree', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 500, 400),
				{ ...turf('T', 130, 140, 300, 120), parent: 'A' },
				bar('C', 'T', 180, 170, 200, 40),
				{ id: 'V', kind: 'avatar', parent: 'C', x: 260, y: 160, w: 20, h: 20 },
			],
			settings: { nonOverlap: false },
		})
		const before = await readShapes(page)
		// The left of the outline of the Base, away from the Turf.
		await drag(page, { x: 100, y: 300 }, { x: 160, y: 340 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 320, y: 200 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Undo of a move that reparented a shape gives back the former parent', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 300, 300),
				base('B', 600, 100, 300, 300),
				bar('C', 'A', 150, 200, 200, 40),
			],
			settings: { nonOverlap: false, guides: false },
		})
		await drag(page, { x: 250, y: 220 }, { x: 750, y: 220 })
		expect((await readShape(page, 'C')).parent).toBe('B')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'A', x: 150, y: 200 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect(await readShape(page, 'C')).toMatchObject({ parent: 'B', x: 650, y: 200 })
	})

	test('Undo of a moved selection is one step', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, C_OUTLINE, { shift: true })
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		expect(await xy(page, 'C')).toEqual([100, 400])
		expect(await xy(page, 'm1')).toEqual([150, 180])
	})

	test('A creation is one step and arming a tool adds none', async ({ page }) => {
		await armTool(page, 'crewBar')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		await click(page, { x: 800, y: 600 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toHaveLength(WORLD.shapes.length)
	})

	test('A deletion is one step, whatever the number of shapes', async ({ page }) => {
		await click(page, A_OUTLINE)
		await page.keyboard.press('Delete')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(WORLD.shapes.map((s) => s.id))
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Several gestures undo in reverse order', async ({ page }) => {
		await seed(page, BASES_ONLY)
		const seen: number[] = []
		for (const dx of [20, 30, 40]) {
			// A press on the outline, away from the handles of the now selected Base.
			const at = outlineOf(await readShape(page, 'A'))
			await drag(page, at, { x: at.x + dx, y: at.y })
			seen.push((await readShape(page, 'A')).x)
		}
		expect(seen).toEqual([120, 150, 190])
		const back: number[] = []
		for (let i = 0; i < 3; i++) {
			await undo(page)
			back.push((await readShape(page, 'A')).x)
		}
		expect(back).toEqual([150, 120, 100])
	})

	test('Undo restores a resized Base and its members', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect((await readShape(page, 'm1')).w).not.toBe(100)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180, w: 100, h: 40 })
		expect(await readShape(page, 'o1')).toMatchObject({ x: 60, y: 230, w: 280, h: 30 })
	})

	test('Redo restores the scaled members', async ({ page }) => {
		await click(page, A_OUTLINE)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		const after = await Promise.all(['A', 'm1', 'o1'].map((id) => readShape(page, id)))
		await undo(page)
		await redo(page)
		expect(await Promise.all(['A', 'm1', 'o1'].map((id) => readShape(page, id)))).toEqual(after)
	})

	test('A move with guides is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 500, 300, 60, 40)],
		})
		await drag(page, { x: 150, y: 120 }, { x: 554, y: 120 })
		expect((await readShape(page, 'A')).x).toBe(500)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect((await readGuides(page)).lines).toEqual([])
		await redo(page)
		expect((await readShape(page, 'A')).x).toBe(500)
	})

	test('An arrow press is one undo step', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		expect((await readShape(page, 'A')).x).toBeCloseTo(102, 6)
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(101, 6)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 1 })
	})

	test('Each arrow press is its own step', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 100, 40)] })
		await click(page, { x: 350, y: 320 })
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
		expect((await readShape(page, 'C')).y).toBeCloseTo(303, 6)
		const seen: number[] = []
		for (let i = 0; i < 3; i++) {
			await undo(page)
			seen.push((await readShape(page, 'C')).y)
		}
		expect(seen).toEqual([302, 301, 300])
	})

	test('Redo of an arrow press gives the moved position back', async ({ page }) => {
		await click(page, A_OUTLINE)
		await page.keyboard.press('ArrowRight')
		expect((await readShape(page, 'A')).x).toBeCloseTo(101, 6)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(100, 6)
		await redo(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(101, 6)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('A snapped drag is one undo step', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 153, y: 123 }, { x: 166, y: 116 })
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'f')).toMatchObject({ x: 103, y: 103 })
		await redo(page)
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
	})
})

test.describe('Canceled gestures leave no step', () => {
	test('Canceled drag adds nothing to the history', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await press(page, B_OUTLINE)
		await moveTo(page, { x: 560, y: 200 })
		await pressEscape(page)
		await release(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		expect(await xy(page, 'B')).toEqual([500, 100])
	})

	test('Canceled drag keeps the redo stack', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		await press(page, B_OUTLINE)
		await moveTo(page, { x: 560, y: 200 })
		await pressEscape(page)
		await release(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(130, 6)
	})

	test('A canceled duplicate drag adds no step and keeps the redo stack', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 300, 44)] })
		// One gesture first, so that the redo stack holds something the cancel must keep.
		await drag(page, { x: 350, y: 320 }, { x: 420, y: 320 })
		expect((await readShape(page, 'C')).x).toBeCloseTo(370, 6)
		await undo(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await altDrag(page, { x: 350, y: 320 }, { x: 550, y: 320 }, { cancel: true })
		expect(await readShapes(page)).toEqual([await readShape(page, 'C')])
		expect((await readShape(page, 'C')).x).toBeCloseTo(300, 6)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		// The redo is the move, not the canceled duplicate drag.
		expect((await readShape(page, 'C')).x).toBeCloseTo(370, 6)
		expect((await readShapes(page)).length).toBe(1)
	})

	test('A canceled Base resize restores the members', async ({ page }) => {
		// One gesture first, so that undo has something to revert after the canceled resize.
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await xy(page, 'A')).toEqual([130, 100])
		await press(page, { x: 330, y: 300 })
		await moveTo(page, { x: 430, y: 350 })
		expect((await readShape(page, 'm1')).x).toBeGreaterThan(180)
		await pressEscape(page)
		await release(page)
		// The Base and both members are back where the move had put them.
		expect(await readShape(page, 'A')).toMatchObject({ x: 130, y: 100, w: 200, h: 200 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 180, y: 180, w: 100, h: 40 })
		expect(await readShape(page, 'o1')).toMatchObject({ x: 90, y: 230, w: 280, h: 30 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		// Undo reverts the move, not the canceled resize.
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('A canceled Turf resize restores its tree', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 200, 100),
				{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'B', x: 170, y: 130, w: 20, h: 20 },
			],
		})
		// One gesture first, so that undo has something to revert after the canceled resize.
		await drag(page, { x: 280, y: 110 }, { x: 300, y: 110 })
		expect((await readShape(page, 'T')).x).toBe(120)
		await click(page, { x: 300, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		const before = await readShapes(page)
		await press(page, { x: 320, y: 200 })
		await moveTo(page, { x: 420, y: 260 })
		expect((await readShape(page, 'B')).w).toBeGreaterThan(80)
		await pressEscape(page)
		await release(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		// Undo reverts the move, not the canceled resize.
		await undo(page)
		expect((await readShape(page, 'T')).x).toBe(100)
	})
})

test.describe('Rotating a shape is one undo step', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 400 })
	})

	test('Undo gives the former angle back', async ({ page }) => {
		const centre = await turnedCenterOf(page, 'P')
		const before = await readShape(page, 'P')
		await rotateTo(page, 'P', 30)
		expect((await readShape(page, 'P')).angle ?? 0).toBeCloseTo(30, 2)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		// Whatever the number of pointer moves, one gesture is one step.
		await undo(page)
		expect(await readShape(page, 'P')).toEqual(before)
		const upright = await turnedCenterOf(page, 'P')
		expect(upright.x).toBeCloseTo(centre.x, 6)
		expect(upright.y).toBeCloseTo(centre.y, 6)
		await redo(page)
		expect((await readShape(page, 'P')).angle ?? 0).toBeCloseTo(30, 2)
		const after = await turnedCenterOf(page, 'P')
		expect(after.x).toBeCloseTo(centre.x, 6)
		expect(after.y).toBeCloseTo(centre.y, 6)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A canceled rotation adds no step and keeps the redo stack', async ({ page }) => {
		await rotateTo(page, 'P', 30)
		const turned = await readShape(page, 'P')
		await undo(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		// A second rotation, canceled with Escape: nothing is added and the redo stack stays.
		const handle = await rotationHandle(page)
		expect(handle).not.toBeNull()
		const centre = await turnedCenterOf(page, 'P')
		await press(page, { x: handle?.x ?? 0, y: handle?.y ?? 0 })
		await moveTo(page, { x: centre.x + 40, y: centre.y - 120 })
		await pressEscape(page)
		await release(page)
		expect((await readShape(page, 'P')).angle).toBeUndefined()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		const again = await readShape(page, 'P')
		expect(again.angle ?? 0).toBeCloseTo(turned.angle ?? 0, 2)
		expect(again.x).toBeCloseTo(turned.x, 6)
		expect(again.y).toBeCloseTo(turned.y, 6)
	})
})

test.describe('Redo and its shortcuts', () => {
	test('Redo with the platform shortcut', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		await redo(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(130, 6)
	})

	test('Redo with Ctrl+Y', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		await redoCtrlY(page)
		expect((await readShape(page, 'A')).x).toBeCloseTo(130, 6)
	})

	test('New gesture clears redo', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		await drag(page, B_OUTLINE, { x: 500, y: 240 })
		const before = await readShapes(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(before)
		expect((await readHistory(page)).redo).toBe(0)
	})

	test('Undo with an empty history does nothing', async ({ page }) => {
		const before = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(before)
	})
})

test.describe('Selection, camera and settings are not undo steps', () => {
	test('Select all is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await selectAllShortcut(page)
		expect((await selectedIds(page)).length).toBeGreaterThan(1)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('Arming a tool is skipped', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await armTool(page, 'crewBar')
		await pressEscape(page)
		expect(await pressedTools(page)).toEqual([])
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('Switching the language is skipped', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await chooseLanguage(page, 'fr')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('properties-button')).toHaveAttribute('aria-label', 'Propriétés')
		// The language the user chose is recorded, and the undo left it alone.
		expect((await readDocument(page)).language).toBe('fr')
	})

	test('Switching the language keeps the redo stack', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await chooseLanguage(page, 'fr')
		expect((await readDocument(page)).language).toBe('fr')
		// The change of language cleared nothing: one redo gives the drag back.
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect(await xy(page, 'A')).toEqual([130, 100])
		expect((await readDocument(page)).language).toBe('fr')
	})

	test('Selection changes are skipped', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await click(page, B_OUTLINE)
		await click(page, { x: 800, y: 650 })
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('Camera moves are skipped', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await wheel(page, { x: 400, y: 300 }, { y: 80 })
		await wheel(page, { x: 400, y: 300 }, { y: -100 }, { ctrl: true })
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
	})

	test('Undo does not revert the setting', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await pressBehaviorSwitch(page, 'non-overlap-switch')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'false')
	})

	test('The member scaling switch is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(page.getByTestId('scale-members-switch')).toHaveAttribute('aria-checked', 'false')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('scale-members-switch')).toHaveAttribute('aria-checked', 'false')
	})
	test('The grid switch is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(page.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'true')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'true')
	})

	test('The snap switch is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await expect(page.getByTestId('snap-toggle')).toHaveAttribute('aria-checked', 'true')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('snap-toggle')).toHaveAttribute('aria-checked', 'true')
	})

	test('The shadows switch is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(page.getByTestId('shadows-switch')).toHaveAttribute('aria-checked', 'false')
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('shadows-switch')).toHaveAttribute('aria-checked', 'false')
	})

	test('Editing the properties is not an undo step', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await xy(page, 'A')).toEqual([130, 100])
		await setProperties(page, {
			title: 'Plan 2027',
			author: 'Alice',
			description: 'La revue de mars',
		})
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		// The step of the shapes is undone; the three properties are still what the dialog wrote,
		// and the step is left to redo.
		expect(await xy(page, 'A')).toEqual([100, 100])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		expect((await readDocument(page)).description).toBe('La revue de mars')
		await openProperties(page)
		await expect(propertiesTitle(page)).toHaveValue('Plan 2027')
		await expect(propertiesAuthor(page)).toHaveValue('Alice')
	})
})

test.describe('Creating and deleting shapes are undo steps', () => {
	const ids = async (page: Page) => (await readShapes(page)).map((x) => x.id)

	test('Undo removes a created shape', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const made = (await readShapes(page))[0]
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
		await expect(page.getByTestId(`shape-${made?.id}`)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Redo brings back the same created shape', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		const before = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Undo of a deletion restores the paint position', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('b1', undefined, 100, 100, 200, 40),
				bar('b2', undefined, 100, 200, 200, 40),
				bar('b3', undefined, 100, 300, 200, 40),
			],
		})
		await click(page, { x: 200, y: 220 })
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['b1', 'b3'])
		await undo(page)
		expect(await ids(page)).toEqual(['b1', 'b2', 'b3'])
		expect(await readShape(page, 'b2')).toMatchObject({ x: 100, y: 200 })
	})

	test('Undo of a Base deletion restores its members', async ({ page }) => {
		await click(page, A_OUTLINE)
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['B', 'C'])
		await undo(page)
		expect(await ids(page)).toEqual(WORLD.shapes.map((x) => x.id))
		expect(await readShape(page, 'm1')).toMatchObject({ parent: 'A', x: 150, y: 180 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Undo of a Crew deletion restores its avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				bar('C', 'A', 150, 200, 300, 40),
				{ id: 'V1', kind: 'avatar', parent: 'C', x: 200, y: 210, w: 20, h: 20 },
				{ id: 'V2', kind: 'avatar', parent: 'C', x: 250, y: 210, w: 20, h: 20 },
			],
		})
		await click(page, { x: 320, y: 220 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Delete')
		expect(await ids(page)).toEqual(['A'])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await ids(page)).toEqual(['A', 'C', 'V1', 'V2'])
		expect(await readShape(page, 'V1')).toMatchObject({ parent: 'C', x: 200, y: 210 })
		expect(await readShape(page, 'V2')).toMatchObject({ parent: 'C', x: 250, y: 210 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a deletion deletes again', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Delete')
		await undo(page)
		expect(await ids(page)).toContain('m1')
		await redo(page)
		expect(await ids(page)).not.toContain('m1')
	})

	test('A created Base placed beside another is restored as placed', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		const placed = (await readShapes(page))[1]
		expect(placed).toBeDefined()
		expect(placed?.x).toBeGreaterThanOrEqual(516)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(1)
		await redo(page)
		expect((await readShapes(page))[1]).toEqual(placed)
	})

	test('Creation and deletion are mixed with moves', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 500, y: 400 })
		const created = (await readShapes(page))[0]
		if (!created) throw new Error('nothing was created')
		await dragShapeBy(page, created.id, { x: 120, y: 60 })
		const moved = await readShape(page, created.id)
		expect(moved.x).toBeGreaterThan(created.x)
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toHaveLength(0)
		await undo(page)
		expect(await readShape(page, created.id)).toEqual(moved)
		await undo(page)
		expect(await readShape(page, created.id)).toEqual(created)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})
})

test.describe('Editing text and resizing are undo steps', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
	})

	test('An edit session that changes nothing is not a step', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await dragShapeBy(page, 'P', { x: 0, y: 150 })
		await click(page, { x: 500, y: 200 })
		await page.keyboard.press('Enter')
		await pressEscape(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'P')).toMatchObject({ x: 100, y: 100 })
	})

	test('An edit session that changes nothing keeps the redo stack', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await dragShapeBy(page, 'P', { x: 0, y: 150 })
		await undo(page)
		await click(page, { x: 500, y: 200 })
		await page.keyboard.press('Enter')
		await pressEscape(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect(await readShape(page, 'P')).toMatchObject({ y: 250 })
	})

	test('A resize is one step', async ({ page }) => {
		await drag(page, { x: 300, y: 300 }, { x: 377, y: 351 })
		const resized = await readShape(page, 'P')
		expect(resized).toMatchObject({ w: 277, h: 251 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'P')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
		await redo(page)
		expect(await readShape(page, 'P')).toEqual(resized)
	})

	/** Opens the post-it P, which holds `text`, with the caret at the end of the text. */
	const openP = async (page: Page, text?: string) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, text)] })
		await click(page, { x: 200, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
	}

	/** Types a word, makes it bold and leaves: one session with typing and formatting. */
	const editSession = async (page: Page) => {
		await page.keyboard.type(' mot')
		for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft')
		// The editor learns of the selection from the browser: wait for it before the shortcut.
		await expect.poll(async () => (await editorSelection(page))?.text).toBe('mot')
		await page.keyboard.press(`${await modifier(page)}+b`)
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
	}

	test('One edit session is one step', async ({ page }) => {
		await openP(page, 'avant')
		await editSession(page)
		expect((await readShape(page, 'P')).text).toBe('avant **mot**')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'P')).text).toBe('avant')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo gives back the whole session', async ({ page }) => {
		await openP(page, 'avant')
		await editSession(page)
		await undo(page)
		await redo(page)
		expect((await readShape(page, 'P')).text).toBe('avant **mot**')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Undo inside the session acts on the typing', async ({ page }) => {
		await openP(page, 'a')
		const history = await readHistory(page)
		await page.keyboard.type('bc')
		expect(await editorText(page)).toBe('abc')
		await undo(page)
		expect(await editorText(page)).toBe('a')
		expect(await editingId(page)).toBe('P')
		expect(await readHistory(page)).toEqual(history)
	})

	test('Redo inside the session acts on the typing', async ({ page }) => {
		await openP(page, 'a')
		const history = await readHistory(page)
		await page.keyboard.type('bc')
		await undo(page)
		expect(await editorText(page)).toBe('a')
		await redo(page)
		expect(await editorText(page)).toBe('abc')
		expect(await readHistory(page)).toEqual(history)
	})

	test('Undo with nothing left to undo in the session does nothing', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await dragShapeBy(page, 'P', { x: 0, y: 150 })
		await click(page, { x: 500, y: 200 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('Q')
		await undo(page)
		expect(await editingId(page)).toBe('Q')
		expect(await readShape(page, 'P')).toMatchObject({ y: 250 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('A session that is all undone adds no step', async ({ page }) => {
		await openP(page, 'a')
		const history = await readHistory(page)
		await page.keyboard.type('bc')
		await undo(page)
		expect(await editorText(page)).toBe('a')
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('a')
		expect(await readHistory(page)).toEqual(history)
	})

	test('Creating and typing are two steps', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'postIt', { x: 400, y: 300 })
		const id = (await readShapes(page))[0]?.id ?? ''
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await pressEscape(page)
		expect((await readShape(page, id)).text).toBe('Plan')
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		await undo(page)
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('A text edit and a resize are separate steps', async ({ page }) => {
		await openP(page)
		await page.keyboard.type('Plan')
		await pressEscape(page)
		await drag(page, { x: 300, y: 300 }, { x: 377, y: 351 })
		expect(await readShape(page, 'P')).toMatchObject({ w: 277, h: 251, text: 'Plan' })
		await undo(page)
		expect(await readShape(page, 'P')).toMatchObject({ w: 200, h: 200, text: 'Plan' })
	})

	/** The Turf `T` (100, 100, 200, 100) holds the bar `B`, which holds the avatar `V`. */
	const TURF_TREE: Document = {
		shapes: [
			turf('T', 100, 100, 200, 100),
			{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
			{ id: 'V', kind: 'avatar', parent: 'B', x: 170, y: 130, w: 20, h: 20 },
		],
	}
	/** Seeds the Turf tree and selects the Turf, away from the shapes it holds. */
	const selectTurf = async (page: Page) => {
		await seed(page, TURF_TREE)
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
	}
	/** The bottom right corner of the Turf doubles both sides. */
	const doubleTurf = (page: Page) => drag(page, { x: 300, y: 200 }, { x: 500, y: 300 })

	test('A nested resize is one step', async ({ page }) => {
		await selectTurf(page)
		const before = await readShapes(page)
		await doubleTurf(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, y: 100, w: 400, h: 200 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
	})

	test('Redo restores the scaled tree', async ({ page }) => {
		await selectTurf(page)
		await doubleTurf(page)
		const after = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})
})

test.describe('Escape cancels a resize', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
	})

	test('A canceled resize adds no step', async ({ page }) => {
		await dragShapeBy(page, 'P', { x: 60, y: 0 })
		expect(await readShape(page, 'P')).toMatchObject({ x: 160 })
		await press(page, { x: 360, y: 300 })
		await moveTo(page, { x: 430, y: 380 })
		await pressEscape(page)
		await release(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'P')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
	})

	test('A canceled resize keeps the redo stack', async ({ page }) => {
		await dragShapeBy(page, 'P', { x: 60, y: 0 })
		await undo(page)
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 380, y: 380 })
		await pressEscape(page)
		await release(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect(await readShape(page, 'P')).toMatchObject({ x: 160 })
	})
})

test.describe('Crews, Forums, labels and the member setting', () => {
	const WORLD_WITH_MEMBERS: import('../../apps/editor/src/core-pkg/board').Document = {
		shapes: [
			base('A', 100, 100),
			base('B', 500, 100),
			{ id: 'M', kind: 'crewPlatform', parent: 'A', x: 130, y: 180, w: 100, h: 40 },
		],
	}

	test('A Crew resize is one step', async ({ page }) => {
		await seed(page, WORLD_WITH_MEMBERS)
		await click(page, { x: 180, y: 200 })
		const steps = (await readHistory(page)).undo
		await drag(page, { x: 230, y: 200 }, { x: 330, y: 200 })
		expect(await readShape(page, 'M')).toMatchObject({ w: 200 })
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, w: 100 })
		await redo(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, w: 200 })
	})

	test('A clamped resize goes back to the size before the gesture', async ({ page }) => {
		await seed(page, WORLD_WITH_MEMBERS)
		await click(page, { x: 180, y: 200 })
		await drag(page, { x: 230, y: 200 }, { x: 800, y: 200 })
		const stopped = await readShape(page, 'M')
		expect(stopped.x + stopped.w).toBeLessThan(500.2)
		await undo(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, y: 180, w: 100, h: 40 })
	})

	test('A label edit on a Crew is one step', async ({ page }) => {
		await seed(page, WORLD_WITH_MEMBERS)
		await click(page, { x: 180, y: 200 })
		const steps = (await readHistory(page)).undo
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await pressEscape(page)
		expect((await readShape(page, 'M')).text).toBe('Ops')
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect((await readShape(page, 'M')).text).toBeUndefined()
	})

	test('A label edit on a Base is one step', async ({ page }) => {
		await seed(page, WORLD_WITH_MEMBERS)
		await click(page, { x: 200, y: 100 })
		const steps = (await readHistory(page)).undo
		await page.keyboard.press('Enter')
		await page.keyboard.type('Payments')
		await pressEscape(page)
		expect((await readShape(page, 'A')).text).toContain('Payments')
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect((await readShape(page, 'A')).text).toBeUndefined()
	})

	test('Creating a shape of each family is one step', async ({ page }) => {
		await seed(page, { shapes: [] })
		// The Base tile creates a Strongly Aligned Base and the Turf tile a Team of Teams Turf.
		for (const [kind, at] of [
			['baseStronglyAligned', { x: 400, y: 300 }],
			['forumSeasonal', { x: 400, y: 300 }],
			['turfTeamOfTeams', { x: 900, y: 500 }],
			['crewCapability', { x: 400, y: 300 }],
		] as const) {
			const before = (await readShapes(page)).length
			const steps = (await readHistory(page)).undo
			await createShape(page, kind, at)
			expect((await readShapes(page)).length).toBe(before + 1)
			expect((await readHistory(page)).undo).toBe(steps + 1)
			await undo(page)
			expect((await readShapes(page)).length).toBe(before)
			await redo(page)
			expect((await readShapes(page)).length).toBe(before + 1)
		}
	})

	test('The member resize switch is not a step', async ({ page }) => {
		await seed(page, WORLD_WITH_MEMBERS)
		const before = await readHistory(page)
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await pressBehaviorSwitch(page, 'member-resize-switch')
		expect(await readHistory(page)).toEqual(before)
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 500 })
		await undo(page)
		const redoable = (await readHistory(page)).redo
		await pressBehaviorSwitch(page, 'member-resize-switch')
		expect((await readHistory(page)).redo).toBe(redoable)
	})
})

test.describe('Duplicating, pasting and cutting are undo steps', () => {
	/** The loose Crew bars of the document, `f1` and `f2`, far from the Bases. */
	const WITH_LOOSE_BARS = {
		...WORLD,
		shapes: [
			...WORLD.shapes,
			bar('f1', undefined, 700, 500, 100, 40),
			bar('f2', undefined, 900, 500, 100, 40),
		],
	}
	const ON_F1 = { x: 750, y: 520 }
	const ON_F2 = { x: 950, y: 520 }
	/** The Turf `T` holds the Crew bar `C`, which holds the avatar `V`. */
	const TREE: Document = {
		shapes: [
			turf('T', 150, 150, 300, 112),
			{ id: 'C', kind: 'crewBar', parent: 'T', x: 170, y: 176, w: 120, h: 40 },
			{ id: 'V', kind: 'avatar', parent: 'C', x: 180, y: 176, w: 20, h: 20 },
		],
	}
	/** A point of the Turf away from the bar it holds. */
	const ON_TURF = { x: 420, y: 160 }
	/** The tree a duplicate added, in paint order. */
	const addedTree = async (page: Page, before: Shape[]) => {
		const known = new Set(before.map((s) => s.id))
		return (await readShapes(page)).filter((s) => !known.has(s.id))
	}

	test.beforeEach(async ({ page }) => {
		await seed(page, WITH_LOOSE_BARS)
		await watchClipboard(page)
	})

	test('Undo of a duplicate of a Turf removes its whole tree', async ({ page }) => {
		await seed(page, TREE)
		const before = await readShapes(page)
		await click(page, ON_TURF)
		expect(await selectedIds(page)).toEqual(['T'])
		await duplicateShortcut(page)
		expect(await addedTree(page, before)).toHaveLength(3)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Undo of a paste of a Turf removes its whole tree', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TURF)
		await copyShortcut(page)
		const before = await readShapes(page)
		await page.mouse.move(1000, 700)
		await pasteShortcut(page)
		expect(await addedTree(page, before)).toHaveLength(3)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(before.map((s) => s.id))
	})

	test('Undo of a cut of a Turf brings its whole tree back with the same ids', async ({ page }) => {
		await seed(page, TREE)
		const before = await readShapes(page)
		await click(page, ON_TURF)
		await cutShortcut(page)
		expect(await readShapes(page)).toHaveLength(0)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(before.map((s) => s.id))
	})

	test('Redo of a paste of a Turf gives the same tree back', async ({ page }) => {
		await seed(page, TREE)
		await click(page, ON_TURF)
		await copyShortcut(page)
		await page.mouse.move(1000, 700)
		await pasteShortcut(page)
		const after = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})

	test('Undo of a duplicate removes the copies', async ({ page }) => {
		await click(page, ON_F1)
		await click(page, ON_F2, { shift: true })
		const before = await readShapes(page)
		await duplicateShortcut(page)
		expect(await readShapes(page)).toHaveLength(before.length + 2)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Undo of a paste removes the pasted shapes', async ({ page }) => {
		await click(page, A_OUTLINE)
		await copyShortcut(page)
		const before = await readShapes(page)
		await pasteShortcut(page)
		expect(await readShapes(page)).toHaveLength(before.length + 3)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(before.map((s) => s.id))
	})

	test('Undo of a cut brings the shapes back', async ({ page }) => {
		await click(page, ON_F1)
		const before = await readShapes(page)
		await cutShortcut(page)
		expect((await readShapes(page)).some((s) => s.id === 'f1')).toBe(false)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(before.map((s) => s.id))
	})

	test('Redo of a duplicate gives the same copies', async ({ page }) => {
		await click(page, ON_F1)
		await duplicateShortcut(page)
		const after = await readShapes(page)
		await undo(page)
		await redo(page)
		expect(await readShapes(page)).toEqual(after)
		expect(await drawnOrder(page)).toEqual(after.map((s) => s.id))
	})

	test('A copy is skipped by undo', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 160, y: 200 })
		await click(page, { x: 160, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await copyShortcut(page)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('A rectangle selection is skipped by undo', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 160, y: 200 })
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 })
		expect(await selectedIds(page)).toEqual(['f1'])
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('A lasso selection is skipped by undo', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 160, y: 200 })
		await drawLasso(page, [
			{ x: 680, y: 480 },
			{ x: 680, y: 560 },
			{ x: 820, y: 560 },
			{ x: 820, y: 480 },
		])
		expect(await selectedIds(page)).toEqual(['f1'])
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('Undo of a duplicate drag removes the copies', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 300, 300, 120, 40), bar('D', undefined, 600, 300, 120, 40)],
		})
		const before = await readShapes(page)
		await altDrag(page, { x: 350, y: 320 }, { x: 550, y: 320 })
		expect((await readShapes(page)).length).toBe(3)
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a duplicate drag gives the copies back at the drop place', async ({ page }) => {
		await seed(page, { shapes: [bar('C', undefined, 300, 300, 120, 40)] })
		await altDrag(page, { x: 350, y: 320 }, { x: 550, y: 320 })
		const copy = (await readShapes(page)).find((s) => s.id !== 'C')
		expect(copy).toBeDefined()
		await undo(page)
		await redo(page)
		const back = (await readShapes(page)).find((s) => s.id === copy?.id)
		expect(back).toMatchObject({ x: 500, y: 300 })
		// The paint order is the one the insertion recorded.
		expect(await drawnOrder(page)).toContain(copy?.id)
	})

	test('A paste that does nothing keeps the redo stack', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 160, y: 200 })
		await undo(page)
		expect((await readHistory(page)).redo).toBe(1)
		// A text that carries the mark of a copy and is cut in the middle does nothing (a plain
		// sentence became a free Text with `paste-external`).
		await pasteText(page, '{"ttufx":"clipboard","version":1,"shapes":[{"id":"c0","kind":"crew')
		expect((await readHistory(page)).redo).toBe(1)
		await redo(page)
		expect((await readShape(page, 'A')).x).toBe(160)
	})

	test('Duplicating, pasting and moving undo in reverse order', async ({ page }) => {
		await click(page, ON_F1)
		await copyShortcut(page)
		await duplicateShortcut(page)
		const [copy] = await selectedIds(page)
		const first = await readShape(page, copy ?? '')
		// Move the copy by dragging it, then paste a Crew bar.
		await drag(page, { x: first.x + 50, y: first.y + 20 }, { x: first.x + 50, y: first.y + 120 })
		const moved = await readShape(page, copy ?? '')
		expect(moved.y).toBeGreaterThan(first.y)
		await pasteShortcut(page)
		const [pasted] = await selectedIds(page)
		expect(pasted).not.toBe(copy)
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === pasted)).toBe(false)
		expect(await readShape(page, copy ?? '')).toEqual(moved)
		await undo(page)
		expect(await readShape(page, copy ?? '')).toEqual(first)
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === copy)).toBe(false)
	})
})

test.describe('Changing the type or the fill of a Base is one undo step', () => {
	/** Selects a Base by a press on its outline, away from its handles. */
	async function selectBase(page: Page, id = 'A'): Promise<void> {
		await click(page, outlineOf(await readShape(page, id)))
		expect(await selectedIds(page)).toEqual([id])
	}

	/**
	 * Creates a Base with its tile, as the user would, and leaves it selected. The tile creates a
	 * Strongly Aligned Base (spec `icon-toolbar`), which is the type every test below starts from.
	 */
	async function createBase(page: Page): Promise<string> {
		await seed(page, { shapes: [] })
		await createShape(page, 'baseStronglyAligned', { x: 640, y: 360 })
		const [id] = await selectedIds(page)
		if (!id) throw new Error('no Base was created')
		return id
	}

	test('Undo gives back the previous type', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await page.getByTestId('base-kind-baseLooselyAligned').click()
		expect((await readShape(page, 'A')).kind).toBe('baseLooselyAligned')
		await undo(page)
		expect(await readShape(page, 'A')).toMatchObject({
			kind: 'base',
			x: 100,
			y: 100,
			w: 200,
			h: 200,
		})
	})

	test('Redo gives back the new type', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		await undo(page)
		expect((await readShape(page, 'A')).kind).toBe('base')
		await redo(page)
		expect((await readShape(page, 'A')).kind).toBe('baseStronglyAligned')
	})

	test('Undo gives back the previous fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await chooseFill(page, 'bfbfbf')
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		await undo(page)
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		await expect(part(page, 'A', 'fill')).toHaveCount(0)
	})

	test('Redo gives back the new fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await chooseFill(page, 'bfbfbf')
		await undo(page)
		await redo(page)
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#bfbfbf')
	})

	test('A type change and a fill change are two steps', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		await chooseFill(page, 'a6a6a6')
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		expect((await readShape(page, 'A')).kind).toBe('baseStronglyAligned')
		await undo(page)
		expect((await readShape(page, 'A')).kind).toBe('base')
	})

	test('Undo of a type change keeps the members and the place in the paint order', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				{ id: 'G', kind: 'crewGovernance', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		await selectBase(page)
		const before = await readShapes(page)
		await page.getByTestId('base-kind-baseFullySegregated').click()
		await undo(page)
		expect(await readShapes(page)).toEqual(before)
		expect(await drawnOrder(page)).toEqual(['A', 'G'])
	})

	test('The current type is no step', async ({ page }) => {
		const id = await createBase(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
	})

	test('The current fill is no step', async ({ page }) => {
		const id = await createBase(page)
		await chooseFill(page, 'none')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
	})

	test('Selecting a Base and its toolbar are not steps', async ({ page }) => {
		const id = await createBase(page)
		// The created Base is a Strongly Aligned Base: pressing its own type is no step.
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		await chooseFill(page, 'a6a6a6')
		await click(page, { x: 1100, y: 650 })
		expect(await selectedIds(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		expect((await readShape(page, id)).fill).toBeUndefined()
		expect((await readShape(page, id)).kind).toBe('baseStronglyAligned')
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
	})

	test('A no-step type press keeps the redo stack', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await selectBase(page)
		await page.getByTestId('base-kind-baseStronglyAligned').click()
		await undo(page)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await page.getByTestId('base-kind-base').click()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect((await readShape(page, 'A')).kind).toBe('baseStronglyAligned')
	})
})

/** The document box of a shape, as the tests compare it. */
async function shapeBox(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y, w: s.w, h: s.h }
}

/** Two free Crew bars of different sizes: `W` (100 by 40) is the reference, `N` the other. */
const COMPOSE_WORLD = {
	shapes: [bar('W', undefined, 400, 300, 100, 40), bar('N', undefined, 600, 400, 200, 80)],
}

/** Selects `W` then Shift-clicks `N`: the order of the selection, and so the reference. */
async function selectComposePair(page: Page): Promise<void> {
	await click(page, { x: 450, y: 320 })
	await click(page, { x: 700, y: 440 }, { shift: true })
	expect(await selectedIds(page)).toEqual(['W', 'N'])
}

/**
 * Presses one command, checks that it changed `N` by one step, undoes it, checks that both bars
 * are back as they were, and redoes it.
 */
async function expectOneStep(
	page: Page,
	command: string,
	changed: { x: number; y: number; w: number; h: number },
): Promise<void> {
	const before = { W: await shapeBox(page, 'W'), N: await shapeBox(page, 'N') }
	const steps = (await readHistory(page)).undo
	await page.getByTestId(`compose-${command}`).click()
	expect(await shapeBox(page, 'N')).toEqual(changed)
	expect((await readHistory(page)).undo).toBe(steps + 1)
	await undo(page)
	expect(await shapeBox(page, 'N')).toEqual(before.N)
	expect(await shapeBox(page, 'W')).toEqual(before.W)
	await redo(page)
	expect(await shapeBox(page, 'N')).toEqual(changed)
}

test.describe('A composition command is one undo step', () => {
	test('Undo of same width gives the widths back', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'sameWidth', { x: 600, y: 400, w: 100, h: 80 })
	})

	test('Undo of same height gives the heights back', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'sameHeight', { x: 600, y: 400, w: 200, h: 40 })
	})

	test('Undo of align left restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignLeft', { x: 400, y: 400, w: 200, h: 80 })
	})

	test('Undo of align center restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignCenter', { x: 350, y: 400, w: 200, h: 80 })
	})

	test('Undo of align right restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignRight', { x: 300, y: 400, w: 200, h: 80 })
	})

	test('Undo of align top restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignTop', { x: 600, y: 300, w: 200, h: 80 })
	})

	test('Undo of align middle restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignMiddle', { x: 600, y: 280, w: 200, h: 80 })
	})

	test('Undo of align bottom restores the positions', async ({ page }) => {
		await seed(page, COMPOSE_WORLD)
		await selectComposePair(page)
		await expectOneStep(page, 'alignBottom', { x: 600, y: 260, w: 200, h: 80 })
	})

	test('Undo restores the members carried by a Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 200, 200, 200),
				bar('M', 'A', 150, 280, 100, 40),
				bar('F', undefined, 500, 600, 100, 40),
			],
		})
		// F is the reference; the Base takes its top edge and carries M.
		await click(page, { x: 550, y: 620 })
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		expect(await selectedIds(page)).toEqual(['F', 'A'])
		await page.getByTestId('compose-alignTop').click()
		expect(await shapeBox(page, 'A')).toEqual({ x: 100, y: 600, w: 200, h: 200 })
		expect(await shapeBox(page, 'M')).toEqual({ x: 150, y: 680, w: 100, h: 40 })
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await shapeBox(page, 'A')).toEqual({ x: 100, y: 200, w: 200, h: 200 })
		expect(await shapeBox(page, 'M')).toEqual({ x: 150, y: 280, w: 100, h: 40 })
		await redo(page)
		expect(await shapeBox(page, 'A')).toEqual({ x: 100, y: 600, w: 200, h: 200 })
		expect(await shapeBox(page, 'M')).toEqual({ x: 150, y: 680, w: 100, h: 40 })
	})

	test('A command that changes nothing adds no step', async ({ page }) => {
		// Two bars already aligned left: the drag is the only step the undo has to give back.
		await seed(page, {
			shapes: [bar('A', undefined, 400, 300, 100, 40), bar('B', undefined, 400, 500, 200, 40)],
		})
		await dragShapeBy(page, 'A', { x: 0, y: 50 })
		expect(await shapeBox(page, 'A')).toEqual({ x: 400, y: 350, w: 100, h: 40 })
		expect((await readHistory(page)).undo).toBe(1)
		await click(page, { x: 500, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await page.getByTestId('compose-alignLeft').click()
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect(await shapeBox(page, 'A')).toEqual({ x: 400, y: 300, w: 100, h: 40 })
		expect(await shapeBox(page, 'B')).toEqual({ x: 400, y: 500, w: 200, h: 40 })
	})

	test('A command that changes nothing keeps the redo stack', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 400, 300, 100, 40), bar('B', undefined, 400, 500, 200, 40)],
		})
		await click(page, { x: 450, y: 320 })
		await click(page, { x: 500, y: 520 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['A', 'B'])
		await page.getByTestId('compose-alignTop').click()
		expect((await readShape(page, 'B')).y).toBe(300)
		await undo(page)
		expect((await readShape(page, 'B')).y).toBe(500)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		// Both are already at x = 400: no step, and the redo stack stays.
		await page.getByTestId('compose-alignLeft').click()
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect((await readShape(page, 'B')).y).toBe(300)
	})
})

test.describe('Grouping, ungrouping and the normalization of the groups are undo steps', () => {
	test('Undo of a group gives the free shapes back', async ({ page }) => {
		await seed(page, TWO_FREE)
		await click(page, A)
		await click(page, { x: 360, y: 320 }, { shift: true })
		await page.getByTestId('compose-group').click()
		const groups = await groupsOf(page)
		expect(groups).toHaveLength(1)
		const id = groups[0]?.id
		await undo(page)
		expect(await groupsOf(page)).toHaveLength(0)
		expect((await readShapes(page)).every((s) => s.group === undefined)).toBe(true)
		await redo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual([id])
	})

	test('Undo of an ungroup restores the group', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, A)
		await page.getByTestId('compose-ungroup').click()
		expect(await groupsOf(page)).toHaveLength(0)
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		expect((await readShape(page, 'a')).group).toBe('g')
		await redo(page)
		expect(await groupsOf(page)).toHaveLength(0)
	})

	test('Undo and redo of the palette button', async ({ page }) => {
		await seed(page, TWO_FREE)
		await click(page, A)
		await click(page, { x: 360, y: 320 }, { shift: true })
		await page.getByTestId('compose-group').click()
		const id = (await groupsOf(page))[0]?.id
		expect(id).toBeDefined()
		await undo(page)
		expect(await groupsOf(page)).toHaveLength(0)
		expect((await readShapes(page)).every((s) => s.group === undefined)).toBe(true)
		await redo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual([id])
	})

	test('Undo of an ungroup of a descended inner group restores it', async ({ page }) => {
		await seed(page, NESTED)
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		await page.getByTestId('compose-ungroup').click()
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['o'])
		expect((await readShape(page, 'a')).group).toBe('o')
		await undo(page)
		const groups = await groupsOf(page)
		expect(groups.map((g) => g.id).sort()).toEqual(['i', 'o'])
		expect(groups.find((g) => g.id === 'i')?.parent).toBe('o')
		expect((await readShape(page, 'a')).group).toBe('i')
		await redo(page)
		expect((await readShape(page, 'a')).group).toBe('o')
	})

	test('Undo of a deletion restores the group it dissolved', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		await page.keyboard.press('Delete')
		expect(await groupsOf(page)).toHaveLength(0)
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		expect((await readShape(page, 'a')).group).toBe('g')
		await redo(page)
		expect(await groupsOf(page)).toHaveLength(0)
	})

	test('Undo of a cut restores the group it dissolved', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, A)
		await page.waitForTimeout(500)
		await click(page, A)
		await cutShortcut(page)
		expect(await groupsOf(page)).toHaveLength(0)
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
	})

	test('Undo of a paste removes the pasted groups', async ({ page }) => {
		await seed(page, GROUPED)
		await click(page, A)
		await copyShortcut(page)
		await page.mouse.move(900, 500)
		await pasteShortcut(page)
		const pasted = await groupsOf(page)
		expect(pasted).toHaveLength(2)
		const pastedId = pasted.find((g) => g.id !== 'g')?.id
		await undo(page)
		expect((await groupsOf(page)).map((g) => g.id)).toEqual(['g'])
		await redo(page)
		expect((await groupsOf(page)).map((g) => g.id).sort()).toEqual(['g', pastedId].sort())
	})

	test('A group command that does nothing keeps the redo stack', async ({ page }) => {
		await seed(page, TWO_FREE)
		await click(page, A)
		await click(page, { x: 360, y: 320 }, { shift: true })
		await groupShortcut(page)
		expect(await groupsOf(page)).toHaveLength(1)
		await undo(page)
		expect(await groupsOf(page)).toHaveLength(0)
		// One shape selected: the group command does nothing and must not clear the redo stack.
		await page.waitForTimeout(500)
		await click(page, A)
		await groupShortcut(page)
		expect(await groupsOf(page)).toHaveLength(0)
		await redo(page)
		expect(await groupsOf(page)).toHaveLength(1)
	})
})

test.describe('Changing the disc color is one undo step', () => {
	const palette = (page: Page) => page.getByTestId('color-palette')

	/** Gives the selected shape the disc colour `hex` through the toolbar it shows. */
	async function chooseDisc(page: Page, hex: string): Promise<void> {
		await page.getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		await page.getByTestId(`color-${hex}`).click()
	}

	const turfAt = (id: string, x: number, y: number) => ({
		id,
		kind: 'turf',
		x,
		y,
		w: 300,
		h: 112,
	})

	test('Undo gives back the previous disc color', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [turfAt('T', 300, 200)] })
		await click(page, { x: 400, y: 250 })
		await chooseDisc(page, '6c3faf')
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
		await undo(page)
		expect((await readShape(page, 'T')).iconFill).toBeUndefined()
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#ffffff')
	})

	test('Redo gives back the new disc color', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [turfAt('T', 300, 200)] })
		await click(page, { x: 400, y: 250 })
		await chooseDisc(page, '6c3faf')
		await undo(page)
		await redo(page)
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
		await expect(page.getByTestId('shape-T')).toHaveAttribute('data-icon-fill', '#6c3faf')
	})

	test('Undo of White gives the color back', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [{ ...turfAt('T', 300, 200), iconFill: '#6c3faf' }] })
		await click(page, { x: 400, y: 250 })
		await chooseDisc(page, 'ffffff')
		expect((await readShape(page, 'T')).iconFill).toBeUndefined()
		await undo(page)
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
		await redo(page)
		expect((await readShape(page, 'T')).iconFill).toBeUndefined()
	})

	test('The current disc color is no step', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 200, w: 300, h: 44 }],
		})
		await click(page, { x: 400, y: 220 })
		await chooseDisc(page, '6c3faf')
		const steps = (await readHistory(page)).undo
		await chooseDisc(page, '6c3faf')
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		expect((await readShape(page, 'C')).iconFill).toBeUndefined()
	})

	test('A disc color and a fill are two steps', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await chooseDisc(page, '6c3faf')
		await chooseFill(page, 'bfbfbf')
		expect((await readShape(page, 'A')).fill).toBe('#bfbfbf')
		await undo(page)
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		expect((await readShape(page, 'A')).iconFill).toBe('#6c3faf')
		await undo(page)
		expect((await readShape(page, 'A')).iconFill).toBeUndefined()
	})

	test('Selecting a shape and the palette are not steps', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [] })
		await createShape(page, 'turfTeamOfTeams', { x: 500, y: 400 })
		const id = (await selectedIds(page))[0]
		await page.getByTestId('shape-icon-color').click()
		await expect(palette(page)).toBeVisible()
		await pressEscape(page)
		await expect(palette(page)).toHaveCount(0)
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
	})

	test('A no-step color press keeps the redo stack', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [turfAt('T', 300, 200)] })
		await click(page, { x: 400, y: 250 })
		await chooseDisc(page, '6c3faf')
		await undo(page)
		// White is the current colour: the press changes nothing and keeps the redo stack.
		await chooseDisc(page, 'ffffff')
		await redo(page)
		expect((await readShape(page, 'T')).iconFill).toBe('#6c3faf')
	})

	test('Undo of a disc color keeps the members and the place in the paint order', async ({
		page,
	}) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				base('A', 432, 160, 416, 400),
				{ id: 'C', kind: 'crewGovernance', parent: 'A', x: 560, y: 470, w: 160, h: 44 },
			],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await chooseDisc(page, '000000')
		expect((await readShape(page, 'A')).iconFill).toBe('#000000')
		await undo(page)
		expect((await readShape(page, 'A')).iconFill).toBeUndefined()
		const crew = await readShape(page, 'C')
		expect(crew.parent).toBe('A')
		expect(crew.x).toBeCloseTo(560, 3)
		expect(crew.y).toBeCloseTo(470, 3)
		expect(await drawnOrder(page)).toEqual(['A', 'C'])
		await expect(page.getByTestId('shape-A')).toHaveAttribute('data-icon-fill', '#ffffff')
	})
})

// ------------------------------- the font and the text colour are one step each (text-style)

/** Chooses a font through the toolbar of the selected shape. */
async function chooseFont(page: Page, key?: string): Promise<void> {
	await page.getByTestId('text-font').click()
	await page.getByTestId(key === undefined ? 'font-system' : `font-${key}`).click()
}

/** Chooses a text colour through the toolbar of the selected shape. */
async function chooseTextColor(page: Page, name: string): Promise<void> {
	await page.getByTestId('text-color').click()
	await page.getByTestId(`color-${name}`).click()
}

function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

test.describe('Changing the font or the text color is one undo step', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 250, 200, 200, 'Plan')] })
		await click(page, { x: 400, y: 350 })
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('Undo gives back the previous font', async ({ page }) => {
		await chooseFont(page, 'caveat')
		expect((await readShape(page, 'P')).font).toBe('caveat')
		await undo(page)
		expect((await readShape(page, 'P')).font).toBeUndefined()
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe(firstFamily(SYSTEM_STACK))
	})

	test('Redo gives back the new font', async ({ page }) => {
		await chooseFont(page, 'caveat')
		await undo(page)
		await redo(page)
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe('Caveat')
	})

	test('Undo gives back the previous text color', async ({ page }) => {
		await seed(page, { shapes: [{ ...turf('T', 300, 200, 300, 120), text: 'Zone' }] })
		await click(page, { x: 450, y: 260 })
		await chooseTextColor(page, '6c3faf')
		expect(await textColorOf(page, 'T')).toBe(rgb('6c3faf'))
		await undo(page)
		expect((await readShape(page, 'T')).textColor).toBeUndefined()
		expect(await textColorOf(page, 'T')).toBe(rgb('000000'))
	})

	test('Redo gives back the new text color', async ({ page }) => {
		await seed(page, { shapes: [{ ...turf('T', 300, 200, 300, 120), text: 'Zone' }] })
		await click(page, { x: 450, y: 260 })
		await chooseTextColor(page, '6c3faf')
		await undo(page)
		await redo(page)
		expect(await textColorOf(page, 'T')).toBe(rgb('6c3faf'))
	})

	test('Undo of Automatic gives the color back', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 250, 200, 200, 'Plan'), textColor: '#6c3faf' }],
		})
		await click(page, { x: 400, y: 350 })
		await chooseTextColor(page, 'automatic')
		expect((await readShape(page, 'P')).textColor).toBeUndefined()
		await undo(page)
		expect(await textColorOf(page, 'P')).toBe(rgb('6c3faf'))
		await redo(page)
		expect((await readShape(page, 'P')).textColor).toBeUndefined()
	})

	test('A font change and a text color change are two steps', async ({ page }) => {
		await chooseFont(page, 'caveat')
		await chooseTextColor(page, '6c3faf')
		await undo(page)
		expect((await readShape(page, 'P')).textColor).toBeUndefined()
		expect((await readShape(page, 'P')).font).toBe('caveat')
		await undo(page)
		expect((await readShape(page, 'P')).font).toBeUndefined()
	})

	test('The current font is no step', async ({ page }) => {
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await undo(page)
		expect((await readShape(page, 'P')).font).toBeUndefined()
	})

	test('The current text color is no step', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'C', kind: 'crewBar', x: 300, y: 300, w: 452, h: 44 }] })
		await click(page, { x: 500, y: 320 })
		await chooseTextColor(page, '6c3faf')
		await chooseTextColor(page, '6c3faf')
		await undo(page)
		expect((await readShape(page, 'C')).textColor).toBeUndefined()
	})

	test('Opening a menu is no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'turfTeamOfTeams', { x: 500, y: 300 })
		const id = (await selectedIds(page))[0] ?? ''
		await page.getByTestId('text-font').click()
		await page.keyboard.press('Escape')
		await page.getByTestId('text-color').click()
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain(id)
	})

	test('A font change during an edit session is its own step', async ({ page }) => {
		const at = await page.evaluate((p) => window.__e2e?.toScreen(p) ?? { x: 0, y: 0 }, {
			x: 400,
			y: 350,
		})
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		await chooseFont(page, 'caveat')
		await page.keyboard.type('s')
		await page.keyboard.press('Escape')
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe('Caveat')
		await undo(page)
		expect((await readShape(page, 'P')).text).toBe('Plan')
		expect((await readShape(page, 'P')).font).toBe('caveat')
		await undo(page)
		expect((await readShape(page, 'P')).font).toBeUndefined()
	})

	test('The undo shortcut acts on the typing while a style change is in the history', async ({
		page,
	}) => {
		await seed(page, { shapes: [postIt('P', 300, 250, 200, 200, 'a')] })
		const at = await page.evaluate((p) => window.__e2e?.toScreen(p) ?? { x: 0, y: 0 }, {
			x: 400,
			y: 350,
		})
		await page.mouse.dblclick(at.x, at.y)
		await expect(page.getByTestId('text-editor-input')).toBeVisible()
		await chooseFont(page, 'caveat')
		await page.keyboard.type('bc')
		await page.keyboard.press(`${await modifier(page)}+z`)
		expect(await editingId(page)).toBe('P')
		expect(await editorText(page)).toBe('a')
		expect((await readShape(page, 'P')).font).toBe('caveat')
	})

	test('Undo of a style change keeps the other fields and the paint order', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				{
					id: 'C',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 150,
					w: 452,
					h: 44,
					text: 'Ops',
				},
			],
		})
		const crew = await readShape(page, 'C')
		const order = await drawnOrder(page)
		await click(page, outlineOf(await readShape(page, 'A')))
		await chooseFont(page, 'caveat')
		await chooseTextColor(page, '6c3faf')
		await undo(page)
		await undo(page)
		expect((await readShape(page, 'A')).font).toBeUndefined()
		expect((await readShape(page, 'A')).textColor).toBeUndefined()
		const after = await readShape(page, 'C')
		expect(after.parent).toBe('A')
		expect(after.x).toBe(crew.x)
		expect(after.y).toBe(crew.y)
		expect(await drawnOrder(page)).toEqual(order)
	})

	test('A no-step style press keeps the redo stack', async ({ page }) => {
		await chooseFont(page, 'caveat')
		await undo(page)
		await chooseFont(page)
		await redo(page)
		expect(firstFamily(await fontFamilyOf(page, 'P'))).toBe('Caveat')
	})
})

// ------------------------------------ Moving, resizing and resetting a text box

test.describe('Moving, resizing and resetting a text box are undo steps', () => {
	test('Selecting the text box is not a step', async ({ page }) => {
		await openEditor(page)
		const id = await make(page, 'baseStronglyAligned', { x: 640, y: 360 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Payments')
		await page.keyboard.press('Escape')
		await click(page, { x: 640, y: 360 })
		// The box hugs the text of the label: the click lands on its letters.
		const textAt = await textPoint(page, id)
		await click(page, textAt)
		await expect(page.getByTestId('board').locator('[data-text-box]')).toHaveCount(1)
		await click(page, { x: 1200, y: 700 })
		await undo(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		await undo(page)
		const shapes = await page.evaluate(() => window.__e2e?.readDocument().shapes ?? [])
		expect(shapes.find((s) => s.id === id)).toBeUndefined()
	})

	test('A canceled text box drag keeps the redo stack', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 150, y: 130 })
		const at = await textPoint(page, 'C')
		await click(page, at)
		await drag(page, at, { x: at.x + 100, y: at.y })
		const moved = (await readShape(page, 'C')).textBox
		expect(moved).toBeDefined()
		await undo(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		// Another drag of the box, canceled with Escape, must not clear the redo stack.
		const again = await textPoint(page, 'C')
		await click(page, again)
		await drag(page, again, { x: again.x + 60, y: again.y }, { release: false })
		await pressEscape(page)
		await release(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
		await redo(page)
		expect((await readShape(page, 'C')).textBox).toEqual(moved)
	})

	test('Undo of a reset gives the text box back', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400, text: 'Payments' }],
		})
		await click(page, { x: 400, y: 300 })
		const textAt = await textPoint(page, 'A')
		await click(page, textAt)
		await drag(page, textAt, { x: textAt.x, y: textAt.y + 40 })
		expect((await readShape(page, 'A')).textBox).toBeDefined()
		await page.getByTestId('reset-text-box').click()
		expect((await readShape(page, 'A')).textBox).toBeUndefined()
		await undo(page)
		expect((await readShape(page, 'A')).textBox).toBeDefined()
		await redo(page)
		expect((await readShape(page, 'A')).textBox).toBeUndefined()
	})

	test('Undo of a text box gesture keeps the other fields and the paint order', async ({
		page,
	}) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400, text: 'Payments' },
				{
					id: 'M',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 180,
					w: 200,
					h: 40,
					text: 'Ops',
				},
			],
		})
		await click(page, { x: 400, y: 300 })
		// The box hugs the label, which the member does not cover.
		const textAt = await textPoint(page, 'A')
		await click(page, textAt)
		await drag(page, textAt, { x: textAt.x + 50, y: textAt.y + 80 })
		const memberBefore = await readShape(page, 'M')
		await undo(page)
		const base = await readShape(page, 'A')
		expect(base.textBox).toBeUndefined()
		expect(await readShape(page, 'M')).toEqual(memberBefore)
		const order = await page.evaluate(
			() => window.__e2e?.readDocument().shapes.map((s) => s.id) ?? [],
		)
		expect(order.indexOf('A')).toBeLessThan(order.indexOf('M'))
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A text box gesture and a shape move are two steps', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44, text: 'Ops' }],
		})
		await click(page, { x: 150, y: 130 })
		const at = await textPoint(page, 'C')
		await click(page, at)
		await drag(page, at, { x: at.x + 50, y: at.y })
		const box = (await readShape(page, 'C')).textBox
		expect(box).toBeDefined()
		// A press on the bar outside the box moves the Crew and clears the box selection.
		await drag(page, { x: 200, y: 101 }, { x: 240, y: 101 })
		expect((await readShape(page, 'C')).x).toBeCloseTo(140, 6)
		await undo(page)
		expect((await readShape(page, 'C')).x).toBeCloseTo(100, 6)
		expect((await readShape(page, 'C')).textBox).toEqual(box)
		await undo(page)
		expect((await readShape(page, 'C')).textBox).toBeUndefined()
	})
})

test.describe('Changing the color of a Post-it is one undo step', () => {
	/** Selects the Post-it P by a press at its centre. */
	async function selectPostIt(page: Page): Promise<void> {
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
	}

	/** The fill and the border the page draws for the figure of the Post-it. */
	async function drawn(page: Page): Promise<{ fill: string; stroke: string }> {
		const body = part(page, 'P', 'body')
		return {
			fill: (await body.getAttribute('fill')) ?? '',
			stroke: (await body.getAttribute('stroke')) ?? '',
		}
	}

	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')] })
	})

	test('Undo gives back the previous color', async ({ page }) => {
		await selectPostIt(page)
		await choosePostItColor(page, 'pink')
		expect((await readShape(page, 'P')).fill).toBe('#ffd1dc')
		await undo(page)
		expect((await readShape(page, 'P')).fill).toBeUndefined()
		expect(await drawn(page)).toEqual({ fill: '#fff3a0', stroke: '#d9c24a' })
	})

	test('Redo gives back the new color', async ({ page }) => {
		await selectPostIt(page)
		await choosePostItColor(page, 'green')
		await undo(page)
		expect((await readShape(page, 'P')).fill).toBeUndefined()
		await redo(page)
		expect((await readShape(page, 'P')).fill).toBe('#c7e9b8')
		expect((await drawn(page)).fill).toBe('#c7e9b8')
	})

	test('The current color is no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'postIt')
		await click(page, { x: 700, y: 500 })
		await page.keyboard.press('Escape')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await page.getByTestId('post-it-color').click()
		await page.getByTestId('post-it-color-yellow').click()
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('A color and a text style are separate steps', async ({ page }) => {
		await selectPostIt(page)
		await choosePostItColor(page, 'green')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		expect((await readShape(page, 'P')).font).toBe('caveat')
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 0 })
		await undo(page)
		// The first undo gives the system font back, and keeps the colour.
		expect((await readShape(page, 'P')).font).toBeUndefined()
		expect(await fontFamilyOf(page, 'P')).toBe(SYSTEM_STACK)
		expect((await readShape(page, 'P')).fill).toBe('#c7e9b8')
		await undo(page)
		// The second gives the previous colour back.
		expect((await readShape(page, 'P')).fill).toBeUndefined()
		expect((await drawn(page)).fill).toBe('#fff3a0')
	})

	test('Undo of a color moves nothing', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 300, 300, 200, 200, 'Plan'), turf('T', 600, 100, 200, 100)],
		})
		await selectPostIt(page)
		const before = await readShape(page, 'P')
		const other = await readShape(page, 'T')
		await choosePostItColor(page, 'blue')
		expect((await readShape(page, 'P')).fill).toBe('#bfdcf5')
		await undo(page)
		const after = await readShape(page, 'P')
		expect(after).toMatchObject({
			x: before.x,
			y: before.y,
			w: before.w,
			h: before.h,
			text: before.text,
		})
		expect(after.fill).toBeUndefined()
		expect(await drawn(page)).toEqual({ fill: '#fff3a0', stroke: '#d9c24a' })
		expect(await readShape(page, 'T')).toEqual(other)
	})
})

test.describe('The document knows whether it has changed since it was saved', () => {
	/** The page title of the web build, which is where the modified state shows (spec `undo-redo`). */
	const MODIFIED = '• TimeToUnfix'
	const CLEAR = 'TimeToUnfix'

	test('A change marks the document as modified', async ({ page }) => {
		expect(await page.title()).toBe(CLEAR)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await page.title()).toBe(MODIFIED)
	})

	test('A change of the frame ratio marks the document', async ({ page }) => {
		await saveFile(page)
		expect(await page.title()).toBe(CLEAR)
		const history = await readHistory(page)
		await chooseFrameRatio(page, '4:3')
		expect(await page.title()).toBe(MODIFIED)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A change of the transition marks the document', async ({ page }) => {
		await saveFile(page)
		expect(await page.title()).toBe(CLEAR)
		const history = await readHistory(page)
		await openPanel(page)
		await page.getByRole('radio', { name: 'Cut', exact: true }).check()
		expect(await page.title()).toBe(MODIFIED)
		await page.getByRole('radio', { name: 'Animated', exact: true }).check()
		expect(await page.title()).toBe(CLEAR)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Saving clears the modified state', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await page.title()).toBe(MODIFIED)
		const history = await readHistory(page)
		await saveFile(page)
		expect(await page.title()).toBe(CLEAR)
		// A save is not a step: it changes neither the history nor what undo can take back.
		expect(await readHistory(page)).toEqual(history)
		await undo(page)
		expect(await page.title()).toBe(MODIFIED)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('Save As clears the modified state', async ({ page }) => {
		await saveFile(page)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await page.title()).toBe(MODIFIED)
		const history = await readHistory(page)
		await saveFile(page, 'saveAs')
		expect(await page.title()).toBe(CLEAR)
		// Save As is the Save command with another path: no step either, and undo still undoes.
		expect(await readHistory(page)).toEqual(history)
		await undo(page)
		expect(await page.title()).toBe(MODIFIED)
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('The Save As button adds no step and undo then redo give the same steps', async ({
		page,
	}) => {
		// Change `save-as-button`, design D8: pressing the button is Save As, which is not a gesture
		// of the document.
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		const history = await readHistory(page)
		await saveFile(page, 'saveAsButton')
		expect(await page.title()).toBe(CLEAR)
		expect(await readHistory(page)).toEqual(history)
		await undo(page)
		expect((await readShape(page, 'A')).x).toBe(100)
		expect(await page.title()).toBe(MODIFIED)
		await redo(page)
		expect((await readShape(page, 'A')).x).not.toBe(100)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Opening a file starts unmodified', async ({ page }) => {
		const saved = await saveFile(page)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await page.title()).toBe(MODIFIED)
		const opened = await openFile(page, saved.bytes, saved.name)
		expect(await opened.title()).toBe(CLEAR)
		expect(await page.title()).toBe(MODIFIED)
	})

	test('Undoing back to the saved state clears the marker', async ({ page }) => {
		await saveFile(page)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await page.title()).toBe(MODIFIED)
		await undo(page)
		expect(await page.title()).toBe(CLEAR)
	})

	test('Undoing past the saved state marks the document again', async ({ page }) => {
		// A press well inside the Base, away from its members and from the handles of a selection.
		await drag(page, { x: 200, y: 140 }, { x: 230, y: 140 })
		await saveFile(page)
		await drag(page, { x: 230, y: 140 }, { x: 260, y: 140 })
		expect(await page.title()).toBe(MODIFIED)
		await undo(page)
		expect(await page.title()).toBe(CLEAR)
		await undo(page)
		expect(await page.title()).toBe(MODIFIED)
	})

	test('Redo marks the document again', async ({ page }) => {
		await saveFile(page)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		expect(await page.title()).toBe(CLEAR)
		await redo(page)
		expect(await page.title()).toBe(MODIFIED)
	})

	test('A change of a setting marks the document', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(page.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'true')
		expect(await page.title()).toBe(MODIFIED)
		await undo(page)
		expect(await page.title()).toBe(MODIFIED)
	})

	test('A setting brought back to its saved value leaves no marker', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect(await page.title()).toBe(MODIFIED)
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(page.getByTestId('grid-toggle')).toHaveAttribute('aria-checked', 'false')
		expect(await page.title()).toBe(CLEAR)
	})

	test('A change of the language marks the document', async ({ page }) => {
		await seed(page, { ...WORLD, language: 'fr' })
		await expect(page.getByTestId('properties-button')).toHaveAttribute('aria-label', 'Propriétés')
		await chooseLanguage(page, 'en')
		expect(await page.title()).toBe(MODIFIED)
		await chooseLanguage(page, 'fr')
		expect(await page.title()).toBe(CLEAR)
	})

	test('A change of the properties marks the document', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027' })
		expect(await page.title()).toBe('• Plan 2027 - TimeToUnfix')
		await setProperties(page, { title: '' })
		expect(await page.title()).toBe(CLEAR)
	})
})

// ------------------------------------------- the mode of a Base across the threshold (base-marker)

/** The bottom right handle of `id`, in document units. */
async function bottomRight(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.x + s.w, y: s.y + s.h }
}

test.describe('Resizing a Base across the threshold is one undo step', () => {
	test('Undo of a resize across the threshold gives the Base its place back', async ({ page }) => {
		// The Crew bar is not a member of A: it is drawn in front of it.
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200), bar('M', undefined, 150, 180, 100, 40)],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, await bottomRight(page, 'A'), { x: 140, y: 140 })
		expect(await drawnOrder(page)).toEqual(['M', 'A'])
		await undo(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
		expect(await drawnOrder(page)).toEqual(['A', 'M'])
		await redo(page)
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
		expect(await drawnOrder(page)).toEqual(['M', 'A'])
	})

	test('Undo of a shrink gives the former parent back', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 400, 400), base('A', 150, 150, 200, 200)],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, await bottomRight(page, 'A'), { x: 160, y: 160 })
		expect((await readShape(page, 'A')).parent).toBe('T')
		await undo(page)
		expect((await readShape(page, 'A')).parent).toBeUndefined()
		// A drag recorded here would clear the redo stack, so the redo comes before it.
		await redo(page)
		expect((await readShape(page, 'A')).parent).toBe('T')
		const before = await readShape(page, 'A')
		await dragShapeBy(page, 'T', { x: 30, y: 20 }, { x: 480, y: 480 })
		const after = await readShape(page, 'A')
		expect(after.x).toBeCloseTo(before.x + 30, 6)
		expect(after.y).toBeCloseTo(before.y + 20, 6)
	})

	test('A resize across the threshold canceled with Escape adds no step', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		// A first resize, undone, leaves a redo entry: the canceled one must not clear it.
		await drag(page, { x: 300, y: 300 }, { x: 340, y: 340 })
		await undo(page)
		const steps = await readHistory(page)
		expect(steps).toEqual({ undo: 0, redo: 1 })
		// A shrink that crosses the threshold, canceled with Escape before the release.
		const at = await toScreen(page, { x: 300, y: 300 })
		const to = await toScreen(page, { x: 140, y: 140 })
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(to.x, to.y, { steps: 8 })
		await pressEscape(page)
		await page.mouse.up()
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
		expect(await drawnOrder(page)).toEqual(['A'])
		expect(await readHistory(page)).toEqual(steps)
	})
})

test.describe('Reducing and enlarging a Base are undo steps', () => {
	test('Undo of a reduce gives the Base back', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await page.getByTestId('base-marker').click()
		expect(await markerOf(page, 'A')).toBe(true)
		await undo(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 416, h: 400 })
		expect(await markerOf(page, 'A')).toBe(false)
		await redo(page)
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})

	test('Undo of an enlarge gives the marker back', async ({ page }) => {
		await seed(page, { shapes: [base('A', 500, 300, 64, 64)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await page.getByTestId('base-marker').click()
		expect(await markerOf(page, 'A')).toBe(false)
		await undo(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 500, y: 300, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		await redo(page)
		expect(await readShape(page, 'A')).toMatchObject({ w: 416, h: 400 })
		expect(await markerOf(page, 'A')).toBe(false)
	})
})

test.describe('The snap of a marker to 64 by 64 is part of the step of its gesture', () => {
	test('Undo of a shrink gives the Base the size from before the gesture', async ({ page }) => {
		await seed(page, { shapes: [base('E', 100, 100, 416, 400)] })
		await click(page, outlineOf(await readShape(page, 'E')))
		expect(await selectedIds(page)).toEqual(['E'])
		await drag(page, { x: 516, y: 300 }, { x: -300, y: 300 })
		expect(await readShape(page, 'E')).toMatchObject({ x: 88, y: 268, w: 64, h: 64 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'E')).toMatchObject({ x: 100, y: 100, w: 416, h: 400 })
		expect(await markerOf(page, 'E')).toBe(false)
		await redo(page)
		expect(await readShape(page, 'E')).toMatchObject({ x: 88, y: 268, w: 64, h: 64 })
		expect(await markerOf(page, 'E')).toBe(true)
	})

	test('Undo of a marker resized again gives the 64 by 64 marker back', async ({ page }) => {
		await seed(page, { shapes: [base('M', 100, 100, 64, 64)] })
		await click(page, outlineOf(await readShape(page, 'M')))
		expect(await selectedIds(page)).toEqual(['M'])
		await drag(page, { x: 164, y: 164 }, { x: 190, y: 180 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 113, y: 108, w: 64, h: 64 })
		await undo(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 100, y: 100, w: 64, h: 64 })
		await redo(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 113, y: 108, w: 64, h: 64 })
	})

	test('Undo of a composition command that made a marker gives the Base back', async ({ page }) => {
		await seed(page, {
			shapes: [base('R', 700, 100, 80, 400), base('E', 100, 100, 416, 400)],
		})
		await click(page, outlineOf(await readShape(page, 'R')))
		await click(page, outlineOf(await readShape(page, 'E')), { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'E'])
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'E')).toMatchObject({ x: 108, y: 268, w: 64, h: 64 })
		await undo(page)
		expect(await readShape(page, 'E')).toMatchObject({ x: 100, y: 100, w: 416, h: 400 })
		expect(await markerOf(page, 'E')).toBe(false)
		await redo(page)
		expect(await readShape(page, 'E')).toMatchObject({ x: 108, y: 268, w: 64, h: 64 })
	})
})

test.describe('Leaving a Crew or a Forum in place is part of the step of the move', () => {
	const SETTINGS = { nonOverlap: false, guides: false }
	const PAIR: Document = {
		shapes: [bar('X', undefined, 100, 100, 300, 200), bar('C', 'X', 150, 150, 100, 40)],
		settings: SETTINGS,
	}

	test('Undo of a drag gives the inner Crew its parent back', async ({ page }) => {
		await seed(page, PAIR)
		await drag(page, { x: 350, y: 250 }, { x: 850, y: 250 })
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
		await undo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 150, parent: 'X' })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a drag detaches the inner Crew again', async ({ page }) => {
		await seed(page, PAIR)
		await drag(page, { x: 350, y: 250 }, { x: 850, y: 250 })
		await undo(page)
		await redo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 600, y: 100 })
		const kept = await readShape(page, 'C')
		expect(kept).toMatchObject({ x: 150, y: 150 })
		expect(kept.parent ?? null).toBeNull()
	})

	test('Undo of an arrow key press gives the parent back', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 300, 200), bar('C', 'X', 385, 150, 20, 40)],
			settings: SETTINGS,
		})
		await click(page, { x: 150, y: 250 })
		await page.keyboard.press('Shift+ArrowLeft')
		expect(await readShape(page, 'X')).toMatchObject({ x: 90, y: 100 })
		expect((await readShape(page, 'C')).parent ?? null).toBeNull()
		await undo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 385, y: 150, parent: 'X' })
	})

	test('A drag that detaches nothing is one step', async ({ page }) => {
		await seed(page, {
			shapes: [bar('X', undefined, 100, 100, 300, 200), avatar('V', 120, 120, { parent: 'X' })],
			settings: SETTINGS,
		})
		await drag(page, { x: 350, y: 250 }, { x: 410, y: 250 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 180, y: 120 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await readShape(page, 'X')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 120, y: 120, parent: 'X' })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})
})

// ------------------------------------------ the legend (legend)

test.describe('Inserting, moving and deleting the legend are undo steps', () => {
	const pressLegendButton = (page: Page) => page.getByTestId('palette-legend').click()
	const legendsOf = async (page: Page) =>
		(await readShapes(page)).filter((s) => s.kind === 'legend')
	/** The row keys the legend draws now. */
	const rowsOf = (page: Page, id: string) =>
		page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="legend-row"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-row')))

	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [], settings: { nonOverlap: true, guides: false } })
	})

	test('Undo removes the inserted legend', async ({ page }) => {
		await pressLegendButton(page)
		expect(await legendsOf(page)).toHaveLength(1)
		await undo(page)
		expect(await legendsOf(page)).toHaveLength(0)
		expect(await selectedIds(page)).toEqual([])
	})

	test('Redo brings back the same legend', async ({ page }) => {
		await pressLegendButton(page)
		const before = (await legendsOf(page))[0]
		await undo(page)
		await redo(page)
		expect((await legendsOf(page))[0]).toEqual(before)
	})

	test('A second press adds no step', async ({ page }) => {
		await pressLegendButton(page)
		await pressLegendButton(page)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await legendsOf(page)).toHaveLength(0)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('A second press keeps the redo stack', async ({ page }) => {
		await pressLegendButton(page)
		await make(page, 'crewBar', { x: 700, y: 600 })
		await undo(page)
		expect((await readHistory(page)).redo).toBe(1)
		await pressLegendButton(page)
		expect((await readHistory(page)).redo).toBe(1)
		await redo(page)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['crewBar', 'legend'])
	})

	test('A change of rows is part of its gesture', async ({ page }) => {
		await pressLegendButton(page)
		const id = (await legendsOf(page))[0]?.id ?? ''
		await make(page, 'forumMarket', { x: 700, y: 400 })
		expect(await rowsOf(page, id)).toEqual(['forumMarket'])
		await undo(page)
		expect(await rowsOf(page, id)).toEqual([])
		expect(await legendsOf(page)).toHaveLength(1)
		await redo(page)
		expect(await rowsOf(page, id)).toEqual(['forumMarket'])
		await undo(page)
		await undo(page)
		expect(await legendsOf(page)).toHaveLength(0)
		expect(await readShapes(page)).toEqual([])
	})

	test('Undo of a type change restores the row', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
				{ id: 'L', kind: 'legend', x: 900, y: 100, w: 300, h: 84 },
				bar('C', undefined, 700, 600, 452, 44),
			],
			settings: { nonOverlap: true, guides: false },
		})
		const size = await readShape(page, 'L')
		await click(page, { x: 300, y: 300 })
		await page.getByTestId('base-kind-baseFullySegregated').click()
		expect(await rowsOf(page, 'L')).toEqual(['baseFullySegregated', 'crewBar'])
		await undo(page)
		expect(await rowsOf(page, 'L')).toEqual(['baseStronglyAligned', 'crewBar'])
		expect(await readShape(page, 'L')).toMatchObject({ w: size.w, h: 112 })
	})

	test('Undo of a deletion brings the legend back', async ({ page }) => {
		await pressLegendButton(page)
		const before = (await legendsOf(page))[0]
		await page.keyboard.press('Delete')
		expect(await legendsOf(page)).toHaveLength(0)
		await undo(page)
		expect((await legendsOf(page))[0]).toEqual(before)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 1 })
	})

	test('The second press leaves the document unchanged', async ({ page }) => {
		await pressLegendButton(page)
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		await pressLegendButton(page)
		expect(await page.title()).toBe('TimeToUnfix')
	})
})

test.describe('Pasting a picture or a text is one undo step', () => {
	const MODIFIED = '• TimeToUnfix'
	const CLEAR = 'TimeToUnfix'
	/** A point of free board, away from the Bases of WORLD. */
	const P = { x: 800, y: 600 }

	const imagesIn = async (page: Page) => (await readShapes(page)).filter((s) => s.kind === 'image')
	const textsIn = async (page: Page) => (await readShapes(page)).filter((s) => s.kind === 'text')
	const hoverAt = async (page: Page, at = P) => {
		const screen = await toScreen(page, at)
		await page.mouse.move(screen.x, screen.y)
	}

	test('Undo of a pasted picture removes the image', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { files: [png200x100()] })
		expect(await imagesIn(page)).toHaveLength(1)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await imagesIn(page)).toEqual([])
		expect(await selectedIds(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a pasted picture brings back the same image', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { files: [png200x100()] })
		const [image] = await imagesIn(page)
		await undo(page)
		await redo(page)
		expect(await imagesIn(page)).toEqual([image])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		const picture = page.locator(`[data-shape-id="${image?.id}"] [data-part="picture"]`)
		await expect(picture).toHaveAttribute('data-state', 'loaded')
	})

	test('Several pasted pictures are one step', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { files: [png200x100(), jpeg300x200()] })
		expect(await imagesIn(page)).toHaveLength(2)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await imagesIn(page)).toEqual([])
	})

	test('Undo of a pasted text removes the free Text', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { text: 'Plan' })
		expect(await textsIn(page)).toHaveLength(1)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await textsIn(page)).toEqual([])
		expect(await selectedIds(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a pasted text brings back the same free Text', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { text: 'Plan' })
		const [pasted] = await textsIn(page)
		await undo(page)
		await redo(page)
		expect(await textsIn(page)).toEqual([pasted])
		expect((await textsIn(page))[0]?.text).toBe('Plan')
	})

	test('A cut text is one step', async ({ page }) => {
		await hoverAt(page)
		await pasteData(page, { text: 'mot '.repeat(3000) })
		expect(await textsIn(page)).toHaveLength(1)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(await textsIn(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('A refused pasted picture adds no step', async ({ page }) => {
		const id = await make(page, 'crewBar', P)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await pasteData(page, { files: [textFile('notes.png')] })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('A paste that adds nothing keeps the redo stack', async ({ page }) => {
		const id = await make(page, 'crewBar', P)
		await undo(page)
		await pasteData(page, { text: '  \n ' })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
		await redo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(true)
	})

	test('A paste after an undo clears the redo stack', async ({ page }) => {
		const id = await make(page, 'crewBar', P)
		await undo(page)
		await hoverAt(page)
		await pasteData(page, { text: 'Plan' })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await redo(page)
		expect((await readShapes(page)).some((s) => s.id === id)).toBe(false)
	})

	test('Undo of a paste restores the saved state', async ({ page }) => {
		await saveFile(page)
		expect(await page.title()).toBe(CLEAR)
		await hoverAt(page)
		await pasteData(page, { files: [png200x100()] })
		expect(await page.title()).toBe(MODIFIED)
		await undo(page)
		expect(await page.title()).toBe(CLEAR)
	})
})

test.describe('Exporting is no undo step', () => {
	/** Draws one Crew bar and leaves the page at a known title, so that the next steps are readable. */
	async function oneBar(page: Page): Promise<void> {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
	}

	test('The button, the key and the confirm leave the history as it is', async ({ page }) => {
		await oneBar(page)
		const history = await readHistory(page)
		const title = await page.title()
		await page.getByTestId('export-button').click()
		await expect(page.getByTestId('export-dialog')).toBeVisible()
		expect(await readHistory(page)).toEqual(history)
		await pressEscape(page)
		await page.keyboard.press(`${(await modifier(page)) === 'Meta' ? 'Meta' : 'Control'}+Shift+x`)
		await expect(page.getByTestId('export-dialog')).toBeVisible()
		expect(await readHistory(page)).toEqual(history)
		const download = page.waitForEvent('download')
		await page.getByTestId('export-confirm').click()
		await download
		expect(await readHistory(page)).toEqual(history)
		// The window is not shown as modified because of the export.
		expect(await page.title()).toBe(title)
	})

	test('Undo and redo go through an export of each format', async ({ page }) => {
		await oneBar(page)
		for (const format of ['svg', 'png'] as const) {
			await page.getByTestId('export-button').click()
			await page.getByTestId(`export-format-${format}`).check()
			const download = page.waitForEvent('download')
			await page.getByTestId('export-confirm').click()
			await download
			await expect(page.getByTestId('export-dialog')).toBeHidden()
			await undo(page)
			expect(await readShapes(page)).toEqual([])
			await redo(page)
			expect(await readShapes(page)).toHaveLength(1)
		}
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('The recorded choice stays through an undo and a redo', async ({ page }) => {
		await oneBar(page)
		await page.getByTestId('export-button').click()
		await page.getByTestId('export-format-png').check()
		const download = page.waitForEvent('download')
		await page.getByTestId('export-confirm').click()
		await download
		await undo(page)
		expect((await readDocument(page)).export?.format).toBe('png')
		await redo(page)
		expect((await readDocument(page)).export?.format).toBe('png')
	})
})

// ---------------------------------- the vertical alignment is one step (text-vertical-align)

test.describe('Changing the vertical alignment is one undo step', () => {
	const TURF = { id: 'T', kind: 'turfTeamOfTeams', x: 300, y: 300, w: 594, h: 112 }
	const AT = { x: 400, y: 380 }

	/** Seeds a Turf holding `text`, selects it and opens its label (the text toolbar is shown). */
	async function openTurf(page: Page, text = 'Field'): Promise<void> {
		await seed(page, { shapes: [{ ...TURF, text }] })
		await click(page, AT)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
		await expect(valignButton(page, 'bottom')).toBeVisible()
	}

	/** True when the drawn label sits lower than its top place (the bottom of the frame). */
	async function atBottom(page: Page, id = 'T'): Promise<boolean> {
		const gaps = await labelGaps(page, id)
		return gaps.bottom < gaps.top
	}

	test('Undo gives back the previous alignment', async ({ page }) => {
		await openTurf(page)
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		expect(await atBottom(page)).toBe(true)
		await undo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
		expect(await atBottom(page)).toBe(false)
	})

	test('Redo gives back the new alignment', async ({ page }) => {
		await openTurf(page)
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		await undo(page)
		await redo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBe('bottom')
		expect(await atBottom(page)).toBe(true)
	})

	test('One click is one step among several choices', async ({ page }) => {
		await openTurf(page)
		await valignButton(page, 'middle').click()
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBe('middle')
		const gaps = await labelGaps(page, 'T')
		expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1)
		await undo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
	})

	test('The current alignment is no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await make(page, 'crewBar', { x: 640, y: 360 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press('Escape')
		await page.keyboard.press('Enter')
		await valignButton(page, 'bottom').click()
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).verticalAlign).toBe('bottom')
		await undo(page)
		// The undo reverted the choice of bottom, not a second step: the label and the Crew remain.
		const crew = await readShape(page, id)
		expect(crew.verticalAlign).toBeUndefined()
		expect(crew.text).toBe('Ops')
	})

	test('Showing the toolbar is no step', async ({ page }) => {
		// Opening an empty label the first time writes the centre marker of its kind, which is a
		// step of the text (`rich-text`); what the toolbar adds must be no step at all.
		await seed(page, { shapes: [] })
		const id = await make(page, 'turfTeamOfTeams', { x: 640, y: 360 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		const steps = (await readHistory(page)).undo
		await page.keyboard.press('Enter')
		await expect(valignButton(page, 'top')).toBeVisible()
		await page.keyboard.press('Escape')
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		expect((await readShape(page, id)).text ?? '').not.toContain('Plan')
		await undo(page)
		expect((await readShapes(page)).map((s) => s.id)).not.toContain(id)
	})

	test('An alignment during an edit session is its own step', async ({ page }) => {
		await openTurf(page, 'Plan')
		await valignButton(page, 'bottom').click()
		await page.keyboard.type('s')
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'T')).text).toBe('Plans')
		await undo(page)
		expect((await readShape(page, 'T')).text).toBe('Plan')
		expect((await readShape(page, 'T')).verticalAlign).toBe('bottom')
		await undo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
	})

	test('The undo shortcut acts on the typing while an alignment change is in the history', async ({
		page,
	}) => {
		await openTurf(page, 'a')
		await valignButton(page, 'bottom').click()
		await page.keyboard.type('bc')
		await page.keyboard.press(`${await modifier(page)}+z`)
		expect(await editingId(page)).toBe('T')
		expect(await editorText(page)).toBe('a')
		expect((await readShape(page, 'T')).verticalAlign).toBe('bottom')
	})

	test('An alignment change is separate from a font change', async ({ page }) => {
		await seed(page, { shapes: [{ ...TURF, text: 'Field' }] })
		await click(page, AT)
		await chooseFont(page, 'caveat')
		await page.keyboard.press('Enter')
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBeUndefined()
		expect((await readShape(page, 'T')).font).toBe('caveat')
		await undo(page)
		expect((await readShape(page, 'T')).font).toBeUndefined()
	})

	test('Undo of an alignment keeps the other fields and the paint order', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 416, 400),
				{
					id: 'C',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 150,
					w: 452,
					h: 44,
					text: 'Ops',
				},
			],
		})
		const crew = await readShape(page, 'C')
		const order = await drawnOrder(page)
		await click(page, { x: 300, y: 172 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Enter')
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		await undo(page)
		const after = await readShape(page, 'C')
		expect(after.verticalAlign).toBeUndefined()
		expect(after.parent).toBe('A')
		expect([after.x, after.y]).toEqual([crew.x, crew.y])
		expect(await drawnOrder(page)).toEqual(order)
	})

	test('A no-step press keeps the redo stack', async ({ page }) => {
		await openTurf(page)
		await valignButton(page, 'bottom').click()
		await page.keyboard.press('Escape')
		await undo(page)
		await page.keyboard.press('Enter')
		await valignButton(page, 'top').click()
		await page.keyboard.press('Escape')
		await redo(page)
		expect((await readShape(page, 'T')).verticalAlign).toBe('bottom')
	})
})

// ---------------------------------------------------------------- pages (change `pages-model`)

/** The page title of the web build, where the modified state shows. */
const PAGE_MODIFIED = '• TimeToUnfix'
const PAGE_CLEAR = 'TimeToUnfix'

/** WORLD on the first page, a free bar `c` on the second page `p2`. */
const WORLD_AND_P2 = paged(WORLD.shapes, [
	{ id: 'p2', name: 'Page 2', shapes: [bar('c', undefined, 600, 600, 300, 44)] },
])

/** A page of five shapes. */
const FIVE = paged(
	[
		base('s1', 0, 0, 416, 400),
		bar('s2', undefined, 900, 0, 300, 44),
		bar('s3', undefined, 900, 100, 300, 44),
		postIt('s4', 900, 300),
		postIt('s5', 1200, 300),
	],
	[],
)

const shapeIds = (shapes: Shape[]) => shapes.map((s) => s.id)

test.describe('Creating, renaming, deleting, duplicating and reordering a page are undo steps', () => {
	test('Undo removes a created page', async ({ page }) => {
		const before = await readDocument(page)
		await createPage(page)
		expect(await pageIds(page)).toHaveLength(2)
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(await currentPage(page)).toBe('page-0')
		expect((await readDocument(page)).shapes).toEqual(before.shapes)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo gives back a created page', async ({ page }) => {
		await createPage(page)
		const created = await pageList(page)
		await undo(page)
		await redo(page)
		expect(await pageList(page)).toEqual(created)
		expect(await currentPage(page)).toBe(created.current)
	})

	test('Undo gives back a name', async ({ page }) => {
		await renamePage(page, 'page-0', 'Target')
		await undo(page)
		expect(await pageNames(page)).toEqual(['Page 1'])
	})

	test('Redo applies a rename again', async ({ page }) => {
		await renamePage(page, 'page-0', 'Target')
		await undo(page)
		await redo(page)
		expect(await pageNames(page)).toEqual(['Target'])
	})

	test('Undo of a deletion gives back the page with its content', async ({ page }) => {
		await seed(
			page,
			paged(
				[base('A', 100, 100)],
				[
					{
						id: 'p2',
						name: 'Second',
						shapes: [
							base('B', 0, 0, 416, 400),
							bar('C', 'B', 20, 100, 300, 44),
							inGroup(bar('P', undefined, 900, 600, 300, 44), 'g'),
							inGroup(bar('Q', undefined, 900, 700, 300, 44), 'g'),
						],
						groups: [group('g')],
					},
					{ id: 'p3', name: 'Third', shapes: [] },
				],
			),
		)
		const before = await readDocument(page)
		await deletePage(page, 'p2')
		expect(await pageIds(page)).toEqual(['page-0', 'p3'])
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0', 'p2', 'p3'])
		expect(await pageNames(page)).toEqual(['Page 1', 'Second', 'Third'])
		expect(await currentPage(page)).toBe('p2')
		const doc = await readDocument(page)
		expect(doc.shapes).toEqual(before.pages?.[1]?.shapes)
		expect(doc.groups).toEqual([group('g')])
	})

	test('Redo deletes the page again', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await deletePage(page, 'p2')
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0', 'p2'])
		await redo(page)
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(await currentPage(page)).toBe('page-0')
	})

	test('Undo of a duplicate removes the whole copy in one step', async ({ page }) => {
		await seed(page, FIVE)
		await duplicatePage(page, 'page-0')
		expect(await pageIds(page)).toHaveLength(2)
		expect(await readShapes(page)).toHaveLength(5)
		await undo(page)
		expect(await pageIds(page)).toEqual(['page-0'])
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('Redo of a duplicate gives back the same ids', async ({ page }) => {
		await seed(page, FIVE)
		await duplicatePage(page, 'page-0')
		const first = { pages: await pageList(page), shapes: shapeIds(await readShapes(page)) }
		await undo(page)
		await redo(page)
		expect({ pages: await pageList(page), shapes: shapeIds(await readShapes(page)) }).toEqual(first)
	})

	test('Undo gives back an order', async ({ page }) => {
		await createPage(page)
		await createPage(page)
		const order = await pageIds(page)
		await reorderPage(page, order[2] ?? '', 0)
		await undo(page)
		expect(await pageIds(page)).toEqual(order)
	})

	test('Redo applies a reorder again', async ({ page }) => {
		await createPage(page)
		await createPage(page)
		const order = await pageIds(page)
		await reorderPage(page, order[2] ?? '', 0)
		await undo(page)
		await redo(page)
		expect(await pageIds(page)).toEqual([order[2], order[0], order[1]])
	})

	test('A refused deletion is no step', async ({ page }) => {
		await seed(page, paged([], []))
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await deletePage(page, 'page-0')
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		expect(await pageIds(page)).toEqual(['page-0'])
	})

	test('A rename to the same name is no step', async ({ page }) => {
		await seed(page, paged([], []))
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await undo(page)
		await renamePage(page, 'page-0', 'Page 1')
		await redo(page)
		expect(await readShapes(page)).toHaveLength(1)
	})

	test('Undo of the creation removes the current page', async ({ page }) => {
		await createPage(page)
		const second = await currentPage(page)
		await createPage(page)
		await undo(page)
		expect(await currentPage(page)).toBe(second)
	})

	test('A page step clears the redo stack', async ({ page }) => {
		await seed(page, paged([], []))
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await undo(page)
		await createPage(page)
		await redo(page)
		expect((await readDocument(page)).pages?.flatMap((p) => p.shapes ?? [])).toEqual([])
		expect(await readShapes(page)).toEqual([])
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
	})
})

test.describe('Switching the current page is not an undo step', () => {
	test('A switch adds no step', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await createShape(page, 'crewBar', { x: 900, y: 300 })
		await switchPage(page, 'p2')
		await switchPage(page, 'page-0')
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		expect(shapeIds(await readShapes(page))).toEqual(shapeIds(WORLD.shapes))
	})

	test('A switch keeps the redo stack', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await createShape(page, 'crewBar', { x: 900, y: 300 })
		await undo(page)
		await switchPage(page, 'p2')
		await switchPage(page, 'page-0')
		await redo(page)
		expect(await readShapes(page)).toHaveLength(WORLD.shapes.length + 1)
	})
})

test.describe('An undo or a redo of a step of another page makes that page current', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, WORLD_AND_P2)
	})

	test('Undo of a step on another page switches to it', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readShape(page, 'A')).x).toBe(130)
		await switchPage(page, 'p2')
		const second = await readShapes(page)
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect((await readShape(page, 'A')).x).toBe(100)
		expect(await pageShapes(page, 'p2')).toEqual(second)
		await expect(page.getByTestId('shape-A')).toBeVisible()
		await expect(page.getByTestId('shape-c')).toHaveCount(0)
	})

	test('Redo of a step on another page switches to it', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await undo(page)
		await switchPage(page, 'p2')
		await redo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect((await readShape(page, 'A')).x).toBe(130)
	})

	test('The selection of that page is given back', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await switchPage(page, 'p2')
		await click(page, { x: 750, y: 622 })
		expect(await selectedIds(page)).toEqual(['c'])
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A step on the current page does not switch', async ({ page }) => {
		await switchPage(page, 'p2')
		await drag(page, { x: 750, y: 622 }, { x: 750, y: 722 })
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect((await readShape(page, 'c')).y).toBe(600)
	})

	test('Undo follows the order of the gestures across pages', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await switchPage(page, 'p2')
		await drag(page, { x: 750, y: 622 }, { x: 750, y: 722 })
		await undo(page)
		expect(await currentPage(page)).toBe('p2')
		expect((await readShape(page, 'c')).y).toBe(600)
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect((await readShape(page, 'A')).x).toBe(100)
	})

	test('The camera of that page is given back', async ({ page }) => {
		// The zoom is about the outline of A, which stays under the pointer for the drag.
		await wheel(page, A_OUTLINE, { y: -100 }, { ctrl: true })
		const zoomed = await readCamera(page)
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		await switchPage(page, 'p2')
		await wheel(page, { x: 300, y: 300 }, { y: 200 }, { ctrl: true })
		expect(await readCamera(page)).not.toEqual(zoomed)
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect(await readCamera(page)).toEqual(zoomed)
	})

	test('A creation undone from another page', async ({ page }) => {
		await createShape(page, 'crewBar', { x: 900, y: 300 })
		await switchPage(page, 'p2')
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect(shapeIds(await readShapes(page))).toEqual(shapeIds(WORLD.shapes))
	})
})

test.describe('Page operations mark the document as modified', () => {
	test('Creating a page marks the document', async ({ page }) => {
		expect(await page.title()).toBe(PAGE_CLEAR)
		await createPage(page)
		expect(await page.title()).toBe(PAGE_MODIFIED)
	})

	test('Renaming, deleting, duplicating and reordering mark the document', async ({ page }) => {
		await createPage(page)
		await createPage(page)
		const [first, second, third] = await pageIds(page)
		await saveFile(page)
		expect(await page.title()).toBe(PAGE_CLEAR)
		await renamePage(page, second ?? '', 'Target')
		expect(await page.title()).toBe(PAGE_MODIFIED)
		await saveFile(page)
		await deletePage(page, third ?? '')
		expect(await page.title()).toBe(PAGE_MODIFIED)
		await saveFile(page)
		await duplicatePage(page, first ?? '')
		expect(await page.title()).toBe(PAGE_MODIFIED)
		await saveFile(page)
		await reorderPage(page, first ?? '', 2)
		expect(await page.title()).toBe(PAGE_MODIFIED)
	})

	test('Switching a page does not mark the document', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await switchPage(page, 'p2')
		expect(await currentPage(page)).toBe('p2')
		expect(await page.title()).toBe(PAGE_CLEAR)
	})

	test('Undoing back to the saved state clears the marker', async ({ page }) => {
		await saveFile(page)
		await createPage(page)
		expect(await page.title()).toBe(PAGE_MODIFIED)
		await undo(page)
		expect(await page.title()).toBe(PAGE_CLEAR)
	})

	test('Undoing past the saved state marks the document again', async ({ page }) => {
		await createPage(page)
		const created = await currentPage(page)
		await saveFile(page)
		await deletePage(page, created)
		await undo(page)
		expect(await page.title()).toBe(PAGE_CLEAR)
		await undo(page)
		expect(await page.title()).toBe(PAGE_MODIFIED)
	})

	test('A rename to the same name leaves the marker', async ({ page }) => {
		await saveFile(page)
		await renamePage(page, 'page-0', 'Page 1')
		expect(await page.title()).toBe(PAGE_CLEAR)
	})
})

test.describe('Changing the stacking order is one undo step', () => {
	/** A Post-it P, an image I and a free text T, in that order, with a point on each alone. */
	const STACK: Document = {
		shapes: [
			postIt('P', 100, 100),
			{ id: 'I', kind: 'image', x: 250, y: 150, w: 200, h: 200 },
			{ id: 'T', kind: 'text', x: 400, y: 330, w: 200, h: 20.8, text: 'Plan' },
		],
	}
	const ON_P = { x: 110, y: 110 }
	const ON_I = { x: 300, y: 250 }
	const ON_T = { x: 580, y: 340 }
	const ids = async (page: Page) => (await readShapes(page)).map((s) => s.id)

	test('Undo of bring to front gives the order back', async ({ page }) => {
		await seed(page, STACK)
		await click(page, ON_P)
		await page.keyboard.press(']')
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
		await undo(page)
		expect(await ids(page)).toEqual(['P', 'I', 'T'])
		await redo(page)
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
	})

	test('Undo of bring forward gives the order back', async ({ page }) => {
		await seed(page, STACK)
		await click(page, ON_P)
		await page.keyboard.press('Alt+BracketRight')
		expect(await ids(page)).toEqual(['I', 'P', 'T'])
		await undo(page)
		expect(await ids(page)).toEqual(['P', 'I', 'T'])
		await redo(page)
		expect(await ids(page)).toEqual(['I', 'P', 'T'])
	})

	test('Undo of send backward gives the order back', async ({ page }) => {
		await seed(page, STACK)
		await click(page, ON_I)
		await page.keyboard.press('Alt+BracketLeft')
		expect(await ids(page)).toEqual(['I', 'P', 'T'])
		await undo(page)
		expect(await ids(page)).toEqual(['P', 'I', 'T'])
		await redo(page)
		expect(await ids(page)).toEqual(['I', 'P', 'T'])
	})

	test('Undo of send to back gives the order back', async ({ page }) => {
		await seed(page, STACK)
		await click(page, ON_I)
		await click(page, ON_T, { shift: true })
		await page.keyboard.press('[')
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
		await undo(page)
		expect(await ids(page)).toEqual(['P', 'I', 'T'])
		await redo(page)
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
	})

	test('A stacking command from the context menu is one undo step', async ({ page }) => {
		await seed(page, STACK)
		await click(page, ON_P)
		const at = await toScreen(page, ON_P)
		await page.mouse.click(at.x, at.y, { button: 'right' })
		await page.getByTestId('context-menu-bringToFront').click()
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
		await undo(page)
		expect(await ids(page)).toEqual(['P', 'I', 'T'])
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('A stacking command that changes nothing adds no step', async ({ page }) => {
		await seed(page, STACK)
		await drag(page, ON_P, { x: ON_P.x + 20, y: ON_P.y })
		expect((await readShape(page, 'P')).x).toBe(120)
		await click(page, ON_T)
		await page.keyboard.press(']')
		await undo(page)
		expect((await readShape(page, 'P')).x).toBe(100)
		// A command that changes the order is a step of its own.
		await click(page, ON_I)
		await page.keyboard.press(']')
		expect(await ids(page)).toEqual(['P', 'T', 'I'])
	})

	test('A stacking command that changes nothing keeps the redo stack', async ({ page }) => {
		await seed(page, { shapes: [bar('K', undefined, 100, 500, 452, 44), ...STACK.shapes] })
		await click(page, ON_I)
		await page.keyboard.press('[')
		expect(await ids(page)).toEqual(['K', 'I', 'P', 'T'])
		await undo(page)
		await click(page, { x: 500, y: 520 })
		expect(await selectedIds(page)).toEqual(['K'])
		await page.keyboard.press(']')
		await redo(page)
		expect(await ids(page)).toEqual(['K', 'I', 'P', 'T'])
	})

	test('A stacking command marks the document as modified', async ({ page }) => {
		await seed(page, STACK)
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		await click(page, ON_P)
		await page.keyboard.press(']')
		expect(await ids(page)).toEqual(['I', 'T', 'P'])
		expect(await page.title()).toBe('• TimeToUnfix')
		await undo(page)
		expect(await page.title()).toBe('TimeToUnfix')
	})
})

test.describe('The order of the slides follows undo and redo', () => {
	/** A frame of 320 by 180 at (x, 100), named `name`. */
	const slide = (id: string, x: number, name: string) =>
		frame({ id, x, y: 100, w: 320, h: 180, name })

	/** Selects a frame of the current page by a click on its left line (zoom 100 %). */
	async function selectFrame(page: Page, id: string): Promise<void> {
		const f = await readShape(page, id)
		await click(page, { x: f.x + 1, y: f.y + f.h / 2 })
		expect(await selectedIds(page)).toEqual([id])
	}

	test('Undoing the deletion of a frame gives back its place', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 'A'), slide('B', 500, 'B'), slide('C', 900, 'C')],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await selectFrame(page, 'B')
		await page.keyboard.press('Delete')
		expect(await readSequence(page)).toEqual(['A', 'C'])
		await undo(page)
		expect(await readSequence(page)).toEqual(['A', 'B', 'C'])
		await redo(page)
		expect(await readSequence(page)).toEqual(['A', 'C'])
	})

	test('Undoing the creation of a frame takes its slide away', async ({ page }) => {
		await seed(page, { nextId: 100, shapes: [slide('A', 100, 'A'), slide('B', 500, 'B')] })
		await setCamera(page, { x: 0, y: 0, zoom: 1 })
		await armTool(page, 'frame')
		await click(page, { x: 300, y: 500 })
		const created = await readSequence(page)
		expect(created).toHaveLength(3)
		await undo(page)
		expect(await readSequence(page)).toEqual(['A', 'B'])
		await redo(page)
		expect(await readSequence(page)).toEqual(created)
	})

	test('Undoing the deletion of a page gives back its slides at their places', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 'A'), slide('B', 500, 'B')],
			pages: [
				{ id: 'page-0', name: 'Page 1', shapes: [] },
				{ id: 'p2', name: 'Page 2', shapes: [slide('C', 100, 'C')] },
			],
			presentation: ['A', 'C', 'B'],
		})
		await pageAction(page, 'Page 2', 'delete')
		await page.getByTestId('delete-page-confirm').click()
		await expect.poll(() => readSequence(page)).toEqual(['A', 'B'])
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readDocument(page)).pages?.map((p) => p.id)).toEqual(['page-0', 'p2'])
		expect(await readSequence(page)).toEqual(['A', 'C', 'B'])
	})

	test('Undoing the duplicate of a page takes its slides away', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 'A')],
			pages: [
				{ id: 'page-0', name: 'Today', shapes: [] },
				{ id: 'p2', name: 'Page 2', shapes: [slide('C', 100, 'C')] },
			],
		})
		await pageAction(page, 'Today', 'duplicate')
		await expect.poll(async () => (await readSequence(page)).length).toBe(3)
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readDocument(page)).pages?.map((p) => p.id)).toEqual(['page-0', 'p2'])
		expect(await readSequence(page)).toEqual(['A', 'C'])
	})

	test('Undoing a reorder of the slides does not switch the page', async ({ page }) => {
		await seed(page, {
			nextId: 100,
			shapes: [slide('A', 100, 'A')],
			pages: [
				{ id: 'page-0', name: 'Page 1', shapes: [] },
				{ id: 'p2', name: 'Page 2', shapes: [slide('C', 100, 'C')] },
			],
		})
		await switchPage(page, 'p2')
		await openPanel(page)
		await slideButton(page, 'C', 'up').click()
		expect(await readSequence(page)).toEqual(['C', 'A'])
		await switchPage(page, 'page-0')
		const camera = await readCamera(page)
		await undo(page)
		expect(await readSequence(page)).toEqual(['A', 'C'])
		expect(await currentPage(page)).toBe('page-0')
		expect(await readCamera(page)).toEqual(camera)
	})
})

/** A frame "A" of 1280 by 720 at the origin and a Crew bar "K" inside it, the transition cut. */
function slideAndBar(): Document {
	return {
		nextId: 100,
		settings: { nonOverlap: true, guides: false, transition: 'cut' },
		shapes: [frame({ id: 'A', x: 0, y: 0, name: 'A' }), bar('K', undefined, 100, 300, 300, 44)],
	}
}

/** Moves the Crew bar "K" down by 100 with a drag: one undo step. */
async function moveBar(page: Page): Promise<void> {
	await setCamera(page, { x: 0, y: 0, zoom: 1 })
	await drag(page, { x: 250, y: 322 }, { x: 250, y: 422 })
	expect((await readShape(page, 'K')).y).toBe(400)
}

/** Starts the presentation with its shortcut and waits until it runs. */
async function present(page: Page): Promise<void> {
	await presentShortcut(page)
	await expect.poll(async () => (await readPresentation(page)).running).toBe(true)
}

test.describe('A presentation leaves the history alone', () => {
	test('Undo is disabled during a presentation', async ({ page }) => {
		await seed(page, slideAndBar())
		await moveBar(page)
		const history = await readHistory(page)
		await present(page)
		await undo(page)
		expect((await readPresentation(page)).running).toBe(true)
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'K')).y).toBe(400)
		expect(await readHistory(page)).toEqual(history)
	})

	test('Redo is disabled during a presentation', async ({ page }) => {
		await seed(page, slideAndBar())
		await moveBar(page)
		await undo(page)
		expect((await readShape(page, 'K')).y).toBe(300)
		const history = await readHistory(page)
		await present(page)
		await redo(page)
		await redoCtrlY(page)
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'K')).y).toBe(300)
		expect(await readHistory(page)).toEqual(history)
	})

	test('A presentation adds no step and marks nothing', async ({ page }) => {
		await seed(
			page,
			paged(
				[frame({ id: 'A', x: 0, y: 0, name: 'A' }), bar('K', undefined, 100, 300, 300, 44)],
				[{ id: 'page-5', name: 'Page 2', shapes: [frame({ id: 'B', x: 0, y: 0, name: 'B' })] }],
				{ settings: { nonOverlap: true, guides: false, transition: 'cut' } },
			),
		)
		await moveBar(page)
		await saveFile(page)
		expect(await page.title()).toBe('TimeToUnfix')
		const history = await readHistory(page)
		await present(page)
		await page.keyboard.press('End')
		await expect.poll(async () => (await readPresentation(page)).slideId).toBe('B')
		await page.keyboard.press('h')
		await page.mouse.move(400, 300)
		await page.mouse.down()
		await page.mouse.move(600, 300, { steps: 5 })
		await page.mouse.up()
		expect((await readPresentation(page)).strokes).toBe(1)
		await page.keyboard.press('e')
		await page.keyboard.press('Escape')
		expect(await readHistory(page)).toEqual(history)
		expect(await page.title()).toBe('TimeToUnfix')
	})

	test('Undo works again after a presentation', async ({ page }) => {
		await seed(page, slideAndBar())
		await moveBar(page)
		await present(page)
		await page.keyboard.press('Escape')
		await undo(page)
		expect((await readShape(page, 'K')).y).toBe(300)
	})
})

test.describe('Choosing and changing document colors are undo steps', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const rgb = (hex: string) => {
		const v = hex.replace('#', '')
		const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(v.slice(i, i + 2), 16))
		return `rgb(${r}, ${g}, ${b})`
	}

	test('Undo and redo of a document color choice', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200, 'Plan')], documentColors: SKY })
		await click(page, { x: 400, y: 400 })
		await page.getByTestId('text-color').click()
		await page.getByTestId('doc-color-2').click()
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
		await undo(page)
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#1f1f1f'))
		expect(await readShape(page, 'P')).not.toHaveProperty('colorRefs')
		await redo(page)
		await expect.poll(() => textColorOf(page, 'P')).toBe(rgb('#336699'))
		expect(await readShape(page, 'P')).toMatchObject({ colorRefs: { textColor: 2 } })
	})

	test('Undo of an Apply restores slots and elements together', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'R',
					kind: 'shapeRect',
					x: 300,
					y: 300,
					w: 160,
					h: 100,
					stroke: '#336699',
					colorRefs: { stroke: 2 },
				},
			],
			documentColors: SKY,
		})
		const before = (await readHistory(page)).undo
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		expect((await readHistory(page)).undo).toBe(before + 1)
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
		await undo(page)
		expect(await readDocumentColors(page)).toEqual(SKY)
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#336699')
		await redo(page)
		expect(await readDocumentColors(page)).toEqual([{ slot: 2, hex: '#aa3300' }])
		await expect(part(page, 'R', 'body')).toHaveAttribute('stroke', '#aa3300')
	})

	test('Undo of an Apply does not switch page', async ({ page }) => {
		await seed(
			page,
			paged(
				[
					{
						id: 'R',
						kind: 'shapeRect',
						x: 300,
						y: 300,
						w: 160,
						h: 100,
						stroke: '#336699',
						colorRefs: { stroke: 2 },
					},
				],
				[{ id: 'page-1', name: 'Page 2', shapes: [] }],
				{ documentColors: SKY },
			),
		)
		await switchPage(page, 'page-1')
		expect(await currentPage(page)).toBe('page-1')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		expect((await pageShapes(page, 'page-0'))[0]?.stroke).toBe('#aa3300')
		await undo(page)
		expect(await currentPage(page)).toBe('page-1')
		expect((await pageShapes(page, 'page-0'))[0]?.stroke).toBe('#336699')
	})

	test('The document color controls add no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'shapeRect', { x: 400, y: 300 })
		const [id] = await selectedIds(page)
		expect(id).toBeTruthy()
		await openProperties(page)
		await page.getByTestId('properties-color-hex-1').fill('#12345g')
		await page.keyboard.press('Tab')
		await pressEscape(page)
		await expect(page.getByTestId('properties-dialog')).toBeHidden()
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('shape-stroke').click()
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await pressEscape(page)
		await expect(page.getByTestId('color-palette')).toHaveCount(0)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})
})

test.describe('Changing the background color of a page is one undo step', () => {
	test('Undo and redo of a background', async ({ page }) => {
		const before = await readHistory(page)
		await chooseBackground(page, 'Page 1', 'Light blue')
		await pressEscape(page)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
		await undo(page)
		await expect.poll(() => boardBackground(page)).toBe('#f2f2f2')
		await redo(page)
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
	})

	test('Undo of a background of another page makes that page current', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await chooseBackground(page, 'Page 2', 'Light red')
		await pressEscape(page)
		expect(await currentPage(page)).toBe('page-0')
		await undo(page)
		await expect.poll(() => currentPage(page)).toBe('p2')
		await expect.poll(() => boardBackground(page)).toBe('#f2f2f2')
		await redo(page)
		await expect.poll(() => boardBackground(page)).toBe('#ffe2df')
		expect(await currentPage(page)).toBe('p2')
	})

	test('The background dialog adds no step', async ({ page }) => {
		const count = (await readShapes(page)).length
		await createShape(page, 'shapeRect', { x: 900, y: 500 })
		await expect.poll(async () => (await readShapes(page)).length).toBe(count + 1)
		await pressEscape(page)
		let dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#zz')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog.getByText('Enter a color as #rrggbb.')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
		dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByRole('button', { name: 'Close' }).click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		await undo(page)
		await expect.poll(async () => (await readShapes(page)).length).toBe(count)
		expect(await boardBackground(page)).toBe('#f2f2f2')
	})

	test('Changing a background marks the document', async ({ page }) => {
		await saveFile(page)
		expect(await page.title()).toBe(PAGE_CLEAR)
		await chooseBackground(page, 'Page 1', 'Light green')
		await pressEscape(page)
		await expect.poll(() => page.title()).toBe(PAGE_MODIFIED)
		await undo(page)
		await expect.poll(() => page.title()).toBe(PAGE_CLEAR)
	})

	test('Undo of an Apply gives back the backgrounds that follow the slot', async ({ page }) => {
		await seed(page, WORLD_AND_P2)
		await setDocumentColors(page, [{ slot: 2, hex: '#336699' }])
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('doc-color-2').click()
		await expect(dialog).toBeHidden()
		await pressEscape(page)
		await switchPage(page, 'p2')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await undo(page)
		await expect
			.poll(async () => (await readDocument(page)).documentColors?.[0]?.hex)
			.toBe('#336699')
		expect(await currentPage(page)).toBe('p2')
		await switchPage(page, 'page-0')
		await expect.poll(() => boardBackground(page)).toBe('#336699')
	})

	test('Undo of a created page removes its inherited background', async ({ page }) => {
		await seed(page, pagedWithBackgrounds(WORLD.shapes, [], ['#d6edfe']))
		await openPageList(page)
		await pageCreateRow(page).click()
		await expect.poll(async () => (await pageIds(page)).length).toBe(2)
		await pressEscape(page)
		await undo(page)
		await expect.poll(async () => (await pageIds(page)).length).toBe(1)
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
		await redo(page)
		await expect.poll(async () => (await pageIds(page)).length).toBe(2)
		const [, second] = await pageIds(page)
		expect(await currentPage(page)).toBe(second)
		await expect.poll(() => boardBackground(page)).toBe('#d6edfe')
	})
})

test.describe('Changing the text size is one undo step', () => {
	const sizeOf = async (page: import('@playwright/test').Page, id = 'P') =>
		(await readShape(page, id)).fontSize
	const field = (page: import('@playwright/test').Page) => page.getByTestId('text-size-input')

	/** A Post-it P with a text and a size, selected. */
	async function note(page: import('@playwright/test').Page, fontSize?: number, text = 'Plan') {
		const p = postIt('P', 300, 200, 200, 200, text)
		await seed(page, { shapes: [fontSize === undefined ? p : { ...p, fontSize }] })
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
	}

	/** Types a size and presses Enter, then gives the focus back to the board. */
	async function typeSize(page: import('@playwright/test').Page, value: string) {
		await field(page).fill(value)
		await field(page).press('Enter')
		await field(page).blur()
	}

	test('Undo and redo of a typed size', async ({ page }) => {
		await note(page)
		const before = await readHistory(page)
		await typeSize(page, '24')
		await expect.poll(() => sizeOf(page)).toBe(24)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBeUndefined()
		await redo(page)
		await expect.poll(() => sizeOf(page)).toBe(24)
	})

	test('Each press on plus is one step', async ({ page }) => {
		await note(page, 24)
		const before = await readHistory(page)
		await page.getByTestId('text-size-plus').click()
		await page.getByTestId('text-size-plus').click()
		await expect.poll(() => sizeOf(page)).toBe(26)
		expect((await readHistory(page)).undo).toBe(before.undo + 2)
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBe(25)
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBe(24)
	})

	test('Undo and redo of minus', async ({ page }) => {
		await note(page, 24)
		await page.getByTestId('text-size-minus').click()
		await expect.poll(() => sizeOf(page)).toBe(23)
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBe(24)
		await redo(page)
		await expect.poll(() => sizeOf(page)).toBe(23)
	})

	test('Undo and redo of Auto', async ({ page }) => {
		await note(page, 24)
		await page.getByTestId('text-size-auto').click()
		await expect.poll(() => sizeOf(page)).toBeUndefined()
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBe(24)
		await redo(page)
		await expect.poll(() => sizeOf(page)).toBeUndefined()
	})

	test('Undo of a size on a multi-selection restores every element', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 100, 300, 200, 200, 'One'), postIt('Q', 400, 300, 200, 200, 'Two')],
		})
		await click(page, { x: 200, y: 400 })
		await click(page, { x: 500, y: 400 }, { shift: true })
		const palette = page.getByTestId('composition-palette')
		await palette.getByTestId('text-size-input').fill('20')
		await palette.getByTestId('text-size-input').press('Enter')
		await palette.getByTestId('text-size-input').blur()
		await expect.poll(() => sizeOf(page, 'Q')).toBe(20)
		await undo(page)
		await expect.poll(() => sizeOf(page, 'P')).toBeUndefined()
		expect(await sizeOf(page, 'Q')).toBeUndefined()
		await redo(page)
		await expect.poll(() => sizeOf(page, 'P')).toBe(20)
		expect(await sizeOf(page, 'Q')).toBe(20)
	})

	test('Undo of a size gives back the height of a grown Post-it', async ({ page }) => {
		await note(page, undefined, words(40))
		await typeSize(page, '24')
		await expect.poll(async () => (await readShape(page, 'P')).h).toBeGreaterThan(200)
		await undo(page)
		await expect.poll(async () => (await readShape(page, 'P')).h).toBe(200)
		expect(await sizeOf(page)).toBeUndefined()
	})

	test('The current size is no step', async ({ page }) => {
		await note(page, 24)
		const before = await readHistory(page)
		await typeSize(page, '24')
		expect(await sizeOf(page)).toBe(24)
		expect(await readHistory(page)).toEqual(before)
	})

	test('Escape in the size field is no step', async ({ page }) => {
		await note(page, 24)
		const before = await readHistory(page)
		await field(page).fill('40')
		await field(page).press('Escape')
		await field(page).blur()
		expect(await sizeOf(page)).toBe(24)
		expect(await readHistory(page)).toEqual(before)
	})

	test('A size change during an edit session is its own step', async ({ page }) => {
		await note(page, 24)
		const at = await toScreen(page, { x: 400, y: 300 })
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('P')
		await page.keyboard.press('End')
		await page.keyboard.type('s')
		await page.getByTestId('text-toolbar').getByTestId('text-size-plus').click()
		await expect.poll(() => sizeOf(page)).toBe(25)
		await page.keyboard.press('Escape')
		await expect.poll(() => editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plans')
		// The text of the session, then the size: two steps.
		await undo(page)
		await expect.poll(async () => (await readShape(page, 'P')).text).toBe('Plan')
		expect(await sizeOf(page)).toBe(25)
		await undo(page)
		await expect.poll(() => sizeOf(page)).toBe(24)
	})
})

test.describe('Changing the text sizes of the document is one undo step', () => {
	test('Undo and redo of a family size', async ({ page }) => {
		await seed(page, { shapes: [avatar('V', 300, 300, { text: 'Alice' })] })
		const before = await readHistory(page)
		await setTextSizes(page, { avatarName: 12 })
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(12)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(8)
		expect(await readTextSizes(page)).toEqual({})
		await redo(page)
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(12)
		expect(await readTextSizes(page)).toEqual({ avatarName: 12 })
	})

	test('Undo of a family size does not switch page', async ({ page }) => {
		await seed(
			page,
			paged(
				[avatar('V', 300, 300, { text: 'Alice' })],
				[{ id: 'page-1', name: 'Page 2', shapes: [] }],
			),
		)
		await switchPage(page, 'page-1')
		await setTextSizes(page, { avatarName: 12 })
		await undo(page)
		expect(await currentPage(page)).toBe('page-1')
		expect(await readTextSizes(page)).toEqual({})
		await switchPage(page, 'page-0')
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(8)
	})

	test('The controls of the Text sizes section add no step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'shapeRect')
		await click(page, { x: 500, y: 400 })
		expect(await readShapes(page)).toHaveLength(1)
		await openProperties(page)
		await sizePlus(page, 'postIt').click()
		await typeRowSize(page, 'crewTitle', '20')
		await page.getByTestId('properties-cancel').click()
		await expect(page.getByTestId('properties-dialog')).toBeHidden()
		expect(await readTextSizes(page)).toEqual({})
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})
})

test.describe('Flowchart symbol gestures use the edit history', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [], settings: { nonOverlap: true, guides: false, snap: false } })
		await expect(page.getByTestId('palette-shapeStart')).toBeVisible()
	})

	async function replay(page: Page, states: Shape[][]) {
		for (const state of states.slice(0, -1).reverse()) {
			await undo(page)
			expect(await readShapes(page)).toEqual(state)
		}
		for (const state of states.slice(1)) {
			await redo(page)
			expect(await readShapes(page)).toEqual(state)
		}
	}

	test('Undo and redo each flowchart placement and geometry gesture', async ({ page }) => {
		const states: Shape[][] = [await readShapes(page)]
		const start = await make(page, 'shapeStart', { x: 400, y: 300 })
		states.push(await readShapes(page))
		await armTool(page, 'shapeSubprocess')
		await drag(page, { x: 620, y: 250 }, { x: 780, y: 360 })
		const [sub] = await selectedIds(page)
		if (!sub) throw new Error('Subprocess was not selected')
		states.push(await readShapes(page))
		for (const [id, delta] of [
			[start, { x: 40, y: 38 }],
			[sub, { x: -30, y: 30 }],
		] as const) {
			const before = await readShape(page, id)
			await dragShapeBy(page, id, delta)
			expect(await readShape(page, id)).toMatchObject({
				x: before.x + delta.x,
				y: before.y + delta.y,
			})
			states.push(await readShapes(page))
		}
		for (const id of [start, sub]) {
			const shape = await readShape(page, id)
			const y = shape.y + shape.h / 2
			await click(page, { x: shape.x + shape.w / 2, y })
			await drag(page, { x: shape.x + shape.w, y }, { x: shape.x + shape.w + 40, y })
			expect((await readShape(page, id)).w).toBeGreaterThan(shape.w)
			states.push(await readShapes(page))
		}
		await replay(page, states)
	})

	test('Undo and redo each flowchart label style and deletion gesture', async ({ page }) => {
		const start = await make(page, 'shapeStart', { x: 400, y: 300 })
		const sub = await make(page, 'shapeSubprocess', { x: 650, y: 300 })
		const states = [await readShapes(page)]
		for (const [id, x, label] of [
			[start, 400, 'Begin'],
			[sub, 650, 'Work'],
		] as const) {
			await click(page, { x, y: 300 })
			await page.keyboard.press('Enter')
			await expect.poll(() => editingId(page)).toBe(id)
			await page.keyboard.type(label)
			await page.keyboard.press('Escape')
			await expect(page.getByTestId(`text-${id}`)).toHaveText(label)
			expect((await readShape(page, id)).text).toBe(`::center:: ${label}`)
			states.push(await readShapes(page))
		}
		await selectAllShortcut(page)
		await page.getByTestId('shape-fill').click()
		await page.getByTestId('color-d6edfe').click()
		const filled = await readShapes(page)
		expect(filled.map((shape) => shape.fill)).toEqual(['#d6edfe', '#d6edfe'])
		states.push(filled)
		await page.keyboard.press('Delete')
		expect(await readShapes(page)).toEqual([])
		states.push([])
		await replay(page, states)
	})
})

test.describe('Editing the path of a connector is one undo step per gesture', () => {
	/** The manual path of the connector `id`, as the document holds it. */
	const pathOf = async (page: Page, id: string) =>
		((await readShape(page, id)) as { connector?: { path?: unknown } }).connector?.path
	const twoRects = (): Shape[] => [
		{ id: 'A', kind: 'shapeRect', x: 100, y: 100, w: 160, h: 100 },
		{ id: 'B', kind: 'shapeRect', x: 380, y: 260, w: 160, h: 100 },
	]

	test('Dragging a knot is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k', SPEC_PATH)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 289.77, y: 156.88 })
		expect(await selectedIds(page)).toEqual(['k'])
		const before = await readHistory(page)
		await drawFrom(page, { x: 320, y: 230 }, { x: 420, y: 230 })
		expect((await readRoute(page, 'k'))[3]).toEqual({ x: 420, y: 230 })
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(SPEC_ROUTE)
		expect(await pathOf(page, 'k')).toEqual(SPEC_PATH)
	})

	test('Dragging a control handle is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k')],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await drawFrom(page, { x: 360, y: 150 }, { x: 360, y: 210 })
		expect((await readRoute(page, 'k'))[1]).toEqual({ x: 360, y: 210 })
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(AUTO_ROUTE)
		expect(await pathOf(page, 'k')).toBeUndefined()
	})

	/** A click at a document point with Alt held, and Shift when `shift` is true. */
	const altClick = async (page: Page, at: { x: number; y: number }, shift = false) => {
		await page.keyboard.down('Alt')
		if (shift) await page.keyboard.down('Shift')
		await click(page, at)
		if (shift) await page.keyboard.up('Shift')
		await page.keyboard.up('Alt')
	}

	test('Inserting a knot is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k')],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		await altClick(page, { x: 320, y: 230 })
		const after = await readRoute(page, 'k')
		expect(after).toHaveLength(7)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(AUTO_ROUTE)
		expect(await pathOf(page, 'k')).toBeUndefined()
		await redo(page)
		expect(await readRoute(page, 'k')).toEqual(after)
		expect(await pathOf(page, 'k')).toBeTruthy()
	})

	test('Removing a knot is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k', SPEC_PATH)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 289.77, y: 156.88 })
		await altClick(page, { x: 320, y: 230 }, true)
		expect(await readRoute(page, 'k')).toHaveLength(4)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(SPEC_ROUTE)
		expect(await pathOf(page, 'k')).toEqual(SPEC_PATH)
	})

	test('A canceled knot drag records no step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k')],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 320, y: 230 })
		await altClick(page, { x: 320, y: 230 })
		expect(await readRoute(page, 'k')).toHaveLength(7)
		await drawFrom(page, { x: 320, y: 230 }, { x: 420, y: 230 }, { release: false })
		await page.keyboard.press('Escape')
		await page.mouse.up()
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(AUTO_ROUTE)
		expect(await pathOf(page, 'k')).toBeUndefined()
	})

	test('Reset path is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k', SPEC_PATH)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 289.77, y: 156.88 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.getByTestId('connector-reset-path').click()
		expect(await readRoute(page, 'k')).toEqual(AUTO_ROUTE)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(SPEC_ROUTE)
		expect(await pathOf(page, 'k')).toEqual(SPEC_PATH)
		await expect(page.locator('[data-part="path-knot"]')).toHaveCount(1)
	})

	test('Undoing a path choice gives the manual path back', async ({ page }) => {
		await seed(page, {
			shapes: [...twoRects(), curveAB('k', SPEC_PATH)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, { x: 289.77, y: 156.88 })
		expect(await selectedIds(page)).toEqual(['k'])
		await page.getByTestId('connector-route').click()
		await page.getByTestId('route-straight').click()
		expect(await readRoute(page, 'k')).toHaveLength(2)
		// The choice dropped the path: the undo must give it back.
		expect(await pathOf(page, 'k')).toBeUndefined()
		await undo(page)
		const c = ((await readShape(page, 'k')) as { connector?: { route?: string } }).connector
		expect(c?.route).toBe('curve')
		expect(await pathOf(page, 'k')).toEqual(SPEC_PATH)
		expect(await readRoute(page, 'k')).toEqual(SPEC_ROUTE)
	})
})

test.describe('Editing a right-angle route is one undo step per gesture', () => {
	/** The waypoints of the connector `id`, as the document holds them. */
	const waypointsOf = async (page: Page, id: string) =>
		((await readShape(page, id)) as { connector?: { waypoints?: unknown } }).connector?.waypoints
	const twoRects = (): Shape[] => [
		{ id: 'A', kind: 'shapeRect', x: 100, y: 100, w: 160, h: 100 },
		{ id: 'B', kind: 'shapeRect', x: 400, y: 300, w: 160, h: 100 },
	]
	/** A and B joined by the right-angle connector `k` holding `waypoints`, selected by a click at `at`. */
	const selectedElbow = async (
		page: Page,
		waypoints?: [number, number][],
		at = { x: 330, y: 200 },
	) => {
		await seed(page, {
			shapes: [...twoRects(), elbowAB('k', waypoints)],
			settings: { nonOverlap: false, guides: false },
		} as Document)
		await click(page, at)
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="path-segment"]').first()).toBeVisible()
	}

	test('Dragging a segment is one undo step', async ({ page }) => {
		await selectedElbow(page)
		const before = await readHistory(page)
		await drawFrom(page, { x: 330, y: 250 }, { x: 370, y: 250 })
		expect(await readRoute(page, 'k')).toEqual([
			{ x: 260, y: 150 },
			{ x: 370, y: 150 },
			{ x: 370, y: 350 },
			{ x: 400, y: 350 },
		])
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(ELBOW_AB)
		expect(await waypointsOf(page, 'k')).toBeUndefined()
	})

	/** A click at a document point with Alt held, and Shift when `shift` is true. */
	const altClick = async (page: Page, at: { x: number; y: number }, shift = false) => {
		await page.keyboard.down('Alt')
		if (shift) await page.keyboard.down('Shift')
		await click(page, at)
		if (shift) await page.keyboard.up('Shift')
		await page.keyboard.up('Alt')
	}

	test('Inserting a point on a right-angle route is one undo step', async ({ page }) => {
		await selectedElbow(page)
		await altClick(page, { x: 332, y: 220 })
		const after = await readRoute(page, 'k')
		expect(after).toHaveLength(5)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(ELBOW_AB)
		expect(await waypointsOf(page, 'k')).toBeUndefined()
		await redo(page)
		expect(await readRoute(page, 'k')).toEqual(after)
		expect(await waypointsOf(page, 'k')).toBeTruthy()
	})

	test('Removing a point of a right-angle route is one undo step', async ({ page }) => {
		const inserted: [number, number][] = [
			[330, 150],
			[330, 220],
			[330, 350],
		]
		await selectedElbow(page, inserted)
		await altClick(page, { x: 330, y: 220 }, true)
		expect(await readRoute(page, 'k')).toHaveLength(4)
		await undo(page)
		expect(await readRoute(page, 'k')).toContainEqual({ x: 330, y: 220 })
		expect(await waypointsOf(page, 'k')).toEqual(inserted)
	})

	test('A canceled segment drag records no step', async ({ page }) => {
		await selectedElbow(page)
		await altClick(page, { x: 332, y: 220 })
		expect(await readRoute(page, 'k')).toHaveLength(5)
		await drawFrom(page, { x: 295, y: 150 }, { x: 295, y: 180 }, { release: false })
		await page.keyboard.press('Escape')
		await page.mouse.up()
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(ELBOW_AB)
		expect(await waypointsOf(page, 'k')).toBeUndefined()
	})

	test('Dragging an elbow is one undo step', async ({ page }) => {
		await selectedElbow(page)
		await drawFrom(page, { x: 330, y: 350 }, { x: 330, y: 380 })
		const after = await readRoute(page, 'k')
		expect(after).not.toEqual(ELBOW_AB)
		expect(after).toContainEqual({ x: 330, y: 380 })
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(ELBOW_AB)
		await redo(page)
		expect(await readRoute(page, 'k')).toEqual(after)
	})
	/** The manual route (370, 150), (370, 350) between A and B. */
	const manual: [number, number][] = [
		[370, 150],
		[370, 350],
	]
	const MANUAL_ROUTE = [
		{ x: 260, y: 150 },
		{ x: 370, y: 150 },
		{ x: 370, y: 350 },
		{ x: 400, y: 350 },
	]

	test('Reset path of a right-angle route is one undo step', async ({ page }) => {
		await selectedElbow(page, manual, { x: 370, y: 320 })
		expect(await readRoute(page, 'k')).toEqual(MANUAL_ROUTE)
		const before = await readHistory(page)
		await page.getByTestId('connector-reset-path').click()
		expect(await readRoute(page, 'k')).toEqual(ELBOW_AB)
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect(await readRoute(page, 'k')).toEqual(MANUAL_ROUTE)
		expect(await waypointsOf(page, 'k')).toEqual(manual)
		await expect(page.locator('[data-part="path-knot"]')).toHaveCount(2)
	})

	test('Undoing a path choice gives the right-angle route back', async ({ page }) => {
		await selectedElbow(page, manual, { x: 370, y: 320 })
		await page.getByTestId('connector-route').click()
		await page.getByTestId('route-curve').click()
		expect(await readRoute(page, 'k')).toHaveLength(4)
		// The choice dropped the waypoints: the undo must give them back.
		expect(await waypointsOf(page, 'k')).toBeUndefined()
		await undo(page)
		const c = ((await readShape(page, 'k')) as { connector?: { route?: string } }).connector
		expect(c?.route).toBe('elbow')
		expect(await waypointsOf(page, 'k')).toEqual(manual)
		expect(await readRoute(page, 'k')).toEqual(MANUAL_ROUTE)
	})
})
