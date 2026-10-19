import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	base,
	click,
	drag,
	moveTo,
	openEditor,
	press,
	readDocument,
	readShape,
	release,
	seed,
	setCamera,
	toScreen,
	WORLD,
} from './helpers'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

/** Horizontal gap between two equal-height Bases side by side, a left of b. */
async function gap(page: import('@playwright/test').Page, a: string, b: string): Promise<number> {
	const [sa, sb] = await Promise.all([readShape(page, a), readShape(page, b)])
	return sb.x - (sa.x + sa.w)
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Bases do not overlap by default', () => {
	test('Move stops at contact', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, B_OUTLINE)
		const a = await readShape(page, 'A')
		expect(a.x).toBeCloseTo(300, 4)
		const g = await gap(page, 'A', 'B')
		expect(g).toBeGreaterThanOrEqual(-1e-6)
		expect(g).toBeLessThan(1e-4)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})

	test('Contact is the same at every zoom level', async ({ page }) => {
		const world = { shapes: [base('A', 100, 100), base('B', 330, 100)] }
		const gaps: number[] = []
		for (const zoom of [0.5, 4]) {
			await seed(page, world)
			await setCamera(page, { x: 80, y: 60, zoom })
			await drag(page, { x: 100, y: 200 }, { x: 200, y: 200 })
			gaps.push(await gap(page, 'A', 'B'))
		}
		expect(Math.abs((gaps[0] ?? 0) - (gaps[1] ?? 1))).toBeLessThan(0.01)
		expect(gaps[0]).toBeGreaterThanOrEqual(-1e-6)
	})

	test('Footprint includes overhanging members', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, A_OUTLINE, B_OUTLINE)
		// The overhanging bar o1 meets the second Base 600 - sqrt(100^2 - 30^2) = 504.6 well before
		// the outlines do (A would stop at 300).
		expect((await readShape(page, 'A')).x).toBeCloseTo(100 + (504.606 - 340), 0)
	})

	test('A member dragged alone stops at contact', async ({ page }) => {
		await seed(page, WORLD)
		await drag(page, { x: 200, y: 200 }, { x: 600, y: 200 })
		// m1 (100 wide, y 180..220) spans the middle of B, where its outline is leftmost (x = 500).
		expect((await readShape(page, 'm1')).x).toBeCloseTo(500 - 100, 3)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('Selection stops as one rigid body', async ({ page }) => {
		await seed(page, WORLD)
		await click(page, A_OUTLINE)
		await click(page, C_OUTLINE, { shift: true })
		await drag(page, A_OUTLINE, B_OUTLINE)
		const [a, c] = await Promise.all([readShape(page, 'A'), readShape(page, 'C')])
		expect(a.x).toBeLessThan(300)
		expect(a.x - 100).toBeCloseTo(c.x - 100, 9)
	})

	test('No sliding along the edge', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await press(page, A_OUTLINE)
		await moveTo(page, B_OUTLINE)
		const stuck = await readShape(page, 'A')
		await moveTo(page, { x: 500, y: 280 })
		const after = await readShape(page, 'A')
		await release(page)
		expect(Math.abs(after.x - stuck.x)).toBeLessThan(1e-3)
		expect(Math.abs(after.y - 100)).toBeLessThan(1e-3)
	})

	test('Shape follows the pointer again after retreating', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await press(page, A_OUTLINE)
		await moveTo(page, B_OUTLINE)
		expect((await readShape(page, 'A')).x).toBeCloseTo(300, 4)
		await moveTo(page, { x: 200, y: 200 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(200, 6)
		await release(page)
	})

	test('Free area stays unconstrained', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await drag(page, A_OUTLINE, { x: 130, y: 240 })
		const a = await readShape(page, 'A')
		expect(a.x).toBeCloseTo(130, 6)
		expect(a.y).toBeCloseTo(140, 6)
	})

	test('Overlapping pair can be separated', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), base('B', 250, 100)] })
		await drag(page, A_OUTLINE, { x: 0, y: 200 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(0, 6)
	})
})

test.describe('The non-overlap rule is a document setting', () => {
	const toggle = (page: import('@playwright/test').Page) => page.getByTestId('non-overlap-switch')

	test('Rule is enabled by default', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await expect(toggle(page)).toHaveAttribute('aria-checked', 'true')
		await drag(page, A_OUTLINE, B_OUTLINE)
		expect(await gap(page, 'A', 'B')).toBeGreaterThanOrEqual(-1e-6)
	})

	test('Disabling lets Bases overlap', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await toggle(page).click()
		await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
		await drag(page, A_OUTLINE, B_OUTLINE)
		expect((await readShape(page, 'A')).x).toBeCloseTo(500, 6)
		expect(await gap(page, 'A', 'B')).toBeLessThan(0)
	})

	test('Enabling again moves nothing', async ({ page }) => {
		await seed(page, BASES_ONLY)
		await toggle(page).click()
		await drag(page, A_OUTLINE, B_OUTLINE)
		const before = await readDocument(page)
		await toggle(page).click()
		await expect(toggle(page)).toHaveAttribute('aria-checked', 'true')
		const after = await readDocument(page)
		expect(after.shapes).toEqual(before.shapes)
	})

	test('Setting is stored in the document', async ({ page }) => {
		await seed(page, BASES_ONLY)
		expect((await readDocument(page)).settings?.nonOverlap).toBe(true)
		await toggle(page).click()
		expect((await readDocument(page)).settings?.nonOverlap).toBe(false)
	})
})

void toScreen
