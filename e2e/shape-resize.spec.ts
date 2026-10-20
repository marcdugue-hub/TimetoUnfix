import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	drag,
	editingId,
	moveTo,
	openEditor,
	part,
	postIt,
	press,
	pressEscape,
	readHistory,
	readShape,
	release,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turf,
	undo,
	words,
} from './helpers'

const NAMES = ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'] as const
type Name = (typeof NAMES)[number]

/** The document point of each handle of a box. */
function handlePoint(name: Name, b: { x: number; y: number; w: number; h: number }) {
	const col = { tl: 0, t: 0.5, tr: 1, r: 1, br: 1, b: 0.5, bl: 0, l: 0 }[name]
	const row = { tl: 0, t: 0, tr: 0, r: 0.5, br: 1, b: 1, bl: 1, l: 0.5 }[name]
	return { x: b.x + b.w * col, y: b.y + b.h * row }
}

const handle = (page: Page, name: Name) => page.getByTestId(`handle-${name}`)
const handles = (page: Page) =>
	page.locator('[data-testid^="handle-"]:not([data-testid^="handle-hit-"])')

async function selectPostIt(page: Page, at = { x: 200, y: 200 }) {
	await click(page, at)
	expect(await selectedIds(page)).toEqual(['P'])
}

/** The screen pixels moved by a drag at the camera in use, as the document sees them. */
const SIZE = async (page: Page) => {
	const s = await readShape(page, 'P')
	return { x: s.x, y: s.y, w: s.w, h: s.h }
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, { shapes: [postIt('P', 100, 100)] })
})

test.describe('Eight handles on a selected resizable shape', () => {
	test('A selected post-it shows eight handles', async ({ page }) => {
		await selectPostIt(page)
		await expect(handles(page)).toHaveCount(8)
		for (const name of NAMES) {
			const box = await handle(page, name).boundingBox()
			const at = await toScreen(page, handlePoint(name, { x: 100, y: 100, w: 200, h: 200 }))
			expect(box?.width).toBeCloseTo(8, 0)
			expect(box?.height).toBeCloseTo(8, 0)
			expect((box?.x ?? 0) + 4).toBeCloseTo(at.x, 0)
			expect((box?.y ?? 0) + 4).toBeCloseTo(at.y, 0)
		}
	})

	test('Handles keep their size at every zoom', async ({ page }) => {
		await selectPostIt(page)
		await setCamera(page, { x: 0, y: 0, zoom: 4 })
		for (const name of NAMES) {
			const box = await handle(page, name).boundingBox()
			const at = await toScreen(page, handlePoint(name, { x: 100, y: 100, w: 200, h: 200 }))
			expect(box?.width).toBeCloseTo(8, 0)
			expect(box?.height).toBeCloseTo(8, 0)
			expect((box?.x ?? 0) + 4).toBeCloseTo(at.x, 0)
			expect((box?.y ?? 0) + 4).toBeCloseTo(at.y, 0)
		}
	})

	test('A selected Crew shows eight handles', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'G', kind: 'crewGovernance', parent: 'A', x: 150, y: 250, w: 300, h: 44 },
			],
		})
		await click(page, { x: 250, y: 270 })
		expect(await selectedIds(page)).toEqual(['G'])
		await expect(handles(page)).toHaveCount(8)
		for (const name of NAMES) {
			const box = await handle(page, name).boundingBox()
			expect(box?.width).toBeCloseTo(8, 0)
			expect(box?.height).toBeCloseTo(8, 0)
		}
	})

	test('Shapes that cannot be resized show none', async ({ page }) => {
		const kinds = ['base', 'baseStronglyAligned', 'baseLooselyAligned', 'baseFullySegregated']
		await seed(page, {
			shapes: kinds.map((kind, i) => ({
				id: `B${i}`,
				kind,
				x: 100 + i * 300,
				y: 100,
				w: 200,
				h: 200,
			})),
		})
		for (const [i] of kinds.entries()) {
			await click(page, { x: 100 + i * 300, y: 200 })
			expect(await selectedIds(page)).toEqual([`B${i}`])
			await expect(handles(page)).toHaveCount(0)
		}
	})

	test('Several shapes show none', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100), postIt('Q', 400, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 500, y: 200 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
		await expect(handles(page)).toHaveCount(0)
	})

	test('An open post-it shows none', async ({ page }) => {
		await selectPostIt(page)
		await expect(handles(page)).toHaveCount(8)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('P')
		await expect(handles(page)).toHaveCount(0)
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		await expect(handles(page)).toHaveCount(8)
	})

	test('An open Crew shows none', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'F', kind: 'forumRegional', parent: 'A', x: 250, y: 200, w: 143, h: 226 },
			],
		})
		await click(page, { x: 300, y: 250 })
		await expect(handles(page)).toHaveCount(8)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('F')
		await expect(handles(page)).toHaveCount(0)
		await page.keyboard.press('Escape')
		await expect(handles(page)).toHaveCount(8)
	})

	test('The cursor shows the direction', async ({ page }) => {
		await selectPostIt(page)
		const cursorAt = async (name: Name) => {
			const at = await toScreen(page, handlePoint(name, { x: 100, y: 100, w: 200, h: 200 }))
			await page.mouse.move(at.x, at.y)
			return page.evaluate(
				([x, y]) => {
					const el = document.elementFromPoint(x as number, y as number)
					return el ? getComputedStyle(el).cursor : ''
				},
				[at.x, at.y],
			)
		}
		expect(await cursorAt('tl')).toBe('nwse-resize')
		expect(await cursorAt('r')).toBe('ew-resize')
	})

	test('A corner wins over an edge on a small post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 60, 60)] })
		await setCamera(page, { x: 0, y: 0, zoom: 0.05 })
		await click(page, { x: 130, y: 130 })
		expect(await selectedIds(page)).toEqual(['P'])
		const corner = await toScreen(page, { x: 100, y: 100 })
		await page.mouse.move(corner.x + 0.3, corner.y + 0.3)
		await page.mouse.down()
		await page.mouse.move(corner.x - 60, corner.y - 60, { steps: 8 })
		await page.mouse.up()
		const s = await SIZE(page)
		expect(s.w).toBeGreaterThan(60)
		expect(s.h).toBeGreaterThan(60)
	})
})

test.describe('Dragging a handle resizes the shape', () => {
	test.beforeEach(async ({ page }) => {
		await selectPostIt(page)
	})

	test('The bottom right corner resizes both sides', async ({ page }) => {
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 360 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 300, h: 260 })
	})

	test('An edge handle changes one side', async ({ page }) => {
		await drag(page, { x: 200, y: 100 }, { x: 200, y: 60 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 60, w: 200, h: 240 })
	})

	test('The left handle keeps the right edge', async ({ page }) => {
		await drag(page, { x: 100, y: 200 }, { x: 70, y: 200 })
		const s = await SIZE(page)
		expect(s.w).toBe(230)
		expect(s.x + s.w).toBe(300)
	})

	test('The resize is exact at another zoom', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		// 100 screen pixels at 200 % are 50 document units.
		await drag(page, { x: 300, y: 300 }, { x: 350, y: 350 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 250, h: 250 })
	})

	test('A small movement is a click', async ({ page }) => {
		const steps = (await readHistory(page)).undo
		const corner = await toScreen(page, { x: 300, y: 300 })
		await page.mouse.move(corner.x, corner.y)
		await page.mouse.down()
		await page.mouse.move(corner.x + 2, corner.y + 1, { steps: 3 })
		await page.mouse.up()
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 200, h: 200 })
		expect((await readHistory(page)).undo).toBe(steps)
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A resize does not flip the shape', async ({ page }) => {
		await drag(page, { x: 300, y: 200 }, { x: -200, y: 200 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 60, h: 200 })
	})

	test('A resized post-it may overlap anything', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 500, 100), bar('M', 'A', 550, 180, 100, 40), postIt('P', 100, 100)],
		})
		await selectPostIt(page)
		await drag(page, { x: 300, y: 300 }, { x: 800, y: 400 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 700, h: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 500, y: 100 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 550, y: 180 })
	})
})

test.describe('Modifier keys while resizing', () => {
	test('Shift keeps the ratio', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 100)] })
		await selectPostIt(page, { x: 200, y: 150 })
		await page.keyboard.down('Shift')
		await drag(page, { x: 300, y: 200 }, { x: 400, y: 210 })
		await page.keyboard.up('Shift')
		const s = await SIZE(page)
		expect(s.w / s.h).toBeCloseTo(2, 5)
		expect(s.x).toBe(100)
		expect(s.y).toBe(100)
		expect(s.w).toBeGreaterThan(200)
	})

	test('Alt resizes from the center', async ({ page }) => {
		await selectPostIt(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 300, y: 200 }, { x: 340, y: 200 })
		await page.keyboard.up('Alt')
		const s = await SIZE(page)
		expect(s.w).toBe(280)
		expect(s.x + s.w / 2).toBe(200)
	})

	test('Shift and Alt together', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 100)] })
		await selectPostIt(page, { x: 200, y: 150 })
		await page.keyboard.down('Shift')
		await page.keyboard.down('Alt')
		await drag(page, { x: 300, y: 200 }, { x: 360, y: 230 })
		await page.keyboard.up('Alt')
		await page.keyboard.up('Shift')
		const s = await SIZE(page)
		expect(s.w / s.h).toBeCloseTo(2, 5)
		expect(s.x + s.w / 2).toBeCloseTo(200, 5)
		expect(s.y + s.h / 2).toBeCloseTo(150, 5)
	})

	test('Shift has no effect on an edge', async ({ page }) => {
		await selectPostIt(page)
		await page.keyboard.down('Shift')
		await drag(page, { x: 200, y: 300 }, { x: 200, y: 350 })
		await page.keyboard.up('Shift')
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 200, h: 250 })
	})

	test('A modifier pressed in the middle applies from then on', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 100)] })
		await selectPostIt(page, { x: 200, y: 150 })
		await press(page, { x: 300, y: 200 })
		await moveTo(page, { x: 400, y: 210 })
		const free = await SIZE(page)
		expect(Math.abs(free.w / free.h - 2)).toBeGreaterThan(0.1)
		await page.keyboard.down('Shift')
		await moveTo(page, { x: 410, y: 210 })
		await release(page)
		await page.keyboard.up('Shift')
		const s = await SIZE(page)
		expect(s.w / s.h).toBeCloseTo(2, 5)
	})
})

test.describe('Escape cancels a resize', () => {
	test('Escape restores the size', async ({ page }) => {
		await selectPostIt(page)
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 380, y: 380 })
		expect((await SIZE(page)).w).toBeGreaterThan(200)
		await pressEscape(page)
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 200, h: 200 })
		await moveTo(page, { x: 500, y: 500 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 200, h: 200 })
		await release(page)
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 200, h: 200 })
	})
})

test.describe('The definition of a kind says whether it can be resized, and its minimum size', () => {
	/** A Base with a Crew, a Forum and a Turf, a Capability Crew and a post-it of its own. */
	const KINDS = {
		world: [
			base('A', 100, 100, 400, 400),
			{ id: 'S', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 300, h: 44 },
			{ id: 'K', kind: 'crewCapability', parent: 'A', x: 150, y: 220, w: 136, h: 128 },
			{ id: 'F', kind: 'forumChannel', parent: 'A', x: 310, y: 220, w: 143, h: 226 },
			turf('T', 600, 100, 200, 100),
			postIt('P', 600, 300),
		],
	}

	test('Which kinds are resizable', async ({ page }) => {
		await seed(page, { shapes: KINDS.world })
		const counts: number[] = []
		for (const at of [
			{ x: 300, y: 100 },
			{ x: 300, y: 170 },
			{ x: 200, y: 300 },
			{ x: 380, y: 300 },
			{ x: 700, y: 150 },
			{ x: 700, y: 400 },
		]) {
			await click(page, at)
			counts.push(await handles(page).count())
		}
		expect(counts).toEqual([0, 8, 8, 8, 8, 8])
	})

	test('The minimum size of a post-it is 60 by 60', async ({ page }) => {
		await selectPostIt(page)
		await drag(page, { x: 300, y: 300 }, { x: -300, y: -300 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 60, h: 60 })
	})

	test('The minimum size of a Crew is 40 by 40', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 200, w: 300, h: 100 },
			],
		})
		await click(page, { x: 250, y: 250 })
		await drag(page, { x: 450, y: 300 }, { x: -300, y: -300 })
		expect(await readShape(page, 'L')).toMatchObject({ x: 150, y: 200, w: 40, h: 40 })
	})

	test('The label does not raise the minimum of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{
					id: 'G',
					kind: 'crewGovernance',
					parent: 'A',
					x: 150,
					y: 200,
					w: 300,
					h: 100,
					text: words(30),
				},
			],
		})
		await click(page, { x: 250, y: 250 })
		await drag(page, { x: 450, y: 300 }, { x: -300, y: -300 })
		expect(await readShape(page, 'G')).toMatchObject({ w: 40, h: 40 })
	})

	test('A resized Crew keeps its kind', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'S', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 300, h: 44 },
			],
		})
		await click(page, { x: 250, y: 170 })
		await drag(page, { x: 450, y: 194 }, { x: 150, y: 450 })
		const crew = await readShape(page, 'S')
		expect(crew.kind).toBe('crewBar')
		expect(crew.h).toBeGreaterThan(crew.w)
		await expect(part(page, 'S', 'body')).toHaveAttribute('fill', '#fad45a')
		await expect(part(page, 'S', 'icon')).toHaveAttribute('data-icon', 'crew-value-stream')
	})

	test('Resizing a Forum is one undo step', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'F', kind: 'forumBusinessModel', parent: 'A', x: 200, y: 200, w: 143, h: 226 },
			],
		})
		await click(page, { x: 250, y: 250 })
		const before = await readShape(page, 'F')
		const steps = (await readHistory(page)).undo
		await drag(page, { x: 343, y: 426 }, { x: 380, y: 450 })
		expect((await readShape(page, 'F')).w).toBeGreaterThan(before.w)
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await readShape(page, 'F')).toEqual(before)
	})
})
