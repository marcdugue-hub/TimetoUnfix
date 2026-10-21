import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	dragShapeBy,
	editingId,
	openEditor,
	part,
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
		const keys = await page
			.getByTestId('palette')
			.locator('button')
			.evaluateAll((nodes) =>
				nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
			)
		expect(keys).toHaveLength(24)
		const families = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((groups) =>
				groups.map((g) => [g.getAttribute('data-testid'), g.querySelectorAll('button').length]),
			)
		expect(families).toEqual([
			['palette-group-base', 4],
			['palette-group-forum', 10],
			['palette-group-turf', 1],
			['palette-group-crew', 7],
			['palette-group-person', 1],
			['palette-group-note', 1],
		])
		expect(keys.slice(0, 4)).toEqual([
			'base',
			'baseStronglyAligned',
			'baseLooselyAligned',
			'baseFullySegregated',
		])
		expect(keys.at(-1)).toBe('postIt')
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
				{ id: 'F', kind: 'forumRegional', x: 900, y: 100, w: 143, h: 226 },
				postIt('P', 600, 300),
			],
		})
		// Each kind carries text now: the outline of a Base, a Crew, a Turf, a Forum and a post-it.
		for (const [at, opens] of [
			[{ x: 100, y: 200 }, 'A'],
			[{ x: 200, y: 200 }, 'm1'],
			[{ x: 700, y: 150 }, 'T'],
			[{ x: 970, y: 200 }, 'F'],
			[{ x: 700, y: 400 }, 'P'],
		] as const) {
			const s = await toScreen(page, at)
			await page.mouse.dblclick(s.x, s.y)
			expect(await editingId(page)).toBe(opens)
			await page.keyboard.press('Escape')
			expect(await editingId(page)).toBeNull()
		}
	})

	test('A new kind needs no new rule', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				{ id: 'K', kind: 'crewCapability', parent: 'A', x: 200, y: 250, w: 136, h: 128 },
			],
		})
		await dragShapeBy(page, 'K', { x: 40, y: 20 })
		expect(await readShape(page, 'K')).toMatchObject({ x: 240, y: 270 })
		await dragShapeBy(page, 'A', { x: 100, y: 0 }, { x: 300, y: 100 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 200 })
		expect(await readShape(page, 'K')).toMatchObject({ x: 340, y: 270 })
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
		const ellipse = part(page, 'A', 'body')
		await expect(ellipse).toHaveAttribute('fill', 'none')
		await expect(ellipse).toHaveAttribute('stroke', '#000')
	})

	test('A Crew bar is a filled rounded rectangle', async ({ page }) => {
		const rect = part(page, 'm1', 'body')
		await expect(rect).toHaveAttribute('fill', '#fad45a')
		await expect(rect).toHaveAttribute('stroke', '#000')
		expect(Number(await rect.getAttribute('rx'))).toBeGreaterThan(0)
	})

	test('A Forum is a white card with a double outline', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'F', kind: 'forumMarket', x: 900, y: 100, w: 143, h: 226 }],
		})
		await expect(part(page, 'F', 'card')).toHaveAttribute('fill', '#fff')
		await expect(part(page, 'F', 'line')).toHaveAttribute('stroke', '#000')
		await expect(part(page, 'F', 'rim')).toHaveAttribute('stroke', '#bbe4fd')
	})

	test('A Turf is a grey band', async ({ page }) => {
		const rect = part(page, 'T', 'body')
		await expect(rect).toHaveAttribute('fill', '#d9d9d9')
		await expect(rect).toHaveAttribute('stroke', '#bfbfbf')
		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
	})

	test('A post-it is a pale yellow square', async ({ page }) => {
		const rect = part(page, 'P', 'body')
		await expect(rect).toHaveAttribute('fill', '#fff3a0')
		await expect(rect).toHaveAttribute('stroke', '#d9c24a')
		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
	})
})
