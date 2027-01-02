import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	attachmentOf,
	bar,
	base,
	boxOf,
	click,
	connectionHandlePoints,
	connectorIds,
	drag,
	drawFrom,
	editingId,
	fontSizeOf,
	frame,
	freeText,
	handleBox,
	letterBox,
	markerOf,
	moveTo,
	openEditor,
	outlineOf,
	part,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	rect,
	release,
	rotateTo,
	rotationHandle,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turf,
	turnedPoint,
	undo,
	words,
} from './helpers'

const NAMES = ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'] as const
type Name = (typeof NAMES)[number]

const scaleSwitch = (page: Page) => page.getByTestId('scale-members-switch')

/** The box of the pictogram of a shape, in document units, from the shape's own origin. */
async function iconBox(page: Page, id: string) {
	const icon = part(page, id, 'icon')
	const [x, y, w, h] = await Promise.all(
		['x', 'y', 'width', 'height'].map(async (a) => Number(await icon.getAttribute(a))),
	)
	return { x: x ?? 0, y: y ?? 0, w: w ?? 0, h: h ?? 0 }
}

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
	test('A frame shows its four corners only', async ({ page }) => {
		await seed(page, { shapes: [frame({ id: 'F', x: 0, y: 0, w: 640, h: 360, name: 'Intro' })] })
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 200 })
		expect(await selectedIds(page)).toEqual(['F'])
		await expect(handles(page)).toHaveCount(4)
		for (const name of ['tl', 'tr', 'br', 'bl']) {
			const box = await handleBox(page, name)
			expect(box?.width, name).toBeCloseTo(8, 0)
		}
		for (const name of ['t', 'r', 'b', 'l'])
			await expect(page.getByTestId(`handle-${name}`)).toHaveCount(0)
		// A press in the middle of an edge starts no resize: it moves the frame.
		await drag(page, { x: 640, y: 180 }, { x: 740, y: 180 })
		expect(await readShape(page, 'F')).toMatchObject({ x: 100, y: 0, w: 640, h: 360 })
	})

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
		// The avatar is the only kind without a `resize` part: its size is for good.
		await seed(page, {
			shapes: [{ id: 'V', kind: 'avatar', x: 100, y: 100, w: 20, h: 20 }],
		})
		await click(page, { x: 110, y: 110 })
		expect(await selectedIds(page)).toEqual(['V'])
		await expect(handles(page)).toHaveCount(0)
	})

	test('A selected Base of each type shows eight handles', async ({ page }) => {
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
		for (const [i, kind] of kinds.entries()) {
			const box = { x: 100 + i * 300, y: 100, w: 200, h: 200 }
			await click(page, { x: box.x, y: box.y + box.h / 2 })
			expect(await selectedIds(page), kind).toEqual([`B${i}`])
			await expect(handles(page), kind).toHaveCount(8)
			for (const name of NAMES) {
				const handleBox = await handle(page, name).boundingBox()
				const at = await toScreen(page, handlePoint(name, box))
				expect(handleBox?.width, `${kind} ${name}`).toBeCloseTo(8, 0)
				expect(handleBox?.height, `${kind} ${name}`).toBeCloseTo(8, 0)
				expect((handleBox?.x ?? 0) + 4, `${kind} ${name}`).toBeCloseTo(at.x, 0)
				expect((handleBox?.y ?? 0) + 4, `${kind} ${name}`).toBeCloseTo(at.y, 0)
			}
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

	test('A turned post-it shows its handles on its turned corners', async ({ page }) => {
		await selectPostIt(page)
		await rotateTo(page, 'P', 45)
		await expect(handles(page)).toHaveCount(8)
		const s = await readShape(page, 'P')
		const zoom = (await readCamera(page)).zoom
		expect(zoom).toBe(1)
		const cols = { tl: 0, t: 0.5, tr: 1, r: 1, br: 1, b: 0.5, bl: 0, l: 0 } as const
		const rows = { tl: 0, t: 0, tr: 0, r: 0.5, br: 1, b: 1, bl: 1, l: 0.5 } as const
		for (const name of NAMES) {
			const at = await toScreen(
				page,
				turnedPoint(
					{ x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle },
					{ x: s.w * cols[name], y: s.h * rows[name] },
				),
			)
			const box = await handle(page, name).boundingBox()
			expect(box?.width).toBeCloseTo(8, 0)
			expect(box?.height).toBeCloseTo(8, 0)
			expect((box?.x ?? 0) + 4).toBeCloseTo(at.x, 0)
			expect((box?.y ?? 0) + 4).toBeCloseTo(at.y, 0)
		}
		// The rotation handle is shown outside the turned bottom-left corner.
		const rotation = await rotationHandle(page)
		expect(rotation).not.toBeNull()
		const corner = turnedPoint({ x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle }, { x: 0, y: s.h })
		expect(Math.hypot((rotation?.x ?? 0) - corner.x, (rotation?.y ?? 0) - corner.y)).toBeCloseTo(
			12,
			0,
		)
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
		// The camera keeps the drag out of the band of the bottom edge, where the board would
		// scroll by itself (spec `board-interaction`).
		await setCamera(page, { x: 0, y: 50, zoom: 2 })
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

	const onGrid = (value: number) => Math.abs(value - Math.round(value / 20) * 20) < 1e-6

	test('The dragged edge lands on the grid', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 300, y: 200 }, { x: 313, y: 200 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 220, h: 200 })
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('A corner lands both dragged edges on the grid', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 300, y: 300 }, { x: 313, y: 327 })
		const s = await SIZE(page)
		expect(s).toMatchObject({ x: 100, y: 100, w: 220, h: 220 })
		expect(onGrid(s.x + s.w) && onGrid(s.y + s.h)).toBe(true)
	})

	test('The opposite edge stays with the magnet', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 100, y: 200 }, { x: 87, y: 200 })
		const s = await SIZE(page)
		expect(s).toMatchObject({ x: 80, w: 220 })
		expect(s.x + s.w).toBe(300)
	})

	test('Alt resizes without snapping', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await page.keyboard.down('Alt')
		await drag(page, { x: 300, y: 200 }, { x: 313, y: 200 })
		await page.keyboard.up('Alt')
		const s = await SIZE(page)
		expect(s.w).toBe(226)
		expect(s.x + s.w / 2).toBe(200)
		expect(onGrid(s.x + s.w)).toBe(false)
	})

	test('Shift on a corner resizes without snapping', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 100)] })
		await selectPostIt(page, { x: 200, y: 150 })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await page.keyboard.down('Shift')
		await drag(page, { x: 300, y: 200 }, { x: 313, y: 207 })
		await page.keyboard.up('Shift')
		const s = await SIZE(page)
		expect(s.w / s.h).toBeCloseTo(2, 6)
		expect([s.x, s.y]).toEqual([100, 100])
		expect(onGrid(s.x + s.w)).toBe(false)
		expect(onGrid(s.y + s.h)).toBe(false)
	})

	test('The minimum size wins over the magnet', async ({ page }) => {
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 300, y: 200 }, { x: -300, y: 200 })
		expect(await SIZE(page)).toEqual({ x: 100, y: 100, w: 60, h: 200 })
	})

	test('A resize of a turned post-it keeps its opposite corner', async ({ page }) => {
		await rotateTo(page, 'P', 45)
		const s = await readShape(page, 'P')
		const angle = ((s.angle ?? 0) * Math.PI) / 180
		const tl = turnedPoint({ x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle }, { x: 0, y: 0 })
		const br = turnedPoint({ x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle }, { x: s.w, y: s.h })
		// 40 document units along the shape's own right side, away from its top left corner.
		await drag(page, br, { x: br.x + 40 * Math.cos(angle), y: br.y + 40 * Math.sin(angle) })
		const after = await readShape(page, 'P')
		expect(after.w).toBeCloseTo(240, 0)
		expect(after.h).toBeCloseTo(200, 0)
		expect(after.angle ?? 0).toBeCloseTo(45, 3)
		const tlAfter = turnedPoint(after, { x: 0, y: 0 })
		expect(Math.hypot(tlAfter.x - tl.x, tlAfter.y - tl.y)).toBeLessThan(1.5)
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

	test('Shift forces the proportion of a free shape', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100 } as Shape],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 380, y: 350 })
		await page.keyboard.down('Shift')
		await drag(page, { x: 460, y: 400 }, { x: 500, y: 410 })
		await page.keyboard.up('Shift')
		// A free shape gets its canonical proportion (a square), where a Post-it keeps the ratio it
		// has (spec `shape-resize`, change `shapes-core`).
		expect(await readShape(page, 'R')).toMatchObject({ x: 300, y: 300, w: 200, h: 200 })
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
		expect(counts).toEqual([8, 8, 8, 8, 8, 8])
	})

	test('The minimum size of a Base is 40 by 40', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await press(page, { x: 516, y: 500 })
		await moveTo(page, { x: -300, y: -300 })
		// The dragged corner stops at the minimum: the opposite corner does not move, nothing flips.
		// This is the box shown while the handle is held; at the release a Base under the threshold
		// becomes 64 by 64 around its center (spec "A Base that ends a resize as a marker").
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 40, h: 40 })
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 88, y: 88, w: 64, h: 64 })
	})

	test('A Base is not locked to a circle', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await click(page, outlineOf(await readShape(page, 'A')))
		await drag(page, { x: 516, y: 300 }, { x: 716, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 616, h: 400 })
		expect(await part(page, 'A', 'body').evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
	})

	test('The house keeps its size and anchor when the Base is resized', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		const before = await iconBox(page, 'A')
		expect([before.w, before.h]).toEqual([56, 56])
		await click(page, outlineOf(await readShape(page, 'A')))
		await drag(page, { x: 516, y: 500 }, { x: 700, y: 640 })
		const after = await iconBox(page, 'A')
		const a = await readShape(page, 'A')
		// The same size, and its center on the middle of the bottom of the new outline.
		expect([after.w, after.h]).toEqual([before.w, before.h])
		expect(after.x + after.w / 2).toBeCloseTo(a.w / 2, 6)
		expect(after.y + after.h / 2).toBeCloseTo(a.h, 6)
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

	test('A Base that holds a shape has a minimum of 96 by 96', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), bar('C', 'A', 150, 180, 100, 40)],
		})
		await click(page, outlineOf(await readShape(page, 'A')))
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 500, y: 500 }, { x: 0, y: 0 })
		// The dragged corner stops at the threshold: the Base keeps its top left corner and holds
		// its member (spec `base-marker`).
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 96, h: 96 })
		expect((await readShape(page, 'C')).parent).toBe('A')
		expect(await markerOf(page, 'A')).toBe(false)
	})

	test('A Base that holds a Turf stops at 96', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), { ...turf('T', 150, 150, 200, 100), parent: 'A' }],
		})
		// The Turf is drawn on top of the top left of the outline: the bottom right of the outline
		// is a press on A alone.
		const diagonal = 200 * Math.SQRT1_2
		await click(page, { x: 300 + diagonal, y: 300 + diagonal })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 500, y: 300 }, { x: 0, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 96, h: 400 })
		expect((await readShape(page, 'T')).parent).toBe('A')
		expect(await markerOf(page, 'A')).toBe(false)
	})

	test('A composition command stops a Base that holds a shape at 96', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('R', 600, 100, 80, 200),
				base('A', 100, 100, 400, 400),
				bar('C', 'A', 150, 180, 100, 40),
			],
		})
		await click(page, outlineOf(await readShape(page, 'R')))
		await click(page, { x: 400, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'A'])
		await page.getByTestId('compose-sameWidth').click()
		expect((await readShape(page, 'A')).w).toBe(96)
		expect((await readShape(page, 'C')).parent).toBe('A')
	})
})

/** Base A at (100, 100, 200, 200) with a Platform Crew and a 20 by 20 avatar as its members. */
const MEMBERS = {
	shapes: [
		base('A', 100, 100),
		{ id: 'L', kind: 'crewPlatform', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
		{ id: 'V', kind: 'avatar', parent: 'A', x: 200, y: 150, w: 20, h: 20 },
	],
}

/** Selects Base A of `MEMBERS` on its outline, away from its handles and its members. */
async function selectBaseA(page: Page): Promise<void> {
	await click(page, { x: 100, y: 200 })
	expect(await selectedIds(page)).toEqual(['A'])
}

test.describe('The shapes a container holds are scaled with it', () => {
	test('Members grow with the Base', async ({ page }) => {
		await seed(page, MEMBERS)
		await selectBaseA(page)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 300, h: 250 })
		// The factors are 1.5 across and 1.25 down: the Crew keeps its place and takes both.
		expect(await readShape(page, 'L')).toMatchObject({
			parent: 'A',
			x: 175,
			y: 162.5,
			w: 150,
			h: 50,
		})
	})

	test('A grandchild scales with its container', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200),
				{ ...turf('T', 120, 130, 100, 50), parent: 'A' },
				{ id: 'C', kind: 'crewBar', parent: 'T', x: 130, y: 140, w: 60, h: 20 },
			],
		})
		await selectBaseA(page)
		// The bottom right corner doubles both sides of the Base.
		await drag(page, { x: 300, y: 300 }, { x: 500, y: 500 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 400, h: 400 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 140, y: 160, w: 200, h: 100 })
		// The bar two levels down takes both factors at the same relative place in the Turf.
		expect(await readShape(page, 'C')).toMatchObject({ x: 160, y: 180, w: 120, h: 40 })
	})

	test('Resizing a Turf scales its Crews and moves their avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 200, 100),
				{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'B', x: 170, y: 130, w: 20, h: 20 },
			],
		})
		// A point of the Turf above the bar it holds.
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		// The bottom right corner doubles both sides: the Turf is 400 by 200 at (100, 100).
		await drag(page, { x: 300, y: 200 }, { x: 500, y: 300 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, y: 100, w: 400, h: 200 })
		expect(await readShape(page, 'B')).toMatchObject({ x: 200, y: 140, w: 160, h: 80 })
		const v = await readShape(page, 'V')
		expect(v).toMatchObject({ w: 20, h: 20 })
		// Its distance from the center of the Turf, which was 20 across and 10 down, is doubled.
		expect(v.x + v.w / 2 - 300).toBeCloseTo(-40, 6)
		expect(v.y + v.h / 2 - 200).toBeCloseTo(-20, 6)
	})

	test('A Crew resized alone scales its avatars', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewBar', x: 300, y: 300, w: 100, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'C', x: 320, y: 310, w: 20, h: 20 },
			],
		})
		await click(page, { x: 380, y: 320 })
		expect(await selectedIds(page)).toEqual(['C'])
		// The bottom right corner doubles both sides: the bar is 200 by 80 at (300, 300).
		await drag(page, { x: 400, y: 340 }, { x: 500, y: 380 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 300, y: 300, w: 200, h: 80 })
		const v = await readShape(page, 'V')
		expect(v).toMatchObject({ w: 20, h: 20 })
		// Its center was 30 across and 20 down from the corner of the bar: both are doubled.
		expect(v.x + v.w / 2).toBeCloseTo(360, 6)
		expect(v.y + v.h / 2).toBeCloseTo(340, 6)
	})

	test('Members keep their position relative to the Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				{ id: 'S', kind: 'crewBar', parent: 'A', x: 100, y: 150, w: 100, h: 40 },
			],
		})
		await selectBaseA(page)
		// The right handle doubles the width and leaves the height alone.
		await drag(page, { x: 300, y: 200 }, { x: 500, y: 200 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 400, h: 200 })
		// The bar stays against the left side of the Base and is twice as wide.
		expect(await readShape(page, 'S')).toMatchObject({ x: 100, y: 150, w: 200, h: 40 })
	})

	test('Shrinking the Base shrinks its members', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'K', kind: 'crewCapability', parent: 'A', x: 150, y: 150, w: 136, h: 128 },
			],
		})
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 500, y: 500 }, { x: 400, y: 400 })
		const [a, k] = await Promise.all([readShape(page, 'A'), readShape(page, 'K')])
		expect(a).toMatchObject({ x: 100, y: 100, w: 300, h: 300 })
		expect(k.w).toBeLessThan(136)
		expect(k.h).toBeLessThan(128)
		expect(k.x).toBeGreaterThanOrEqual(a.x)
		expect(k.y).toBeGreaterThanOrEqual(a.y)
		expect(k.x + k.w).toBeLessThanOrEqual(a.x + a.w)
		expect(k.y + k.h).toBeLessThanOrEqual(a.y + a.h)
	})

	test('An avatar keeps its size and follows by its center', async ({ page }) => {
		await seed(page, MEMBERS)
		await selectBaseA(page)
		// The bottom right corner doubles both sides: the Base is 400 by 400 at (100, 100).
		await drag(page, { x: 300, y: 300 }, { x: 500, y: 500 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 400, h: 400 })
		const v = await readShape(page, 'V')
		expect(v).toMatchObject({ w: 20, h: 20 })
		// Its center was 10 right of and 40 above the center of the Base: both are doubled.
		expect(v.x + v.w / 2).toBeCloseTo(320, 6)
		expect(v.y + v.h / 2).toBeCloseTo(220, 6)
	})

	test('A member stops at its minimum size', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'L', kind: 'crewBar', parent: 'A', x: 150, y: 180, w: 100, h: 40 },
			],
		})
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 500, y: 500 }, { x: -300, y: -300 })
		// The Base holds a shape: it stops at the threshold of its marker and never crosses it
		// (spec `base-marker`).
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 96, h: 96 })
		// The Crew keeps the minimum of its kind, and its center is the scaled one: 96 / 400.
		const l = await readShape(page, 'L')
		expect(l).toMatchObject({ w: 40, h: 40 })
		expect(l.x + l.w / 2).toBeCloseTo(124, 6)
		expect(l.y + l.h / 2).toBeCloseTo(124, 6)
	})

	test('Escape restores the Base and its members', async ({ page }) => {
		await seed(page, MEMBERS)
		await selectBaseA(page)
		const before = await Promise.all(['A', 'L', 'V'].map((id) => readShape(page, id)))
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 400, y: 350 })
		expect((await readShape(page, 'L')).w).toBeGreaterThan(100)
		await pressEscape(page)
		await release(page)
		expect(await Promise.all(['A', 'L', 'V'].map((id) => readShape(page, id)))).toEqual(before)
	})

	test('Escape restores a Turf and its tree', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 200, 100),
				{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'B', x: 170, y: 130, w: 20, h: 20 },
			],
		})
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		const before = await Promise.all(['T', 'B', 'V'].map((id) => readShape(page, id)))
		await press(page, { x: 300, y: 200 })
		await moveTo(page, { x: 420, y: 290 })
		expect((await readShape(page, 'B')).w).toBeGreaterThan(80)
		await pressEscape(page)
		await release(page)
		expect(await Promise.all(['T', 'B', 'V'].map((id) => readShape(page, id)))).toEqual(before)
		expect((await readHistory(page)).undo).toBe(0)
	})

	test('Members of another Base do not move', async ({ page }) => {
		await seed(page, {
			shapes: [
				...MEMBERS.shapes,
				base('B', 700, 100),
				{ id: 'M', kind: 'crewGovernance', parent: 'B', x: 750, y: 150, w: 100, h: 40 },
			],
		})
		await selectBaseA(page)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect((await readShape(page, 'A')).w).toBe(300)
		expect(await readShape(page, 'M')).toMatchObject({ x: 750, y: 150, w: 100, h: 40 })
	})

	test('Same width scales the members of a Base horizontally', async ({ page }) => {
		await seed(page, {
			shapes: [...MEMBERS.shapes, bar('R', undefined, 500, 600, 100, 40)],
		})
		// The reference is 100 wide, so the Base goes from 200 to 100: the factor across is 0.5 and
		// the factor down is 1.
		await click(page, { x: 550, y: 620 })
		expect(await selectedIds(page)).toEqual(['R'])
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 100, h: 200 })
		expect(await readShape(page, 'L')).toMatchObject({ x: 125, y: 150, w: 50, h: 40 })
		// The avatar keeps its size and follows the scale by its centre (210 -> 155).
		expect(await readShape(page, 'V')).toMatchObject({ x: 145, y: 150, w: 20, h: 20 })
	})

	test('The members scale with the snapped box', async ({ page }) => {
		await seed(page, MEMBERS)
		await selectBaseA(page)
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 300, y: 300 }, { x: 313, y: 327 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 220, h: 220 })
		// The factors of the snapped box are 1.1 on both sides.
		const member = await readShape(page, 'L')
		expect(member.x).toBeCloseTo(155, 6)
		expect(member.y).toBeCloseTo(155, 6)
		expect(member.w).toBeCloseTo(110, 6)
		expect(member.h).toBeCloseTo(44, 6)
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('With the member scaling off a composed resize keeps the members still', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [...MEMBERS.shapes, bar('R', undefined, 500, 600, 100, 40)],
		})
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await click(page, { x: 550, y: 620 })
		await click(page, outlineOf(await readShape(page, 'A')), { shift: true })
		await page.getByTestId('compose-sameWidth').click()
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 100, h: 200 })
		expect(await readShape(page, 'L')).toMatchObject({ x: 150, y: 150, w: 100, h: 40 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 200, y: 150, w: 20, h: 20 })
	})
})

test.describe('The member scaling is a document setting', () => {
	test('The member scaling is on by default', async ({ page }) => {
		await seed(page, MEMBERS)
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'true')
		expect((await readDocument(page)).settings?.scaleMembers).not.toBe(false)
		await selectBaseA(page)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect((await readShape(page, 'L')).w).toBeGreaterThan(100)
	})

	test('Turning it off keeps the members still', async ({ page }) => {
		await seed(page, MEMBERS)
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await selectBaseA(page)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 300, h: 250 })
		expect(await readShape(page, 'L')).toMatchObject({ x: 150, y: 150, w: 100, h: 40 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 200, y: 150, w: 20, h: 20 })
	})

	test('With the setting off a resized Turf leaves its tree still', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 200, 100),
				{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
				{ id: 'V', kind: 'avatar', parent: 'B', x: 170, y: 130, w: 20, h: 20 },
			],
		})
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		await drag(page, { x: 300, y: 200 }, { x: 500, y: 300 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, y: 100, w: 400, h: 200 })
		expect(await readShape(page, 'B')).toMatchObject({ x: 150, y: 120, w: 80, h: 40 })
		expect(await readShape(page, 'V')).toMatchObject({ x: 170, y: 130, w: 20, h: 20 })
	})

	test('Turning it on moves nothing', async ({ page }) => {
		await seed(page, MEMBERS)
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await selectBaseA(page)
		await drag(page, { x: 300, y: 300 }, { x: 400, y: 350 })
		const before = await Promise.all(['A', 'L', 'V'].map((id) => readShape(page, id)))
		await pressBehaviorSwitch(page, 'scale-members-switch')
		expect(await Promise.all(['A', 'L', 'V'].map((id) => readShape(page, id)))).toEqual(before)
		// The next resize scales the members again.
		await drag(page, { x: 400, y: 350 }, { x: 460, y: 400 })
		expect((await readShape(page, 'L')).w).not.toBe(100)
	})

	test('The setting does not change the non-overlap switches', async ({ page }) => {
		await seed(page, MEMBERS)
		await pressBehaviorSwitch(page, 'scale-members-switch')
		await expect(page.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'true')
		await expect(page.getByTestId('member-resize-switch')).toHaveAttribute('aria-checked', 'true')
	})
})

test.describe('The handles of a free text change its width or enter its fit mode', () => {
	const ONE_LINE = 20.8
	const SENTENCE = 'a b c d e f g h i j'
	const font = (page: Page, id = 'T') => fontSizeOf(page, id)
	const exact = async (page: Page, id = 'T') => (await readShape(page, id)).textFit === true

	/** Selects the free text T by a press in the middle of its box. */
	async function selectFreeText(page: Page): Promise<void> {
		const s = await readShape(page, 'T')
		await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
		expect(await selectedIds(page)).toEqual(['T'])
	}

	/** Opens T for editing, at the end of its text. */
	async function openFreeText(page: Page): Promise<void> {
		await selectFreeText(page)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
	}

	test('A selected free text shows eight handles', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectFreeText(page)
		await expect(handles(page)).toHaveCount(8)
		const box = { x: 100, y: 100, w: 200, h: ONE_LINE }
		for (const name of NAMES) {
			const drawn = await handle(page, name).boundingBox()
			const at = await toScreen(page, handlePoint(name, box))
			expect(drawn?.width).toBeCloseTo(8, 0)
			expect(drawn?.height).toBeCloseTo(8, 0)
			expect((drawn?.x ?? 0) + 4).toBeCloseTo(at.x, 0)
			expect((drawn?.y ?? 0) + 4).toBeCloseTo(at.y, 0)
		}
	})

	test('The width handle keeps the auto mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: SENTENCE })] })
		await selectFreeText(page)
		await drag(page, { x: 300, y: 100 + ONE_LINE / 2 }, { x: 200, y: 100 + ONE_LINE / 2 })
		expect(await readShape(page, 'T')).toMatchObject({ w: 100 })
		expect(await exact(page)).toBe(false)
		expect(await font(page)).toBe(16)
		// A text typed afterwards wraps and grows the height with no height handle dragged.
		await openFreeText(page)
		await page.keyboard.insertText(' et quelques mots de plus')
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'T')).h).toBeGreaterThan(ONE_LINE)
		expect(await exact(page)).toBe(false)
	})

	test('The height handle enters the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'mot' })] })
		await selectFreeText(page)
		await drag(page, { x: 200, y: 100 + ONE_LINE }, { x: 200, y: 180 + ONE_LINE })
		const shape = await readShape(page, 'T')
		expect(Math.abs(shape.h - (ONE_LINE + 80))).toBeLessThan(0.2)
		expect(await exact(page)).toBe(true)
		expect(await font(page)).toBeGreaterThan(16)
	})

	test('Shift keeps the ratio and enters the fit mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100)] })
		await selectFreeText(page)
		await page.keyboard.down('Shift')
		await drag(page, { x: 300, y: 100 + ONE_LINE }, { x: 400, y: 141.6 + ONE_LINE })
		await page.keyboard.up('Shift')
		const shape = await readShape(page, 'T')
		expect(shape.w / shape.h).toBeCloseTo(200 / ONE_LINE, 2)
		expect(await exact(page)).toBe(true)
	})

	test('Alt resizes a free text about its center', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectFreeText(page)
		await page.keyboard.down('Alt')
		await drag(page, { x: 300, y: 100 + ONE_LINE / 2 }, { x: 340, y: 100 + ONE_LINE / 2 })
		await page.keyboard.up('Alt')
		const shape = await readShape(page, 'T')
		expect(shape.w).toBe(280)
		expect(shape.x + shape.w / 2).toBeCloseTo(200, 0)
		expect(await font(page)).toBe(16)
		expect(await exact(page)).toBe(false)
	})

	test('Escape cancels a free text resize and its mode', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectFreeText(page)
		const before = await readShape(page, 'T')
		await press(page, { x: 200, y: 100 + ONE_LINE })
		await moveTo(page, { x: 200, y: 200 + ONE_LINE })
		expect(await exact(page)).toBe(true)
		await pressEscape(page)
		await release(page)
		const back = await readShape(page, 'T')
		expect(back.w).toBe(before.w)
		expect(Math.abs(back.h - ONE_LINE)).toBeLessThan(0.2)
		expect(await exact(page)).toBe(false)
		expect(await font(page)).toBe(16)
		// It wraps and grows again as in the auto mode.
		await openFreeText(page)
		await page.keyboard.insertText(' et quelques mots de plus')
		await page.keyboard.press('Escape')
		expect((await readShape(page, 'T')).h).toBeGreaterThan(ONE_LINE)
	})

	test('A free text stops at 40 wide', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectFreeText(page)
		await drag(page, { x: 300, y: 100 + ONE_LINE / 2 }, { x: -300, y: 100 + ONE_LINE / 2 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, w: 40 })
	})

	test('A small movement on a handle is a click', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		await selectFreeText(page)
		const steps = (await readHistory(page)).undo
		await press(page, { x: 200, y: 100 + ONE_LINE })
		await moveTo(page, { x: 200, y: 103 + ONE_LINE }, 1)
		await release(page)
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, w: 200 })
		expect(await exact(page)).toBe(false)
		expect((await readHistory(page)).undo).toBe(steps)
	})
})

// ------------------------------------ The text box of a shape scales with the shape

/** The document rectangle of the stored text box of a shape. */
function resolvedBox(s: Shape) {
	const b = s.textBox
	if (!b) throw new Error(`${s.id} has no text box`)
	// The name of an avatar is stored in document units; a label in fractions of its shape.
	return s.kind === 'avatar'
		? { x: s.x + b.x, y: s.y + b.y, w: b.w, h: b.h }
		: { x: s.x + b.x * s.w, y: s.y + b.y * s.h, w: b.w * s.w, h: b.h * s.h }
}

test.describe('The text box of a shape scales with the shape', () => {
	test('The label box of a resized Base scales', async ({ page }) => {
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
					textBox: { x: 0.25, y: 0.125, w: 0.25, h: 0.1 },
				},
			],
		})
		await click(page, { x: 400, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		const before = resolvedBox(await readShape(page, 'A'))
		// The right middle handle is at (516, 300): dragging it to 932 doubles the width.
		await drag(page, { x: 516, y: 300 }, { x: 932, y: 300 })
		const after = await readShape(page, 'A')
		expect(after.w).toBeCloseTo(832, 6)
		expect(after.h).toBeCloseTo(400, 6)
		expect(after.textBox).toEqual({ x: 0.25, y: 0.125, w: 0.25, h: 0.1 })
		const box = resolvedBox(after)
		expect(box.x - after.x).toBeCloseTo(2 * (before.x - 100), 6)
		expect(box.w).toBeCloseTo(2 * before.w, 6)
		expect(box.y).toBeCloseTo(before.y, 6)
	})

	test("A member's label box scales with its Base", async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400 },
				{
					id: 'M',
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
		expect(await selectedIds(page)).toEqual(['A'])
		const before = resolvedBox(await readShape(page, 'M'))
		await drag(page, { x: 516, y: 300 }, { x: 932, y: 300 })
		const member = await readShape(page, 'M')
		expect(member.w).toBeCloseTo(400, 6)
		expect(member.textBox).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 })
		const box = resolvedBox(member)
		expect(box.w).toBeCloseTo(2 * before.w, 6)
		expect((box.x - member.x) / member.w).toBeCloseTo((before.x - 150) / 200, 6)
	})

	test('The avatar name keeps its place when its Base is resized', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400 },
				{
					id: 'V',
					kind: 'avatar',
					parent: 'A',
					x: 300,
					y: 300,
					w: 20,
					h: 20,
					text: 'Alice',
					textBox: { x: 0, y: 24, w: 40, h: 10.4 },
				},
			],
		})
		// At 50 % the drag ends inside the board area, out of the band of its edge, where the
		// board would scroll by itself (spec `board-interaction`).
		await setCamera(page, { x: 0, y: 0, zoom: 0.5 })
		await click(page, { x: 200, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 516, y: 500 }, { x: 932, y: 900 })
		const avatar = await readShape(page, 'V')
		// The avatar keeps its size and its center follows the scale; its name box keeps its
		// offset from the disc, in document units.
		expect(avatar.w).toBeCloseTo(20, 6)
		expect(avatar.h).toBeCloseTo(20, 6)
		expect(avatar.textBox).toEqual({ x: 0, y: 24, w: 40, h: 10.4 })
		expect(avatar.x).toBeCloseTo(510, 6)
		expect(avatar.y).toBeCloseTo(510, 6)
	})

	test('The name box follows an avatar scaled by a Turf', async ({ page }) => {
		await seed(page, {
			shapes: [
				turf('T', 100, 100, 200, 100),
				{ id: 'B', kind: 'crewBar', parent: 'T', x: 150, y: 120, w: 80, h: 40 },
				{
					id: 'V',
					kind: 'avatar',
					parent: 'B',
					x: 170,
					y: 130,
					w: 20,
					h: 20,
					text: 'Alice',
					textBox: { x: 0, y: 24, w: 40, h: 10.4 },
				},
			],
		})
		await click(page, { x: 280, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		await drag(page, { x: 300, y: 200 }, { x: 500, y: 300 })
		const avatar = await readShape(page, 'V')
		// The avatar keeps its size as the Turf scales the bar it holds, and its name box keeps its
		// offset from the disc, in document units.
		expect(avatar).toMatchObject({ w: 20, h: 20, textBox: { x: 0, y: 24, w: 40, h: 10.4 } })
		expect(avatar.x + avatar.w / 2).toBeCloseTo(260, 6)
		expect(avatar.y + avatar.h / 2).toBeCloseTo(180, 6)
		const box = resolvedBox(avatar)
		expect(box.x - avatar.x).toBeCloseTo(0, 6)
		expect(box.y - avatar.y).toBeCloseTo(24, 6)
	})

	test('A shape narrowed keeps its box inside', async ({ page }) => {
		const text = words(40)
		// A Crew, because a Base under 96 is a marker and its text box does not apply then
		// (spec `base-marker`).
		await seed(page, {
			shapes: [
				{
					id: 'A',
					kind: 'crewGovernance',
					x: 100,
					y: 100,
					w: 452,
					h: 44,
					text,
					textBox: { x: 0.3, y: 0.2, w: 0.5, h: 0.2 },
				},
			],
		})
		await click(page, { x: 150, y: 130 })
		// The bottom right handle to the top left corner: the Crew stops at 40 by 40.
		await drag(page, { x: 552, y: 144 }, { x: 105, y: 105 })
		const shape = await readShape(page, 'A')
		expect(boxOf(shape)).toEqual({ x: 100, y: 100, w: 40, h: 40 })
		expect(shape.textBox).toEqual({ x: 0.3, y: 0.2, w: 0.5, h: 0.2 })
		const box = resolvedBox(shape)
		expect(box.x).toBeGreaterThanOrEqual(shape.x)
		expect(box.y).toBeGreaterThanOrEqual(shape.y)
		expect(box.x + box.w).toBeLessThanOrEqual(shape.x + shape.w)
		expect(box.y + box.h).toBeLessThanOrEqual(shape.y + shape.h)
		const letters = await letterBox(page, 'A')
		if (!letters) throw new Error('nothing drawn')
		const at = await toScreen(page, { x: box.x, y: box.y })
		expect(letters.x).toBeGreaterThanOrEqual(at.x - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(at.x + box.w + 1)
	})

	test('The fit follows the scaled box', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44, text: words(20) }],
		})
		await click(page, { x: 150, y: 130 })
		expect(await selectedIds(page)).toEqual(['C'])
		const before = await fontSizeOf(page, 'C')
		// The right middle handle of the bar is at (552, 122): dragging it to 1004 doubles the width.
		await drag(page, { x: 552, y: 122 }, { x: 1004, y: 122 })
		expect((await readShape(page, 'C')).w).toBeCloseTo(904, 6)
		expect(await fontSizeOf(page, 'C')).toBeGreaterThan(before ?? 0)
		const label = part(page, 'C', 'label')
		const letters = await letterBox(page, 'C')
		const box = await label.boundingBox()
		if (!letters || !box) throw new Error('nothing drawn')
		expect(letters.x).toBeGreaterThanOrEqual(box.x - 1)
		expect(letters.x + letters.w).toBeLessThanOrEqual(box.x + box.width + 1)
	})
})

test.describe('A Base that ends a resize as a marker takes 64 by 64', () => {
	/** Selects the Base or the marker `id` by a press on its outline. */
	async function selectBase(page: Page, id: string) {
		await click(page, outlineOf(await readShape(page, id)))
		expect(await selectedIds(page)).toEqual([id])
	}

	/** The two radii of the ring drawn for `id`. */
	async function radii(page: Page, id: string) {
		const ring = part(page, id, 'body')
		return {
			rx: Number(await ring.getAttribute('rx')),
			ry: Number(await ring.getAttribute('ry')),
		}
	}

	test('Shrinking an empty Base on one side only ends as a 64 by 64 circle', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await selectBase(page, 'A')
		// The right handle, far to the left: the box at the release is 40 wide and 400 high.
		await drag(page, { x: 516, y: 300 }, { x: -300, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 88, y: 268, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
		expect(await radii(page, 'A')).toEqual({ rx: 32, ry: 32 })
	})

	test('Shrinking on both sides ends 64 by 64 around the center', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await selectBase(page, 'A')
		// The box shown is 50 by 70 at (100, 100): its center is (125, 135).
		await drag(page, { x: 516, y: 500 }, { x: 150, y: 170 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 93, y: 103, w: 64, h: 64 })
		expect(await markerOf(page, 'A')).toBe(true)
	})

	test('The box shown during the drag may be an oval', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await selectBase(page, 'A')
		await press(page, { x: 516, y: 300 })
		await moveTo(page, { x: 160, y: 300 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 60, h: 400 })
		expect(await radii(page, 'A')).toEqual({ rx: 30, ry: 200 })
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ w: 64, h: 64 })
	})

	test('A marker resized again ends 64 by 64', async ({ page }) => {
		await seed(page, { shapes: [base('M', 100, 100, 64, 64)] })
		await selectBase(page, 'M')
		// The box shown is 90 by 80 at (100, 100): its center is (145, 140).
		await drag(page, { x: 164, y: 164 }, { x: 190, y: 180 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 113, y: 108, w: 64, h: 64 })
		expect(await markerOf(page, 'M')).toBe(true)
	})

	test('Growing a marker past 96 on both sides makes a Base', async ({ page }) => {
		await seed(page, { shapes: [base('M', 100, 100, 64, 64)] })
		await selectBase(page, 'M')
		await drag(page, { x: 164, y: 164 }, { x: 220, y: 210 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 100, y: 100, w: 120, h: 110 })
		expect(await markerOf(page, 'M')).toBe(false)
	})

	test('A marker kept on one side under the threshold ends 64 by 64', async ({ page }) => {
		await seed(page, { shapes: [base('M', 100, 100, 64, 64)] })
		await selectBase(page, 'M')
		// The box shown is 200 by 90 at (100, 100): its center is (200, 145).
		await drag(page, { x: 164, y: 164 }, { x: 300, y: 190 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 168, y: 113, w: 64, h: 64 })
		expect(await markerOf(page, 'M')).toBe(true)
	})

	test('Escape snaps nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await selectBase(page, 'A')
		await press(page, { x: 516, y: 500 })
		await moveTo(page, { x: 150, y: 150 })
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 416, h: 400 })
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
	})
})

/**
 * Spec `shape-resize` (change `connectors-draw`): the eight resize handles keep their place, their
 * size and their meaning beside the four connection handles.
 */
test.describe('The resize handles keep their place beside the connection handles', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [rect('A', 100, 100)],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 180, y: 150 })
	})

	test('The resize handles stay on the box beside the connection handles', async ({ page }) => {
		const box = { x: 100, y: 100, w: 160, h: 100 }
		for (const name of ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'] as const) {
			const drawn = await handleBox(page, name)
			const at = await toScreen(page, handlePoint(name, box))
			expect(drawn, name).not.toBeNull()
			if (!drawn) continue
			expect(Math.round(drawn.width), name).toBe(8)
			expect(Math.abs(drawn.x + drawn.width / 2 - at.x), name).toBeLessThan(1)
			expect(Math.abs(drawn.y + drawn.height / 2 - at.y), name).toBeLessThan(1)
		}
		expect(await connectionHandlePoints(page)).toEqual([
			['A', 'top', 180, 86],
			['A', 'right', 274, 150],
			['A', 'bottom', 180, 214],
			['A', 'left', 86, 150],
		])
	})
})

test.describe('The resize handles keep their place beside the connection handles', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [rect('A', 100, 100)],
			settings: { nonOverlap: false, guides: false },
		})
		await click(page, { x: 180, y: 150 })
	})

	test('A press on a resize handle resizes and draws nothing', async ({ page }) => {
		await drawFrom(page, { x: 260, y: 150 }, { x: 300, y: 150 })
		const a = await readShape(page, 'A')
		expect([a.x, a.w]).toEqual([100, 200])
		expect(await connectorIds(page)).toEqual([])
	})

	test('A press on a connection handle draws and does not resize', async ({ page }) => {
		await drawFrom(page, { x: 274, y: 150 }, { x: 374, y: 150 })
		const [k] = await connectorIds(page)
		expect(k).toBeDefined()
		if (!k) return
		expect(await attachmentOf(page, k, 'from')).toBe('A:right')
		const a = await readShape(page, 'A')
		expect([a.x, a.y, a.w, a.h]).toEqual([100, 100, 160, 100])
	})
})
