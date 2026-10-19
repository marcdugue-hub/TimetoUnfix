import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	click,
	drag,
	leftOf,
	moveTo,
	openEditor,
	press,
	pressEscape,
	readCamera,
	readShape,
	readShapes,
	release,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	WORLD,
	wheel,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
	await seed(page, WORLD)
})

test.describe('Selecting shapes', () => {
	test('Click on a Base outline selects it', async ({ page }) => {
		await click(page, A_OUTLINE)
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(page.getByTestId('selection-A')).toBeVisible()
	})

	test('Click inside an empty Base clears the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, { x: 200, y: 150 })
		expect(await selectedIds(page)).toEqual([])
		await expect(page.getByTestId('selection-A')).toHaveCount(0)
	})

	test('Click on a member selects the member', async ({ page }) => {
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['m1'])
	})

	test('Overhanging part of a member is hit', async ({ page }) => {
		await click(page, { x: 80, y: 245 })
		expect(await selectedIds(page)).toEqual(['o1'])
	})

	test('Click on empty canvas clears the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, { x: 800, y: 650 })
		expect(await selectedIds(page)).toEqual([])
	})

	test('Shift-click extends the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, B_OUTLINE, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['A', 'B'])
	})

	test('Shift-click removes from the selection', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, B_OUTLINE, { shift: true })
		await click(page, A_OUTLINE, { shift: true })
		expect(await selectedIds(page)).toEqual(['B'])
	})
})

test.describe('Pointing before dragging', () => {
	test('Small movement is a click', async ({ page }) => {
		const at = await toScreen(page, A_OUTLINE)
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Movement past the threshold starts a drag', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 140, y: 200 })
		const a = await readShape(page, 'A')
		expect(a.x).toBeCloseTo(140, 6)
		expect(a.y).toBeCloseTo(100, 6)
	})

	test('Threshold does not depend on zoom', async ({ page }) => {
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		expect((await readCamera(page)).zoom).toBe(2)
		const at = await toScreen(page, A_OUTLINE)
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 3, at.y)
		await page.mouse.up()
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		// 5 screen pixels are 2.5 document units, below a threshold counted in document units.
		await page.mouse.move(at.x, at.y)
		await page.mouse.down()
		await page.mouse.move(at.x + 5, at.y)
		await page.mouse.up()
		expect((await readShape(page, 'A')).x).toBeCloseTo(102.5, 6)
	})

	test('Press on an unselected shape selects it then drags it', async ({ page }) => {
		await click(page, A_OUTLINE)
		await drag(page, B_OUTLINE, { x: 500, y: 250 })
		expect(await selectedIds(page)).toEqual(['B'])
		expect((await readShape(page, 'B')).y).toBeCloseTo(150, 6)
		expect((await readShape(page, 'A')).y).toBe(100)
	})
})

test.describe('Moving a Base with its members', () => {
	test('Members follow their Base', async ({ page }) => {
		await drag(page, A_OUTLINE, { x: 130, y: 170 })
		const [a, m1, o1] = await Promise.all(['A', 'm1', 'o1'].map((id) => readShape(page, id)))
		expect([a?.x, a?.y]).toEqual([130, 70])
		expect([m1?.x, m1?.y]).toEqual([180, 150])
		expect([o1?.x, o1?.y]).toEqual([90, 200])
	})

	test('A member moves alone', async ({ page }) => {
		await drag(page, { x: 200, y: 200 }, { x: 230, y: 210 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 180, y: 190 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'o1')).toMatchObject({ x: 60, y: 230 })
	})

	test('A selection moves as a whole', async ({ page }) => {
		await click(page, A_OUTLINE)
		await click(page, C_OUTLINE, { shift: true })
		await drag(page, A_OUTLINE, { x: 130, y: 200 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(130, 6)
		expect((await readShape(page, 'C')).x).toBeCloseTo(130, 6)
		expect((await readShape(page, 'm1')).x).toBeCloseTo(180, 6)
		expect((await readShape(page, 'o1')).x).toBeCloseTo(90, 6)
	})
})

test.describe('Canceling a gesture', () => {
	test('Escape restores positions', async ({ page }) => {
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 200, y: 260 })
		expect((await readShape(page, 'A')).x).not.toBe(100)
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180 })
	})

	test('Pointer moves after Escape do nothing', async ({ page }) => {
		await press(page, A_OUTLINE)
		await moveTo(page, { x: 200, y: 260 })
		await pressEscape(page)
		await moveTo(page, { x: 300, y: 300 })
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})
})

test.describe('Camera', () => {
	test('Wheel pans the canvas', async ({ page }) => {
		const before = await toScreen(page, { x: 100, y: 100 })
		await wheel(page, { x: 400, y: 300 }, { y: 100 })
		const after = await toScreen(page, { x: 100, y: 100 })
		expect(after.x).toBeCloseTo(before.x, 6)
		expect(after.y).toBeCloseTo(before.y - 100, 6)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Ctrl and wheel zoom around the pointer', async ({ page }) => {
		const point = { x: 200, y: 200 }
		const pointer = await toScreen(page, point)
		await wheel(page, point, { y: -100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBeGreaterThan(1)
		const after = await toScreen(page, point)
		expect(after.x).toBeCloseTo(pointer.x, 6)
		expect(after.y).toBeCloseTo(pointer.y, 6)
	})

	test('Zoom is bounded', async ({ page }) => {
		for (let i = 0; i < 40; i++) await wheel(page, { x: 200, y: 200 }, { y: 100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBe(0.05)
		for (let i = 0; i < 60; i++) await wheel(page, { x: 200, y: 200 }, { y: -100 }, { ctrl: true })
		expect((await readCamera(page)).zoom).toBe(8)
	})
})

// Keeps the imports honest for scenarios that need only the bases.
void BASES_ONLY
void leftOf
void readShapes
