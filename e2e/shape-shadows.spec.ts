import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	avatar,
	base,
	baselineDocument,
	chooseFill,
	click,
	openEditor,
	part,
	postIt,
	pressBehaviorSwitch,
	pressedTools,
	readDocument,
	readShape,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	toScreen,
	turf,
} from './helpers'
import { BOARD, pixelAt, shadowBandUnder } from './helpers/pixels'

const FILTER = 'url(#shape-shadow)'

const surface = (page: Page, id: string) => part(page, id, 'surface')
const filter = (page: Page) => page.getByTestId('shape-shadow')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A point of the board is the board colour when no channel is more than one level away from it. */
const isBoard = (c: { r: number; g: number; b: number }) =>
	Math.abs(c.r - BOARD.r) <= 1 && Math.abs(c.g - BOARD.g) <= 1 && Math.abs(c.b - BOARD.b) <= 1
/** A point of the board is darkened when a channel falls more than two levels under it. */
const isDarker = (c: { r: number; g: number; b: number }) =>
	c.r < BOARD.r - 2 || c.g < BOARD.g - 2 || c.b < BOARD.b - 2

test.describe('Every element casts the same soft shadow', () => {
	test('The shadow is black at 15 % and offset downwards', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		const drop = filter(page).locator('feDropShadow')
		await expect(drop).toHaveCount(1)
		await expect(drop).toHaveAttribute('dx', '0')
		await expect(drop).toHaveAttribute('dy', '3')
		await expect(drop).toHaveAttribute('stdDeviation', '5')
		await expect(drop).toHaveAttribute('flood-color', '#000')
		await expect(drop).toHaveAttribute('flood-opacity', '0.15')
	})

	test('A Base with no fill casts the shadow of its outline', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
		await expect(surface(page, 'A').locator('[data-part="body"]')).toHaveCount(1)
		// Under the bottom of the outline, away from the house that sits on its middle, the board is
		// darkened by the shadow of the stroke (the ellipse of centre (200, 200) and radius 100
		// passes at x = 250 through y = 286.6).
		const under = await pixelAt(page, await toScreen(page, { x: 250, y: 286.6 + 4 }))
		expect(isDarker(under), JSON.stringify(under)).toBe(true)
		// The middle of the ellipse, away from the outline, stays the board colour.
		const middle = await pixelAt(page, await toScreen(page, { x: 200, y: 190 }))
		expect(isBoard(middle), JSON.stringify(middle)).toBe(true)
	})

	test('A Base with a fill casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#d4d4d4' })] })
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#d4d4d4')
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
	})

	test('A Base keeps a shadow when it loses its fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#bfbfbf' })] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await chooseFill(page, 'none')
		await expect(part(page, 'A', 'fill')).toHaveCount(0)
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
		await click(page, { x: 600, y: 600 })
		const middle = await pixelAt(page, await toScreen(page, { x: 200, y: 190 }))
		expect(isBoard(middle), JSON.stringify(middle)).toBe(true)
	})

	test('A Base drawn as a marker casts the shadow of its ring', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'baseStronglyAligned', x: 300, y: 200, w: 40, h: 40, text: 'Alpha' },
			],
		})
		await expect(page.getByTestId('shape-A')).toHaveAttribute('data-marker', 'true')
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
		// The ring is the body; the house in its disc and the name below cast none of their own.
		await expect(surface(page, 'A').locator('[data-part="body"]')).toHaveCount(1)
		await expect(part(page, 'A', 'label')).toHaveCount(1)
		await expect(surface(page, 'A').locator('[data-part="label"]')).toHaveCount(0)
		await expect(surface(page, 'A').locator('[data-part="icon"]')).toHaveCount(0)
		await expect(surface(page, 'A').locator('[data-part="icon-disc"]')).toHaveCount(0)
	})

	test('A pictogram, a label and a face cast no shadow of their own', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 300, h: 44, text: 'Plan' },
				{ id: 'F', kind: 'forumMarket', x: 100, y: 300, w: 200, h: 120 },
				{ ...avatar('V', 500, 300), kind: 'avatar' },
			],
		})
		for (const id of ['C', 'F', 'V'])
			await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
		for (const id of ['C', 'F']) {
			await expect(part(page, id, 'icon')).toHaveCount(1)
			await expect(surface(page, id).locator('[data-part="icon"]')).toHaveCount(0)
			await expect(surface(page, id).locator('[data-part="icon-disc"]')).toHaveCount(0)
		}
		await expect(part(page, 'C', 'label')).toHaveCount(1)
		await expect(surface(page, 'C').locator('[data-part="label"]')).toHaveCount(0)
		await expect(part(page, 'V', 'face')).toHaveCount(1)
		await expect(surface(page, 'V').locator('[data-part="face"]')).toHaveCount(0)
		await expect(surface(page, 'V').locator('[data-part="disc"]')).toHaveCount(1)
	})

	test('A selection outline casts no shadow', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		await click(page, { x: 500, y: 300 })
		expect(await selectedIds(page)).toEqual(['P'])
		const outline = page.getByTestId('selection-P')
		await expect(outline).toBeVisible()
		await expect(outline).not.toHaveAttribute('filter', /./)
		const figure = outline.locator('rect, ellipse').first()
		await expect(figure).not.toHaveAttribute('filter', /./)
		const handles = page.locator('[data-testid^="handle-"]')
		expect(await handles.count()).toBeGreaterThan(0)
		await expect(handles.first()).not.toHaveAttribute('filter', /./)
	})

	test('The shadow of a container does not darken its members', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 100, 600, 500, { fill: '#d4d4d4' }),
				{ id: 'T', kind: 'turfTeamOfTeams', parent: 'A', x: 200, y: 200, w: 400, h: 200 },
				{ id: 'C', kind: 'crewGovernance', parent: 'T', x: 250, y: 300, w: 300, h: 44 },
			],
		})
		for (const id of ['A', 'T', 'C'])
			await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
		// The middle of the right end of the Crew bar, left of the disc of its pictogram (anchored at
		// the right centre) and away from its outline.
		const end = await pixelAt(page, await toScreen(page, { x: 480, y: 322 }))
		expect(end).toEqual({ r: 0x5a, g: 0xbd, b: 0xfa })
	})
})

test.describe('One filter draws every shadow, in document units', () => {
	test('Every shadowed shape shares one filter', async ({ page }) => {
		await seed(page, baselineDocument())
		expect(await filter(page).count()).toBe(1)
		const surfaces = page.locator('[data-part="surface"]')
		expect(await surfaces.count()).toBe(200)
		const filters = await surfaces.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('filter')),
		)
		expect(new Set(filters)).toEqual(new Set([FILTER]))
		// No other filter exists in the drawing.
		expect(await page.locator('filter').count()).toBe(1)
	})

	test('The shadow follows the zoom', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 50, 100, 100)] })
		const at100 = await shadowBandUnder(page, await screenBox(page, 'P'))
		expect(at100).toBeGreaterThan(4)
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const at200 = await shadowBandUnder(page, await screenBox(page, 'P'))
		// Twice as large on the screen, so the shadow reaches twice as far under the shape.
		expect(Math.abs(at200 - 2 * at100)).toBeLessThanOrEqual(3)
		// It still falls straight down: at the same distance from the edge, the shadow is much
		// darker under the shape than above it.
		const box = await screenBox(page, 'P')
		const below = await pixelAt(page, { x: box.x + box.w / 2, y: box.y + box.h + 6 })
		const above = await pixelAt(page, { x: box.x + box.w / 2, y: box.y - 6 })
		expect(below.r).toBeLessThan(above.r)
	})

	test('The shadow falls on what is behind the shape', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 300, h: 44 },
				postIt('P', 140, 120, 120, 120),
			],
		})
		// Under the free lower edge of the Crew, the board is darkened by its shadow.
		const underFreeEdge = await pixelAt(page, await toScreen(page, { x: 120, y: 148 }))
		expect(underFreeEdge.r).toBeLessThan(242 - 2)
		// Where the Post-it covers the Crew, the Post-it shows its own colour, undarkened.
		const onPostIt = await pixelAt(page, await toScreen(page, { x: 200, y: 160 }))
		expect(onPostIt.r).toBeGreaterThan(250)
		expect(onPostIt.g).toBeGreaterThan(235)
		expect(onPostIt.b).toBeLessThan(200)
	})
})

test.describe('The shadows switch turns every shadow off', () => {
	test('The switch is on by default', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(surface(page, 'P')).toHaveAttribute('filter', FILTER)
	})

	test('The switch turns every shadow off', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 200), turf('T', 100, 400, 200, 100)],
		})
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'false')
		const filtered = page.locator('[data-part="surface"][filter]')
		await expect(filtered).toHaveCount(0)
		await expect(surface(page, 'T')).not.toHaveAttribute('filter', /./)
	})

	test('The switch turns every shadow back on', async ({ page }) => {
		await seed(page, {
			shapes: [postIt('P', 400, 200), turf('T', 100, 400, 200, 100)],
		})
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(page.locator('[data-part="surface"][filter]')).toHaveCount(0)
		await pressBehaviorSwitch(page, 'shadows-switch')
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
		await expect(surface(page, 'P')).toHaveAttribute('filter', FILTER)
		await expect(surface(page, 'T')).toHaveAttribute('filter', FILTER)
	})

	test('The switch changes nothing else', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 200, y: 200, w: 200, h: 44 }],
		})
		await click(page, { x: 300, y: 220 })
		expect(await selectedIds(page)).toEqual(['C'])
		await armTool(page, 'turfTeamOfTeams')
		const before = await readDocument(page)
		await pressBehaviorSwitch(page, 'shadows-switch')
		const after = await readDocument(page)
		expect(await selectedIds(page)).toEqual(['C'])
		expect(await pressedTools(page)).toEqual(['turfTeamOfTeams'])
		expect(await readShape(page, 'C')).toEqual(before.shapes[0])
		expect(after.shapes).toEqual(before.shapes)
		expect(after.settings).toEqual({ ...before.settings, shadows: false })
	})
})
