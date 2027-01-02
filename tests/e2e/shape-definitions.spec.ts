import { expect, test } from '@playwright/test'
import {
	addCard,
	armTool,
	bar,
	base,
	click,
	drag,
	dragShapeBy,
	drawnOrder,
	editingId,
	fontSizeOf,
	freeText,
	importImages,
	make,
	makeTurf,
	markerOf,
	nameBoxOf,
	openEditor,
	openFile,
	outlineOf,
	part,
	png200x100,
	postIt,
	readDocument,
	readShape,
	readShapes,
	readTtufx,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turf,
	viewCenter,
} from './helpers'

test.describe('Every kind has one definition in the table', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Every definition but the connector and the frame casts the shadow', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		expect(kinds).toHaveLength(53)
		// Every one but the connector since `connectors-model`, and but the frame since `frames`
		// (spec `shape-definitions` changed).
		expect(
			kinds
				.filter((d) => !d.style.shadow)
				.map((d) => d.key)
				.sort(),
		).toEqual(['connector', 'frame'])
	})

	test('Only the Post-it, the free text, the image, the card and the free shapes rotate', async ({
		page,
	}) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// Start and Subprocess rotate like the other free shapes.
		expect(kinds.filter((d) => d.rotatable).map((d) => d.key)).toEqual(
			expect.arrayContaining([
				'postIt',
				'text',
				'image',
				'card',
				'shapeOval',
				'shapeRect',
				'shapeDiamond',
				'shapeTriangle',
				'shapeStart',
				'shapeSubprocess',
			]),
		)
		expect(kinds.filter((d) => d.rotatable)).toHaveLength(10)
		// The connector is never turned (connectors-model), nor the frame (frames).
		expect(kinds.find((d) => d.key === 'connector')?.rotatable).toBe(false)
		expect(kinds.find((d) => d.key === 'frame')?.rotatable).toBe(false)
	})

	test('The table holds the shown and the hidden kinds', async ({ page }) => {
		// Start and Subprocess add two visible rows.
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		expect(kinds).toHaveLength(53)
		expect(kinds.filter((d) => d.inPalette)).toHaveLength(35)
		expect(kinds.find((d) => d.key === 'frame')?.inPalette).toBe(true)
		expect(kinds.filter((d) => !d.inPalette)).toHaveLength(18)
		// The eighteen hidden kinds: the three Base types the palette does not show, the three other
		// Turf types, the old `turf` kind and the old Smiling avatar that only old files hold, the three stars that the
		// toolbar of a star reaches, the three teaming options that the toolbar of a team reaches, the
		// legend, which a button of the Facilitation tools group inserts, and the connector, which
		// comes from a document, a file or the clipboard.
		expect(kinds.filter((d) => !d.inPalette).map((d) => d.key)).toEqual([
			'base',
			'baseLooselyAligned',
			'baseFullySegregated',
			'turf',
			'turfHouse',
			'turfProductArea',
			'turfBusinessUnit',
			'avatarSmiling',
			'starImprovement',
			'starExtension',
			'starDisruption',
			'teamDynamic',
			'teamMission',
			'teamLiquid',
			'image',
			'card',
			'legend',
			'connector',
		])
		expect(kinds.filter((d) => d.legacy).map((d) => d.key)).toEqual(['turf', 'avatarSmiling'])
	})

	test('The palette lists the defined kinds', async ({ page }) => {
		const keys = await page
			.getByTestId('palette')
			.locator(
				'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
			)
			.evaluateAll((nodes) =>
				nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
			)
		// Includes both flowchart symbols.
		expect(keys).toHaveLength(35)
		const groups = await page
			.getByTestId('palette')
			.locator('fieldset')
			.evaluateAll((nodes) =>
				nodes.map((g) => [g.getAttribute('data-testid'), g.querySelectorAll('button').length]),
			)
		expect(groups).toEqual([
			['palette-group-base-turf', 2],
			['palette-group-crew', 7],
			['palette-group-forum', 10],
			['palette-group-person', 4],
			['palette-group-annotation', 3],
			// The three tiles of the Facilitation tools group (the Frame tile since `frames`), the
			// Legend, Cards and Import image buttons after them (spec `legend`, spec `unfix-cards`,
			// spec `image-import`).
			['palette-group-facilitation', 6],
			// The six free shapes close the palette.
			['palette-group-shapes', 6],
		])
		expect(keys.slice(0, 2)).toEqual(['baseStronglyAligned', 'turfTeamOfTeams'])
		expect(keys.slice(-9, -6)).toEqual(['postIt', 'text', 'frame'])
		expect(keys.slice(-6)).toEqual([
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			'shapeStart',
			'shapeSubprocess',
		])
		// No tile for the connector (connectors-model).
		expect(keys).not.toContain('connector')
	})

	test('A hidden kind keeps its definition', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400, { kind: 'base' }),
				{ id: 'T', kind: 'turf', x: 700, y: 100, w: 393, h: 112 },
			],
		})
		// Both are drawn from their definitions: the ellipse of the Fully Integrated Base, and the
		// grey band with the fence of the old Turf.
		expect(await part(page, 'A', 'body').evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		await expect(part(page, 'A', 'body')).not.toHaveAttribute('stroke-dasharray', /./)
		await expect(part(page, 'T', 'body')).toHaveAttribute('fill', '#d9d9d9')
		await expect(part(page, 'T', 'icon')).toHaveAttribute('data-icon', 'turf')
		// The palette holds no tile for either kind.
		for (const kind of ['base', 'turf']) {
			await expect(page.getByTestId(`palette-${kind}`), kind).toHaveCount(0)
		}
	})

	test('A Turf type is a row like the old Turf', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', { x: 640, y: 360 })
		const turfId = await makeTurf(page, 'turfHouse', { x: 640, y: 360 })
		expect((await readShape(page, turfId)).parent).toBe(baseId)
		const before = await readShape(page, turfId)
		// Empty the selection first, so that no handle of the Turf is under the press, then grab a
		// point of the band away from the top edge.
		await click(page, { x: 1050, y: 100 })
		await drag(
			page,
			{ x: before.x + before.w / 2 - 100, y: before.y + 12 },
			{ x: before.x + before.w / 2 - 60, y: before.y + 32 },
		)
		expect(await readShape(page, turfId)).toMatchObject({ x: before.x + 40, y: before.y + 20 })
		// It moves with its Base.
		const base = await readShape(page, baseId)
		await drag(
			page,
			{ x: base.x, y: base.y + base.h / 2 },
			{ x: base.x + 60, y: base.y + base.h / 2 },
		)
		expect(await readShape(page, turfId)).toMatchObject({ x: before.x + 100 })
	})

	test('Each avatar kind is a row like the first', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', { x: 640, y: 360 })
		const ids: string[] = []
		for (const [i, kind] of [
			'avatar',
			'avatarSlightlySmiling',
			'avatarRobot',
			'avatarLead',
		].entries()) {
			ids.push(await make(page, kind, { x: 500 + i * 60, y: 300 }))
		}
		for (const id of ids) {
			expect((await readShape(page, id)).parent, id).toBe(baseId)
		}
		for (const id of ids) {
			// Empty the selection first, so that the toolbar of one avatar is not under the press
			// that grabs the next one.
			await click(page, { x: 1050, y: 100 })
			const before = await readShape(page, id)
			await dragShapeBy(page, id, { x: 20, y: 20 })
			expect(await readShape(page, id), id).toMatchObject({
				x: before.x + 20,
				y: before.y + 20,
			})
			expect(await selectedIds(page)).toEqual([id])
		}
		const before = await Promise.all(ids.map((id) => readShape(page, id)))
		const base = await readShape(page, baseId)
		await drag(
			page,
			{ x: base.x, y: base.y + base.h / 2 },
			{ x: base.x + 60, y: base.y + base.h / 2 },
		)
		for (const [i, id] of ids.entries()) {
			expect(await readShape(page, id)).toMatchObject({ x: (before[i]?.x ?? 0) + 60 })
		}
	})

	test('A star is a contained shape that contains nothing and is hit on its whole surface', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), bar('C', 'A', 150, 200, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		const star = await make(page, 'starMaintenance', { x: 300, y: 222 })
		expect((await readShape(page, star)).parent).toBe('C')
		// Dragged, the star moves alone.
		const start = await readShape(page, star)
		await dragShapeBy(page, star, { x: 60, y: 0 })
		expect(await readShape(page, star)).toMatchObject({ x: start.x + 60, y: start.y })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 200 })
		// The Crew bar, dragged, takes it along.
		await drag(page, { x: 200, y: 222 }, { x: 200, y: 282 })
		expect(await readShape(page, star)).toMatchObject({ x: start.x + 60, y: start.y + 60 })
		// Nothing dropped on it becomes its member: it contains nothing.
		const moved = await readShape(page, star)
		const person = await make(page, 'avatar', { x: moved.x + 14, y: moved.y + 14 })
		expect((await readShape(page, person)).parent).toBe('C')
	})

	test('A lifecycle badge is a contained shape that contains nothing and is hit on its whole surface', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), bar('C', 'A', 150, 200, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		const badge = await make(page, 'lifecycleBadge', { x: 300, y: 222 })
		expect((await readShape(page, badge)).parent).toBe('C')
		// Dragged, the badge moves alone.
		const start = await readShape(page, badge)
		await dragShapeBy(page, badge, { x: 60, y: 0 })
		expect(await readShape(page, badge)).toMatchObject({ x: start.x + 60, y: start.y })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 200 })
		// The Crew bar, dragged, takes it along.
		await drag(page, { x: 200, y: 222 }, { x: 200, y: 282 })
		expect(await readShape(page, badge)).toMatchObject({ x: start.x + 60, y: start.y + 60 })
		// Nothing dropped on it becomes its member: it contains nothing.
		const moved = await readShape(page, badge)
		const person = await make(page, 'avatar', { x: moved.x + 14, y: moved.y + 14 })
		expect((await readShape(page, person)).parent).toBe('C')
	})

	test('A teaming option is a contained shape that contains nothing and is hit on its whole surface', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 400), bar('C', 'A', 150, 200, 452, 44)],
			settings: { nonOverlap: true, guides: false },
		})
		const team = await make(page, 'teamSteady', { x: 300, y: 222 })
		expect((await readShape(page, team)).parent).toBe('C')
		// Dragged, the stamp moves alone.
		const start = await readShape(page, team)
		await dragShapeBy(page, team, { x: 60, y: 0 })
		expect(await readShape(page, team)).toMatchObject({ x: start.x + 60, y: start.y })
		expect(await readShape(page, 'C')).toMatchObject({ x: 150, y: 200 })
		// The Crew bar, dragged, takes it along.
		await drag(page, { x: 200, y: 222 }, { x: 200, y: 282 })
		expect(await readShape(page, team)).toMatchObject({ x: start.x + 60, y: start.y + 60 })
		// Nothing dropped on it becomes its member: it contains nothing.
		const moved = await readShape(page, team)
		const person = await make(page, 'avatar', { x: moved.x + 28, y: moved.y + 14 })
		expect((await readShape(page, person)).parent).toBe('C')
	})

	test('A free shape is hit on its whole surface', async ({ page }) => {
		// The Post-it is the only free kind: hit on its whole surface, like any contained shape.
		await seed(page, { shapes: [postIt('P', 200, 200, 300, 120)] })
		await click(page, { x: 350, y: 260 })
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('A Turf is hit on its whole surface', async ({ page }) => {
		await seed(page, { shapes: [turf('T', 200, 200, 300, 120)] })
		await click(page, { x: 350, y: 260 })
		expect(await selectedIds(page)).toEqual(['T'])
	})

	test('A container is hit inside its outline', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		// The middle of the ellipse, away from its members (there are none).
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
	})

	test('A Turf contains the shapes drawn inside it', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 300, 120), bar('C', 'T', 150, 130, 200, 40)],
			settings: { nonOverlap: false },
		})
		await dragShapeBy(page, 'T', { x: 60, y: 40 }, { x: 400, y: 110 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 160, y: 140 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 210, y: 170 })
	})

	test('A contained shape moves without its container', async ({ page }) => {
		await seed(page, {
			shapes: [turf('T', 100, 100, 300, 120), bar('C', 'T', 150, 130, 200, 40)],
			settings: { nonOverlap: false },
		})
		await dragShapeBy(page, 'C', { x: 60, y: 40 })
		expect(await readShape(page, 'C')).toMatchObject({ x: 210, y: 170 })
		expect(await readShape(page, 'T')).toMatchObject({ x: 100, y: 100 })
	})

	test('The Post-it is the only kind that can have no parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 400, 400), bar('C', 'A', 150, 200, 200, 40)],
		})
		await armTool(page, 'postIt')
		await click(page, { x: 250, y: 220 })
		const made = (await readShapes(page)).find((s) => s.kind === 'postIt')
		expect(made?.parent ?? null).toBeNull()
	})

	test('The legend is the other kind that has no parent', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100, 600, 500), bar('C', 'A', 150, 300, 452, 44)],
		})
		// Center the view on the Crew bar, which lies inside the Base.
		await setCamera(page, { x: 376 - 640, y: 322 - 360, zoom: 1 })
		await page.getByTestId('palette-legend').click()
		const made = (await readShapes(page)).find((s) => s.kind === 'legend')
		expect(made).toBeDefined()
		expect(made?.parent ?? null).toBeNull()
	})

	test('Only the legend has an automatic size', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// Includes Start and Subprocess.
		expect(kinds).toHaveLength(53)
		expect(kinds.filter((d) => d.layout).map((d) => d.key)).toEqual(['legend'])
		expect(kinds.filter((d) => d.unique).map((d) => d.key)).toEqual(['legend'])
	})

	test('The legend lists the kinds that stand for a symbol', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const listed = kinds.filter((d) => d.legendHeading).map((d) => d.family)
		expect(new Set(listed)).toEqual(
			new Set(['base', 'turf', 'crew', 'forum', 'annotation', 'teaming']),
		)
		const stated = (key: string) => kinds.find((d) => d.key === key)?.legendHeading
		expect(stated('lifecycleBadge')).toBe('stage')
		expect(stated('starDisruption')).toBe('star')
		for (const key of ['shapeStart', 'shapeSubprocess']) {
			expect(
				kinds.some((d) => d.key === key),
				key,
			).toBe(true)
		}
		for (const key of [
			'avatar',
			'avatarLead',
			'postIt',
			'text',
			'legend',
			'image',
			'card',
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			'shapeStart',
			'shapeSubprocess',
			'connector',
			'frame',
		]) {
			expect(stated(key), key).toBeUndefined()
		}
		expect(kinds.filter((d) => d.legendHeading)).toHaveLength(44 - 5 - 4)
	})

	test('A free shape carries no members and has no footprint', async ({ page }) => {
		await seed(page, {
			shapes: [base('A', 100, 100), postIt('P', 350, 150, 100, 100)],
			settings: { nonOverlap: true },
		})
		await dragShapeBy(page, 'P', { x: -300, y: 0 })
		expect(await readShape(page, 'P')).toMatchObject({ x: 50, y: 150 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100 })
	})

	test('A free shape moves alone', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100),
				bar('m1', 'A', 150, 180, 100, 40),
				postIt('P', 140, 120, 120, 150),
			],
			// The test is about the free shape moving alone, not about the alignment lines.
			settings: { nonOverlap: true, guides: false },
		})
		await dragShapeBy(page, 'P', { x: 400, y: 0 }, { x: 200, y: 250 })
		expect(await readShape(page, 'P')).toMatchObject({ x: 540, y: 120 })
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
				freeText('X', 600, 500, { text: 'Plan' }),
			],
		})
		// Each kind carries text now: the outline of a Base, a Crew, a Turf, a Forum and a post-it.
		// The point of the Base is on its outline at 45 degrees, away from its eight handles: the
		// second click of the double click lands on a selected Base.
		for (const [at, opens] of [
			[{ x: 270.71, y: 129.29 }, 'A'],
			[{ x: 200, y: 200 }, 'm1'],
			[{ x: 700, y: 150 }, 'T'],
			[{ x: 970, y: 200 }, 'F'],
			[{ x: 700, y: 400 }, 'P'],
			// Away from the bottom connection handle of the selected Post-it, at (700, 514), which a
			// press now draws from (spec `connectors`, change `connectors-draw`).
			[{ x: 650, y: 510 }, 'X'],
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

	test('A star is the only kind whose box stays square', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 300, 100, 200, 60),
				postIt('P', 300, 300, 200, 200),
				{ id: 'S', kind: 'starMaintenance', x: 700, y: 300, w: 28, h: 28 },
			],
			settings: { nonOverlap: true, guides: false },
		})
		// The same drag of the bottom right handle for each.
		for (const [id, at, corner] of [
			['C', { x: 400, y: 130 }, { x: 500, y: 160 }],
			['P', { x: 400, y: 400 }, { x: 500, y: 500 }],
			['S', { x: 714, y: 314 }, { x: 728, y: 328 }],
		] as const) {
			await click(page, at)
			expect(await selectedIds(page)).toEqual([id])
			await drag(page, corner, { x: corner.x + 40, y: corner.y + 10 })
		}
		expect(await readShape(page, 'C')).toMatchObject({ w: 240, h: 70 })
		expect(await readShape(page, 'P')).toMatchObject({ w: 240, h: 210 })
		const star = await readShape(page, 'S')
		expect(star.w).toBeCloseTo(star.h, 9)
		expect(star.w).toBeGreaterThan(28)
	})

	test('A teaming option keeps its box at two to one', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'S', kind: 'teamSteady', x: 700, y: 300, w: 56, h: 28 }],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 728, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		await drag(page, { x: 756, y: 328 }, { x: 796, y: 338 })
		const team = await readShape(page, 'S')
		expect(team.w).toBeCloseTo(2 * team.h, 9)
		expect(team.w).toBeGreaterThan(56)
		// It is not a square, as a star is.
		expect(team.w).not.toBeCloseTo(team.h, 3)
	})

	test('A lifecycle badge keeps its box square like a star', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'S', kind: 'lifecycleBadge', x: 700, y: 300, w: 28, h: 28, number: 1 }],
			settings: { nonOverlap: true, guides: false },
		})
		await click(page, { x: 714, y: 314 })
		expect(await selectedIds(page)).toEqual(['S'])
		await drag(page, { x: 728, y: 328 }, { x: 768, y: 338 })
		const badge = await readShape(page, 'S')
		expect(badge.w).toBeCloseTo(badge.h, 9)
		expect(badge.w).toBeGreaterThan(28)
	})

	test('Only the lifecycle badge carries a number', async ({ page }) => {
		await make(page, 'lifecycleBadge', { x: 400, y: 300 })
		await make(page, 'starMaintenance', { x: 600, y: 300 })
		const saved = readTtufx((await saveFile(page)).bytes)
		const [badge, star] = saved.document.shapes as unknown as Record<string, unknown>[]
		expect(badge).toMatchObject({ kind: 'lifecycleBadge', number: 1 })
		expect(star).toMatchObject({ kind: 'starMaintenance' })
		expect(Object.keys(star ?? {})).not.toContain('number')
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		expect(kinds.filter((d) => d.numbered).map((d) => d.key)).toEqual(['lifecycleBadge'])
	})

	test('Only a kind whose definition says so draws a marker', async ({ page }) => {
		// Every kind of the table at a box under the threshold: the Base alone becomes a marker.
		await seed(page, {
			shapes: [
				base('B', 100, 100, 40, 40),
				{ id: 'T', kind: 'turfTeamOfTeams', x: 200, y: 100, w: 40, h: 40 },
				{ id: 'C', kind: 'crewBar', x: 300, y: 100, w: 40, h: 40 },
				{ id: 'F', kind: 'forumMarket', x: 400, y: 100, w: 40, h: 40 },
				{ id: 'V', kind: 'avatar', x: 500, y: 100, w: 40, h: 40 },
				postIt('P', 600, 100, 40, 40),
				freeText('X', 700, 100, { w: 40, h: 20.8, text: 'Plan' }),
				{ id: 'S', kind: 'starMaintenance', x: 800, y: 100, w: 40, h: 40 },
				{ id: 'L', kind: 'lifecycleBadge', x: 900, y: 100, w: 40, h: 40, number: 1 },
			],
		})
		expect(await markerOf(page, 'B')).toBe(true)
		for (const id of ['T', 'C', 'F', 'V', 'P', 'X', 'S', 'L']) {
			expect(await markerOf(page, id), id).toBe(false)
		}
	})

	test('The image is painted on top of the free stack and above the avatars', async ({ page }) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				bar('C', undefined, c.x - 300, c.y - 22, 600, 44),
				{ id: 'V', kind: 'avatar', x: c.x - 200, y: c.y - 16, w: 32, h: 32 },
				postIt('P', c.x + 200, c.y + 100),
			],
		})
		await importImages(page, [png200x100()])
		const order = (await readShapes(page)).map((s) => s.id)
		const image = (await readShapes(page)).find((s) => s.kind === 'image')?.id ?? ''
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('C'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('V'))
		expect(order.indexOf(image)).toBeGreaterThan(order.indexOf('P'))
		const drawn = await drawnOrder(page)
		expect(drawn.indexOf(image)).toBeGreaterThan(drawn.indexOf('P'))
	})

	test('The definitions hold the rank of the free stack and the former ranks', async ({ page }) => {
		const defs = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const former: Record<string, number> = {
			postIt: 100,
			text: 110,
			image: 90,
			card: 90,
			legend: 100,
			shapeOval: 100,
			shapeRect: 100,
			shapeDiamond: 100,
			shapeTriangle: 100,
			shapeStart: 100,
			shapeSubprocess: 100,
			// The connector is new (connectors-model): no document before the free stack holds one.
			connector: 100,
		}
		for (const [key, rank] of Object.entries(former)) {
			const d = defs.find((x) => x.key === key)
			expect(d?.layer, key).toBe(100)
			expect(d?.legacyLayer, key).toBe(rank)
		}
		// The frame holds the rank 10, the lowest of the table, with the former rank 10 (frames).
		const frame = defs.find((x) => x.key === 'frame')
		expect(frame?.layer).toBe(10)
		expect(frame?.legacyLayer).toBe(10)
		expect(Math.min(...defs.filter((x) => x.key !== 'frame').map((x) => x.layer))).toBe(20)
		for (const d of defs.filter((x) => !(x.key in former) && x.key !== 'frame')) {
			expect(d.layer, d.key).toBeLessThanOrEqual(80)
			expect(d.legacyLayer, d.key).toBe(d.layer)
		}
	})
})

test.describe('Every kind has one definition in the table', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	const SHAPES = [
		'shapeOval',
		'shapeRect',
		'shapeDiamond',
		'shapeTriangle',
		'shapeStart',
		'shapeSubprocess',
	]

	test('The four free shapes are drawn by a drag with their proportion', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const drawn = kinds.filter((d) => d.draw)
		expect(drawn.map((d) => d.key)).toEqual(SHAPES)
		const ratio = (key: string) => kinds.find((d) => d.key === key)?.draw?.ratio
		expect(ratio('shapeOval')).toBe(1)
		expect(ratio('shapeRect')).toBe(1)
		expect(ratio('shapeDiamond')).toBe(1)
		expect(ratio('shapeTriangle')).toBeCloseTo(2 / Math.sqrt(3), 9)
		expect(ratio('shapeStart')).toBe(1)
		expect(ratio('shapeSubprocess')).toBe(1)
		expect(drawn.filter((d) => d.draw?.cornerRadius).map((d) => d.key)).toEqual([
			'shapeRect',
			'shapeSubprocess',
		])
		// The default radius 4 of the rectangle (spec `shape-definitions` changed by shape-style).
		expect(drawn.map((d) => d.draw?.radius)).toEqual([0, 4, 0, 0, 0, 4])
		// The frame is drawn by a drag too, with the ratio of the document and no proportion of
		// its own (frames).
		const frame = kinds.find((d) => d.key === 'frame')
		expect(frame?.draw).toBeUndefined()
		expect(frame?.frame).toBeDefined()
	})

	test('A free shape is a contained free element that contains nothing', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		for (const key of SHAPES) {
			const d = kinds.find((x) => x.key === key)
			expect(d, key).toBeDefined()
			expect(d?.role, key).toMatchObject({
				contained: true,
				contains: false,
				hit: 'surface',
				footprint: false,
			})
			expect(d?.legendHeading, key).toBeUndefined()
			expect(d?.layer, key).toBe(100)
		}
	})

	test('The connector is a free element hit on its line that is never contained', async ({
		page,
	}) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const d = kinds.find((x) => x.key === 'connector')
		expect(d).toBeDefined()
		expect(d?.role).toEqual({
			contained: false,
			contains: false,
			hit: 'line',
			peer: false,
			footprint: false,
		})
		expect(d?.legendHeading).toBeUndefined()
		expect(d?.style.shadow).toBe(false)
		expect(d?.rotatable).toBe(false)
		// Spec `shape-definitions` changed by `connector-label` (design D1): a text placed on its
		// line with a fixed font, the short toolbar and no vertical alignment.
		expect(d?.text?.placement).toEqual({ type: 'onLine', maxWidth: 200 })
		expect(d?.text?.minFont).toBe(d?.text?.maxFont)
		expect(d?.text?.shortToolbar).toBe(true)
		expect(d?.text?.verticalAlign).toBeUndefined()
		expect(d?.resize).toBeUndefined()
		expect(d?.inPalette).toBe(false)
		expect(d?.connectable).toBe(false)
		expect(d?.layer).toBe(100)
	})

	test('The connectable kinds are the elements and not the markers', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const connectable = kinds.filter((d) => d.connectable)
		expect(new Set(connectable.map((d) => d.family))).toEqual(
			new Set(['base', 'turf', 'crew', 'forum', 'shape', 'note']),
		)
		// The four Bases, five Turfs, seven Crews, ten Forums, six free shapes, and in the Note
		// family the image, the card, the Post-it and the free text (not the legend).
		expect(connectable).toHaveLength(4 + 5 + 7 + 10 + 6 + 4)
		expect(
			connectable
				.filter((d) => d.family === 'note')
				.map((d) => d.key)
				.sort(),
		).toEqual(['card', 'image', 'postIt', 'text'])
		for (const d of kinds.filter((x) =>
			['person', 'annotation', 'teaming', 'connector', 'frame'].includes(x.family),
		)) {
			expect(d.connectable, d.key).toBe(false)
		}
		expect(kinds.find((d) => d.key === 'legend')?.connectable).toBe(false)
		expect(kinds.find((d) => d.key === 'avatarSmiling')?.connectable).toBe(false)
		expect(kinds.find((d) => d.key === 'frame')?.connectable).toBe(false)
	})

	test('The frame is a marker hit on its line that is never contained', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const d = kinds.find((x) => x.key === 'frame')
		expect(d).toBeDefined()
		expect(d?.role).toEqual({
			contained: false,
			contains: false,
			hit: 'band',
			peer: false,
			footprint: false,
		})
		expect(d?.legendHeading).toBeUndefined()
		expect(d?.style.shadow).toBe(false)
		expect(d?.rotatable).toBe(false)
		expect(d?.connectable).toBe(false)
		expect(d?.inPalette).toBe(true)
		expect(d?.layer).toBe(10)
		expect(d?.resize?.minW).toBe(160)
		expect(d?.resize?.cornersOnly).toBe(true)
		expect(d?.frame).toEqual({ defaultHeight: 720, minWidth: 160, band: 6 })
		// The tile of the frame is in the palette.
		await expect(page.getByTestId('palette-frame')).toBeVisible()
	})

	test('A free shape keeps its default style in its definition', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		for (const key of SHAPES) {
			const d = kinds.find((x) => x.key === key)
			expect(d?.style, key).toMatchObject({
				stroke: '#000000',
				fill: key === 'shapeStart' ? '#000000' : '#ffffff',
				strokeWidth: 3,
			})
			expect(d?.style.dash ?? null, key).toBeNull()
			expect(d?.draw?.radius, key).toBe(['shapeRect', 'shapeSubprocess'].includes(key) ? 4 : 0)
		}
	})
})

test.describe('A definition says whether the text of a kind offers a vertical alignment', () => {
	test('The free shapes opt in with middle', async ({ page }) => {
		await openEditor(page)
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		for (const key of [
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			'shapeSubprocess',
		]) {
			const d = kinds.find((x) => x.key === key)
			expect(d?.text?.verticalAlign, key).toBe('middle')
		}
		const start = kinds.find((d) => d.key === 'shapeStart')
		expect(start?.text?.placement?.type).toBe('below')
		expect(start?.text?.verticalAlign).toBeUndefined()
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

	test('A Base is drawn with the fill of its shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('F', 100, 100, 200, 200, { kind: 'baseStronglyAligned', fill: '#a6a6a6' }),
				base('E', 400, 100, 200, 200, { kind: 'baseStronglyAligned' }),
			],
		})
		await expect(part(page, 'F', 'fill')).toHaveAttribute('fill', '#a6a6a6')
		await expect(part(page, 'F', 'body')).toHaveAttribute('stroke-dasharray', '14 8')
		await expect(part(page, 'E', 'fill')).toHaveCount(0)
		await expect(part(page, 'E', 'body')).toHaveAttribute('fill', 'none')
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

	test('Every Turf type is drawn by the same figure', async ({ page }) => {
		const drawings: string[] = []
		for (const kind of ['turfTeamOfTeams', 'turfHouse', 'turfProductArea', 'turfBusinessUnit']) {
			const id = await makeTurf(page, kind, { x: 300, y: 560 })
			const body = part(page, id, 'body')
			await expect(body, kind).toHaveAttribute('fill', '#d9d9d9')
			await expect(body, kind).toHaveAttribute('stroke', '#bfbfbf')
			drawings.push((await body.getAttribute('data-part')) ?? '')
			// Only the pictogram differs.
			await expect(part(page, id, 'icon'), kind).toHaveCount(1)
		}
		expect(drawings).toEqual(['body', 'body', 'body', 'body'])
	})

	test('A post-it is a pale yellow square', async ({ page }) => {
		const rect = part(page, 'P', 'body')
		await expect(rect).toHaveAttribute('fill', '#fff3a0')
		await expect(rect).toHaveAttribute('stroke', '#d9c24a')
		expect(Number((await rect.getAttribute('rx')) ?? 0)).toBe(0)
	})

	test('A Post-it is drawn with the fill of its shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'P', kind: 'postIt', x: 300, y: 300, w: 200, h: 200, fill: '#ffd1dc' },
				postIt('Q', 600, 300, 200, 200),
			],
		})
		const filled = part(page, 'P', 'body')
		await expect(filled).toHaveAttribute('fill', '#ffd1dc')
		// The border of a coloured note is a tone of its fill, darker than it.
		const stroke = (await filled.getAttribute('stroke')) ?? ''
		const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
		channels(stroke).forEach((channel, i) => {
			expect(channel).toBeLessThan(channels('#ffd1dc')[i] ?? 0)
		})
		// A note with no colour keeps the pair of its kind.
		await expect(part(page, 'Q', 'body')).toHaveAttribute('fill', '#fff3a0')
		await expect(part(page, 'Q', 'body')).toHaveAttribute('stroke', '#d9c24a')
	})

	test('A star is an 8-point star with a white letter', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'S', kind: 'starImprovement', x: 400, y: 300, w: 28, h: 28 }],
		})
		const body = part(page, 'S', 'body')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('polygon')
		await expect(body).toHaveAttribute('fill', '#c29506')
		await expect(body).toHaveAttribute('stroke', '#000')
		expect(((await body.getAttribute('points')) ?? '').trim().split(/\s+/)).toHaveLength(16)
		await expect(part(page, 'S', 'letter')).toHaveText('I')
		await expect(part(page, 'S', 'letter')).toHaveAttribute('fill', '#ffffff')
		await expect(page.getByTestId('shape-S').locator('rect, ellipse')).toHaveCount(0)
	})

	test('A lifecycle badge is a disc with a white number', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'S', kind: 'lifecycleBadge', x: 400, y: 300, w: 28, h: 28, number: 4 }],
		})
		const disc = part(page, 'S', 'badge-disc')
		expect(await disc.evaluate((n) => n.tagName.toLowerCase())).toBe('circle')
		await expect(disc).toHaveAttribute('fill', '#033d61')
		await expect(part(page, 'S', 'badge-number')).toHaveText('4')
		await expect(part(page, 'S', 'badge-number')).toHaveAttribute('fill', '#ffffff')
		await expect(part(page, 'S', 'badge-icon')).toHaveCount(1)
		await expect(part(page, 'S', 'body')).toHaveCount(0)
		await expect(page.getByTestId('shape-S').locator('rect, polygon')).toHaveCount(0)
	})

	test('A teaming option is a circle with dots and two arrows', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'S', kind: 'teamDynamic', x: 400, y: 300, w: 56, h: 28 }],
		})
		const circle = part(page, 'S', 'team-circle')
		expect(await circle.evaluate((n) => n.tagName.toLowerCase())).toBe('circle')
		await expect(circle).toHaveAttribute('data-dashed', 'true')
		await expect(circle).toHaveAttribute('stroke-dasharray', /\d/)
		await expect(part(page, 'S', 'team-dot')).toHaveCount(4)
		const arrows = part(page, 'S', 'team-arrow')
		await expect(arrows).toHaveCount(2)
		const lengths = await arrows.evaluateAll((nodes) =>
			nodes.map((n) => Number(n.getAttribute('data-length'))),
		)
		expect(lengths[0]).toBeCloseTo(17.5, 9)
		expect(lengths[1]).toBeCloseTo(17.5, 9)
		await expect(
			page.getByTestId('shape-S').locator('rect, polygon[data-part="body"]'),
		).toHaveCount(0)
		await expect(part(page, 'S', 'letter')).toHaveCount(0)
		await expect(part(page, 'S', 'badge-disc')).toHaveCount(0)
	})

	test('A Base under the threshold is drawn as its marker', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('A', 100, 100, 40, 40, { kind: 'baseStronglyAligned' }),
					text: 'Sales',
				},
			],
		})
		// A ring with long dashes, a house inside it and the name below: not a filled ellipse with
		// a label at the top (spec `base-marker`, B4 of `docs/business_needs/unfix/17-regles-implicites.md`).
		expect(await markerOf(page, 'A')).toBe(true)
		await expect(part(page, 'A', 'body')).toHaveAttribute('stroke-dasharray', '14 8')
		await expect(part(page, 'A', 'body')).toHaveAttribute('fill', 'none')
		await expect(part(page, 'A', 'icon')).toHaveCount(1)
		await expect(part(page, 'A', 'label')).toHaveCount(1)
		const name = await nameBoxOf(page, 'A')
		const ring = await part(page, 'A', 'body').boundingBox()
		if (!name || !ring) throw new Error('the marker is not drawn')
		expect(name.y).toBeGreaterThanOrEqual(ring.y + ring.height - 1)
	})
})

test.describe('The Base keeps its ellipse in any box', () => {
	/** The box of the pictogram of a shape, in document units, from the shape's own origin. */
	async function iconBox(page: import('@playwright/test').Page, id: string) {
		const icon = part(page, id, 'icon')
		const [x, y, w, h] = await Promise.all(
			['x', 'y', 'width', 'height'].map(async (a) => Number(await icon.getAttribute(a))),
		)
		return { x: x ?? 0, y: y ?? 0, w: w ?? 0, h: h ?? 0 }
	}

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A resized Base keeps the outline pattern of its type', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'S', kind: 'baseStronglyAligned', x: 100, y: 100, w: 200, h: 200 },
				{ id: 'G', kind: 'baseFullySegregated', x: 500, y: 100, w: 200, h: 200 },
			],
		})
		for (const id of ['S', 'G']) {
			const s = await readShape(page, id)
			await click(page, { x: s.x, y: s.y + s.h / 2 })
			expect(await selectedIds(page)).toEqual([id])
			// The right handle widens it: the box is no longer 1 : 1 and the type does not change.
			await drag(page, { x: s.x + s.w, y: s.y + s.h / 2 }, { x: s.x + s.w + 150, y: s.y + s.h / 2 })
			expect((await readShape(page, id)).w).toBe(s.w + 150)
			await click(page, { x: 900, y: 650 })
			expect(await selectedIds(page)).toEqual([])
		}
		expect(await readShape(page, 'S')).toMatchObject({ kind: 'baseStronglyAligned' })
		expect(await readShape(page, 'G')).toMatchObject({ kind: 'baseFullySegregated' })
		// The long dashes of the Strongly Aligned Base, the dots of the Fully Segregated one.
		await expect(part(page, 'S', 'body')).toHaveAttribute('stroke-dasharray', '14 8')
		await expect(part(page, 'G', 'body')).toHaveAttribute('stroke-dasharray', '0.1 5')
		await expect(part(page, 'G', 'body')).toHaveAttribute('stroke-linecap', 'round')
		for (const id of ['S', 'G']) {
			expect(await part(page, id, 'body').evaluate((n) => n.tagName.toLowerCase())).toBe('ellipse')
		}
	})

	test('A Base made tall keeps its house at the bottom', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 416, 400)] })
		// The camera keeps the drag out of the band of the bottom edge, where the board would
		// scroll by itself (spec `board-interaction`).
		await setCamera(page, { x: 0, y: 100, zoom: 1 })
		const before = await iconBox(page, 'A')
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 308, y: 500 }, { x: 308, y: 700 })
		expect(await readShape(page, 'A')).toMatchObject({ x: 100, y: 100, w: 416, h: 600 })
		const after = await iconBox(page, 'A')
		expect([after.w, after.h]).toEqual([before.w, before.h])
		expect(after.x + after.w / 2).toBeCloseTo(208, 6)
		expect(after.y + after.h / 2).toBeCloseTo(600, 6)
	})

	test('A resized Base keeps its place in the layering', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 400, 400),
				bar('m1', 'A', 150, 180, 100, 40),
				postIt('P', 300, 300),
			],
		})
		expect(await drawnOrder(page)).toEqual(['A', 'm1', 'P'])
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual(['A'])
		await drag(page, { x: 500, y: 500 }, { x: 600, y: 600 })
		expect((await readShape(page, 'A')).w).toBeGreaterThan(400)
		expect(await drawnOrder(page)).toEqual(['A', 'm1', 'P'])
	})

	test('Crossing the threshold changes no field of a Base', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					...base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned', fill: '#bfbfbf' }),
					iconFill: '#6c3faf',
					font: 'lora',
					text: 'Payments',
				},
			],
		})
		const before = await readShape(page, 'A')
		await click(page, outlineOf(await readShape(page, 'A')))
		// Down under the threshold, then back to 96 on both sides.
		await drag(page, { x: 516, y: 500 }, { x: 140, y: 140 })
		expect(await markerOf(page, 'A')).toBe(true)
		const shrunk = await readShape(page, 'A')
		for (const field of ['kind', 'fill', 'iconFill', 'font', 'text'] as const) {
			expect(shrunk[field], field).toEqual(before[field])
		}
		// The marker is 64 by 64 at (88, 88) since the release: its bottom right handle is at (152, 152).
		await drag(page, { x: 152, y: 152 }, { x: 184, y: 184 })
		const grown = await readShape(page, 'A')
		expect(await markerOf(page, 'A')).toBe(false)
		expect(grown).toMatchObject({ w: 96, h: 96 })
		for (const field of ['kind', 'fill', 'iconFill', 'font', 'text'] as const) {
			expect(grown[field], field).toEqual(before[field])
		}
	})
})

test.describe('Kinds are drawn from their definition', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The free text follows the two layout modes of its definition', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		await page.keyboard.type('Plan')
		await page.keyboard.press('Escape')
		const created = (await readShapes(page))[0]
		const id = created?.id ?? ''
		// The auto mode: the fixed font size of 16 and the height of the wrapped text.
		expect(await fontSizeOf(page, id)).toBe(16)
		expect(created?.h).toBeCloseTo(20.8, 1)
		expect(created?.textFit).toBeUndefined()
		// A height handle enters the fit mode: a fitted font between 8 and 72.
		await click(page, { x: 400, y: 300 })
		await drag(page, { x: 400, y: 310.4 }, { x: 400, y: 410.4 })
		const fitted = await readShape(page, id)
		const size = (await fontSizeOf(page, id)) ?? 0
		expect(fitted.textFit).toBe(true)
		expect(Number.isInteger(size)).toBe(true)
		expect(size).toBeGreaterThanOrEqual(8)
		expect(size).toBeLessThanOrEqual(72)
	})

	test('A free text is its text alone', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Plan' })] })
		// Not selected: only the text is drawn, with no filled surface and no outline.
		await expect(page.getByTestId('text-T')).toHaveText('Plan')
		await expect(page.getByTestId('shape-T').locator('rect, ellipse')).toHaveCount(0)
		await expect(part(page, 'T', 'body')).toHaveCount(0)
		// Selected: the text and the usual selection outline.
		await click(page, { x: 200, y: 110 })
		expect(await selectedIds(page)).toEqual(['T'])
		await expect(page.getByTestId('selection-T')).toHaveCount(1)
		await expect(page.getByTestId('text-T')).toHaveText('Plan')
		await expect(part(page, 'T', 'body')).toHaveCount(0)
	})

	test('A free text is created one line high', async ({ page }) => {
		await armTool(page, 'text')
		await click(page, { x: 400, y: 300 })
		const created = (await readShapes(page))[0]
		expect(created?.kind).toBe('text')
		expect(created?.w).toBe(200)
		expect(created?.h).toBeCloseTo(20.8, 1)
	})
})

test.describe('A definition says whether a kind is a Crew or a Forum for the carrying rule', () => {
	const CREWS = [
		'crewBar',
		'crewCapability',
		'crewExperience',
		'crewFacilitation',
		'crewGovernance',
		'crewPartnership',
		'crewPlatform',
	]
	const FORUMS = [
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
	]

	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Every Crew and every Forum says it', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		// Includes Start and Subprocess.
		expect(kinds).toHaveLength(53)
		const peers = kinds
			.filter((d) => d.role.peer)
			.map((d) => d.key)
			.sort()
		expect(peers).toEqual([...CREWS, ...FORUMS].sort())
		// Start and Subprocess are also non-peers.
		expect(kinds.filter((d) => !d.role.peer)).toHaveLength(36)
	})

	test('A kind of the class leaves its inner Crews in place', async ({ page }) => {
		for (const kind of FORUMS) {
			await seed(page, {
				shapes: [
					{ id: 'O', kind, x: 100, y: 100, w: 600, h: 400 },
					bar('C', 'O', 300, 200, 200, 40),
				],
				settings: { nonOverlap: false, guides: false },
			})
			await drag(page, { x: 150, y: 450 }, { x: 210, y: 450 })
			expect(await readShape(page, 'O'), kind).toMatchObject({ x: 160, y: 100 })
			expect(await readShape(page, 'C'), kind).toMatchObject({ x: 300, y: 200 })
		}
	})

	test('The property is not in the file', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'O', kind: 'forumMarket', x: 100, y: 100, w: 600, h: 400 },
				bar('C', 'O', 300, 200, 200, 40),
			],
		})
		const saved = await saveFile(page)
		const file = readTtufx(saved.bytes)
		expect(JSON.stringify(file.document)).not.toContain('peer')
		const opened = await openFile(page, saved.bytes, saved.name)
		expect((await readDocument(opened)).shapes).toEqual((await readDocument(page)).shapes)
		expect(JSON.stringify(await readDocument(opened))).not.toContain('peer')
	})
})

test.describe('Every kind has one definition in the table (cards)', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The card is a contained shape that contains nothing and is hit on its whole surface', async ({
		page,
	}) => {
		const c = await viewCenter(page)
		await seed(page, {
			shapes: [
				base('B', c.x - 500, c.y - 400, 1000, 800),
				bar('C', 'B', c.x - 150, c.y - 22, 300, 44),
			],
		})
		const card = await addCard(page)
		expect(card.parent).toBe('C')
		const barBefore = await readShape(page, 'C')
		await drag(page, { x: card.x + 100, y: card.y + 100 }, { x: card.x + 150, y: card.y + 100 })
		expect((await readShape(page, 'C')).x).toBe(barBefore.x)
		expect((await readShape(page, card.id)).x).toBeCloseTo(card.x + 50, 1)
		const movedBar = await readShape(page, 'C')
		await drag(
			page,
			{ x: movedBar.x + 5, y: movedBar.y + 22 },
			{ x: movedBar.x + 45, y: movedBar.y + 22 },
		)
		expect((await readShape(page, card.id)).x).toBeCloseTo(card.x + 90, 1)
		// Nothing dropped on the card became its member.
		expect((await readShapes(page)).filter((s) => s.parent === card.id)).toEqual([])
	})

	test('The card has no text, casts the shadow and rotates', async ({ page }) => {
		const card = await addCard(page)
		const at = await toScreen(page, { x: card.x + 100, y: card.y + 100 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBeNull()
		// Since `image-shadow-rotation` the card casts the shadow of every element and rotates (the
		// name of the scenario is kept, which the validator requires).
		await expect(
			page.locator(`[data-shape-id="${card.id}"] [data-part="surface"][filter]`),
		).toHaveCount(1)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(1)
	})
})

test.describe('A definition names the text size family of its kind', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('Every kind with text has a family', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		expect(kinds.length).toBe(53)
		for (const d of kinds) {
			const carries = d.text !== undefined || d.frame !== undefined || d.layout !== undefined
			expect(d.textFamily !== undefined && d.textFamily !== null, d.key).toBe(carries)
			if (d.marker) expect(d.marker.textFamily, d.key).toBe('markerName')
		}
		expect(kinds.filter((d) => d.textFamily).length).toBe(42)
		for (const key of ['shapeStart', 'shapeSubprocess']) {
			expect(kinds.find((d) => d.key === key)?.textFamily, key).toBe('shapeLabel')
		}
		for (const key of [
			'base',
			'baseStronglyAligned',
			'baseLooselyAligned',
			'baseFullySegregated',
		]) {
			expect(kinds.find((d) => d.key === key)?.marker?.textFamily, key).toBe('markerName')
		}
	})

	test('The Capability Crew is a Crew title', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const family = (key: string) => kinds.find((d) => d.key === key)?.textFamily
		expect(family('crewCapability')).toBe('crewTitle')
		expect(family('crewGovernance')).toBe('crewTitle')
		expect(family('forumRegional')).toBe('forumTitle')
	})
})
