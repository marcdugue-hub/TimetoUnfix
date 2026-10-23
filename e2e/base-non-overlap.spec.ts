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
	openFile,
	outlineDistance,
	press,
	pressEscape,
	readDocument,
	readShape,
	readShapes,
	release,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	undo,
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

/**
 * Base A with the Platform Crew M and the Market Forum F, Base B to its right (its outline is at
 * x = 500 at mid height) and Base C above it, a Turf T between A and B.
 */
const MEMBERS: import('../src/core-pkg/board').Document = {
	shapes: [
		base('A', 100, 100),
		base('B', 500, 100),
		base('C', 100, -250),
		{ id: 'M', kind: 'crewPlatform', parent: 'A', x: 130, y: 180, w: 100, h: 40 },
		{ id: 'F', kind: 'forumMarket', parent: 'A', x: 240, y: 150, w: 40, h: 100 },
		{ id: 'T', kind: 'turf', x: 350, y: 50, w: 100, h: 100 },
	],
}

const M_RIGHT = { x: 230, y: 200 }
const memberSwitch = (page: import('@playwright/test').Page) =>
	page.getByTestId('member-resize-switch')

/** Selects M, then drags its right handle from its right edge by `dx`. */
async function growMember(
	page: import('@playwright/test').Page,
	dx: number,
	opts: { release?: boolean } = {},
): Promise<void> {
	await click(page, { x: 180, y: 200 })
	await drag(page, M_RIGHT, { x: M_RIGHT.x + dx, y: M_RIGHT.y }, opts)
}

test.describe('Resizing a member respects the footprint', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, MEMBERS)
	})

	test('A Crew stops growing at contact with another Base', async ({ page }) => {
		await growMember(page, 400)
		const m = await readShape(page, 'M')
		expect(m.x + m.w).toBeGreaterThanOrEqual(499.99)
		expect(m.x + m.w).toBeLessThan(500.2)
		expect(m.x).toBe(130)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})

	test('A Crew follows the pointer again after retreating', async ({ page }) => {
		await click(page, { x: 180, y: 200 })
		await press(page, M_RIGHT)
		await moveTo(page, { x: 700, y: 200 })
		expect((await readShape(page, 'M')).w).toBeLessThan(371)
		await moveTo(page, { x: 280, y: 200 })
		await release(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, w: 150 })
	})

	test('A resize that overlaps nothing is free', async ({ page }) => {
		await growMember(page, 100)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, y: 180, w: 200, h: 40 })
	})

	test('A Forum stops at contact too', async ({ page }) => {
		// Base C lies above Base A: pan the camera down so that the drag stays on the screen.
		await setCamera(page, { x: 0, y: -330, zoom: 1 })
		await click(page, { x: 260, y: 200 })
		expect(await selectedIds(page)).toEqual(['F'])
		await drag(page, { x: 260, y: 150 }, { x: 260, y: -300 })
		const f = await readShape(page, 'F')
		// The lowest point of Base C over the width of F (x 240 to 280) is at x = 240.
		const contact = -150 + 100 * Math.sqrt(1 - 0.16)
		expect(f.y).toBeLessThanOrEqual(contact + 0.2)
		expect(f.y).toBeGreaterThan(contact - 0.2)
		expect(f.y + f.h).toBe(250)
	})

	test('A Turf may be resized over a Base', async ({ page }) => {
		await click(page, { x: 400, y: 100 })
		expect(await selectedIds(page)).toEqual(['T'])
		await drag(page, { x: 450, y: 100 }, { x: 750, y: 100 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 350, w: 400 })
		expect(await readShape(page, 'B')).toMatchObject({ x: 500, y: 100 })
	})

	test('Escape cancels a stopped resize', async ({ page }) => {
		await growMember(page, 400, { release: false })
		expect((await readShape(page, 'M')).w).toBeGreaterThan(100)
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, y: 180, w: 100, h: 40 })
	})
})

test.describe('The member resize rule is a document setting of its own', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, MEMBERS)
	})

	test('The member resize rule is on by default', async ({ page }) => {
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		expect((await readDocument(page)).settings?.memberNonOverlap).not.toBe(false)
		await growMember(page, 400)
		const m = await readShape(page, 'M')
		expect(m.x + m.w).toBeLessThan(500.2)
	})

	test('Turning it off lets a member overlap another Base', async ({ page }) => {
		await memberSwitch(page).click()
		await growMember(page, 400)
		expect(await readShape(page, 'M')).toMatchObject({ x: 130, w: 500 })
	})

	test('The two settings do not affect each other', async ({ page }) => {
		await memberSwitch(page).click()
		await expect(page.getByTestId('non-overlap-switch')).toHaveAttribute('aria-checked', 'true')
		await drag(page, { x: 100, y: 200 }, { x: 600, y: 200 })
		expect((await readShape(page, 'A')).x).toBeCloseTo(300, 3)
	})

	test('The member resize rule works with the Base rule off', async ({ page }) => {
		await page.getByTestId('non-overlap-switch').click()
		await growMember(page, 400)
		const m = await readShape(page, 'M')
		expect(m.x + m.w).toBeLessThan(500.2)
	})

	test('The setting is not an undo step', async ({ page }) => {
		await growMember(page, 100)
		await memberSwitch(page).click()
		await undo(page)
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'false')
		expect(await readShape(page, 'M')).toMatchObject({ w: 100 })
	})

	test('The setting travels with the file', async ({ page }) => {
		await memberSwitch(page).click()
		const saved = await saveFile(page)
		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)
		await expect(memberSwitch(page)).toHaveAttribute('aria-checked', 'true')
		const opened = await openFile(page, saved.bytes)
		await expect(memberSwitch(opened)).toHaveAttribute('aria-checked', 'false')
		expect((await readDocument(opened)).settings?.memberNonOverlap).toBe(false)
	})
})

/**
 * Base A at (100, 100, 200, 200) and Base B at (500, 100): A's right edge touches B at x = 500.
 * A is selected on its outline, away from its handles, then resized by its right handle.
 */
const TWO = { shapes: [base('A', 100, 100), base('B', 500, 100)] }
const A_LEFT = { x: 100, y: 200 }
const A_RIGHT_HANDLE = { x: 300, y: 200 }
const scaleSwitch = (page: import('@playwright/test').Page) =>
	page.getByTestId('scale-members-switch')

/** Selects A and drags its right handle to a document point. */
async function growRight(
	page: import('@playwright/test').Page,
	to: { x: number; y: number },
	opts: { release?: boolean } = {},
): Promise<void> {
	await click(page, A_LEFT)
	expect(await selectedIds(page)).toEqual(['A'])
	await drag(page, A_RIGHT_HANDLE, to, opts)
}

test.describe('Resizing a Base respects the footprint', () => {
	test('A Base stops growing at contact with another Base', async ({ page }) => {
		await seed(page, TWO)
		await growRight(page, { x: 600, y: 200 })
		const a = await readShape(page, 'A')
		expect(a.x).toBe(100)
		expect(a.x + a.w).toBeCloseTo(500, 3)
		expect(await gap(page, 'A', 'B')).toBeGreaterThanOrEqual(-1e-6)
		await expect(page.getByRole('alert')).toHaveCount(0)
	})

	test('The footprint after scaling counts', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				base('B', 500, 100),
				// A bar that overhangs both sides of A: 20 past its right edge at the start.
				bar('M', 'A', 60, 190, 280, 20),
			],
		})
		// The bar covers A's left extreme: the top of the outline selects the Base.
		await click(page, { x: 200, y: 100 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, A_RIGHT_HANDLE, { x: 600, y: 200 })
		const a = await readShape(page, 'A')
		// The scaled bar reaches x = 500 when the Base is 333.33 wide, before the outlines meet.
		expect(a.w).toBeCloseTo(1000 / 3, 1)
		expect(a.x + a.w).toBeLessThan(460)
		expect(await gap(page, 'A', 'B')).toBeGreaterThan(0)
	})

	test('A Base resize contact is the same at every zoom level', async ({ page }) => {
		const world = { shapes: [base('A', 100, 100), base('B', 330, 100)] }
		const rights: number[] = []
		for (const zoom of [0.5, 4]) {
			await seed(page, world)
			await setCamera(page, { x: 90, y: 60, zoom })
			await click(page, A_LEFT)
			expect(await selectedIds(page)).toEqual(['A'])
			await drag(page, A_RIGHT_HANDLE, { x: 360, y: 200 })
			const a = await readShape(page, 'A')
			rights.push(a.x + a.w)
		}
		expect(rights[0]).toBeCloseTo(330, 1)
		expect(Math.abs((rights[0] ?? 0) - (rights[1] ?? 1))).toBeLessThan(0.01)
	})

	test('A stopped Base resize does not slide', async ({ page }) => {
		await seed(page, TWO)
		await click(page, A_LEFT)
		await press(page, { x: 300, y: 300 })
		await moveTo(page, { x: 900, y: 650 })
		const stopped = await readShape(page, 'A')
		await moveTo(page, { x: 1100, y: 700 })
		const after = await readShape(page, 'A')
		await release(page)
		expect(after.x).toBeCloseTo(stopped.x, 3)
		expect(after.y).toBeCloseTo(stopped.y, 3)
		expect(after.w).toBeCloseTo(stopped.w, 3)
		expect(after.h).toBeCloseTo(stopped.h, 3)
	})

	test('A Base follows the pointer again after retreating', async ({ page }) => {
		await seed(page, TWO)
		await click(page, A_LEFT)
		await press(page, A_RIGHT_HANDLE)
		await moveTo(page, { x: 900, y: 200 })
		expect((await readShape(page, 'A')).x + (await readShape(page, 'A')).w).toBeCloseTo(500, 3)
		await moveTo(page, { x: 350, y: 200 })
		await release(page)
		expect((await readShape(page, 'A')).w).toBeCloseTo(250, 6)
	})

	test('A Base resize that overlaps nothing is free', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		await growRight(page, { x: 400, y: 200 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 300, h: 200 })
	})

	test('A Base stops at contact with the member scaling off', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), base('B', 500, 100), bar('M', 'A', 60, 190, 280, 20)],
		})
		await scaleSwitch(page).click()
		await expect(scaleSwitch(page)).toHaveAttribute('aria-checked', 'false')
		await click(page, { x: 200, y: 100 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, A_RIGHT_HANDLE, { x: 600, y: 200 })
		// The bar keeps its size, so only the outlines stop the resize: A is 400 wide.
		expect((await readShape(page, 'A')).w).toBeCloseTo(400, 3)
		expect(await readShape(page, 'M')).toMatchObject({ x: 60, w: 280 })
	})

	test('With the rule off a Base is resized freely', async ({ page }) => {
		await seed(page, TWO)
		await page.getByTestId('non-overlap-switch').click()
		await growRight(page, { x: 600, y: 200 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, w: 500 })
		expect(await gap(page, 'A', 'B')).toBeLessThan(0)
	})

	test('An overlapping pair can be resized without constraint', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100), base('B', 250, 100)] })
		await growRight(page, { x: 600, y: 200 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, w: 500 })
	})

	test('Escape cancels a stopped Base resize', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), base('B', 500, 100), bar('M', 'A', 60, 190, 280, 20)],
		})
		await click(page, { x: 200, y: 100 })
		expect(await selectedIds(page)).toEqual(['A'])
		await press(page, A_RIGHT_HANDLE)
		await moveTo(page, { x: 900, y: 200 })
		expect((await readShape(page, 'A')).w).toBeGreaterThan(200)
		await pressEscape(page)
		await release(page)
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 200, h: 200 })
		expect(await readShape(page, 'M')).toMatchObject({ x: 60, y: 190, w: 280, h: 20 })
	})
})
