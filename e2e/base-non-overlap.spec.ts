import { expect, test } from '@playwright/test'
import {
	BASES_ONLY,
	bar,
	base,
	click,
	createShape,
	drag,
	lastPressInDocument,
	moveTo,
	openEditor,
	outlineDistance,
	press,
	readDocument,
	readShape,
	readShapes,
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

test.describe('A created Base is placed beside the Bases it would overlap', () => {
	const created = async (page: import('@playwright/test').Page, kind = 'base') => {
		const all = await readShapes(page)
		const last = [...all].reverse().find((s) => s.kind === kind)
		if (!last) throw new Error(`no ${kind} was created`)
		return last
	}
	/** One Base at the default size: center (308, 300), outline from x = 100 to x = 516. */
	const ONE = { shapes: [base('A', 100, 100, 416, 400)] }

	test('A Base created in free space is centered on the click', async ({ page }) => {
		await seed(page, ONE)
		await createShape(page, 'base', { x: 1100, y: 300 })
		const b = await created(page)
		const at = await lastPressInDocument(page)
		expect(Math.abs(b.x + b.w / 2 - at.x)).toBeLessThan(0.01)
		expect(Math.abs(b.y + b.h / 2 - at.y)).toBeLessThan(0.01)
	})

	test('A Base created over another is placed beside it', async ({ page }) => {
		await seed(page, ONE)
		await createShape(page, 'base', { x: 400, y: 300 })
		const b = await created(page)
		expect(outlineDistance(await readShape(page, 'A'), b)).toBeGreaterThan(15)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('The gap is the padding', async ({ page }) => {
		await seed(page, ONE)
		await createShape(page, 'base', { x: 400, y: 300 })
		const b = await created(page)
		const centerY = b.y + b.h / 2
		expect(Math.abs(centerY - 300)).toBeLessThan(1)
		const a = await readShape(page, 'A')
		const g = b.x - (a.x + a.w)
		expect(g).toBeGreaterThanOrEqual(16)
		expect(g).toBeLessThan(17)
	})

	test('The new Base is pushed away from the Base it would overlap', async ({ page }) => {
		await seed(page, ONE)
		await createShape(page, 'base', { x: 400, y: 300 })
		const b = await created(page)
		const a = await readShape(page, 'A')
		expect(b.x).toBeGreaterThanOrEqual(a.x + a.w)
	})

	test('Overhanging members count', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400), bar('o', 'A', 20, 280, 580, 40)] })
		await createShape(page, 'base', { x: 60, y: 300 })
		const b = await created(page)
		expect(outlineDistance(await readShape(page, 'o'), b)).toBeGreaterThan(15)
		expect(outlineDistance(await readShape(page, 'A'), b)).toBeGreaterThan(15)
	})

	test('Several Bases in the way', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400), base('B', 560, 100, 416, 400)] })
		await createShape(page, 'base', { x: 538, y: 300 })
		const b = await created(page)
		expect(outlineDistance(await readShape(page, 'A'), b)).toBeGreaterThan(15)
		expect(outlineDistance(await readShape(page, 'B'), b)).toBeGreaterThan(15)
	})

	test('With the rule off a Base is created where clicked', async ({ page }) => {
		await seed(page, ONE)
		await page.getByTestId('non-overlap-switch').click()
		await createShape(page, 'base', { x: 400, y: 300 })
		const b = await created(page)
		const at = await lastPressInDocument(page)
		expect(Math.abs(b.x + b.w / 2 - at.x)).toBeLessThan(0.01)
		expect(Math.abs(b.y + b.h / 2 - at.y)).toBeLessThan(0.01)
		expect(b.x).toBeLessThan((await readShape(page, 'A')).x + 416)
	})

	test('Other shapes may overlap a Base', async ({ page }) => {
		await seed(page, ONE)
		for (const kind of ['crewBar', 'turf']) {
			await createShape(page, kind, { x: 308, y: kind === 'turf' ? 200 : 300 })
			const s = await created(page, kind)
			const at = await lastPressInDocument(page)
			expect(Math.abs(s.x + s.w / 2 - at.x)).toBeLessThan(0.01)
			expect(Math.abs(s.y + s.h / 2 - at.y)).toBeLessThan(0.01)
		}
	})

	test('Dragging still stops at contact', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'base', { x: 300, y: 300 })
		await createShape(page, 'base', { x: 1000, y: 300 })
		const [first, second] = await readShapes(page)
		if (!first || !second) throw new Error('two Bases expected')
		await drag(
			page,
			{ x: first.x, y: first.y + first.h / 2 },
			{ x: first.x + 600, y: first.y + first.h / 2 },
		)
		const [moved, fixed] = [await readShape(page, first.id), await readShape(page, second.id)]
		const g = fixed.x - (moved.x + moved.w)
		expect(g).toBeGreaterThanOrEqual(-1e-6)
		expect(g).toBeLessThan(1e-3)
	})
})

void toScreen
