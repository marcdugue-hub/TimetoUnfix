import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	allPagesCheckbox,
	armTool,
	avatar,
	badge,
	bar,
	base,
	chooseLanguage,
	click,
	confirmExportAll,
	createPage,
	createShape,
	currentPage,
	drag,
	drawnOrder,
	duplicatePage,
	editingId,
	exportAs,
	frame,
	freeText,
	connector as joint,
	legendButton,
	legendNode,
	legends,
	make,
	makeBase,
	miniature,
	openEditor,
	openEditorInFrench,
	openExport,
	openFile,
	paged,
	postIt,
	pressEscape,
	pressedTools,
	pressLegend,
	readCamera,
	readHistory,
	readLegend,
	readShape,
	readShapes,
	redo,
	saveFile,
	seed,
	selectedIds,
	setCamera,
	setExportChoices,
	setTextSizes,
	settingsWithSizes,
	star,
	svgQuery,
	svgText,
	switchPage,
	team,
	theLegend,
	toScreen,
	undo,
	viewCenter,
	wheel,
} from './helpers'
import { pixelAt } from './helpers/pixels'

/** Guides and the magnet are off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

/** A legend as a hand-written file holds it: the size is the one of its rows, settled on load. */
const LEGEND: Shape = { id: 'L', kind: 'legend', x: 900, y: 100, w: 300, h: 84 }

async function seedShapes(page: Page, shapes: Shape[]): Promise<void> {
	await seed(page, { shapes, settings: FREE })
}

/** The center of a shape in document units. */
function middle(s: Shape) {
	return { x: s.x + s.w / 2, y: s.y + s.h / 2 }
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** The seven Crew types in the order of the table, with the color of each (V2). */
const CREW_COLORS = [
	['crewBar', '#fad45a'],
	['crewGovernance', '#5abdfa'],
	['crewPlatform', '#5afa84'],
	['crewFacilitation', '#715afa'],
	['crewExperience', '#fa5ad0'],
	['crewPartnership', '#e7fa5a'],
	['crewCapability', '#fa5a5a'],
] as const

/** One Crew of each type in its own orientation: horizontal bars, vertical bars, a Capability block. */
const CREWS_ON_THE_BOARD: Shape[] = [
	{ id: 'VS', kind: 'crewBar', x: 100, y: 100, w: 452, h: 44 },
	{ id: 'GO', kind: 'crewGovernance', x: 100, y: 200, w: 452, h: 44 },
	{ id: 'PL', kind: 'crewPlatform', x: 100, y: 300, w: 452, h: 44 },
	{ id: 'FA', kind: 'crewFacilitation', x: 700, y: 100, w: 56, h: 266 },
	{ id: 'EX', kind: 'crewExperience', x: 800, y: 100, w: 56, h: 266 },
	{ id: 'PA', kind: 'crewPartnership', x: 900, y: 100, w: 56, h: 266 },
	{ id: 'CA', kind: 'crewCapability', x: 100, y: 450, w: 136, h: 128 },
]

// ------------------------------------------------------------- the button

test.describe('The Legend button inserts the legend or finds it', () => {
	test('The Legend button follows the Text tile', async ({ page }) => {
		const buttons = page.getByTestId('palette-group-facilitation').locator('button')
		// Six since `frames`: the Frame tile sits between the Text tile and the Legend button (spec
		// `icon-toolbar` changed).
		await expect(buttons).toHaveCount(6)
		await expect(buttons.nth(1)).toHaveAttribute('data-testid', 'palette-text')
		await expect(buttons.nth(2)).toHaveAttribute('data-testid', 'palette-frame')
		await expect(buttons.nth(3)).toHaveAttribute('data-testid', 'palette-legend')
		await expect(legendButton(page)).toHaveAccessibleName('Legend')
		expect((await legendButton(page).innerText()).trim()).toBe('')
		const tiles = page
			.getByTestId('palette')
			.locator(
				'button[data-testid^="palette-"]:not([data-testid="palette-legend"]):not([data-testid="palette-cards"]):not([data-testid="palette-import-image"])',
			)
		// 35 shape tiles, including Start and Subprocess (spec `icon-toolbar`).
		await expect(tiles).toHaveCount(35)
	})

	test('The button inserts a legend on an empty board', async ({ page }) => {
		await pressLegend(page)
		const found = await legends(page)
		expect(found).toHaveLength(1)
		const legend = found[0] as Shape
		expect(await selectedIds(page)).toEqual([legend.id])
		const read = await readLegend(page, legend.id)
		expect(read.header).toBe('Legend')
		expect(read.empty).toBe('No symbol yet')
		expect(read.rows).toEqual([])
		expect(await pressedTools(page)).toEqual([])
	})

	test('The legend is inserted at the center of the view', async ({ page }) => {
		for (const [zoom, x, y] of [
			[0.5, 1200, 800],
			[1, -300, 40],
			[2.5, 777.5, -333.25],
		] as const) {
			await seedShapes(page, [])
			await setCamera(page, { x, y, zoom })
			await pressLegend(page)
			const legend = await theLegend(page)
			const view = await viewCenter(page)
			expect(Math.abs(middle(legend).x - view.x)).toBeLessThan(0.01)
			expect(Math.abs(middle(legend).y - view.y)).toBeLessThan(0.01)
		}
	})

	test('A second press selects the existing legend', async ({ page }) => {
		await pressLegend(page)
		const first = await theLegend(page)
		// The empty canvas, away from the legend, deselects it.
		await click(page, { x: first.x - 200, y: first.y - 200 })
		expect(await selectedIds(page)).toEqual([])
		await setCamera(page, { x: 9000, y: 7000, zoom: 1.5 })
		await pressLegend(page)
		expect(await legends(page)).toHaveLength(1)
		expect(await selectedIds(page)).toEqual([first.id])
		const view = await viewCenter(page)
		expect(Math.abs(middle(first).x - view.x)).toBeLessThan(0.01)
		expect(Math.abs(middle(first).y - view.y)).toBeLessThan(0.01)
		expect((await readCamera(page)).zoom).toBe(1.5)
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('The button closes a text open for editing', async ({ page }) => {
		const id = await make(page, 'postIt', { x: 500, y: 300 })
		expect(await editingId(page)).toBe(id)
		await page.keyboard.type('Plan')
		await pressLegend(page)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toContain('Plan')
		expect(await legends(page)).toHaveLength(1)
	})

	test('The button is not a pressed tile', async ({ page }) => {
		await pressLegend(page)
		await expect(legendButton(page)).not.toHaveAttribute('aria-pressed', /.*/)
		const before = (await readShapes(page)).length
		await click(page, { x: 100, y: 600 })
		expect((await readShapes(page)).length).toBe(before)
	})
})

// ------------------------------------------------------------- the rows

test.describe('The legend lists the symbols actually used', () => {
	test('A Base, a Crew and a star give three rows in order', async ({ page }) => {
		await make(page, 'crewBar', { x: 700, y: 600 })
		await makeBase(page, 'baseStronglyAligned', { x: 300, y: 350 })
		await make(page, 'starMaintenance', { x: 900, y: 150 })
		await pressLegend(page)
		const legend = await theLegend(page)
		const read = await readLegend(page, legend.id)
		expect(read.rows).toEqual([
			{ row: 'baseStronglyAligned', name: 'Strongly Aligned Base' },
			{ row: 'crewBar', name: 'Value Stream Crew' },
			{ row: 'starMaintenance', name: 'Maintenance star' },
		])
	})

	test('The rows are named in French', async ({ page }) => {
		await make(page, 'crewBar', { x: 700, y: 600 })
		await makeBase(page, 'baseStronglyAligned', { x: 300, y: 350 })
		await make(page, 'starMaintenance', { x: 900, y: 150 })
		await pressLegend(page)
		await chooseLanguage(page, 'fr')
		const legend = await theLegend(page)
		const read = await readLegend(page, legend.id)
		expect(read.rows.map((r) => r.name)).toEqual([
			'Base fortement alignée',
			'Crew chaîne de valeur',
			'Étoile Maintenance',
		])
	})

	test('The headings come in a fixed order', async ({ page }) => {
		await seedShapes(page, [
			team('T', 'teamSteady', 100, 500),
			badge('B', 100, 540),
			star('S', 'starMaintenance', 100, 580),
			{ id: 'F', kind: 'forumMarket', x: 100, y: 100, w: 143, h: 226 },
			{ id: 'P', kind: 'crewPlatform', x: 300, y: 100, w: 452, h: 44 },
			{ id: 'U', kind: 'turfHouse', x: 300, y: 200, w: 220, h: 162 },
			base('X', 800, 100, 416, 400, { kind: 'baseFullySegregated' }),
			avatar('A', 300, 600, { lead: true }),
			base('M', 800, 600, 64, 64, { kind: 'baseLooselyAligned' }),
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows.map((r) => r.row)).toEqual([
			'baseFullySegregated',
			'turfHouse',
			'crewPlatform',
			'forumMarket',
			'starMaintenance',
			'lifecycleBadge:1',
			'teamSteady',
			'lead',
			'baseMarker',
		])
	})

	test('Two shapes of one kind give one row', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'G1', kind: 'crewGovernance', x: 100, y: 100, w: 452, h: 44 },
			{ id: 'G2', kind: 'crewGovernance', x: 100, y: 300, w: 452, h: 44 },
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows).toEqual([{ row: 'crewGovernance', name: 'Governance Crew' }])
	})

	test('One row per lifecycle number used', async ({ page }) => {
		await seedShapes(page, [
			badge('A', 100, 100, { number: 3 }),
			badge('B', 200, 100, { number: 3 }),
			badge('C', 300, 100, { number: 1 }),
			badge('D', 400, 100, { number: 12 }),
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows).toEqual([
			{ row: 'lifecycleBadge:1', name: 'Stage 1: Initiation' },
			{ row: 'lifecycleBadge:3', name: 'Stage 3: Formation' },
			{ row: 'lifecycleBadge:12', name: 'Stage 12' },
		])
	})

	test('A Base drawn as a marker is listed as a marker only', async ({ page }) => {
		await seedShapes(page, [base('M', 100, 100, 64, 64, { kind: 'baseStronglyAligned' })])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows).toEqual([{ row: 'baseMarker', name: 'Base marker' }])
	})

	test('A marker and a Base both appear', async ({ page }) => {
		await seedShapes(page, [
			base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
			base('M', 700, 100, 64, 64, { kind: 'baseLooselyAligned' }),
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows).toEqual([
			{ row: 'baseStronglyAligned', name: 'Strongly Aligned Base' },
			{ row: 'baseMarker', name: 'Base marker' },
		])
	})

	test('The Lead row appears for a Lead avatar only', async ({ page }) => {
		await seedShapes(page, [avatar('A', 300, 300, { lead: false })])
		await pressLegend(page)
		const legend = await theLegend(page)
		expect((await readLegend(page, legend.id)).rows).toEqual([])
		await click(page, { x: 320, y: 320 })
		expect(await selectedIds(page)).toEqual(['A'])
		await page.getByTestId('avatar-role').click()
		expect((await readLegend(page, legend.id)).rows).toEqual([{ row: 'lead', name: 'Lead' }])
	})

	test('Notes, texts and ordinary avatars are not listed', async ({ page }) => {
		await seedShapes(page, [postIt('N', 100, 100), freeText('T', 400, 100), avatar('A', 700, 100)])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.header).toBe('Legend')
		expect(read.empty).toBe('No symbol yet')
		expect(read.rows).toEqual([])
	})

	test('An empty legend shows its header and one line', async ({ page }) => {
		await pressLegend(page)
		const legend = await theLegend(page)
		const read = await readLegend(page, legend.id)
		expect(read).toEqual({ header: 'Legend', empty: 'No symbol yet', rows: [] })
	})

	test('A hidden shape is counted', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'C', kind: 'crewCapability', x: 500, y: 300, w: 136, h: 128 },
			postIt('N', 480, 280, 300, 300),
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows.map((r) => r.row)).toEqual(['crewCapability'])
	})
})

// ------------------------------------------------------------- live

test.describe('The legend follows the document as it changes', () => {
	/** A Value Stream Crew, a Strongly Aligned Base and a legend. */
	const SCENE: Shape[] = [
		bar('C', undefined, 100, 560, 452, 44),
		base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
		{ ...LEGEND, id: 'L' },
	]

	test('Deleting the last Crew removes its row', async ({ page }) => {
		await seedShapes(page, SCENE)
		await click(page, { x: 300, y: 582 })
		expect(await selectedIds(page)).toEqual(['C'])
		await page.keyboard.press('Delete')
		const read = await readLegend(page, 'L')
		expect(read.rows.map((r) => r.row)).toEqual(['baseStronglyAligned'])
	})

	test('Deleting one of two Crews keeps the row', async ({ page }) => {
		await seedShapes(page, [
			bar('C', undefined, 100, 560, 452, 44),
			bar('D', undefined, 100, 640, 452, 44),
			{ ...LEGEND, id: 'L' },
		])
		await click(page, { x: 300, y: 582 })
		await page.keyboard.press('Delete')
		const read = await readLegend(page, 'L')
		expect(read.rows.map((r) => r.row)).toEqual(['crewBar'])
	})

	test('Changing the type of the only Base updates the row', async ({ page }) => {
		await seedShapes(page, [base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }), LEGEND])
		await click(page, { x: 300, y: 300 })
		await page.getByTestId('base-kind-baseFullySegregated').click()
		const read = await readLegend(page, 'L')
		expect(read.rows).toEqual([{ row: 'baseFullySegregated', name: 'Fully Segregated Base' }])
	})

	test('Creating a symbol adds its row', async ({ page }) => {
		await seedShapes(page, [bar('C', undefined, 100, 560, 452, 44)])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		await make(page, 'crewPlatform', { x: 600, y: 420 })
		const read = await readLegend(page, id)
		expect(read.rows.map((r) => r.row)).toEqual(['crewBar', 'crewPlatform'])
	})

	test('Changing the number of a badge changes the row', async ({ page }) => {
		await seedShapes(page, [badge('G', 300, 300, { number: 1 }), LEGEND])
		await click(page, { x: 314, y: 314 })
		expect(await selectedIds(page)).toEqual(['G'])
		await page.getByTestId('badge-number-plus').click()
		const read = await readLegend(page, 'L')
		expect(read.rows.map((r) => r.row)).toEqual(['lifecycleBadge:2'])
	})

	test('Undo and redo bring the rows back', async ({ page }) => {
		await pressLegend(page)
		const id = (await theLegend(page)).id
		await make(page, 'forumMarket', { x: 600, y: 420 })
		expect((await readLegend(page, id)).rows.map((r) => r.row)).toEqual(['forumMarket'])
		await undo(page)
		expect((await readLegend(page, id)).rows).toEqual([])
		expect(await legends(page)).toHaveLength(1)
		await redo(page)
		expect((await readLegend(page, id)).rows.map((r) => r.row)).toEqual(['forumMarket'])
	})

	test('Opening a file draws the legend of the file', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'G', kind: 'crewGovernance', x: 100, y: 560, w: 452, h: 44 },
			{ id: 'F', kind: 'forumMarket', x: 700, y: 300, w: 143, h: 226 },
		])
		await pressLegend(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const id = (await theLegend(opened)).id
		const read = await readLegend(opened, id)
		expect(read.rows.map((r) => r.name)).toEqual(['Governance Crew', 'Market Forum'])
	})
})

// ------------------------------------------------------------- the language

test.describe('The legend is named in the language of the document, English by default', () => {
	test.describe('with a French locale', () => {
		test.use({ locale: 'fr-FR' })

		test('A French locale gives an English legend', async ({ page }) => {
			await openEditor(page)
			await seedShapes(page, [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }])
			await pressLegend(page)
			const read = await readLegend(page, (await theLegend(page)).id)
			expect(read.header).toBe('Legend')
			expect(read.rows).toEqual([{ row: 'crewGovernance', name: 'Governance Crew' }])
		})

		test('A French document gives a French legend', async ({ page }) => {
			await openEditorInFrench(page)
			await seedShapes(page, [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }])
			await pressLegend(page)
			const read = await readLegend(page, (await theLegend(page)).id)
			expect(read.header).toBe('Légende')
			expect(read.rows).toEqual([{ row: 'crewGovernance', name: 'Crew gouvernance' }])
		})
	})

	test('Switching the document language relabels the legend', async ({ page }) => {
		await seedShapes(page, [base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' })])
		await pressLegend(page)
		const before = await theLegend(page)
		expect((await readLegend(page, before.id)).header).toBe('Legend')
		await chooseLanguage(page, 'fr')
		const read = await readLegend(page, before.id)
		expect(read.header).toBe('Légende')
		expect(read.rows[0]?.name).toBe('Base fortement alignée')
		expect(await theLegend(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([before.id])
	})

	test('A document that records French opens a French legend', async ({ page }) => {
		await seedShapes(page, [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }])
		await chooseLanguage(page, 'fr')
		await pressLegend(page)
		const file = await saveFile(page)
		const opened = await openFile(page, file.bytes, file.name)
		const read = await readLegend(opened, (await theLegend(opened)).id)
		expect(read.header).toBe('Légende')
	})

	test('The legend cannot be opened for editing', async ({ page }) => {
		await pressLegend(page)
		const legend = await theLegend(page)
		const at = await page.evaluate(
			(s) => window.__e2e?.toScreen({ x: s.x + 150, y: s.y + 40 }),
			legend,
		)
		if (!at) throw new Error('no hook')
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.press('Enter')
		expect(await page.evaluate(() => window.__e2e?.readEditing())).toBeNull()
		expect((await readShape(page, legend.id)).text).toBeUndefined()
	})
})

// ------------------------------------------------------------- the drawing

test.describe('The legend draws its rows with the figures of the shapes', () => {
	test('A Crew miniature is the Crew drawing', async ({ page }) => {
		await seedShapes(page, [{ id: 'G', kind: 'crewGovernance', x: 300, y: 300, w: 452, h: 44 }])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const body = miniature(page, id, 'crewGovernance').locator('[data-part="body"]')
		await expect(body).toHaveAttribute('fill', '#5abdfa')
		await expect(body).toHaveAttribute('stroke', '#000')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('rect')
		await expect(body).toHaveAttribute('rx', /\d+/)
		// A rounded square, whatever the orientation of the Crew on the board.
		const width = Number(await body.getAttribute('width'))
		expect(width).toBeGreaterThan(0)
		expect(Number(await body.getAttribute('height'))).toBe(width)
	})

	test('Every Crew type has the same rounded square', async ({ page }) => {
		await seedShapes(page, CREWS_ON_THE_BOARD)
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const bodies = []
		for (const [kind, color] of CREW_COLORS) {
			const body = miniature(page, id, kind).locator('[data-part="body"]')
			await expect(body).toHaveAttribute('fill', color)
			await expect(body).toHaveAttribute('stroke', '#000')
			bodies.push(
				await body.evaluate((n) => ({
					tag: n.tagName.toLowerCase(),
					w: n.getAttribute('width'),
					h: n.getAttribute('height'),
					rx: n.getAttribute('rx'),
				})),
			)
		}
		for (const b of bodies) {
			expect(b.tag).toBe('rect')
			expect(b.w).toBe(b.h)
			expect(Number(b.rx)).toBeGreaterThan(0)
			expect(b).toEqual(bodies[0])
		}
	})

	test('The Crew rows keep their names, their order and their count', async ({ page }) => {
		await seedShapes(page, CREWS_ON_THE_BOARD)
		await chooseLanguage(page, 'fr')
		await pressLegend(page)
		const legend = await theLegend(page)
		const read = await readLegend(page, legend.id)
		expect(read.rows.map((r) => r.row)).toEqual(CREW_COLORS.map(([kind]) => kind))
		expect(read.rows.map((r) => r.name)).toEqual([
			'Crew chaîne de valeur',
			'Crew gouvernance',
			'Crew plateforme',
			'Crew facilitation',
			'Crew expérience client',
			'Crew partenariats',
			'Crew spécialistes',
		])
		expect(legend.h).toBe(56 + 28 * 7)
	})

	test('A Forum miniature keeps its shape and shows a wide rim', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'R', kind: 'forumRegional', x: 100, y: 100, w: 143, h: 226 },
			{ id: 'F', kind: 'forumFunctional', x: 300, y: 100, w: 143, h: 226 },
			{ id: 'M', kind: 'forumMarket', x: 500, y: 100, w: 143, h: 226 },
			{ id: 'T', kind: 'forumTechnological', x: 700, y: 100, w: 143, h: 226 },
		])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		for (const [kind, rimColor] of [
			['forumRegional', '#c3fdbb'],
			['forumFunctional', '#fdedbb'],
			['forumMarket', '#bbe4fd'],
			['forumTechnological', '#fdbbec'],
		] as const) {
			const mini = miniature(page, id, kind)
			await expect(mini.locator('[data-part="card"]')).toHaveAttribute('fill', '#fff')
			const line = mini.locator('[data-part="line"]')
			await expect(line).toHaveAttribute('stroke', '#000')
			const rim = mini.locator('[data-part="rim"]')
			await expect(rim).toHaveAttribute('stroke', rimColor)
			const lineWidth = Number(await line.getAttribute('stroke-width'))
			const rimWidth = Number(await rim.getAttribute('stroke-width'))
			// The visible band beyond the black line is (rim - line) / 2 screen pixels: at least 3.
			expect(rimWidth - lineWidth).toBeGreaterThanOrEqual(6)
		}
	})

	test('The Forum on the board keeps its rim', async ({ page }) => {
		await seedShapes(page, [{ id: 'M', kind: 'forumMarket', x: 500, y: 100, w: 143, h: 226 }])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const onBoard = Number(
			await page.getByTestId('shape-M').locator('[data-part="rim"]').getAttribute('stroke-width'),
		)
		const inLegend = Number(
			await miniature(page, id, 'forumMarket')
				.locator('[data-part="rim"]')
				.getAttribute('stroke-width'),
		)
		expect(onBoard).toBe(6)
		expect(onBoard).toBeLessThan(inLegend)
	})

	test('A Base miniature carries the pattern of its type', async ({ page }) => {
		await seedShapes(page, [
			base('A', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
			base('B', 700, 100, 416, 400, { kind: 'baseFullySegregated' }),
		])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const long = miniature(page, id, 'baseStronglyAligned').locator('[data-part="body"]')
		const dots = miniature(page, id, 'baseFullySegregated').locator('[data-part="body"]')
		await expect(long).toHaveAttribute('stroke-dasharray', /.+/)
		await expect(dots).toHaveAttribute('stroke-linecap', 'round')
		const lengths = async (n: typeof long) =>
			((await n.getAttribute('stroke-dasharray')) ?? '').split(/\s+/).map(Number)
		expect(Math.max(...(await lengths(long)))).toBeGreaterThan(Math.max(...(await lengths(dots))))
	})

	test('A stage miniature is the badge', async ({ page }) => {
		await seedShapes(page, [badge('G', 300, 300, { number: 4 })])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const mini = miniature(page, id, 'lifecycleBadge:4')
		await expect(mini.locator('[data-part="badge-disc"]')).toHaveAttribute('fill', '#033d61')
		await expect(mini.locator('[data-part="badge-number"]')).toHaveText('4')
		await expect(mini.locator('[data-part="badge-icon"]')).toHaveCount(1)
	})

	test('A star miniature is the star', async ({ page }) => {
		await seedShapes(page, [star('S', 'starImprovement', 300, 300)])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const mini = miniature(page, id, 'starImprovement')
		const body = mini.locator('[data-part="body"]')
		expect(await body.evaluate((n) => n.tagName.toLowerCase())).toBe('polygon')
		await expect(body).toHaveAttribute('fill', '#c29506')
		await expect(body).toHaveAttribute('stroke', '#000')
		await expect(mini.locator('[data-part="letter"]')).toHaveText('I')
	})

	test('A Teaming Option miniature is the stamp', async ({ page }) => {
		await seedShapes(page, [team('T', 'teamDynamic', 300, 300)])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const mini = miniature(page, id, 'teamDynamic')
		await expect(mini.locator('[data-part="team-circle"]')).toHaveAttribute('data-dashed', 'true')
		await expect(mini.locator('[data-part="team-dot"]')).toHaveCount(4)
		const arrows = mini.locator('[data-part="team-arrow"]')
		await expect(arrows).toHaveCount(2)
		await expect(arrows.first()).toHaveAttribute('data-length', /\d/)
	})

	test('The Lead miniature is a grey disc with a double ring', async ({ page }) => {
		await seedShapes(page, [avatar('A', 300, 300, { lead: true })])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const mini = miniature(page, id, 'lead')
		await expect(mini.locator('[data-part="disc"]')).toHaveAttribute('fill', '#d8d8d8')
		await expect(mini.locator('[data-part="ring"]')).toHaveCount(2)
		await expect(mini.locator('[data-part="face"]')).toHaveCount(0)
	})

	test('The Base marker miniature is a marker', async ({ page }) => {
		await seedShapes(page, [base('M', 300, 300, 64, 64, { kind: 'baseStronglyAligned' })])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		const mini = miniature(page, id, 'baseMarker')
		expect(await mini.locator('[data-part="body"]').evaluate((n) => n.tagName.toLowerCase())).toBe(
			'ellipse',
		)
		await expect(mini.locator('[data-part="icon"]')).toHaveAttribute('data-icon', 'base')
		await expect(mini.locator('[data-part="label"]')).toHaveCount(0)
		expect((await mini.textContent())?.trim()).toBe('')
	})

	test('A long name is cut', async ({ page }) => {
		await chooseLanguage(page, 'fr')
		await seedShapes(page, [{ id: 'U', kind: 'turfBusinessUnit', x: 300, y: 300, w: 220, h: 162 }])
		await chooseLanguage(page, 'fr')
		await pressLegend(page)
		const legend = await theLegend(page)
		const name = legendNode(page, legend.id).locator('[data-part="legend-name"]')
		await expect(name).toHaveCount(1)
		await expect(name).toHaveAttribute('clip-path', /url\(#legend-clip-/)
		const clip = legendNode(page, legend.id).locator('[data-part="legend-clip"] rect')
		const x = Number(await clip.getAttribute('x'))
		const w = Number(await clip.getAttribute('width'))
		expect(x + w).toBeLessThanOrEqual(legend.w)
		expect(legend.w).toBe(300)
	})

	test('The legend casts the shadow under its card', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 300, 300, 452, 44)],
			settings: { ...FREE, shadows: true },
		})
		await pressLegend(page)
		const legend = await theLegend(page)
		// Since `image-shadow-rotation` the legend casts the shadow of every element under its card
		// (the name of the scenario is kept, which the validator requires).
		const surface = legendNode(page, legend.id).locator('[data-part="surface"]')
		await expect(surface).toHaveAttribute('filter', 'url(#shape-shadow)')
		await expect(surface.locator(':scope > [data-part="body"]')).toHaveCount(1)
		await expect(legendNode(page, legend.id).locator('[data-part="legend-row"]')).toHaveCount(1)
		await expect(surface.locator('[data-part="legend-row"]')).toHaveCount(0)
		await expect(surface.locator('[data-part="legend-name"]')).toHaveCount(0)
		await expect(surface.locator('[data-part="legend-header"]')).toHaveCount(0)
		// The board just under the bottom edge of the card is darker than the board colour.
		await pressEscape(page)
		const at = await toScreen(page, { x: legend.x + legend.w / 2, y: legend.y + legend.h + 4 })
		const under = await pixelAt(page, at)
		expect(under.r < 240 || under.g < 240 || under.b < 240, JSON.stringify(under)).toBe(true)
	})
})

// ------------------------------------------------------------- the free shape

test.describe('The legend is a free shape of automatic size', () => {
	test('The legend is created at its automatic size', async ({ page }) => {
		await pressLegend(page)
		const legend = await theLegend(page)
		expect([legend.w, legend.h]).toEqual([300, 84])
	})

	test('The height follows the rows', async ({ page }) => {
		await seedShapes(page, [
			bar('C', undefined, 700, 600, 452, 44),
			base('B', 100, 100, 416, 400, { kind: 'baseStronglyAligned' }),
			star('S', 'starMaintenance', 900, 150),
		])
		await pressLegend(page)
		const legend = await theLegend(page)
		expect([legend.w, legend.h]).toEqual([300, 140])
	})

	test('A new row grows the legend downward', async ({ page }) => {
		// One row already: the empty legend and a legend of one row are both 84 high.
		await seedShapes(page, [bar('C', undefined, 100, 560, 452, 44)])
		await pressLegend(page)
		const before = await theLegend(page)
		await make(page, 'crewPlatform', { x: before.x - 400, y: before.y + 400 })
		const after = await theLegend(page)
		expect(after.h).toBe(before.h + 28)
		expect([after.x, after.y, after.w]).toEqual([before.x, before.y, before.w])
	})

	test('Moving the legend is one undo step', async ({ page }) => {
		await pressLegend(page)
		const start = await theLegend(page)
		const steps = (await readHistory(page)).undo
		await drag(
			page,
			{ x: start.x + 150, y: start.y + 20 },
			{ x: start.x + 150 + 100, y: start.y + 20 },
		)
		const moved = await theLegend(page)
		expect(moved.x).toBeCloseTo(start.x + 100, 0)
		expect((await readHistory(page)).undo).toBe(steps + 1)
		await undo(page)
		expect(await theLegend(page)).toEqual(start)
		await redo(page)
		expect(await theLegend(page)).toEqual(moved)
		expect([moved.w, moved.h]).toEqual([start.w, start.h])
	})

	test('The legend shows no resize handle', async ({ page }) => {
		await pressLegend(page)
		expect(await selectedIds(page)).toHaveLength(1)
		await expect(page.locator('[data-testid^="handle-"]')).toHaveCount(0)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(0)
	})

	test('A size command leaves the legend as it is', async ({ page }) => {
		await seedShapes(page, [bar('C', undefined, 100, 300, 200, 44), LEGEND])
		await click(page, { x: 200, y: 322 })
		await click(page, { x: 1050, y: 140 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'L'])
		await page.getByTestId('compose-sameWidth').click()
		expect((await readShape(page, 'L')).w).toBe(300)
		expect((await readShape(page, 'C')).w).toBe(200)
	})

	test('The legend has no parent', async ({ page }) => {
		await seedShapes(page, [
			base('B', 150, 150, 700, 400, { kind: 'baseStronglyAligned' }),
			bar('C', 'B', 200, 300, 452, 44),
		])
		await setCamera(page, { x: 200 + 226 - 640, y: 322 - 360, zoom: 1 })
		await pressLegend(page)
		const legend = await theLegend(page)
		expect(legend.parent).toBeUndefined()
		await drag(page, { x: 170, y: 350 }, { x: 170, y: 450 })
		const after = await readShape(page, legend.id)
		expect(after.parent).toBeUndefined()
		expect([after.x, after.y]).toEqual([legend.x, legend.y])
	})

	test('A Base is not stopped by the legend', async ({ page }) => {
		await seedShapes(page, [base('B', 100, 100, 200, 200), { ...LEGEND, x: 500, y: 100 }])
		await drag(page, { x: 100, y: 200 }, { x: 700, y: 200 })
		const moved = await readShape(page, 'B')
		expect(moved.x).toBeCloseTo(700, 0)
		expect(await readShape(page, 'L')).toMatchObject({ x: 500, y: 100 })
	})

	test('The legend is drawn in front of the Crews', async ({ page }) => {
		await seedShapes(page, [{ id: 'K', kind: 'crewCapability', x: 500, y: 300, w: 136, h: 128 }])
		await setCamera(page, { x: 568 - 640, y: 364 - 360, zoom: 1 })
		await pressLegend(page)
		const legend = await theLegend(page)
		const order = await drawnOrder(page)
		expect(order.indexOf(legend.id)).toBeGreaterThan(order.indexOf('K'))
		await click(page, middle(legend))
		expect(await selectedIds(page)).toEqual([legend.id])
	})

	test('The legend can be sent behind a Post-it', async ({ page }) => {
		await seedShapes(page, [bar('C', undefined, 100, 560, 452, 44), postIt('P', 300, 300)])
		await setCamera(page, { x: 450 - 640, y: 400 - 360, zoom: 1 })
		await pressLegend(page)
		const legend = await theLegend(page)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C', 'P', legend.id])
		await page.keyboard.press('[')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['C', legend.id, 'P'])
		expect(await drawnOrder(page)).toEqual(['C', legend.id, 'P'])
	})

	test('The legend is hit on its whole surface', async ({ page }) => {
		await seedShapes(page, [
			bar('C', undefined, 100, 560, 452, 44),
			{ id: 'D', kind: 'crewPlatform', x: 100, y: 640, w: 452, h: 44 },
		])
		await pressLegend(page)
		const legend = await theLegend(page)
		await click(page, { x: legend.x + legend.w - 20, y: legend.y + 44 + 28 })
		expect(await selectedIds(page)).toEqual([legend.id])
		await click(page, { x: legend.x - 100, y: legend.y - 100 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, middle(legend))
		expect(await selectedIds(page)).toEqual([legend.id])
	})
})

// ------------------------------------------------------------- deletion

test.describe('Deleting the legend is a deletion like any other', () => {
	test('Delete removes the legend', async ({ page }) => {
		await pressLegend(page)
		await page.keyboard.press('Delete')
		expect(await legends(page)).toHaveLength(0)
		await pressLegend(page)
		expect(await legends(page)).toHaveLength(1)
	})

	test('Undo of a deletion gives the legend back with the current rows', async ({ page }) => {
		await pressLegend(page)
		const first = await theLegend(page)
		await page.keyboard.press('Delete')
		await make(page, 'crewPlatform', { x: first.x - 400, y: first.y + 400 })
		await undo(page)
		await undo(page)
		const back = await theLegend(page)
		expect(back.id).toBe(first.id)
		expect((await readShapes(page)).map((s) => s.kind)).toEqual(['legend'])
		const read = await readLegend(page, back.id)
		expect(read.empty).toBe('No symbol yet')
		expect(read.rows).toEqual([])
		expect(back.h).toBe(84)
	})

	test('Deleting a listed shape keeps the legend', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'P', kind: 'crewPlatform', x: 100, y: 560, w: 452, h: 44 },
			LEGEND,
		])
		await click(page, { x: 300, y: 582 })
		await page.keyboard.press('Delete')
		expect(await legends(page)).toHaveLength(1)
		const read = await readLegend(page, 'L')
		expect(read.empty).toBe('No symbol yet')
	})
})

test.describe('The legend belongs to its page', () => {
	const governance: Shape = { id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 400, h: 44 }
	const market: Shape = { id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }
	const legendAt = (id: string): Shape => ({ id, kind: 'legend', x: 0, y: 600, w: 10, h: 10 })
	const rowNames = async (page: Page, id: string) =>
		(await readLegend(page, id)).rows.map((r) => r.name)

	test('Each page lists its own symbols', async ({ page }) => {
		await seed(
			page,
			paged(
				[governance, legendAt('L1')],
				[{ id: 'p2', name: 'Page 2', shapes: [market, legendAt('L2')] }],
			),
		)
		expect(await rowNames(page, 'L1')).toEqual(['Governance Crew'])
		await switchPage(page, 'p2')
		expect(await rowNames(page, 'L2')).toEqual(['Market Forum'])
	})

	test('The Legend button inserts one per page', async ({ page }) => {
		await seed(page, paged([], []))
		await pressLegend(page)
		await createPage(page)
		await pressLegend(page)
		expect(await legends(page)).toHaveLength(1)
		await switchPage(page, 'page-0')
		expect(await legends(page)).toHaveLength(1)
	})

	test('The Legend button ignores the legend of another page', async ({ page }) => {
		await seed(page, paged([], []))
		await pressLegend(page)
		const first = await theLegend(page)
		await createPage(page)
		await wheel(page, { x: 300, y: 300 }, { x: 3000, y: 2000 })
		await pressLegend(page)
		const second = await theLegend(page)
		expect(second.id).not.toBe(first.id)
		expect(await selectedIds(page)).toEqual([second.id])
		const center = await viewCenter(page)
		expect(second.x + second.w / 2).toBeCloseTo(center.x, 2)
		expect(second.y + second.h / 2).toBeCloseTo(center.y, 2)
		await switchPage(page, 'page-0')
		expect(await theLegend(page)).toEqual(first)
	})

	test('A change on another page does not change the legend', async ({ page }) => {
		await seed(page, paged([legendAt('L')], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await switchPage(page, 'p2')
		await createShape(page, 'crewPlatform', { x: 300, y: 300 })
		await switchPage(page, 'page-0')
		expect(await rowNames(page, 'L')).toEqual([])
	})

	test('Undoing a step of another page updates its legend', async ({ page }) => {
		await seed(page, paged([legendAt('L')], [{ id: 'p2', name: 'Page 2', shapes: [] }]))
		await createShape(page, 'forumMarket', { x: 900, y: 300 })
		expect(await rowNames(page, 'L')).toEqual(['Market Forum'])
		await switchPage(page, 'p2')
		await undo(page)
		expect(await currentPage(page)).toBe('page-0')
		expect((await readLegend(page, 'L')).empty).toBe('No symbol yet')
		expect(await rowNames(page, 'L')).toEqual([])
	})

	test('The duplicate of a page with a legend has a legend', async ({ page }) => {
		await seed(page, paged([governance, legendAt('L')], []))
		await duplicatePage(page, 'page-0')
		const copy = await theLegend(page)
		expect(copy.id).not.toBe('L')
		expect(await rowNames(page, copy.id)).toEqual(['Governance Crew'])
	})
})

test.describe('Each exported page carries its own legend', () => {
	const governance: Shape = { id: 'G', kind: 'crewGovernance', x: 0, y: 0, w: 400, h: 44 }
	const market: Shape = { id: 'F', kind: 'forumMarket', x: 0, y: 0, w: 300, h: 300 }
	const legendAt = (id: string): Shape => ({ id, kind: 'legend', x: 0, y: 600, w: 10, h: 10 })

	/** Exports all pages as SVG and answers the text of each file, in page order. */
	const exportAllSvg = async (page: Page, count: number): Promise<string[]> => {
		await openExport(page)
		await setExportChoices(page, { format: 'svg' })
		await allPagesCheckbox(page).check()
		return (await confirmExportAll(page, count)).map(svgText)
	}
	const namesIn = async (page: Page, text: string) =>
		(await svgQuery(page, text, '[data-part="legend-name"]')).map((n) => n.text)
	const headerIn = async (page: Page, text: string) =>
		(await svgQuery(page, text, '[data-part="legend-header"]')).map((n) => n.text)

	test('The exported legend of a page ignores the other pages', async ({ page }) => {
		await seed(
			page,
			paged(
				[governance, legendAt('L1')],
				[{ id: 'p2', name: 'Page 2', shapes: [market, legendAt('L2')] }],
			),
		)
		const before = await readShapes(page)
		const [first, second] = await exportAllSvg(page, 2)
		expect(await headerIn(page, first as string)).toEqual(['Legend'])
		expect(await namesIn(page, first as string)).toContain('Governance Crew')
		expect(await namesIn(page, first as string)).not.toContain('Market Forum')
		expect(await namesIn(page, second as string)).toContain('Market Forum')
		expect(await namesIn(page, second as string)).not.toContain('Governance Crew')
		// Building the files inserts, moves, selects and changes no legend.
		expect(await readShapes(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual([])
	})

	test('A page without a legend exports none', async ({ page }) => {
		await seed(
			page,
			paged([governance, legendAt('L1')], [{ id: 'p2', name: 'Page 2', shapes: [market] }]),
		)
		const [first, second] = await exportAllSvg(page, 2)
		expect(await svgQuery(page, second as string, '[data-kind="legend"]')).toEqual([])
		expect(second).not.toContain('Legend')
		expect(await headerIn(page, first as string)).toEqual(['Legend'])
		expect(await namesIn(page, first as string)).toContain('Governance Crew')
	})

	test('A French document exports a French legend on every page', async ({ page }) => {
		await seed(
			page,
			paged(
				[governance, legendAt('L1')],
				[{ id: 'p2', name: 'Page 2', shapes: [{ ...governance, id: 'G2' }, legendAt('L2')] }],
				{ language: 'fr' },
			),
		)
		const files = await exportAllSvg(page, 2)
		for (const text of files) {
			expect(await headerIn(page, text)).toEqual(['Légende'])
			expect(await namesIn(page, text)).toContain('Crew gouvernance')
			expect(text).not.toContain('>Legend<')
			expect(text).not.toContain('Governance Crew')
		}
	})
})

test.describe('The legend does not list the free shapes', () => {
	test('A page of free shapes gives an empty legend', async ({ page }) => {
		await seedShapes(page, [
			{ id: 'O', kind: 'shapeOval', x: 100, y: 100, w: 160, h: 100 },
			{ id: 'R', kind: 'shapeRect', x: 300, y: 100, w: 160, h: 100 },
			{ id: 'D', kind: 'shapeDiamond', x: 500, y: 100, w: 140, h: 100 },
			{ id: 'T', kind: 'shapeTriangle', x: 700, y: 100, w: 120, h: 104 },
		])
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.header).toBe('Legend')
		expect(read.empty).toBe('No symbol yet')
		expect(read.rows).toEqual([])
	})

	test('A free shape adds no row beside a symbol', async ({ page }) => {
		await seedShapes(page, [
			bar('C', undefined, 100, 400, 452, 44),
			{ id: 'R', kind: 'shapeRect', x: 700, y: 400, w: 160, h: 100 },
		])
		await pressLegend(page)
		const id = (await theLegend(page)).id
		expect((await readLegend(page, id)).rows.map((r) => r.name)).toEqual(['Value Stream Crew'])
		await armTool(page, 'shapeTriangle')
		await drag(page, { x: 700, y: 550 }, { x: 820, y: 650 })
		expect((await readShapes(page)).some((s) => s.kind === 'shapeTriangle')).toBe(true)
		expect((await readLegend(page, id)).rows.map((r) => r.name)).toEqual(['Value Stream Crew'])
	})
})

test.describe('The legend does not list the connectors', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A page of connectors gives an empty legend', async ({ page }) => {
		await seed(page, { shapes: [joint('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read).toEqual({ header: 'Legend', empty: 'No symbol yet', rows: [] })
	})

	test('A connector adds no row beside a symbol', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C1', undefined, 100, 100, 200, 44),
				bar('C2', undefined, 600, 100, 200, 44),
				joint('k', { shape: 'C1', anchor: 'right' }, { shape: 'C2', anchor: 'left' }),
			],
		})
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.rows.map((r) => r.name)).toEqual(['Value Stream Crew'])
	})
})

test.describe('The legend does not list the frames', () => {
	test('A page of frames gives an empty legend', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				frame({ id: 'G', x: 2000, y: 0, name: 'Detail' }),
			],
		})
		await pressLegend(page)
		const read = await readLegend(page, (await theLegend(page)).id)
		expect(read.empty).toBe('No symbol yet')
		expect(read.rows).toEqual([])
	})

	test('A frame adds no row beside a symbol', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 100, 100, 300, 44),
				{ id: 'L', kind: 'legend', x: 500, y: 100, w: 240, h: 84 },
			],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 0.5 })
		await armTool(page, 'frame')
		await click(page, { x: 1800, y: 900 })
		const read = await readLegend(page, 'L')
		expect(read.rows.map((r) => r.name)).toEqual(['Value Stream Crew'])
	})
})

test.describe('The names of the legend follow the legend size of the document', () => {
	const governance: Shape = { id: 'G', kind: 'crewGovernance', x: 100, y: 100, w: 400, h: 44 }

	/** The font sizes of the header and of the names of a drawn legend. */
	const sizesOf = (page: Page) =>
		legendNode(page, 'L').evaluate((node) => ({
			header: node.querySelector('[data-part="legend-header"]')?.getAttribute('font-size'),
			names: [...node.querySelectorAll('[data-part="legend-name"]')].map((n) =>
				n.getAttribute('font-size'),
			),
		}))

	test('Legend at 10 draws the names at 10 and the header at 12', async ({ page }) => {
		await seedShapes(page, [governance, LEGEND])
		await setTextSizes(page, { legend: 10 })
		await expect.poll(() => sizesOf(page)).toEqual({ header: '12', names: ['10'] })
		const legend = (await readShapes(page)).find((s) => s.id === 'L')
		expect([legend?.w, legend?.h]).toEqual([300, 84])
	})

	test('Without a legend size the legend keeps 12 and 14', async ({ page }) => {
		await seedShapes(page, [governance, LEGEND])
		expect(await sizesOf(page)).toEqual({ header: '14', names: ['12'] })
	})

	test('The header is rounded', async ({ page }) => {
		await seedShapes(page, [governance, LEGEND])
		await setTextSizes(page, { legend: 20 })
		await expect.poll(async () => (await sizesOf(page)).header).toBe('23')
	})

	test('The exported legend keeps its sizes', async ({ page }) => {
		await seed(page, {
			shapes: [governance, LEGEND],
			settings: settingsWithSizes({ legend: 10 }),
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const names = await svgQuery(page, text, '[data-part="legend-name"]')
		const headers = await svgQuery(page, text, '[data-part="legend-header"]')
		expect(names.map((n) => n.attrs['font-size'])).toEqual(['10'])
		expect(headers.map((n) => n.attrs['font-size'])).toEqual(['12'])
	})
})
