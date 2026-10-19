import { expect, test } from '@playwright/test'
import {
	armTool,
	BASES_ONLY,
	base,
	click,
	createShape,
	drag,
	moveTo,
	openEditor,
	press,
	pressEscape,
	readHistory,
	readShape,
	readShapes,
	redo,
	redoCtrlY,
	release,
	seed,
	undo,
	WORLD,
	wheel,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

const xy = async (page: import('@playwright/test').Page, id: string) => {
	const s = await readShape(page, id)
	return [s.x, s.y]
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
		let at = { ...A_OUTLINE }
		for (const dx of [20, 30, 40]) {
			await drag(page, at, { x: at.x + dx, y: at.y })
			at = { x: at.x + dx, y: at.y }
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
		await page.getByTestId('non-overlap-switch').click()
		await undo(page)
		expect(await xy(page, 'A')).toEqual([100, 100])
		await expect(page.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'false')
	})
})

test.describe('Creating and deleting shapes are undo steps', () => {
	test('A created Base placed beside another is restored as placed', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		await createShape(page, 'base', { x: 400, y: 300 })
		const placed = (await readShapes(page))[1]
		expect(placed).toBeDefined()
		expect(placed?.x).toBeGreaterThanOrEqual(516)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(1)
		await redo(page)
		expect((await readShapes(page))[1]).toEqual(placed)
	})
})
