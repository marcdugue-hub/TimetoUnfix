import { expect, type Page, test } from '@playwright/test'
import { footprintsOverlap, translateFootprint } from '../src/spike/geometry'
import {
	BASE,
	CREW,
	centerOf,
	click,
	clipMaskOf,
	drag,
	dragShapeBy,
	FORUM,
	footprintsOnPage,
	isBehind,
	openEditor,
	POSTIT,
	readShape,
	readShapes,
	resizeByHandle,
	seedBase,
	seedShape,
	selectedIds,
	TURF,
} from './helpers'

const A = 'shape:baseA'
const B = 'shape:baseB'
const A_AT = { x: 100, y: 140 }
const B_AT = { x: 620, y: 140 }

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/**
 * A point of a Base outline on its upper-left diagonal: away from the selection handles
 * (corners and edge middles) and from members, so a drag there moves the Base itself.
 */
async function outlineGrab(page: Page, id: string) {
	const s = await readShape(page, id)
	return {
		x: s.bounds.x + s.bounds.w / 2 - (s.bounds.w / 2) * Math.SQRT1_2,
		y: s.bounds.y + s.bounds.h / 2 - (s.bounds.h / 2) * Math.SQRT1_2,
	}
}

async function moveBase(page: Page, id: string, delta: { x: number; y: number }) {
	// A selected member shows handles that could sit under the grab point.
	await page.keyboard.press('Escape')
	await dragShapeBy(page, id, delta, await outlineGrab(page, id))
}

async function pos(page: Page, id: string) {
	const s = await readShape(page, id)
	return { x: s.bounds.x, y: s.bounds.y }
}

test.describe('Membership by drop', () => {
	test('Drop onto a Base joins it', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 700, y: 480 }, { w: 120, h: 30 })

		await dragShapeBy(page, 'shape:crew', { x: -450, y: -230 })
		const before = await pos(page, 'shape:crew')
		await moveBase(page, A, { x: 0, y: 50 })

		const after = await pos(page, 'shape:crew')
		expect(after.x).toBeCloseTo(before.x, 0)
		expect(after.y).toBeCloseTo(before.y + 50, 0)
	})

	test('Drop outside a Base stays free', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 700, y: 480 }, { w: 120, h: 30 })

		await dragShapeBy(page, 'shape:crew', { x: 0, y: 40 })
		const before = await pos(page, 'shape:crew')
		await moveBase(page, A, { x: 0, y: 50 })

		const after = await pos(page, 'shape:crew')
		expect(after.x).toBeCloseTo(before.x, 0)
		expect(after.y).toBeCloseTo(before.y, 0)
	})

	test('Drag to another Base changes membership', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 60, y: 100 }, { w: 120, h: 30 }, A)

		const from = await centerOf(page, 'shape:crew')
		const into = await centerOf(page, B)
		await drag(page, from, into)

		const inB = await pos(page, 'shape:crew')
		await moveBase(page, B, { x: 0, y: 60 })
		const afterB = await pos(page, 'shape:crew')
		expect(afterB.y).toBeCloseTo(inB.y + 60, 0)

		await moveBase(page, A, { x: 0, y: 60 })
		const afterA = await pos(page, 'shape:crew')
		expect(afterA.y).toBeCloseTo(afterB.y, 0)
	})

	test('Drag out of a Base frees the member', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 60, y: 100 }, { w: 120, h: 30 }, A)

		await dragShapeBy(page, 'shape:crew', { x: 300, y: 330 })
		const before = await pos(page, 'shape:crew')
		await moveBase(page, A, { x: 0, y: 50 })

		const after = await pos(page, 'shape:crew')
		expect(after.y).toBeCloseTo(before.y, 0)
		expect((await readShape(page, 'shape:crew')).parentId).not.toBe(A)
	})
})

test.describe('Members follow Base resize', () => {
	test('Enlarging a Base repositions members', async ({ page }) => {
		await seedBase(page, A, A_AT, { w: 200, h: 160 })
		await seedShape(page, CREW, 'shape:crew', { x: 40, y: 60 }, { w: 80, h: 30 }, A)
		const before = await readShape(page, 'shape:crew')
		const baseBefore = await readShape(page, A)
		const rel = (m: typeof before, b: typeof baseBefore) => ({
			cx: (m.bounds.x + m.bounds.w / 2 - b.bounds.x) / b.bounds.w,
			cy: (m.bounds.y + m.bounds.h / 2 - b.bounds.y) / b.bounds.h,
		})

		await resizeByHandle(page, A, 'bottom_right', { x: 200, y: 160 })

		const baseAfter = await readShape(page, A)
		const after = await readShape(page, 'shape:crew')
		expect(baseAfter.bounds.w).toBeCloseTo(400, 0)
		expect(baseAfter.bounds.h).toBeCloseTo(320, 0)
		expect(after.bounds.w).toBeCloseTo(before.bounds.w, 0)
		expect(after.bounds.h).toBeCloseTo(before.bounds.h, 0)
		expect(rel(after, baseAfter).cx).toBeCloseTo(rel(before, baseBefore).cx, 2)
		expect(rel(after, baseAfter).cy).toBeCloseTo(rel(before, baseBefore).cy, 2)
	})
})

test.describe('Members are not clipped by their Base', () => {
	test('Overhanging member is fully visible', async ({ page }) => {
		await seedBase(page, A, A_AT, { w: 200, h: 200 })
		await seedShape(page, CREW, 'shape:crew', { x: 800, y: 480 }, { w: 400, h: 30 })

		await drag(page, await centerOf(page, 'shape:crew'), await centerOf(page, A))

		const crew = await readShape(page, 'shape:crew')
		expect(crew.parentId).toBe(A)
		expect(crew.bounds.x).toBeLessThan(A_AT.x)
		expect(crew.bounds.x + crew.bounds.w).toBeGreaterThan(A_AT.x + 200)
		expect(await clipMaskOf(page, 'shape:crew')).toBeNull()
	})

	test('Overhanging part is selectable', async ({ page }) => {
		await seedBase(page, A, A_AT, { w: 200, h: 200 })
		await seedShape(page, CREW, 'shape:crew', { x: -100, y: 85 }, { w: 400, h: 30 }, A)

		const crew = await readShape(page, 'shape:crew')
		const farEnd = { x: crew.bounds.x + crew.bounds.w - 12, y: crew.bounds.y + crew.bounds.h / 2 }
		expect(farEnd.x).toBeGreaterThan(A_AT.x + 200)
		await click(page, farEnd)

		expect(await selectedIds(page)).toEqual(['shape:crew'])
	})
})

test.describe('Default layering by shape type', () => {
	test('Later Forum goes behind an earlier Crew', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 700, y: 480 }, { w: 140, h: 40 })
		await seedShape(page, FORUM, 'shape:forum', { x: 700, y: 380 }, { w: 120, h: 80 })

		const target = await centerOf(page, A)
		await drag(page, await centerOf(page, 'shape:crew'), target)
		await drag(page, await centerOf(page, 'shape:forum'), { x: target.x, y: target.y - 10 })

		expect((await readShape(page, 'shape:crew')).parentId).toBe(A)
		expect((await readShape(page, 'shape:forum')).parentId).toBe(A)
		expect(await isBehind(page, 'shape:forum', 'shape:crew')).toBe(true)
	})

	test('Turf goes behind a Crew and in front of a Forum', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 700, y: 520 }, { w: 140, h: 40 })
		await seedShape(page, FORUM, 'shape:forum', { x: 700, y: 400 }, { w: 120, h: 80 })
		await seedShape(page, TURF, 'shape:turf', { x: 860, y: 400 }, { w: 160, h: 80 })

		const target = await centerOf(page, A)
		await drag(page, await centerOf(page, 'shape:crew'), target)
		await drag(page, await centerOf(page, 'shape:forum'), { x: target.x, y: target.y - 8 })
		await drag(page, await centerOf(page, 'shape:turf'), { x: target.x + 10, y: target.y - 12 })

		expect(await isBehind(page, 'shape:forum', 'shape:turf')).toBe(true)
		expect(await isBehind(page, 'shape:turf', 'shape:crew')).toBe(true)
	})

	test('Re-parented shape is layered by type in its new Base', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 50, y: 100 }, { w: 140, h: 40 }, A)
		await seedShape(page, FORUM, 'shape:forum', { x: 50, y: 60 }, { w: 120, h: 100 }, B)
		// A post-it ranks above a Crew: without rank-based placement the engine would drop
		// the re-parented Crew on top of it.
		await seedShape(page, POSTIT, 'shape:note', { x: 120, y: 90 }, { w: 90, h: 90 }, B)

		await drag(page, await centerOf(page, 'shape:crew'), await centerOf(page, 'shape:forum'))

		expect((await readShape(page, 'shape:crew')).parentId).toBe(B)
		expect(await isBehind(page, 'shape:forum', 'shape:crew')).toBe(true)
		expect(await isBehind(page, 'shape:crew', 'shape:note')).toBe(true)
	})
})

test.describe('Manual layer override', () => {
	async function crewOverForum(page: Page) {
		await seedBase(page, A, A_AT)
		await seedShape(page, FORUM, 'shape:forum', { x: 60, y: 60 }, { w: 120, h: 120 }, A)
		await seedShape(page, CREW, 'shape:crew', { x: 40, y: 100 }, { w: 160, h: 40 }, A)
	}

	test('Send a Crew behind a Forum', async ({ page }) => {
		await crewOverForum(page)
		expect(await isBehind(page, 'shape:forum', 'shape:crew')).toBe(true)

		const crew = await readShape(page, 'shape:crew')
		await click(page, { x: crew.bounds.x + 10, y: crew.bounds.y + crew.bounds.h / 2 })
		expect(await selectedIds(page)).toEqual(['shape:crew'])
		await page.keyboard.press('[')

		expect(await isBehind(page, 'shape:crew', 'shape:forum')).toBe(true)
	})

	test('Override survives moving the Base', async ({ page }) => {
		await crewOverForum(page)
		const crew = await readShape(page, 'shape:crew')
		await click(page, { x: crew.bounds.x + 10, y: crew.bounds.y + crew.bounds.h / 2 })
		await page.keyboard.press('[')
		expect(await isBehind(page, 'shape:crew', 'shape:forum')).toBe(true)

		await moveBase(page, A, { x: 40, y: 40 })

		expect(await isBehind(page, 'shape:crew', 'shape:forum')).toBe(true)
	})
})

test.describe('Bases do not overlap by default', () => {
	async function touching(page: Page, a: string, b: string): Promise<boolean> {
		const fps = await footprintsOnPage(page)
		const fa = fps.get(a)
		const fb = fps.get(b)
		if (!fa || !fb) throw new Error('missing footprint')
		const overlapping = footprintsOverlap(fa, fb)
		// Two pixels further toward each other would overlap: the footprints are in contact.
		const closer =
			footprintsOverlap(translateFootprint(fa, 2, 0), fb) ||
			footprintsOverlap(translateFootprint(fa, -2, 0), fb)
		return !overlapping && closer
	}

	test('Move stops at contact', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)

		await moveBase(page, A, { x: 600, y: 0 })

		const fps = await footprintsOnPage(page)
		expect(footprintsOverlap(fps.get(A) ?? [], fps.get(B) ?? [])).toBe(false)
		expect(await touching(page, A, B)).toBe(true)
	})

	test('Footprint includes overhanging members', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 80, y: 105 }, { w: 220, h: 30 }, A)

		await moveBase(page, A, { x: 600, y: 0 })

		const baseA = await readShape(page, A)
		const baseB = await readShape(page, B)
		const crew = await readShape(page, 'shape:crew')
		expect(await touching(page, A, B)).toBe(true)
		expect(crew.bounds.x + crew.bounds.w).toBeLessThanOrEqual(baseB.bounds.x + 0.5)
		// The outline of A itself has not reached B yet.
		expect(baseA.bounds.x + baseA.bounds.w).toBeLessThan(baseB.bounds.x - 5)
	})

	test('Selection stops as one rigid body', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:free', { x: 100, y: 60 }, { w: 120, h: 30 })

		const grab = await outlineGrab(page, A)
		await click(page, grab)
		await page.keyboard.down('Shift')
		await click(page, await centerOf(page, 'shape:free'))
		await page.keyboard.up('Shift')
		expect((await selectedIds(page)).sort()).toEqual([A, 'shape:free'].sort())

		const offsetBefore = {
			x: (await pos(page, 'shape:free')).x - (await pos(page, A)).x,
			y: (await pos(page, 'shape:free')).y - (await pos(page, A)).y,
		}
		await drag(page, grab, { x: grab.x + 600, y: grab.y })

		const offsetAfter = {
			x: (await pos(page, 'shape:free')).x - (await pos(page, A)).x,
			y: (await pos(page, 'shape:free')).y - (await pos(page, A)).y,
		}
		expect(offsetAfter.x).toBeCloseTo(offsetBefore.x, 1)
		expect(offsetAfter.y).toBeCloseTo(offsetBefore.y, 1)
		expect(await touching(page, A, B)).toBe(true)
		expect((await pos(page, A)).x).toBeGreaterThan(A_AT.x + 50)
	})

	test('Resize stops at contact', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)

		await resizeByHandle(page, A, 'right', { x: 600, y: 0 })

		const fps = await footprintsOnPage(page)
		expect(footprintsOverlap(fps.get(A) ?? [], fps.get(B) ?? [])).toBe(false)
		const a = await readShape(page, A)
		expect(a.bounds.w).toBeGreaterThan(240 + 50)
		const gap = (await readShape(page, B)).bounds.x - (a.bounds.x + a.bounds.w)
		expect(gap).toBeLessThan(2)
	})

	test('Growing a member stops at contact', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		await seedShape(page, CREW, 'shape:crew', { x: 60, y: 105 }, { w: 120, h: 30 }, A)

		await resizeByHandle(page, 'shape:crew', 'right', { x: 600, y: 0 })

		const fps = await footprintsOnPage(page)
		expect(footprintsOverlap(fps.get(A) ?? [], fps.get(B) ?? [])).toBe(false)
		const crew = await readShape(page, 'shape:crew')
		const baseB = await readShape(page, B)
		expect(crew.bounds.w).toBeGreaterThan(120 + 50)
		expect(baseB.bounds.x - (crew.bounds.x + crew.bounds.w)).toBeLessThan(2)
	})

	test('Paste never produces overlapping Bases', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		const aBefore = await pos(page, A)
		const bBefore = await pos(page, B)

		await click(page, await outlineGrab(page, A))
		expect(await selectedIds(page)).toEqual([A])
		const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
		await page.keyboard.press(`${mod}+c`)
		const target = await centerOf(page, B)
		const screen = await page.evaluate((p) => window.__e2e?.editor.pageToScreen(p) ?? null, target)
		if (!screen) throw new Error('editor not ready')
		await page.mouse.move(screen.x, screen.y)
		await page.keyboard.press(`${mod}+v`)

		await expect
			.poll(async () => (await readShapes(page)).filter((s) => s.type === BASE).length)
			.toBe(3)
		const fps = [...(await footprintsOnPage(page)).values()]
		for (let i = 0; i < fps.length; i++) {
			for (let j = i + 1; j < fps.length; j++) {
				expect(footprintsOverlap(fps[i] ?? [], fps[j] ?? [])).toBe(false)
			}
		}
		const aAfter = await pos(page, A)
		const bAfter = await pos(page, B)
		expect(aAfter).toEqual(aBefore)
		expect(bAfter).toEqual(bBefore)
	})

	test('Free area stays unconstrained', async ({ page }) => {
		await seedBase(page, A, A_AT)
		await seedBase(page, B, B_AT)
		const before = await pos(page, A)

		await moveBase(page, A, { x: 90, y: 70 })

		const after = await pos(page, A)
		expect(after.x).toBeCloseTo(before.x + 90, 0)
		expect(after.y).toBeCloseTo(before.y + 70, 0)
	})
})
