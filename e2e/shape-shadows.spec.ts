import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	armTool,
	base,
	baselineDocument,
	chooseFill,
	click,
	freeText,
	make,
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
import { pixelAt, shadowBandUnder } from './helpers/pixels'

const HERE = { x: 640, y: 360 }
const FILTER = 'url(#shape-shadow)'

const surface = (page: Page, id: string) => part(page, id, 'surface')
const filter = (page: Page) => page.getByTestId('shape-shadow')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('A shape with a filled surface casts a soft shadow', () => {
	test('A Crew casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await make(page, 'crewGovernance', HERE)
		await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
	})

	test('A Forum casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await make(page, 'forumMarket', HERE)
		await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
	})

	test('A Turf casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await make(page, 'turfTeamOfTeams', HERE)
		await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
	})

	test('A Post-it casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		await expect(surface(page, 'P')).toHaveAttribute('filter', FILTER)
	})

	test('An avatar casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [] })
		const id = await make(page, 'avatar', HERE)
		await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
		await expect(surface(page, id).locator('[data-part="disc"]')).toHaveCount(1)
		// The face does not cast a shadow of its own: it lies outside the surface group.
		await expect(surface(page, id).locator('[data-part="face"]')).toHaveCount(0)
	})

	test('A Base with a fill casts a shadow', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#d4d4d4' })] })
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#d4d4d4')
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
	})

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
})

test.describe('A shape with no surface casts no shadow', () => {
	test('A Base with no fill casts no shadow', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await expect(surface(page, 'A')).toHaveCount(0)
		await expect(page.getByTestId('shape-A').locator('[data-part="surface"][filter]')).toHaveCount(
			0,
		)
	})

	test('A free text casts no shadow', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 100, 100, { text: 'Bonjour' })] })
		await expect(page.getByTestId('shape-T').locator('[data-part="surface"][filter]')).toHaveCount(
			0,
		)
	})

	test('A pictogram casts no shadow', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#bfbfbf' })] })
		const icon = part(page, 'A', 'icon')
		await expect(icon).toHaveCount(1)
		await expect(icon).not.toHaveAttribute('filter', /./)
		// The shadow follows the ellipse of the Base, not the outline of its house.
		await expect(surface(page, 'A').locator('[data-part="icon"]')).toHaveCount(0)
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

	test('A Base loses its shadow with its fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200, { fill: '#bfbfbf' })] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await chooseFill(page, 'none')
		await expect(surface(page, 'A')).toHaveCount(0)
	})

	test('A Base gains a shadow with its fill', async ({ page }) => {
		await seed(page, { shapes: [base('A', 100, 100, 200, 200)] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['A'])
		await chooseFill(page, 'ffffff')
		await expect(part(page, 'A', 'fill')).toHaveAttribute('fill', '#ffffff')
		await expect(surface(page, 'A')).toHaveAttribute('filter', FILTER)
	})
})

test.describe('One filter draws every shadow, in document units', () => {
	test('Every shadowed shape shares one filter', async ({ page }) => {
		await seed(page, baselineDocument())
		expect(await filter(page).count()).toBe(1)
		const surfaces = page.locator('[data-part="surface"]')
		expect(await surfaces.count()).toBe(190)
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
