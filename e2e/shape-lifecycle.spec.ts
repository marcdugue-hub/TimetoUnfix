import { expect, test } from '@playwright/test'
import {
	armTool,
	bar,
	base,
	click,
	createShape,
	drag,
	dragShapeBy,
	eventLog,
	lastPressInDocument,
	leftOf,
	openEditor,
	pressEscape,
	pressedTools,
	readCamera,
	readHistory,
	readShapes,
	seed,
	selectedIds,
	setCamera,
	turf,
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
		await armTool(page, 'turf')
		expect(await pressedTools(page)).toEqual(['turf'])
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

	test('Escape disarms the tool', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		await pressEscape(page)
		await click(page, { x: 500, y: 400 })
		expect(await pressedTools(page)).toEqual([])
		expect(await readShapes(page)).toHaveLength(0)
	})

	test('Creating one shape is one undo step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await armTool(page, 'crewBar')
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 0 })
		await click(page, { x: 500, y: 400 })
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		expect((await eventLog(page)).some((e) => e.type === 'setTool')).toBe(true)
	})
})

test.describe('Created shapes take their place in the paint order', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A Turf goes behind existing bars', async ({ page }) => {
		await seed(page, { shapes: [bar('m', undefined, 100, 100, 200, 40)] })
		await createShape(page, 'turf', { x: 600, y: 400 })
		expect(await kindsInOrder(page)).toEqual(['turf', 'crewBar'])
		const drawn = await page
			.locator('[data-kind]')
			.evaluateAll((n) => n.map((x) => x.getAttribute('data-kind')))
		expect(drawn).toEqual(['turf', 'crewBar'])
	})

	test('A Crew bar goes in front of an existing Turf', async ({ page }) => {
		await seed(page, { shapes: [turf('t', 100, 100, 200, 100)] })
		await createShape(page, 'crewBar', { x: 600, y: 400 })
		expect(await kindsInOrder(page)).toEqual(['turf', 'crewBar'])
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
		await createShape(page, 'turf', { x: 308, y: 300 })
		const made = (await readShapes(page)).find((s) => s.kind === 'turf')
		expect(made?.parent ?? null).toBeNull()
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
		['A Base', 'base', 416, 400],
		['A Crew bar', 'crewBar', 452, 44],
		['A Turf', 'turf', 393, 112],
	] as const) {
		test(`${name} is created at its default size`, async ({ page }) => {
			await createShape(page, kind, { x: 500, y: 400 })
			expect((await readShapes(page))[0]).toMatchObject({ kind, w, h })
		})
	}
})
