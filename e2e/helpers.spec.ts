import { expect, test } from '@playwright/test'
import {
	centerOf,
	doubleClick,
	dragShapeBy,
	exitEdit,
	isEditing,
	openEditor,
	readShape,
	redo,
	resizeByHandle,
	seed,
	typeText,
	undo,
} from './helpers'

test.describe('Helpers', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, [
			{
				id: 'shape:box',
				type: 'geo',
				x: 300,
				y: 200,
				props: { w: 200, h: 120, geo: 'rectangle', fill: 'solid' },
			},
		])
	})

	test('Drag, undo and redo are driven by real input', async ({ page }) => {
		const before = await readShape(page, 'shape:box')
		await dragShapeBy(page, 'shape:box', { x: 150, y: 80 })
		const moved = await readShape(page, 'shape:box')
		expect(moved.x).toBeCloseTo(before.x + 150, 0)
		expect(moved.y).toBeCloseTo(before.y + 80, 0)

		await undo(page)
		const undone = await readShape(page, 'shape:box')
		expect(undone.x).toBeCloseTo(before.x, 0)
		expect(undone.y).toBeCloseTo(before.y, 0)

		await redo(page)
		const redone = await readShape(page, 'shape:box')
		expect(redone.x).toBeCloseTo(moved.x, 0)
		expect(redone.y).toBeCloseTo(moved.y, 0)
	})

	test('Handle resize changes the size', async ({ page }) => {
		await resizeByHandle(page, 'shape:box', 'bottom_right', { x: 100, y: 60 })
		const s = await readShape(page, 'shape:box')
		expect(s.bounds.w).toBeCloseTo(300, 0)
		expect(s.bounds.h).toBeCloseTo(180, 0)
	})

	test('Text editing types into the shape', async ({ page }) => {
		await doubleClick(page, await centerOf(page, 'shape:box'))
		expect(await isEditing(page)).toBe(true)
		await typeText(page, 'hello')
		await exitEdit(page)
		expect(await isEditing(page)).toBe(false)
		const s = await readShape(page, 'shape:box')
		expect(JSON.stringify(s.props.richText)).toContain('hello')
	})
})
