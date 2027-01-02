import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	boardBackground,
	boardChildren,
	chooseBackground,
	click,
	copyShortcut,
	drag,
	duplicateShortcut,
	gridIsBeforeShapes,
	moveTo,
	openBackgroundDialog,
	openEditor,
	pagedWithBackgrounds,
	pasteShortcut,
	pixelAt,
	postIt,
	press,
	pressBehaviorSwitch,
	readCamera,
	readDocument,
	readGrid,
	readGuides,
	readShape,
	readShapes,
	release,
	rotateTo,
	seed,
	selectedIds,
	setCamera,
	switchPage,
	toScreen,
	turf,
	turnedBounds,
	wheel,
} from './helpers'

const gridToggle = (page: Page) => page.getByTestId('grid-toggle')
const snapToggle = (page: Page) => page.getByTestId('snap-toggle')

const mod = (v: number, m: number) => ((v % m) + m) % m

/** The screen position of a dot centre of the pattern, modulo the tile. */
function dotPhase(grid: Awaited<ReturnType<typeof readGrid>>): number {
	const [tx] = grid.transform.replace('translate(', '').replace(')', '').split(/[ ,]+/).map(Number)
	return mod((tx ?? 0) + grid.cx, grid.width)
}

/** Moves the pointer over a document point without pressing, as before a paste. */
async function hover(page: Page, at: { x: number; y: number }): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The board draws a dot grid', () => {
	test('The grid is off in a new document', async ({ page }) => {
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		expect((await readDocument(page)).settings?.grid).toBe(false)
		expect((await readGrid(page)).display).toBe('none')
	})

	test('The grid draws a dot at every grid point', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		const grid = await readGrid(page)
		expect(grid.display).not.toBe('none')
		expect(grid.width).toBeCloseTo(20, 6)
		expect(grid.height).toBeCloseTo(20, 6)
		expect(grid.cx).toBeCloseTo(10, 6)
		expect(grid.cy).toBeCloseTo(10, 6)
		expect(grid.r).toBeCloseTo(1.2, 6)
		expect(grid.fill).toBe('#c4c4c4')
		// At the default camera a dot centre is a multiple of 20 on the screen too.
		expect(dotPhase(grid)).toBeCloseTo(0, 6)
	})

	test('The dots keep their size at every zoom', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await setCamera(page, { x: 0, y: 0, zoom: 4 })
		const grid = await readGrid(page)
		expect(grid.r).toBeCloseTo(1.2, 6)
		expect(grid.width).toBeCloseTo(80, 6)
		expect(grid.height).toBeCloseTo(80, 6)
		expect(dotPhase(grid)).toBeCloseTo(0, 6)
	})

	test('The dots follow a pan', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await wheel(page, { x: 400, y: 300 }, { x: 37, y: 37 })
		const camera = await readCamera(page)
		expect(camera.x).toBeCloseTo(37, 6)
		expect(camera.y).toBeCloseTo(37, 6)
		const grid = await readGrid(page)
		// The dot under a document point is still under it after the pan.
		expect(dotPhase(grid)).toBeCloseTo(mod(-camera.x, grid.width), 6)
	})

	test('The dots follow a zoom', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const grid = await readGrid(page)
		expect(grid.width).toBeCloseTo(40, 6)
		expect(grid.height).toBeCloseTo(40, 6)
		expect(dotPhase(grid)).toBeCloseTo(0, 6)
	})

	test('The dots are hidden when their spacing is under 8 pixels', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await setCamera(page, { x: 0, y: 0, zoom: 0.35 })
		expect((await readGrid(page)).display).toBe('none')
		await setCamera(page, { x: 0, y: 0, zoom: 0.4 })
		const grid = await readGrid(page)
		expect(grid.display).not.toBe('none')
		expect(grid.width).toBeCloseTo(8, 6)
	})

	test('The grid is drawn under every shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100),
				bar('C', undefined, 700, 500, 100, 40),
				turf('T', 900, 100, 200, 100),
				postIt('P', 300, 600),
			],
		})
		await pressBehaviorSwitch(page, 'grid-toggle')
		const children = await boardChildren(page)
		expect(children[0]).toBe('defs')
		expect(children[1]).toBe('grid-layer')
		expect(await gridIsBeforeShapes(page)).toBe(true)
	})

	test('A Base with no fill shows the dots through it', async ({ page }) => {
		await seed(page, { shapes: [base('A', 400, 400)] })
		const dot = await toScreen(page, { x: 500, y: 500 })
		const off = await pixelAt(page, dot)
		await pressBehaviorSwitch(page, 'grid-toggle')
		const on = await pixelAt(page, dot)
		expect(on.r).toBeLessThan(off.r - 10)
		expect(on.g).toBeLessThan(off.g - 10)
		expect(on.b).toBeLessThan(off.b - 10)
	})

	test('The grid adds one pattern and no node per dot', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		for (const zoom of [0.5, 1, 4]) {
			await setCamera(page, { x: 0, y: 0, zoom })
			const grid = await readGrid(page)
			expect(grid.patterns).toBe(1)
			expect(grid.dots).toBe(1)
		}
	})
})

test.describe('The grid and the magnet are two independent document settings', () => {
	test('Both settings are off in a new document', async ({ page }) => {
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
		const settings = (await readDocument(page)).settings
		expect(settings?.grid).toBe(false)
		expect(settings?.snap).toBe(false)
		expect((await readGrid(page)).display).toBe('none')
	})

	test('The magnet works with the grid hidden', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await drag(page, { x: 153, y: 123 }, { x: 166, y: 116 })
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
		expect((await readGrid(page)).display).toBe('none')
	})

	test('The grid is drawn with the magnet off', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'grid-toggle')
		await drag(page, { x: 153, y: 123 }, { x: 166, y: 116 })
		expect(await readShape(page, 'f')).toMatchObject({ x: 116, y: 96 })
		expect((await readGrid(page)).display).not.toBe('none')
	})

	test('Turning a switch moves nothing', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		const before = await readShapes(page)
		await pressBehaviorSwitch(page, 'grid-toggle')
		await pressBehaviorSwitch(page, 'snap-toggle')
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('Turning the grid off hides the dots', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect((await readGrid(page)).display).not.toBe('none')
		const before = await readShapes(page)
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect((await readGrid(page)).display).toBe('none')
		expect(await readShapes(page)).toEqual(before)
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
	})

	test('With the magnet off a drag is free', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await drag(page, { x: 150, y: 120 }, { x: 163, y: 127 })
		expect(await readShape(page, 'f')).toMatchObject({ x: 113, y: 107 })
	})

	test('The two settings do not change each other', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await pressBehaviorSwitch(page, 'snap-toggle')
		await pressBehaviorSwitch(page, 'grid-toggle')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'true')
		await pressBehaviorSwitch(page, 'snap-toggle')
		await expect(gridToggle(page)).toHaveAttribute('aria-checked', 'false')
		await expect(snapToggle(page)).toHaveAttribute('aria-checked', 'false')
	})
})

test.describe('The magnet snaps to the nearest grid point', () => {
	test('A drag lands on the nearest grid point', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await drag(page, { x: 150, y: 120 }, { x: 163, y: 127 })
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
	})

	test('The nearest point is chosen with no threshold', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await press(page, { x: 153, y: 123 })
		// Past the drag threshold, then back to one pixel from the press.
		await moveTo(page, { x: 158, y: 128 })
		await moveTo(page, { x: 154, y: 124 })
		await release(page)
		expect(await readShape(page, 'f')).toMatchObject({ x: 100, y: 100 })
	})

	test('The snap is computed from the pointer and not accumulated', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 156, y: 126 })
		await moveTo(page, { x: 168, y: 138 })
		await moveTo(page, { x: 156, y: 126 })
		await release(page)
		expect(await readShape(page, 'f')).toMatchObject({ x: 100, y: 100 })
	})

	test('A duplicate is not snapped', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await click(page, { x: 150, y: 120 })
		await pressBehaviorSwitch(page, 'snap-toggle')
		const before = await readShapes(page)
		await duplicateShortcut(page)
		const copy = (await readShapes(page)).find((s) => !before.some((b) => b.id === s.id))
		expect(copy).toMatchObject({ x: 124, y: 124 })
	})

	test('A paste is not snapped', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await click(page, { x: 150, y: 120 })
		await copyShortcut(page)
		await pressBehaviorSwitch(page, 'snap-toggle')
		await hover(page, { x: 503, y: 403 })
		await pasteShortcut(page)
		const copy = (await readShapes(page)).at(-1)
		expect(copy).toMatchObject({ x: 453, y: 383 })
		expect(Math.abs((copy?.x ?? 0) + (copy?.w ?? 0) / 2 - 503)).toBeLessThan(0.01)
		expect(Math.abs((copy?.y ?? 0) + (copy?.h ?? 0) / 2 - 403)).toBeLessThan(0.01)
	})

	test('The magnet lands the box of a turned shape on the grid', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300, 200, 200)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await click(page, { x: 400, y: 400 })
		await rotateTo(page, 'P', 30)
		const before = await turnedBounds(page, 'P')
		const shape = await readShape(page, 'P')
		await drag(page, { x: 400, y: 400 }, { x: 413, y: 407 })
		const after = await turnedBounds(page, 'P')
		expect(mod(after.x, 20)).toBeCloseTo(0, 6)
		expect(mod(after.y, 20)).toBeCloseTo(0, 6)
		// The Post-it moved by the same offset as its bounding box.
		const moved = await readShape(page, 'P')
		expect(moved.x - shape.x).toBeCloseTo(after.x - before.x, 6)
		expect(moved.y - shape.y).toBeCloseTo(after.y - before.y, 6)
	})

	test('A guide wins over the magnet on its axis', async ({ page }) => {
		// The other bar's left edge is off the grid, at 503.
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 503, 300, 60, 40)],
		})
		await pressBehaviorSwitch(page, 'snap-toggle')
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 557, y: 120 })
		// The guide wins over the magnet, which would have put A at 500.
		expect((await readShape(page, 'A')).x).toBe(503)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 503 })
		await release(page)
	})

	test('The magnet still snaps on the other axis', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 100, 100, 40), bar('B', undefined, 503, 300, 60, 40)],
		})
		await pressBehaviorSwitch(page, 'snap-toggle')
		await press(page, { x: 150, y: 120 })
		await moveTo(page, { x: 557, y: 143 })
		const a = await readShape(page, 'A')
		expect(a.x).toBe(503)
		expect(a.y).toBe(120)
		expect(mod(a.y, 20)).toBe(0)
		const { lines } = await readGuides(page)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ axis: 'vertical', at: 503 })
		await release(page)
	})

	test('A composition command is not snapped', async ({ page }) => {
		await seed(page, {
			shapes: [bar('R', undefined, 103, 100, 100, 40), bar('T', undefined, 300, 300, 100, 40)],
		})
		await click(page, { x: 153, y: 120 })
		await click(page, { x: 350, y: 320 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['R', 'T'])
		await pressBehaviorSwitch(page, 'snap-toggle')
		await page.getByTestId('compose-alignLeft').click()
		const target = await readShape(page, 'T')
		expect(target.x).toBeCloseTo(103, 6)
		expect(mod(target.x, 20)).toBeGreaterThan(1)
	})
})

test.describe('The magnet gives the arrow keys their step', () => {
	test('A press steps by one grid step', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await click(page, { x: 150, y: 120 })
		expect(await selectedIds(page)).toEqual(['f'])
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
	})

	test('Shift and a press step by ten grid steps', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('Shift+ArrowDown')
		expect(await readShape(page, 'f')).toMatchObject({ x: 100, y: 300 })
	})

	test('A press is not snapped onto a grid point', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 103, 103, 100, 40)] })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await click(page, { x: 153, y: 123 })
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'f')).toMatchObject({ x: 123, y: 103 })
		expect(mod(123, 20)).not.toBe(0)
	})

	test('The step is the same at every zoom', async ({ page }) => {
		await seed(page, { shapes: [bar('f', undefined, 100, 100, 100, 40)] })
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await pressBehaviorSwitch(page, 'snap-toggle')
		await click(page, { x: 150, y: 120 })
		await page.keyboard.press('ArrowRight')
		expect(await readShape(page, 'f')).toMatchObject({ x: 120, y: 100 })
	})
})

test.describe('The color of the dots follows the background of the page', () => {
	test('The default background gives the grey of the grid', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		expect(await boardBackground(page)).toBe('#f2f2f2')
		expect((await readGrid(page)).fill).toBe('#c4c4c4')
	})

	test('A dark background keeps the dots discreet', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds([], [], ['#1f1f1f'], { settings: { nonOverlap: false, grid: true } }),
		)
		await expect.poll(() => boardBackground(page)).toBe('#1f1f1f')
		await expect.poll(async () => (await readGrid(page)).fill).toBe('#3f3f3f')
	})

	test('A black background gives lighter dots', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		const dialog = await openBackgroundDialog(page, 'Page 1')
		await dialog.getByTestId('page-background-hex').fill('#000000')
		await dialog.getByTestId('page-background-hex').press('Enter')
		await expect(dialog).toBeHidden()
		await expect.poll(() => boardBackground(page)).toBe('#000000')
		await expect.poll(async () => (await readGrid(page)).fill).toBe('#2f2f2f')
	})

	test('A white background gives darker dots', async ({ page }) => {
		await pressBehaviorSwitch(page, 'grid-toggle')
		await chooseBackground(page, 'Page 1', 'White')
		await expect.poll(() => boardBackground(page)).toBe('#ffffff')
		await expect.poll(async () => (await readGrid(page)).fill).toBe('#cfcfcf')
	})

	test('The dots follow a switch of page', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds([], [{ id: 'page-5', name: 'Page 2', shapes: [] }], ['#000000'], {
				settings: { nonOverlap: false, grid: true },
			}),
		)
		await expect.poll(async () => (await readGrid(page)).fill).toBe('#2f2f2f')
		await switchPage(page, 'page-5')
		await expect.poll(async () => (await readGrid(page)).fill).toBe('#c4c4c4')
	})
})
