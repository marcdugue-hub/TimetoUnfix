import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	dragShapeBy,
	editingId,
	openEditor,
	postIt,
	readShape,
	seed,
	selectedIds,
	toScreen,
	turf,
} from './helpers'

test.describe('Every kind has a definition', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The palette lists the defined kinds', async ({ page }) => {
		const names = await page.getByTestId('palette').getByRole('button').allTextContents()
		expect(names).toEqual(['Base', 'Turf', 'Crew bar', 'Post-it'])
	})

	test('A free shape is hit on its whole surface', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 200, 200, 300, 120)] })
		await click(page, { x: 350, y: 260 })
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('A free shape carries no members and has no footprint', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), turf('T', 350, 150, 100, 50)],
			settings: { nonOverlap: true },
		})
		await dragShapeBy(page, 'T', { x: -300, y: 0 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 50, y: 150 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('A free shape moves alone', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				bar('m1', 'A', 150, 180, 100, 40),
				turf('T', 140, 120, 120, 150),
			],
			settings: { nonOverlap: true },
		})
		await dragShapeBy(page, 'T', { x: 400, y: 0 }, { x: 200, y: 250 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 540, y: 120 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
		expect(await readShape(page, 'm1')).toMatchObject({ x: 150, y: 180 })
	})

	test('Only the kinds that carry text open for editing', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				bar('m1', 'A', 150, 180, 100, 40),
				turf('T', 600, 100, 200, 100),
				postIt('P', 600, 300),
			],
		})
		for (const [at, opens] of [
			[{ x: 700, y: 150 }, null],
			[{ x: 200, y: 200 }, null],
			[{ x: 700, y: 400 }, 'P'],
		] as const) {
			const s = await toScreen(page, at)
			await page.mouse.dblclick(s.x, s.y)
			expect(await editingId(page)).toBe(opens)
		}
	})
})

test.describe('Kinds are drawn from their definition', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				bar('m1', 'A', 150, 180, 100, 40),
				turf('T', 500, 100, 200, 100),
				postIt('P', 500, 300),
			],
		})
	})

	test('A Base is an outline', async ({ page }) => {
		const ellipse = page.getByTestId('shape-A').locator('ellipse')
		await expect(ellipse).toHaveAttribute('fill', 'none')
		await expect(ellipse).toHaveAttribute('stroke', '#000')
	})

	test('A Crew bar is a filled rounded rectangle', async ({ page }) => {
		const rect = page.getByTestId('shape-m1').locator('rect')
		await expect(rect).toHaveAttribute('fill', '#fad45a')
		await expect(rect).toHaveAttribute('stroke', '#000')
		expect(Number(await rect.getAttribute('rx'))).toBeGreaterThan(0)
	})

	test('A Turf is a grey band', async ({ page }) => {
		const rect = page.getByTestId('shape-T').locator('rect')
		await expect(rect).toHaveAttribute('fill', '#d9d9d9')
		await expect(rect).toHaveAttribute('stroke', '#bfbfbf')
		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
	})

	test('A post-it is a pale yellow square', async ({ page }) => {
		const rect = page.getByTestId('shape-P').locator('rect').first()
		await expect(rect).toHaveAttribute('fill', '#fff3a0')
		await expect(rect).toHaveAttribute('stroke', '#d9c24a')
		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
	})
})
