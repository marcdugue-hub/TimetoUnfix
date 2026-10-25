import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Group, Shape } from '../src/core-pkg/board'
import {
	bar,
	click,
	dragRect,
	drawLasso,
	moveTo,
	openEditor,
	press,
	release,
	seed,
	selectedIds,
	turf,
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
