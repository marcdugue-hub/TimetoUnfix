import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	brokenWords,
	buildTtufx,
	click,
	drag,
	editingId,
	editorText,
	fitFor,
	fontSizeOf,
	isMac,
	make,
	makeBase,
	makeTurf,
	markerOf,
	openEditor,
	openFile,
	part,
	pixelAt,
	readHistory,
	readShape,
	readShapes,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	textBox,
	textColorOf,
	toScreen,
	turf,
	undo,
	words,
} from './helpers'

const HERE = { x: 640, y: 360 }

/** A Base with room for the Crews and Forums that the scenarios put in it. */
const A = base('A', 432, 160, 416, 400)

const KINDS = [
	'base',
	'baseStronglyAligned',
	'baseLooselyAligned',
	'baseFullySegregated',
	'forumBusinessModel',
	'forumChannel',
	'forumCustomerJourney',
	'forumFunctional',
	'forumMarket',
	'forumOrganizational',
	'forumProduct',
	'forumRegional',
	'forumSeasonal',
	'forumTechnological',
	'turfTeamOfTeams',
	'turfHouse',
	'turfProductArea',
	'turfBusinessUnit',
	'crewBar',
	'crewGovernance',
	'crewPlatform',
	'crewFacilitation',
	'crewExperience',
	'crewPartnership',
	'crewCapability',
]

/**
 * Creates a kind with a pictogram the way the user does: a Base type with the Base tile and its
 * toolbar, a Turf type with the Turf tile and its toolbar, a kind with a tile with that tile.
 */
async function makeKind(page: Page, kind: string): Promise<string> {
	if (kind.startsWith('base')) return makeBase(page, kind, HERE)
	if (kind.startsWith('turf')) return makeTurf(page, kind, HERE)
	return make(page, kind, HERE)
}

/** The box of the pictogram of a shape, in document units, from the shape's own origin. */
async function iconBox(page: Page, id: string) {
	const icon = part(page, id, 'icon')
	const [x, y, w, h] = await Promise.all(
		['x', 'y', 'width', 'height'].map(async (a) => Number(await icon.getAttribute(a))),
	)
	return { x: x ?? 0, y: y ?? 0, w: w ?? 0, h: h ?? 0 }
}

/** The disc behind the pictogram of a shape: its centre and radius, from the shape's own origin. */
async function discBox(page: Page, id: string) {
	const disc = part(page, id, 'icon-disc')
	const [cx, cy, r] = await Promise.all(
		['cx', 'cy', 'r'].map(async (a) => Number(await disc.getAttribute(a))),
	)
	return { cx: cx ?? 0, cy: cy ?? 0, r: r ?? 0 }
}

const discFill = (page: Page, id: string) => part(page, id, 'icon-disc').getAttribute('fill')

const color = (locator: ReturnType<typeof part>) =>
	locator.evaluate((n) => getComputedStyle(n).color)

/** Opens the only selected shape, types a label and leaves the edit mode with Escape. */
async function typeLabel(page: Page, id: string, text: string): Promise<void> {
	await page.keyboard.press('Enter')
	expect(await editingId(page)).toBe(id)
	await page.keyboard.type(text)
	await page.keyboard.press('Escape')
	expect(await editingId(page)).toBeNull()
}

const accel = async (page: Page) => ((await isMac(page)) ? 'Meta' : 'Control')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('Every unFIX shape shows its pictogram', () => {
	test('A Governance Crew shows its pictogram', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await expect(part(page, id, 'icon')).toHaveCount(1)
		expect(await color(part(page, id, 'icon'))).toBe('rgb(0, 0, 0)')
	})

	test('Every kind shows one pictogram', async ({ page }) => {
		const crews: string[] = []
		for (const kind of KINDS) {
			const id = await makeKind(page, kind)
			await expect(part(page, id, 'icon'), kind).toHaveCount(1)
			if (kind.startsWith('crew')) {
				crews.push((await part(page, id, 'icon').getAttribute('data-icon')) ?? '')
			}
		}
		expect(crews).toHaveLength(7)
		expect(new Set(crews).size).toBe(7)
	})

	test('A House Turf shows its house', async ({ page }) => {
		const id = await makeTurf(page, 'turfHouse', HERE)
		const icon = part(page, id, 'icon')
		await expect(icon).toHaveCount(1)
		await expect(icon).toHaveAttribute('data-icon', 'turf-house')
		// At the bottom center of the band.
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w / 2).toBeCloseTo(s.w / 2, 3)
		expect(i.y + i.h).toBeGreaterThan(s.h / 2)
	})

	test('The four Turf types have four pictograms', async ({ page }) => {
		const keys: string[] = []
		for (const kind of ['turfTeamOfTeams', 'turfHouse', 'turfProductArea', 'turfBusinessUnit']) {
			const id = await makeTurf(page, kind, HERE)
			await expect(part(page, id, 'icon'), kind).toHaveCount(1)
			const drawn = (await part(page, id, 'icon').getAttribute('data-icon')) ?? ''
			expect(['base', 'turf'], kind).not.toContain(drawn)
			keys.push(drawn)
		}
		expect(new Set(keys).size).toBe(4)
	})

	test('The old Turf keeps its fence', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 400, 250, 393, 112)] })
		await expect(part(page, 'T', 'icon')).toHaveAttribute('data-icon', 'turf')
	})

	test('A post-it shows no pictogram', async ({ page }) => {
		const id = await make(page, 'postIt', HERE)
		await expect(part(page, id, 'icon')).toHaveCount(0)
	})

	test('A Forum pictogram is tinted', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		const tint = await color(part(page, id, 'icon'))
		expect(tint).not.toBe('rgb(0, 0, 0)')
		expect(tint).not.toBe('rgb(255, 255, 255)')
	})

	test('An avatar shows no pictogram', async ({ page }) => {
		for (const kind of ['avatar', 'avatarLead']) {
			const id = await make(page, kind, HERE)
			await expect(part(page, id, 'icon'), kind).toHaveCount(0)
			await expect(part(page, id, 'disc'), kind).toHaveCount(1)
			await expect(part(page, id, 'face'), kind).toHaveCount(1)
		}
		// The Lead wears the double ring, a Member no ring.
		const lead = await make(page, 'avatarLead', { x: 900, y: 500 })
		await expect(part(page, lead, 'ring')).toHaveCount(2)
		const member = await make(page, 'avatar', { x: 1000, y: 500 })
		await expect(part(page, member, 'ring')).toHaveCount(0)
	})

	test('A press on the pictogram selects the shape', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewPlatform', HERE)
		await click(page, { x: 10, y: 10 })
		expect(await selectedIds(page)).toEqual([])
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		await click(page, { x: s.x + i.x + i.w / 2, y: s.y + i.y + i.h / 2 })
		expect(await selectedIds(page)).toEqual([id])
	})
})

test.describe('The pictogram has a fixed size and an anchor', () => {
	test('The pictogram of a bar is at its right end', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w).toBeLessThanOrEqual(s.w)
		expect(i.x + i.w).toBeGreaterThan(s.w - 24)
		expect(i.y + i.h / 2).toBeCloseTo(s.h / 2, 3)
	})

	test('The pictogram of a vertical bar is at the bottom', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w / 2).toBeCloseTo(s.w / 2, 3)
		expect(i.y + i.h).toBeLessThanOrEqual(s.h)
		expect(i.y + i.h).toBeGreaterThan(s.h - 24)
	})

	test('The pictogram of a Base straddles the outline', async ({ page }) => {
		const id = await makeBase(page, 'base', HERE)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		expect(i.x + i.w / 2).toBeCloseTo(s.w / 2, 3)
		expect(i.y).toBeLessThan(s.h)
		expect(i.y + i.h).toBeGreaterThan(s.h)
	})

	test('The outline does not cross the house', async ({ page }) => {
		const id = await makeBase(page, 'base', HERE)
		const backing = part(page, id, 'icon-backing')
		await expect(backing).toHaveCount(1)
		// The backing is the colour of the disc now, so that only the disc shows around the house.
		await expect(backing).toHaveCSS('color', 'rgb(255, 255, 255)')
		// Same box as the house, and drawn before it.
		for (const a of ['x', 'y', 'width', 'height']) {
			expect(await backing.getAttribute(a)).toBe(await part(page, id, 'icon').getAttribute(a))
		}
		const order = await page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="icon-backing"], [data-part="icon"]')
			.evaluateAll((n) => n.map((e) => e.getAttribute('data-part')))
		expect(order).toEqual(['icon-backing', 'icon'])
		// The other kinds have none: their pictogram does not sit on an outline.
		const crew = await make(page, 'crewBar', HERE)
		await expect(part(page, crew, 'icon-backing')).toHaveCount(0)
	})

	test('The pictogram keeps its size when the shape is resized', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewGovernance', HERE)
		const before = await iconBox(page, id)
		const s = await readShape(page, id)
		// The camera keeps the drag inside the board area, out of the band of its edge, where the
		// board would scroll by itself (spec `board-interaction`).
		await setCamera(page, { x: Math.round(s.x + s.w - 300), y: 0, zoom: 1 })
		await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + 2 * s.w, y: s.y + s.h / 2 })
		const after = await readShape(page, id)
		expect(after.w).toBeCloseTo(2 * s.w, 3)
		const icon = await iconBox(page, id)
		expect([icon.w, icon.h]).toEqual([before.w, before.h])
		expect(icon.x + icon.w).toBeCloseTo(after.w - (s.w - before.x - before.w), 3)
	})

	test('The anchor follows the kind, not the proportions', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewBar', HERE)
		const s = await readShape(page, id)
		await drag(page, { x: s.x + s.w, y: s.y + s.h }, { x: s.x + 60, y: s.y + 300 })
		const after = await readShape(page, id)
		expect(after.h).toBeGreaterThan(after.w)
		const i = await iconBox(page, id)
		expect(i.x + i.w).toBeCloseTo(after.w - 8, 3)
		expect(i.y + i.h / 2).toBeCloseTo(after.h / 2, 3)
	})

	test('A marker draws its house inside the ring', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'M', kind: 'base', x: 100, y: 100, w: 64, h: 64 }] })
		expect(await markerOf(page, 'M')).toBe(true)
		const i = await iconBox(page, 'M')
		// Centred in the box and entirely inside the outline, on the disc of the shape.
		expect(i.x).toBeGreaterThan(0)
		expect(i.y).toBeGreaterThan(0)
		expect(i.x + i.w).toBeLessThan(64)
		expect(i.y + i.h).toBeLessThan(64)
		expect(i.x + i.w / 2).toBeCloseTo(32, 6)
		expect(i.y + i.h / 2).toBeCloseTo(32, 6)
		expect(i.w).toBeCloseTo(32, 6)
		await expect(part(page, 'M', 'icon-disc')).toHaveCount(1)
		// No backing: the house does not sit on the outline of a full Base.
		await expect(part(page, 'M', 'icon-backing')).toHaveCount(0)
	})
})

test.describe('The label of a Base, a Turf, a Crew and a Forum is editable', () => {
	test('A created Crew has an empty label and is not open', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		expect(await selectedIds(page)).toEqual([id])
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
	})

	test('A double click opens the label of a Crew', async ({ page }) => {
		await seed(page, {
			shapes: [A, { id: 'C', kind: 'crewGovernance', parent: 'A', x: 480, y: 340, w: 320, h: 44 }],
		})
		const at = await toScreen(page, { x: 560, y: 362 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('C')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
	})

	test('Enter opens the label of the selected Turf', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 400, 200, 300, 112)] })
		await click(page, { x: 500, y: 250 })
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('T')
	})

	test('The label is kept', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, 'Management Team')
		expect((await readShape(page, id)).text).toBe('Management Team')
		await expect(page.getByTestId(`text-${id}`)).toHaveText('Management Team')
	})

	test('Editing a label is one undo step', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		await typeLabel(page, id, 'Guild')
		expect((await readShape(page, id)).text).toContain('Guild')
		const steps = (await readHistory(page)).undo
		await undo(page)
		expect((await readHistory(page)).undo).toBe(steps - 1)
		expect((await readShape(page, id)).text).toBeUndefined()
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('A double click on the outline of a Base opens its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		// A point of the outline at 45 degrees: the second click lands on a Base that is already
		// selected, whose eight handles sit at the corners and the middle of the edges.
		const at = await toScreen(page, { x: 787.1, y: 218.6 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('A')
	})

	test('A double click inside a Base opens its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		// Inside the ellipse, at a point covered by no member.
		const at = await toScreen(page, { x: 640, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('A')
		expect(await selectedIds(page)).toEqual(['A'])
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
	})

	test('Enter still opens the label of a selected Base', async ({ page }) => {
		await seed(page, { shapes: [A] })
		await click(page, { x: 640, y: 400 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe('A')
	})

	test('The label of a Forum has a format', async ({ page }) => {
		const id = await make(page, 'forumFunctional', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Chapter')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-bold').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toContain('**Chapter**')
	})
})

test.describe('The label is anchored at the top and avoids the pictogram', () => {
	test('The label of a bar does not run under the pictogram', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		await typeLabel(page, id, words(40))
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		const left = (await toScreen(page, { x: s.x + i.x, y: s.y })).x
		const text = await textBox(page, id)
		expect(text).not.toBeNull()
		expect((text?.x ?? 0) + (text?.w ?? 0)).toBeLessThanOrEqual(left + 0.5)
	})

	test('The label of a bar ends before the disc', async ({ page }) => {
		const id = await make(page, 'crewBar', HERE)
		await typeLabel(page, id, words(40))
		const s = await readShape(page, id)
		const disc = await discBox(page, id)
		const left = (await toScreen(page, { x: s.x + disc.cx - disc.r, y: s.y })).x
		const text = await textBox(page, id)
		expect(text).not.toBeNull()
		expect((text?.x ?? 0) + (text?.w ?? 0)).toBeLessThanOrEqual(left + 0.5)
	})

	test('The label of a vertical bar stays above the disc', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		await typeLabel(page, id, words(30))
		const s = await readShape(page, id)
		const disc = await discBox(page, id)
		const top = (await toScreen(page, { x: s.x, y: s.y + disc.cy - disc.r })).y
		const text = await textBox(page, id)
		expect(text).not.toBeNull()
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(top + 0.5)
	})

	test('The label of a Turf stays above the disc', async ({ page }) => {
		const id = await makeTurf(page, 'turfTeamOfTeams', HERE)
		await typeLabel(page, id, words(40))
		const s = await readShape(page, id)
		const disc = await discBox(page, id)
		const top = (await toScreen(page, { x: s.x, y: s.y + disc.cy - disc.r })).y
		const text = await textBox(page, id)
		expect(text).not.toBeNull()
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(top + 0.5)
	})

	test('The label of a bar starts at the left', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, 'Checkout')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) - box.x).toBeLessThan(12)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeLessThan(box.x + box.w / 2)
		expect((await readShape(page, id)).text).toBe('Checkout')
	})

	test('The label of a vertical bar is centered at the top', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		await typeLabel(page, id, 'Design')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + box.w / 2, 0)
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		const iconTop = (await toScreen(page, { x: s.x, y: s.y + i.y })).y
		expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(iconTop)
		expect(s.text?.startsWith('::center::')).toBe(true)
	})

	test('The label of a Base is centered at the top', async ({ page }) => {
		const id = await makeBase(page, 'base', HERE)
		await typeLabel(page, id, 'Payments')
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + box.w / 2, 0)
		expect(text?.y ?? 0).toBeLessThan(box.y + box.h / 3)
		expect(text?.y ?? 0).toBeGreaterThan(box.y)
	})

	test('Two Crews have white labels', async ({ page }) => {
		const colors: string[] = []
		for (const kind of ['crewFacilitation', 'crewCapability', 'crewPlatform']) {
			const id = await make(page, kind, HERE)
			await typeLabel(page, id, 'A')
			colors.push(await page.getByTestId(`text-${id}`).evaluate((n) => getComputedStyle(n).color))
		}
		expect(colors).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)'])
	})

	test('The toolbar alignment replaces the default', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-center').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text?.startsWith('::center::')).toBe(true)
		const box = await screenBox(page, id)
		const text = await textBox(page, id)
		// Centered in the area, which stops before the pictogram.
		const area = box.w - 44
		expect((text?.x ?? 0) + (text?.w ?? 0) / 2).toBeCloseTo(box.x + area / 2, -1)
	})

	test('A return to left is kept in a centered kind', async ({ page }) => {
		const id = await make(page, 'crewExperience', HERE)
		await typeLabel(page, id, 'Design')
		await page.keyboard.press('Enter')
		await page.keyboard.press(`${await accel(page)}+a`)
		await page.getByTestId('toolbar-left').click()
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toBe('Design')
		await page.keyboard.press('Enter')
		const align = await page
			.getByTestId('text-editor-input')
			.locator('p')
			.first()
			.evaluate((n) => getComputedStyle(n).textAlign)
		expect(align).toBe('left')
		expect(await editorText(page)).toBe('Design')
	})

	test('A second paragraph takes the default alignment', async ({ page }) => {
		const id = await make(page, 'forumMarket', HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('One')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Two')
		await page.keyboard.press('Escape')
		expect((await readShape(page, id)).text).toBe('::center:: One\n::center:: Two')
	})
})

test.describe('The label fits its area and never changes the shape', () => {
	test('A short label uses the maximum size', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		await typeLabel(page, id, 'Ops')
		const size = await fontSizeOf(page, id)
		expect(size).toBe(14)
		expect(size).toBeLessThan((await fitFor(page, '', 200, 200, 'postIt')) ?? 0)
	})

	test('A long label gets smaller', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'S', kind: 'crewGovernance', x: 200, y: 100, w: 452, h: 44, text: 'Ops' },
				{ id: 'L', kind: 'crewGovernance', x: 200, y: 300, w: 452, h: 44, text: words(30) },
			],
		})
		const short = await fontSizeOf(page, 'S')
		const long = await fontSizeOf(page, 'L')
		expect(long).toBeLessThan(short ?? 0)
		expect(long).toBeGreaterThanOrEqual(8)
	})

	test('A very long label does not grow the shape', async ({ page }) => {
		// About 2,000 keys typed one by one, each refitting the label: 17 s alone, beyond the default
		// 30 s when the runner's workers share its processors (change ci-online, design D8).
		test.slow()
		const id = await make(page, 'crewBar', HERE)
		await typeLabel(page, id, words(300))
		expect(await readShape(page, id)).toMatchObject({ w: 452, h: 44 })
		const box = await part(page, id, 'body').boundingBox()
		const area = await page.getByTestId(`text-${id}`).boundingBox()
		expect(area && box && area.y + area.height <= box.y + box.height + 1).toBe(true)
		expect(area && box && area.x + area.width <= box.x + box.width + 1).toBe(true)
	})

	test('Resizing a shape refits its label', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewGovernance', HERE)
		await typeLabel(page, id, words(12))
		const before = await fontSizeOf(page, id)
		const s = await readShape(page, id)
		await click(page, { x: s.x + 20, y: s.y + 20 })
		await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + 2 * s.w, y: s.y + s.h / 2 })
		expect(await fontSizeOf(page, id)).toBeGreaterThanOrEqual(before ?? 0)
	})

	test('A narrow vertical bar keeps its word whole at a whole size', async ({ page }) => {
		const id = await make(page, 'crewFacilitation', HERE)
		await typeLabel(page, id, 'Facilitation')
		const size = await fontSizeOf(page, id)
		expect(Number.isInteger(size)).toBe(true)
		expect(size).toBeGreaterThanOrEqual(8)
		expect(await brokenWords(page, `[data-testid="text-${id}"]`)).toEqual([])
		expect((await readShape(page, id)).w).toBe(56)
	})
})

test.describe('Every kind with a pictogram draws a disc behind it', () => {
	/** The disc is `padding` document units larger than the pictogram on every side, and centered on it. */
	async function expectDiscAround(page: Page, id: string, padding = 4): Promise<void> {
		const icon = await iconBox(page, id)
		const disc = await discBox(page, id)
		expect(disc.r).toBeCloseTo(icon.w / 2 + padding, 3)
		expect(disc.cx).toBeCloseTo(icon.x + icon.w / 2, 3)
		expect(disc.cy).toBeCloseTo(icon.y + icon.h / 2, 3)
	}

	test('A Base has a disc behind its house', async ({ page }) => {
		const id = await makeBase(page, 'base', HERE)
		await expect(part(page, id, 'icon-disc')).toHaveCount(1)
		expect(await discFill(page, id)).toBe('#ffffff')
		await expectDiscAround(page, id)
		const order = await page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="body"], [data-part="icon-disc"], [data-part="icon"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-part')))
		expect(order).toEqual(['body', 'icon-disc', 'icon'])
	})

	test('A Crew has a disc behind its pictogram', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		await expect(part(page, id, 'icon-disc')).toHaveCount(1)
		expect(await discFill(page, id)).toBe('#ffffff')
		await expectDiscAround(page, id)
	})

	test('A Forum has a disc behind its pictogram', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		await expect(part(page, id, 'icon-disc')).toHaveCount(1)
		expect(await discFill(page, id)).toBe('#ffffff')
		await expectDiscAround(page, id)
	})

	test('A Turf type has a disc behind its pictogram', async ({ page }) => {
		const id = await makeTurf(page, 'turfProductArea', HERE)
		await expect(part(page, id, 'icon-disc')).toHaveCount(1)
		expect(await discFill(page, id)).toBe('#ffffff')
		await expectDiscAround(page, id)
	})

	test('A Turf has a disc behind its fence', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 400, 250, 393, 112)] })
		await expect(part(page, 'T', 'icon-disc')).toHaveCount(1)
		expect(await discFill(page, 'T')).toBe('#ffffff')
		await expectDiscAround(page, 'T')
	})

	test('The disc keeps its size when the shape is resized', async ({ page }) => {
		await seed(page, { shapes: [A] })
		const id = await make(page, 'crewGovernance', HERE)
		const before = await discBox(page, id)
		const s = await readShape(page, id)
		// The camera keeps the drag inside the board area, out of the band of its edge, where the
		// board would scroll by itself (spec `board-interaction`).
		await setCamera(page, { x: Math.round(s.x + s.w - 300), y: 0, zoom: 1 })
		await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + 2 * s.w, y: s.y + s.h / 2 })
		const after = await readShape(page, id)
		expect(after.w).toBeCloseTo(2 * s.w, 3)
		const disc = await discBox(page, id)
		expect(disc.r).toBeCloseTo(before.r, 3)
		const icon = await iconBox(page, id)
		expect(disc.cx).toBeCloseTo(icon.x + icon.w / 2, 3)
		expect(disc.cy).toBeCloseTo(icon.y + icon.h / 2, 3)
	})

	test('The disc has no outline', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		const disc = part(page, id, 'icon-disc')
		expect(await disc.getAttribute('stroke')).toBe('none')
		expect(await disc.getAttribute('stroke-width')).toBeNull()
	})

	test('A Post-it, a Text and an avatar draw no disc', async ({ page }) => {
		for (const kind of ['postIt', 'text', 'avatar']) {
			const id = await make(page, kind, HERE)
			await expect(part(page, id, 'icon-disc'), kind).toHaveCount(0)
		}
	})

	test('A press on the disc selects the shape', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		await click(page, { x: 10, y: 10 })
		expect(await selectedIds(page)).toEqual([])
		const s = await readShape(page, id)
		const i = await iconBox(page, id)
		await click(page, { x: s.x + i.x + i.w / 2, y: s.y + i.y + i.h / 2 })
		expect(await selectedIds(page)).toEqual([id])
		// The disc is part of the drawing, never a shape of its own: it takes no pointer event.
		expect(await part(page, id, 'icon-disc').getAttribute('pointer-events')).toBe('none')
		expect(await readShapes(page)).toHaveLength(1)
	})
})

test.describe('The disc is drawn above its shape and under the pictogram', () => {
	test('The disc is drawn over the outline and under the pictogram', async ({ page }) => {
		const id = await make(page, 'crewGovernance', HERE)
		const order = await page
			.getByTestId(`shape-${id}`)
			.locator(
				'[data-part="surface"], [data-part="icon-disc"], [data-part="icon-backing"], [data-part="icon"]',
			)
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-part')))
		expect(order).toEqual(['surface', 'icon-disc', 'icon'])
	})

	test('The disc hides the outline where it crosses', async ({ page }) => {
		// A white fill makes what lies inside the Base white, except the black outline itself: the
		// only difference between the two samples is the disc that covers the outline.
		await seed(page, {
			shapes: [base('A', HERE.x - 208, HERE.y - 200, 416, 400, { fill: '#ffffff' })],
		})
		const id = 'A'
		await click(page, { x: 10, y: 10 })
		const discOrder = await page
			.getByTestId(`shape-${id}`)
			.locator('[data-part="body"], [data-part="icon-disc"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-part')))
		expect(discOrder).toEqual(['body', 'icon-disc'])
		// On the outline of the ellipse, inside the disc (x = 180) and outside it (x = 160).
		const inside = await pixelAt(page, await toScreen(page, { x: 432 + 180, y: 160 + 398.2 }))
		const outside = await pixelAt(page, await toScreen(page, { x: 432 + 160, y: 160 + 394.7 }))
		expect(inside).toEqual({ r: 255, g: 255, b: 255 })
		// The outline is drawn there, darker than the white fill and than the board: it is only
		// hidden under the disc.
		expect(outside.r + outside.g + outside.b).toBeLessThan(600)
	})

	test('A shape in front covers the disc', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 432, 160, 416, 400),
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 600, y: 510, w: 80, h: 44 },
			],
		})
		// The disc of the Base is centered on (640, 532): the bar covers its centre.
		const disc = await discBox(page, 'A')
		expect(disc.cx).toBeCloseTo(208, 3)
		expect(disc.cy).toBeCloseTo(400, 3)
		const order = await page
			.locator('[data-shape-id]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-shape-id')))
		expect(order).toEqual(['A', 'M'])
		const over = await pixelAt(page, await toScreen(page, { x: 640, y: 520 }))
		expect(over).toEqual({ r: 250, g: 212, b: 90 })
	})

	test('The disc casts no shadow', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'P', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }] })
		const disc = part(page, 'P', 'icon-disc')
		expect(await disc.getAttribute('filter')).toBeNull()
		expect(
			await disc.evaluate(
				(n) =>
					n.closest('[data-part="surface"]') === null &&
					n.parentElement?.querySelector('[data-part="body"]') !== null,
			),
		).toBe(true)
		const surface = part(page, 'P', 'body').locator('..')
		await expect(surface).toHaveAttribute('data-part', 'surface')
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
	})

	test('The disc leaves the members in front', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 432, 160, 416, 400, { kind: 'baseStronglyAligned', fill: '#bfbfbf' }),
				{ id: 'M', kind: 'crewGovernance', parent: 'A', x: 560, y: 470, w: 160, h: 44 },
			],
		})
		// A black disc on the Base: it must stay under the member, which moves with the Base.
		await page.evaluate(() => {
			const doc = window.__e2e?.readDocument()
			if (!doc) throw new Error('hook not ready')
			const a = doc.shapes.find((s) => s.id === 'A')
			if (!a) throw new Error('Base A is missing')
			a.iconFill = '#000000'
			window.__e2e?.seed(doc)
		})
		expect(await discFill(page, 'A')).toBe('#000000')
		await drag(page, { x: 848, y: 360 }, { x: 648, y: 260 })
		const order = await page
			.locator('[data-shape-id]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-shape-id')))
		expect(order).toEqual(['A', 'M'])
		const a = await readShape(page, 'A')
		const m = await readShape(page, 'M')
		expect(a.x).toBeCloseTo(232, 0)
		expect(m.x).toBeCloseTo(360, 0)
		expect(m.y).toBeCloseTo(370, 0)
	})
})

/** The fourteen swatches of the palette other than White, in the order of `shape-toolbar`. */
const COLORED_SWATCHES = [
	'000000',
	'6b6b6b',
	'bf3a39',
	'a85104',
	'896301',
	'6a6d00',
	'227901',
	'057957',
	'087679',
	'0470a5',
	'334fb8',
	'6c3faf',
	'a243a1',
	'b63a79',
] as const

test.describe('The pictogram follows the color of the disc', () => {
	/** A document with one shape of a kind, its disc colour set, as a file or the hook can carry it. */
	async function seedWithDisc(
		page: Page,
		kind: string,
		iconFill: string | undefined,
	): Promise<string> {
		const id = 'S'
		await seed(page, {
			shapes: [{ id, kind, x: 400, y: 250, w: 300, h: 200, ...(iconFill && { iconFill }) }],
		})
		return id
	}

	test('A dark disc gives a white pictogram', async ({ page }) => {
		const id = await seedWithDisc(page, 'crewGovernance', '#000000')
		expect(await color(part(page, id, 'icon'))).toBe('rgb(255, 255, 255)')
		await expect(part(page, id, 'icon')).toHaveAttribute('data-icon-color', '#ffffff')
	})

	test('A black disc gives a white house', async ({ page }) => {
		const id = await seedWithDisc(page, 'base', '#000000')
		expect(await color(part(page, id, 'icon'))).toBe('rgb(255, 255, 255)')
	})

	test('A light grey disc keeps the black pictogram', async ({ page }) => {
		// #d0d0d0 is the Light grey of the earlier palette: only a file can still hold it.
		const doc = {
			shapes: [
				{ id: 'S', kind: 'crewGovernance', x: 400, y: 250, w: 452, h: 44, iconFill: '#d0d0d0' },
			],
		}
		const opened = await openFile(page, buildTtufx({ document: doc }))
		await expect(part(opened, 'S', 'icon-disc')).toHaveAttribute('fill', '#d0d0d0')
		expect(await color(part(opened, 'S', 'icon'))).toBe('rgb(0, 0, 0)')
	})

	test('A white disc keeps the black pictogram', async ({ page }) => {
		const id = await make(page, 'crewPlatform', HERE)
		expect(await color(part(page, id, 'icon'))).toBe('rgb(0, 0, 0)')
	})

	test('A tinted Forum pictogram turns white on a dark disc', async ({ page }) => {
		const id = await seedWithDisc(page, 'forumRegional', '#6c3faf')
		expect(await color(part(page, id, 'icon'))).toBe('rgb(255, 255, 255)')
		await seed(page, {
			shapes: [{ id, kind: 'forumRegional', x: 400, y: 250, w: 143, h: 226 }],
		})
		const tint = await color(part(page, id, 'icon'))
		expect(tint).not.toBe('rgb(0, 0, 0)')
		expect(tint).not.toBe('rgb(255, 255, 255)')
	})

	test('Every colored swatch of the palette gives a white pictogram', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }],
		})
		await click(page, { x: 400, y: 322 })
		expect(await selectedIds(page)).toEqual(['G'])
		expect(await color(part(page, 'G', 'icon'))).toBe('rgb(0, 0, 0)')
		expect(COLORED_SWATCHES).toHaveLength(14)
		for (const hex of COLORED_SWATCHES) {
			await page.getByTestId('shape-icon-color').click()
			await page.getByTestId(`color-${hex}`).click()
			await expect(part(page, 'G', 'icon-disc')).toHaveAttribute('fill', `#${hex}`)
			expect(await color(part(page, 'G', 'icon')), hex).toBe('rgb(255, 255, 255)')
		}
	})

	test('A color outside the palette follows the same rule', async ({ page }) => {
		const id = await seedWithDisc(page, 'crewGovernance', '#123456')
		expect(await color(part(page, id, 'icon'))).toBe('rgb(255, 255, 255)')
	})
})

// ------------------------------------------- the text colour of the label (text-style)

/** The color a `#rrggbb` takes in the computed style. */
function rgb(hex: string): string {
	const value = hex.replace('#', '')
	const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
	return `rgb(${r}, ${g}, ${b})`
}

/** Selects a Crew by a press on its surface and opens its text colour menu. */
async function openTextColors(page: Page, id: string): Promise<void> {
	const s = await readShape(page, id)
	await click(page, { x: s.x + s.w / 2, y: s.y + s.h / 2 })
	expect(await selectedIds(page)).toEqual([id])
	await page.getByTestId('text-color').click()
	await expect(page.getByTestId('color-palette')).toBeVisible()
}

test.describe('The label is anchored at the top and avoids the pictogram', () => {
	test('A chosen text color replaces the white label', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'F', kind: 'crewFacilitation', x: 200, y: 200, w: 452, h: 44, text: 'A' }],
		})
		await openTextColors(page, 'F')
		await page.getByTestId('color-bf3a39').click()
		expect(await textColorOf(page, 'F')).toBe(rgb('bf3a39'))
	})

	test('Automatic gives the white label back', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'F',
					kind: 'crewFacilitation',
					x: 200,
					y: 200,
					w: 452,
					h: 44,
					text: 'A',
					textColor: '#bf3a39',
				},
			],
		})
		expect(await textColorOf(page, 'F')).toBe(rgb('bf3a39'))
		await openTextColors(page, 'F')
		await page.getByTestId('color-automatic').click()
		expect(await textColorOf(page, 'F')).toBe(rgb('ffffff'))
	})
})
