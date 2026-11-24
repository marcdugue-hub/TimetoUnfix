import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	base,
	click,
	drag,
	drawnOrder,
	fontSizeOf,
	labelFrame,
	labelGaps,
	letterBox,
	make,
	makeBase,
	makeTurf,
	openEditor,
	part,
	postIt,
	pressEscape,
	pressedTools,
	pressedTurfTypes,
	readDocument,
	readShape,
	readShapes,
	redo,
	screenBoxOf,
	seed,
	selectedIds,
	textClipped,
	turf,
	undo,
} from './helpers'

const HERE = { x: 640, y: 360 }

/** The dash pattern of a drawn outline, as its first number, or null for a solid line. */
async function firstDash(
	page: import('@playwright/test').Page,
	id: string,
): Promise<number | null> {
	const dash = await part(page, id, 'body').getAttribute('stroke-dasharray')
	return dash === null ? null : Number(dash.split(/[\s,]+/)[0])
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The four Base types are four outlines', () => {
	test('A Fully Integrated Base has a solid outline', async ({ page }) => {
		const id = await makeBase(page, 'base', HERE)
		const body = part(page, id, 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		await expect(body).toHaveAttribute('stroke', '#000')
		await expect(body).toHaveAttribute('fill', 'none')
		await expect(body).not.toHaveAttribute('stroke-dasharray', /./)
	})

	test('A Strongly Aligned Base has long dashes', async ({ page }) => {
		const id = await makeBase(page, 'baseStronglyAligned', HERE)
		const body = part(page, id, 'body')
		await expect(body).toHaveAttribute('stroke-dasharray', /./)
		await expect(body).toHaveAttribute('fill', 'none')
	})

	test('The three dashed outlines differ', async ({ page }) => {
		const strong = await makeBase(page, 'baseStronglyAligned', HERE)
		const loose = await makeBase(page, 'baseLooselyAligned', HERE)
		const segregated = await makeBase(page, 'baseFullySegregated', HERE)
		const [a, b, c] = await Promise.all(
			[strong, loose, segregated].map((id) => firstDash(page, id)),
		)
		expect(a).not.toBeNull()
		expect(b).not.toBeNull()
		expect(c).not.toBeNull()
		expect(a as number).toBeGreaterThan(b as number)
		expect(b as number).toBeGreaterThan(c as number)
	})

	test('Every Base type is created at the default size', async ({ page }) => {
		for (const kind of [
			'base',
			'baseStronglyAligned',
			'baseLooselyAligned',
			'baseFullySegregated',
		]) {
			const id = await makeBase(page, kind, HERE)
			expect(await readShape(page, id)).toMatchObject({ kind, w: 416, h: 400 })
		}
	})

	test('A dashed Base carries members and is hit by its outline', async ({ page }) => {
		const baseId = await makeBase(page, 'baseLooselyAligned', HERE)
		const crewId = await make(page, 'crewBar', HERE)
		const before = await readShape(page, crewId)
		expect((await readShape(page, crewId)).parent).toBe(baseId)
		// The top of the outline: the Crew bar covers the left and right ends at mid height.
		const outline = { x: HERE.x, y: HERE.y - 200 }
		await drag(page, outline, { x: outline.x + 100, y: outline.y })
		expect(await readShape(page, baseId)).toMatchObject({ x: HERE.x - 208 + 100 })
		expect(await readShape(page, crewId)).toMatchObject({ x: before.x + 100, y: before.y })
		// Inside the Base, away from the Crew, a click selects the Base.
		await click(page, { x: HERE.x + 100, y: HERE.y + 140 })
		expect(await selectedIds(page)).toEqual([baseId])
	})

	test('A filled Base keeps the pattern of its type', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 200, 200, { kind: 'baseStronglyAligned', fill: '#d4d4d4' })],
		})
		const fill = part(page, 'A', 'fill')
		expect(await fill.evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		await expect(fill).toHaveAttribute('fill', '#d4d4d4')
		await expect(part(page, 'A', 'body')).toHaveAttribute('stroke-dasharray', '14 8')
	})

	test('The fill leaves the members in front', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 200, 200, { fill: '#bfbfbf' }),
				{ id: 'G', kind: 'crewGovernance', parent: 'A', x: 150, y: 150, w: 100, h: 40 },
			],
		})
		expect(await drawnOrder(page)).toEqual(['A', 'G'])
		await click(page, { x: 200, y: 170 })
		expect(await selectedIds(page)).toEqual(['G'])
	})

	test('The fill is not part of the hit area', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#8c8c8c' })] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		// The inside of the ellipse is the hit area, whether the Base carries a fill or not.
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Base with no fill is hit inside its outline', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('The house shows no patch of the board on a filled Base', async ({ page }) => {
		// The backing of the house is the colour of the disc behind it, not the board and not the
		// fill of the Base: the disc covers the outline around the house, so no patch of the board
		// shows there and the fill stays visible around the disc (icon-discs, design D3).
		await seed(page, {
			shapes: [{ ...base('A', 100, 100, 200, 200, { fill: '#8c8c8c' }), iconFill: '#000000' }],
		})
		const backing = part(page, 'A', 'icon-backing')
		const color = () => backing.evaluate((n) => getComputedStyle(n).color)
		expect(await color()).toBe('rgb(0, 0, 0)')
		await click(page, { x: 100, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		expect(await color()).toBe('rgb(0, 0, 0)')
		await click(page, { x: 700, y: 600 })
		expect(await selectedIds(page)).toEqual([])
		expect(await color()).toBe('rgb(0, 0, 0)')
		// The fill is still drawn, and the board colour never shows around the house.
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#8c8c8c')
		expect(await color()).not.toBe('rgb(242, 242, 242)')
	})

	test('Two Bases of different types do not overlap', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'baseFullySegregated', x: 100, y: 100, w: 200, h: 200 },
				{ id: 'B', kind: 'baseStronglyAligned', x: 500, y: 100, w: 200, h: 200 },
			],
			settings: { nonOverlap: true },
		})
		await drag(page, { x: 100, y: 200 }, { x: 600, y: 200 })
		const a = await readShape(page, 'A')
		expect(a.x).toBeGreaterThan(299)
		expect(a.x).toBeLessThan(300.01)
	})
})

const TURF_TYPES = ['turfTeamOfTeams', 'turfHouse', 'turfProductArea', 'turfBusinessUnit'] as const

test.describe('The four Turf types are four grey bands', () => {
	/** The four types are reached from the one Turf tile and its toolbar. */
	async function makeTurfType(
		page: import('@playwright/test').Page,
		kind: (typeof TURF_TYPES)[number],
	): Promise<string> {
		return makeTurf(page, kind, HERE)
	}

	test('A Team of Teams Turf is a grey band', async ({ page }) => {
		const id = await make(page, 'turfTeamOfTeams', HERE)
		const body = part(page, id, 'body')
		await expect(body).toHaveAttribute('fill', '#d9d9d9')
		await expect(body).toHaveAttribute('stroke', '#bfbfbf')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('rect')
		expect(Number((await body.getAttribute('rx')) ?? 0)).toBe(0)
		expect(await readShape(page, id)).toMatchObject({ w: 393, h: 112 })
	})

	test('Every Turf type is the same grey band', async ({ page }) => {
		for (const kind of TURF_TYPES) {
			const id = await makeTurfType(page, kind)
			const body = part(page, id, 'body')
			await expect(body, kind).toHaveAttribute('fill', '#d9d9d9')
			await expect(body, kind).toHaveAttribute('stroke', '#bfbfbf')
			expect(Number((await body.getAttribute('rx')) ?? 0), kind).toBe(0)
			expect(await readShape(page, id), kind).toMatchObject({ kind, w: 393, h: 112 })
		}
	})

	test('The four Turf types have four pictograms', async ({ page }) => {
		const keys: string[] = []
		for (const kind of TURF_TYPES) {
			const id = await makeTurfType(page, kind)
			await expect(part(page, id, 'icon'), kind).toHaveCount(1)
			const icon = await part(page, id, 'icon').evaluate((n) => ({
				key: n.getAttribute('data-icon') ?? '',
				x: Number(n.getAttribute('x')),
				y: Number(n.getAttribute('y')),
				w: Number(n.getAttribute('width')),
			}))
			const s = await readShape(page, id)
			// One pictogram, at the bottom center of the band.
			expect(icon.x + icon.w / 2, kind).toBeCloseTo(s.w / 2, 3)
			expect(icon.y, kind).toBeGreaterThan(s.h / 2)
			keys.push(icon.key)
		}
		expect(new Set(keys).size).toBe(4)
	})

	test('The Turf tile creates a Team of Teams', async ({ page }) => {
		await seed(page, { shapes: [] })
		await page.getByTestId('palette-turfTeamOfTeams').click()
		await click(page, HERE)
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind)).toEqual(['turfTeamOfTeams'])
		expect(await pressedTools(page)).toEqual([])
	})

	test('The old Turf kind is not a Turf type', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 300, 200, 393, 112)] })
		await click(page, { x: 450, y: 250 })
		expect(await selectedIds(page)).toEqual(['T'])
		// The grey band with the fence of its definition.
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#d9d9d9')
		await expect(part(page, 'T', 'icon')).toHaveAttribute('data-icon', 'turf')
		// None of the four type buttons of its toolbar is pressed: it is not one of the types.
		expect(await pressedTurfTypes(page)).toEqual([])
	})

	test('A Turf type carries its members', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', { x: 640, y: 360 })
		const turfId = await makeTurfType(page, 'turfHouse')
		const crewId = await make(page, 'crewBar', { x: 640, y: 360 })
		expect((await readShape(page, turfId)).parent).toBe(baseId)
		expect((await readShape(page, crewId)).parent).toBe(turfId)
		const turfBefore = await readShape(page, turfId)
		const crewBefore = await readShape(page, crewId)
		// The top band of the Turf, above the label area of the crew.
		await click(page, { x: 900, y: 700 })
		await drag(
			page,
			{ x: turfBefore.x + turfBefore.w / 2, y: turfBefore.y + 6 },
			{ x: turfBefore.x + turfBefore.w / 2 + 40, y: turfBefore.y + 36 },
		)
		expect(await readShape(page, turfId)).toMatchObject({
			x: turfBefore.x + 40,
			y: turfBefore.y + 30,
		})
		expect(await readShape(page, crewId)).toMatchObject({
			x: crewBefore.x + 40,
			y: crewBefore.y + 30,
		})
		// Dragging the Base moves both.
		const base = await readShape(page, baseId)
		await drag(
			page,
			{ x: base.x, y: base.y + base.h / 2 },
			{ x: base.x + 60, y: base.y + base.h / 2 },
		)
		expect(await readShape(page, turfId)).toMatchObject({ x: turfBefore.x + 100 })
		expect(await readShape(page, crewId)).toMatchObject({ x: crewBefore.x + 100 })
	})

	test('Every Turf type is resizable', async ({ page }) => {
		const id = await makeTurfType(page, 'turfProductArea')
		const before = await readShape(page, id)
		await drag(
			page,
			{ x: before.x + before.w, y: before.y + before.h / 2 },
			{ x: before.x + before.w + 120, y: before.y + before.h / 2 },
		)
		const after = await readShape(page, id)
		expect(after.w).toBeCloseTo(before.w + 120, 0)
		expect(after.kind).toBe('turfProductArea')
		await expect(part(page, id, 'body')).toHaveAttribute('fill', '#d9d9d9')
		await expect(part(page, id, 'icon')).toHaveAttribute('data-icon', 'turf-product-area')
	})

	test('A Turf type is one undo step to create', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await makeTurfType(page, 'turfBusinessUnit')
		const created = await readShape(page, id)
		const index = (await readShapes(page)).findIndex((s) => s.id === id)
		// The Business Unit type is reached with two gestures: the type change, then the creation.
		await undo(page)
		expect((await readShape(page, id)).kind).toBe('turfTeamOfTeams')
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		await redo(page)
		await redo(page)
		expect(await readShape(page, id)).toEqual(created)
		expect((await readShapes(page)).findIndex((s) => s.id === id)).toBe(index)
	})
})

const CREWS = {
	crewBar: { fill: '#fad45a', size: [452, 44] },
	crewGovernance: { fill: '#5abdfa', size: [452, 44] },
	crewPlatform: { fill: '#5afa84', size: [452, 44] },
	crewFacilitation: { fill: '#715afa', size: [56, 266] },
	crewExperience: { fill: '#fa5ad0', size: [56, 266] },
	crewPartnership: { fill: '#e7fa5a', size: [56, 266] },
	crewCapability: { fill: '#fa5a5a', size: [136, 128] },
} as const

async function expectCrew(
	page: import('@playwright/test').Page,
	kind: keyof typeof CREWS,
): Promise<string> {
	const id = await make(page, kind, HERE)
	const body = part(page, id, 'body')
	await expect(body).toHaveAttribute('fill', CREWS[kind].fill)
	await expect(body).toHaveAttribute('stroke', '#000')
	expect(Number(await body.getAttribute('rx'))).toBeGreaterThan(0)
	const s = await readShape(page, id)
	expect([s.w, s.h]).toEqual(CREWS[kind].size)
	return id
}

test.describe('The seven Crew types differ by fill, orientation and size', () => {
	test('A Governance Crew is a blue horizontal bar', async ({ page }) => {
		await expectCrew(page, 'crewGovernance')
	})

	test('A Platform Crew is a green horizontal bar', async ({ page }) => {
		await expectCrew(page, 'crewPlatform')
	})

	test('A Facilitation Crew is a violet vertical bar', async ({ page }) => {
		await expectCrew(page, 'crewFacilitation')
	})

	test('An Experience Crew is a pink vertical bar', async ({ page }) => {
		await expectCrew(page, 'crewExperience')
	})

	test('A Partnership Crew is a lemon vertical bar', async ({ page }) => {
		await expectCrew(page, 'crewPartnership')
	})

	test('A Capability Crew is a rounded block', async ({ page }) => {
		const capability = await expectCrew(page, 'crewCapability')
		const bar = await expectCrew(page, 'crewBar')
		const radius = async (id: string) => Number(await part(page, id, 'body').getAttribute('rx'))
		expect(await radius(capability)).toBeGreaterThan(await radius(bar))
	})

	test('The Value Stream Crew keeps its fill', async ({ page }) => {
		await expectCrew(page, 'crewBar')
	})

	test('A Crew carries the avatars drawn on it', async ({ page }) => {
		const crewId = await make(page, 'crewGovernance', HERE)
		const first = await make(page, 'avatar', { x: HERE.x - 40, y: HERE.y })
		const second = await make(page, 'avatar', { x: HERE.x + 40, y: HERE.y })
		expect((await readShape(page, first)).parent).toBe(crewId)
		expect((await readShape(page, second)).parent).toBe(crewId)
		// A point of the bar away from both avatars.
		await drag(page, { x: HERE.x + 180, y: HERE.y }, { x: HERE.x + 240, y: HERE.y })
		expect(await readShape(page, first)).toMatchObject({ x: HERE.x - 40 - 10 + 60 })
		expect(await readShape(page, second)).toMatchObject({ x: HERE.x + 40 - 10 + 60 })
	})

	test('Every Crew type is carried by its Base', async ({ page }) => {
		const baseId = await makeBase(page, 'baseStronglyAligned', HERE)
		// One point of the Base per Crew, chosen so that the center of each Crew is on no earlier
		// Crew: the topmost container under the center is then always the Base.
		const spots: Record<keyof typeof CREWS, { x: number; y: number }> = {
			crewBar: { x: HERE.x, y: HERE.y - 160 },
			crewGovernance: { x: HERE.x, y: HERE.y - 80 },
			crewPlatform: { x: HERE.x, y: HERE.y - 10 },
			crewFacilitation: { x: HERE.x - 140, y: HERE.y + 110 },
			crewExperience: { x: HERE.x, y: HERE.y + 110 },
			crewPartnership: { x: HERE.x + 140, y: HERE.y + 110 },
			crewCapability: { x: HERE.x, y: HERE.y - 110 },
		}
		const crews: string[] = []
		for (const [kind, at] of Object.entries(spots)) crews.push(await make(page, kind, at))
		const before = await Promise.all(crews.map((id) => readShape(page, id)))
		for (const s of before) expect(s.parent).toBe(baseId)
		await click(page, { x: 950, y: 650 })
		await drag(page, { x: HERE.x, y: HERE.y - 200 }, { x: HERE.x + 100, y: HERE.y - 180 })
		for (const [i, id] of crews.entries()) {
			const s = await readShape(page, id)
			expect([s.x, s.y]).toEqual([(before[i]?.x ?? 0) + 100, (before[i]?.y ?? 0) + 20])
		}
	})
})

const FORUM_RIMS = {
	forumBusinessModel: '#bbfdf6',
	forumChannel: '#fdbbbb',
	forumCustomerJourney: '#d5c8fd',
	forumFunctional: '#fdedbb',
	forumMarket: '#bbe4fd',
	forumOrganizational: '#e8bbfd',
	forumProduct: '#fdd5bb',
	forumRegional: '#c3fdbb',
	forumSeasonal: '#e7fdbb',
	forumTechnological: '#fdbbec',
} as const

test.describe('The ten Forum types are white cards with a double outline', () => {
	test('A Regional Forum is a white card with a green rim', async ({ page }) => {
		const id = await make(page, 'forumRegional', HERE)
		await expect(part(page, id, 'card')).toHaveAttribute('fill', '#fff')
		await expect(part(page, id, 'line')).toHaveAttribute('stroke', '#000')
		await expect(part(page, id, 'rim')).toHaveAttribute('stroke', '#c3fdbb')
		expect(await readShape(page, id)).toMatchObject({ w: 143, h: 226 })
	})

	test('A Forum is never a colored fill', async ({ page }) => {
		const id = await make(page, 'forumTechnological', HERE)
		const shape = page.getByTestId(`shape-${id}`)
		await expect(part(page, id, 'card')).toHaveAttribute('fill', '#fff')
		// The color is on the rim only: it is not the fill of anything.
		await expect(shape.locator('[fill="#fdbbec"]')).toHaveCount(0)
		await expect(shape.locator('[stroke="#fdbbec"]')).toHaveCount(1)
	})

	test('Every Forum type has its own rim', async ({ page }) => {
		const rims: string[] = []
		for (const [kind, rim] of Object.entries(FORUM_RIMS)) {
			const id = await make(page, kind, HERE)
			const drawn = await part(page, id, 'rim').getAttribute('stroke')
			expect(drawn).toBe(rim)
			rims.push(drawn ?? '')
		}
		expect(new Set(rims).size).toBe(10)
	})

	test('A Forum carries the avatars drawn on it', async ({ page }) => {
		const baseId = await makeBase(page, 'baseStronglyAligned', HERE)
		const forum = await make(page, 'forumMarket', HERE)
		expect((await readShape(page, forum)).parent).toBe(baseId)
		const person = await make(page, 'avatar', HERE)
		expect((await readShape(page, person)).parent).toBe(forum)
		const before = await readShape(page, person)
		// A point of the card away from the avatar.
		await drag(page, { x: HERE.x + 50, y: HERE.y + 90 }, { x: HERE.x + 110, y: HERE.y + 90 })
		const after = await readShape(page, person)
		expect([after.x - (before.x ?? 0), after.y - (before.y ?? 0)]).toEqual([60, 0])
	})

	test('A Forum is carried by its Base', async ({ page }) => {
		const baseId = await makeBase(page, 'baseStronglyAligned', HERE)
		const forum = await make(page, 'forumMarket', HERE)
		const before = await readShape(page, forum)
		expect(before.parent).toBe(baseId)
		await drag(page, { x: HERE.x - 208, y: HERE.y }, { x: HERE.x - 148, y: HERE.y })
		expect(await readShape(page, forum)).toMatchObject({ x: before.x + 60, y: before.y })
	})
})

test.describe('Each kind takes the layer rank of the norm', () => {
	test('A Forum is drawn behind a Turf', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 800, 100, 300, 112)] })
		const id = await make(page, 'forumRegional', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(id)).toBeLessThan(order.indexOf('T'))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(id)).toBeLessThan(drawn.indexOf('T'))
	})

	test('A Governance Crew is drawn in front of a Value Stream Crew', async ({ page }) => {
		const stream = await make(page, 'crewBar', HERE)
		const governance = await make(page, 'crewGovernance', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(governance)).toBeGreaterThan(order.indexOf(stream))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(governance)).toBeGreaterThan(drawn.indexOf(stream))
	})

	test('A Capability Crew is drawn in front of a Platform Crew', async ({ page }) => {
		const capability = await make(page, 'crewCapability', HERE)
		const platform = await make(page, 'crewPlatform', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(platform)).toBeLessThan(order.indexOf(capability))
	})

	test('A post-it is in front of every unFIX shape', async ({ page }) => {
		await make(page, 'crewCapability', HERE)
		await seed(page, { shapes: [postIt('P0', 900, 100)] })
		const forum = await make(page, 'forumChannel', HERE)
		const note = await make(page, 'postIt', { x: 300, y: 560 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(forum))
		expect(order.indexOf('P0')).toBeLessThan(order.indexOf(note))
	})

	test('A post-it is in front of a Capability Crew and an avatar', async ({ page }) => {
		const crew = await make(page, 'crewCapability', HERE)
		const person = await make(page, 'avatar', HERE)
		const note = await make(page, 'postIt', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(crew))
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(person))
	})

	test('An avatar is in front of every Crew', async ({ page }) => {
		const capability = await make(page, 'crewCapability', HERE)
		const stream = await make(page, 'crewBar', HERE)
		const person = await make(page, 'avatar', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(person)).toBeGreaterThan(order.indexOf(capability))
		expect(order.indexOf(person)).toBeGreaterThan(order.indexOf(stream))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(person)).toBeGreaterThan(drawn.indexOf(capability))
	})

	test('A star is in front of every Crew', async ({ page }) => {
		const capability = await make(page, 'crewCapability', HERE)
		const stream = await make(page, 'crewBar', HERE)
		const star = await make(page, 'starMaintenance', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(star)).toBeGreaterThan(order.indexOf(capability))
		expect(order.indexOf(star)).toBeGreaterThan(order.indexOf(stream))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(star)).toBeGreaterThan(drawn.indexOf(capability))
	})

	test('A star and an avatar share a layer', async ({ page }) => {
		const first = await make(page, 'avatar', HERE)
		const star = await make(page, 'starMaintenance', HERE)
		const second = await make(page, 'avatar', HERE)
		// Shapes of the same rank keep the order of creation.
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(star)).toBeGreaterThan(order.indexOf(first))
		expect(order.indexOf(star)).toBeLessThan(order.indexOf(second))
	})

	test('A Post-it is in front of a star', async ({ page }) => {
		const star = await make(page, 'starMaintenance', HERE)
		const note = await make(page, 'postIt', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(star))
	})

	test('A lifecycle badge is in front of every Crew', async ({ page }) => {
		const capability = await make(page, 'crewCapability', HERE)
		const stream = await make(page, 'crewBar', HERE)
		const badge = await make(page, 'lifecycleBadge', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(badge)).toBeGreaterThan(order.indexOf(capability))
		expect(order.indexOf(badge)).toBeGreaterThan(order.indexOf(stream))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(badge)).toBeGreaterThan(drawn.indexOf(capability))
	})

	test('A lifecycle badge, a star and an avatar share a layer', async ({ page }) => {
		const first = await make(page, 'avatar', HERE)
		const badge = await make(page, 'lifecycleBadge', HERE)
		const star = await make(page, 'starMaintenance', HERE)
		const second = await make(page, 'avatar', HERE)
		// Shapes of the same rank keep the order of creation.
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(badge)).toBeGreaterThan(order.indexOf(first))
		expect(order.indexOf(badge)).toBeLessThan(order.indexOf(star))
		expect(order.indexOf(star)).toBeLessThan(order.indexOf(second))
	})

	test('A Post-it is in front of a lifecycle badge', async ({ page }) => {
		const badge = await make(page, 'lifecycleBadge', HERE)
		const note = await make(page, 'postIt', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(badge))
	})

	test('A teaming option is in front of every Crew', async ({ page }) => {
		const capability = await make(page, 'crewCapability', HERE)
		const stream = await make(page, 'crewBar', HERE)
		const team = await make(page, 'teamSteady', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(team)).toBeGreaterThan(order.indexOf(capability))
		expect(order.indexOf(team)).toBeGreaterThan(order.indexOf(stream))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(team)).toBeGreaterThan(drawn.indexOf(capability))
	})

	test('A teaming option, a lifecycle badge and an avatar share a layer', async ({ page }) => {
		const first = await make(page, 'avatar', HERE)
		const team = await make(page, 'teamSteady', HERE)
		const badge = await make(page, 'lifecycleBadge', HERE)
		const second = await make(page, 'avatar', HERE)
		// Shapes of the same rank keep the order of creation.
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(team)).toBeGreaterThan(order.indexOf(first))
		expect(order.indexOf(team)).toBeLessThan(order.indexOf(badge))
		expect(order.indexOf(badge)).toBeLessThan(order.indexOf(second))
	})

	test('A Post-it is in front of a teaming option', async ({ page }) => {
		const team = await make(page, 'teamSteady', HERE)
		const note = await make(page, 'postIt', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(team))
	})

	test('A Crew created later stays behind an avatar', async ({ page }) => {
		const person = await make(page, 'avatar', HERE)
		const capability = await make(page, 'crewCapability', HERE)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(capability)).toBeLessThan(order.indexOf(person))
	})

	test('A free text is in front of a Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P0', 900, 100)] })
		const text = await make(page, 'text', HERE)
		await pressEscape(page)
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(text)).toBeGreaterThan(order.indexOf('P0'))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(text)).toBeGreaterThan(drawn.indexOf('P0'))
	})

	test('A Post-it created later goes in front of a free text', async ({ page }) => {
		const text = await make(page, 'text', HERE)
		await pressEscape(page)
		const note = await make(page, 'postIt', { x: 300, y: 560 })
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeGreaterThan(order.indexOf(text))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(note)).toBeGreaterThan(drawn.indexOf(text))
	})

	test('The five free kinds share one rank above every unFIX rank', async ({ page }) => {
		const defs = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// The name is historic: the four free shapes of `shapes-core` share the rank too (spec
		// `stacking-order` changed: they are free elements).
		const free = [
			'postIt',
			'text',
			'image',
			'card',
			'legend',
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			// The connector of `connectors-model` is a free element too (spec `stacking-order`).
			'connector',
		]
		for (const key of free) {
			expect(defs.find((d) => d.key === key)?.layer, key).toBe(100)
		}
		for (const d of defs.filter((d) => !free.includes(d.key))) {
			expect(d.layer, d.key).toBeLessThanOrEqual(80)
		}
	})

	test('A Post-it sent to the back goes behind a free text', async ({ page }) => {
		const text = await make(page, 'text', HERE)
		await pressEscape(page)
		const note = await make(page, 'postIt', { x: 300, y: 560 })
		await pressEscape(page)
		// The Post-it is created in front of the free text until the user sends it behind.
		expect(await selectedIds(page)).toEqual([note])
		await page.keyboard.press('[')
		const order = (await readShapes(page)).map((s) => s.id)
		expect(order.indexOf(note)).toBeLessThan(order.indexOf(text))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(note)).toBeLessThan(drawn.indexOf(text))
	})
})

test.describe('Creating each new kind is one undo step', () => {
	test('Undo removes a created Forum', async ({ page }) => {
		const id = await make(page, 'forumProduct', HERE)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
	})

	test('Redo gives back the same Crew', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100)] })
		const id = await make(page, 'crewPlatform', { x: 200, y: 200 })
		const created = await readShape(page, id)
		const index = (await readShapes(page)).findIndex((s) => s.id === id)
		await undo(page)
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		await redo(page)
		expect(await readShape(page, id)).toEqual(created)
		expect((await readShapes(page)).findIndex((s) => s.id === id)).toBe(index)
	})
})

// ------------------------------------------ The labels can be aligned vertically (text-vertical-align)

test.describe('The labels of the unFIX shapes can be aligned vertically, top by default', () => {
	/** Makes a shape of a label kind the way the user does, and types a label in it. */
	async function makeLabelled(page: Page, kind: string, family: string): Promise<string> {
		const id =
			family === 'base'
				? await makeBase(page, kind, HERE)
				: family === 'turf'
					? await makeTurf(page, kind, HERE)
					: await make(page, kind, HERE)
		await page.keyboard.press('Enter')
		await page.keyboard.type('Plan')
		await pressEscape(page)
		return id
	}

	/** The kinds that carry a label: the four families, the old Turf kind left out (no tile). */
	async function labelKinds(page: Page): Promise<{ key: string; family: string }[]> {
		return page.evaluate(() =>
			(window.__e2e?.definitions() ?? [])
				.filter((d) => ['base', 'turf', 'crew', 'forum'].includes(d.family) && !d.legacy)
				.map((d) => ({ key: d.key, family: d.family })),
		)
	}

	test('Every label kind draws its label at the top by default', async ({ page }) => {
		const kinds = await labelKinds(page)
		expect(kinds).toHaveLength(25)
		for (const { key, family } of kinds) {
			await seed(page, { shapes: [] })
			const id = await makeLabelled(page, key, family)
			const shape = await readShape(page, id)
			expect(shape.verticalAlign, key).toBeUndefined()
			const gaps = await labelGaps(page, id)
			expect(gaps.top, key).toBeLessThan(20)
		}
	})

	test('Every label kind accepts the three values', async ({ page }) => {
		const kinds = [
			['base', 'base'],
			['turfBusinessUnit', 'turf'],
			['crewPlatform', 'crew'],
			['forumTechnological', 'forum'],
		] as const
		for (const [key, family] of kinds) {
			await seed(page, { shapes: [] })
			const id = await makeLabelled(page, key, family)
			const doc = await readDocument(page)
			const before = await readShape(page, id)
			const ys: number[] = []
			for (const verticalAlign of ['top', 'middle', 'bottom'] as const) {
				await seed(page, {
					...doc,
					shapes: doc.shapes.map((s) => (s.id === id ? { ...s, verticalAlign } : s)),
				})
				ys.push((await labelGaps(page, id)).letters.y)
				const after = await readShape(page, id)
				expect([after.kind, after.w, after.h]).toEqual([before.kind, before.w, before.h])
				expect((await drawnOrder(page)).indexOf(id)).toBe(0)
			}
			expect(ys[1], key).toBeGreaterThan((ys[0] ?? 0) + 1)
			expect(ys[2], key).toBeGreaterThan((ys[1] ?? 0) + 1)
		}
	})

	test('Choosing the alignment keeps the look of the kind', async ({ page }) => {
		for (const kind of ['crewFacilitation', 'crewCapability']) {
			await seed(page, {
				shapes: [{ id: 'S', kind, x: 100, y: 100, w: 136, h: 128, text: 'Plan' }],
			})
			const look = async () => ({
				body: await part(page, 'S', 'body').evaluate((n) => n.outerHTML),
				icon: await part(page, 'S', 'icon').evaluate((n) => n.outerHTML),
				color: await page.getByTestId('text-S').getAttribute('data-text-color'),
			})
			const before = await look()
			await seed(page, {
				shapes: [
					{ id: 'S', kind, x: 100, y: 100, w: 136, h: 128, text: 'Plan', verticalAlign: 'bottom' },
				],
			})
			expect(await look(), kind).toEqual(before)
		}
	})

	test('The vertical bars and the Forums align inside their own area', async ({ page }) => {
		const shapes = [
			{ id: 'E', kind: 'crewExperience', x: 100, y: 100, w: 56, h: 266, text: 'Plan' },
			{ id: 'F', kind: 'forumRegional', x: 400, y: 100, w: 143, h: 226, text: 'Plan' },
		]
		await seed(page, { shapes })
		const tops: Record<string, number> = {}
		for (const { id } of shapes) tops[id] = (await labelGaps(page, id)).top
		await seed(page, { shapes: shapes.map((s) => ({ ...s, verticalAlign: 'bottom' as const })) })
		for (const { id } of shapes) {
			const gaps = await labelGaps(page, id)
			// The last line ends at the bottom of the area, above the disc of the pictogram.
			expect(Math.abs(gaps.bottom - (tops[id] ?? 0)), id).toBeLessThanOrEqual(1)
			const shape = await readShape(page, id)
			const icon = part(page, id, 'icon')
			const iconTop = shape.y + Number(await icon.getAttribute('y'))
			expect(gaps.letters.y + gaps.letters.h, id).toBeLessThanOrEqual(iconTop)
		}
	})
})

test.describe('The labels of the unFIX shapes take an imposed text size', () => {
	test('A Crew label at 30 overflows its box visibly and is not clipped', async ({ page }) => {
		const c = { id: 'C', kind: 'crewBar', parent: 'A', x: 150, y: 200, w: 452, h: 44 }
		await seed(page, {
			shapes: [
				base('A', 100, 100, 700, 400, { kind: 'baseStronglyAligned' }),
				{ ...c, text: 'Payments and invoicing', fontSize: 30 },
			],
		})
		expect(await fontSizeOf(page, 'C')).toBe(30)
		expect(await textClipped(page, 'C')).toBe(false)
		// The label frame of the bar is the box less its insets: the line at 30 is taller.
		const frame = await screenBoxOf(page, await labelFrame(page, 'C'))
		const letters = await letterBox(page, 'C')
		if (!letters) throw new Error('no letters')
		expect(letters.y + letters.h).toBeGreaterThan(frame.y + frame.h)
		const crew = await readShape(page, 'C')
		expect([crew.w, crew.h]).toEqual([452, 44])
		const icon = await part(page, 'C', 'icon').boundingBox()
		expect(icon).not.toBeNull()
	})

	test('A Forum label at an imposed size keeps the double outline', async ({ page }) => {
		const f = { id: 'F', kind: 'forumRegional', x: 200, y: 200, w: 200, h: 120 }
		await seed(page, { shapes: [{ ...f, text: 'Europe', fontSize: 40 }] })
		expect(await fontSizeOf(page, 'F')).toBe(40)
		expect(await textClipped(page, 'F')).toBe(false)
		const forum = await readShape(page, 'F')
		expect([forum.w, forum.h]).toEqual([f.w, f.h])
	})

	test('The name of a Base marker takes an imposed size', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('K', 300, 300, 64, 64, { kind: 'baseStronglyAligned' }),
					text: 'Sales',
					fontSize: 12,
				},
			],
		})
		expect(await fontSizeOf(page, 'K')).toBe(12)
		expect(await textClipped(page, 'K')).toBe(false)
		const ring = await screenBoxOf(page, { x: 300, y: 300, w: 64, h: 64 })
		const letters = await letterBox(page, 'K')
		if (!letters) throw new Error('no letters')
		expect(letters.y).toBeGreaterThanOrEqual(ring.y + ring.h)
		const marker = await readShape(page, 'K')
		expect([marker.w, marker.h]).toEqual([64, 64])
	})
})
