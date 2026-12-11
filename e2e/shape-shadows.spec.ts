import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	addCard,
	armTool,
	avatar,
	base,
	baselineDocument,
	rect as box160,
	cameraRested,
	chooseFill,
	click,
	drag,
	freeText,
	images,
	importImages,
	connector as joint,
	lettersOf,
	make,
	openEditor,
	part,
	png200x100,
	postIt,
	pressBehaviorSwitch,
	pressedTools,
	pressLegend,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	rotateTo,
	screenBox,
	seed,
	selectedIds,
	setCamera,
	theLegend,
	toScreen,
	turf,
	turnedScreenBounds,
} from './helpers'
import { BOARD, pixelAt, shadowBandUnder } from './helpers/pixels'

const FILTER = 'url(#shape-shadow)'

const surface = (page: Page, id: string) => part(page, id, 'surface')
const filter = (page: Page) => page.getByTestId('shape-shadow')
const shadowsSwitch = (page: Page) => page.getByTestId('shadows-switch')

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** The darkest channel of a region of the screen given in client pixels. */
async function darkest(page: Page, at: { x: number; y: number }, w: number, h: number) {
	let low = 255
	for (let dy = 0; dy < h; dy += 2)
		for (let dx = 0; dx < w; dx += 2) {
			const c = await pixelAt(page, { x: at.x + dx, y: at.y + dy })
			low = Math.min(low, c.r, c.g, c.b)
		}
	return low
}

/** A point of the board is the board colour when no channel is more than one level away from it. */
const isBoard = (c: { r: number; g: number; b: number }) =>
	Math.abs(c.r - BOARD.r) <= 1 && Math.abs(c.g - BOARD.g) <= 1 && Math.abs(c.b - BOARD.b) <= 1
/** A point of the board is darkened when a channel falls more than two levels under it. */
const isDarker = (c: { r: number; g: number; b: number }) =>
	c.r < BOARD.r - 2 || c.g < BOARD.g - 2 || c.b < BOARD.b - 2

/**
 * The middles of the two sides of the outline of a shape that face left and right on the screen,
 * in client pixels: the four sides of its box turned by its angle about its origin (the point a
 * shape turns about), of which the one whose middle lies furthest right and the one furthest left.
 * For an upright shape, the middles of the left and right sides of its box. Each body of the five
 * of "Every element casts its shadow down and to the right" is point-symmetric about its centre, so
 * with no horizontal offset the board reads as dark beside one as beside the other.
 */
async function sideMiddles(page: Page, id: string) {
	const s = await readShape(page, id)
	const t = ((s.angle ?? 0) * Math.PI) / 180
	const turn = (u: number, v: number) => ({
		x: s.x + u * Math.cos(t) - v * Math.sin(t),
		y: s.y + u * Math.sin(t) + v * Math.cos(t),
	})
	const middles = [turn(0, s.h / 2), turn(s.w, s.h / 2), turn(s.w / 2, 0), turn(s.w / 2, s.h)].sort(
		(a, b) => a.x - b.x,
	)
	return {
		left: await toScreen(page, middles[0] as { x: number; y: number }),
		right: await toScreen(page, middles[3] as { x: number; y: number }),
	}
}

/** The board 6 screen pixels left of the left side of a shape and 6 right of its right side. */
async function besideSides(page: Page, id: string) {
	const { left, right } = await sideMiddles(page, id)
	return {
		left: await pixelAt(page, { x: left.x - 6, y: left.y }),
		right: await pixelAt(page, { x: right.x + 6, y: right.y }),
	}
}

/**
 * The shadow falls to the right: the board beside the right side is darker than beside the left
 * one, by more than the two levels of rounding that a symmetric shadow can show.
 */
function expectRightDarker(id: string, at: { left: { r: number }; right: { r: number } }) {
	expect(at.right.r, `${id} ${JSON.stringify(at)}`).toBeLessThan(at.left.r - 2)
}

test.describe('Every element casts the same soft shadow, lit from the top left', () => {
	test('The shadow is black at 15 % and offset down and to the right', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		const drop = filter(page).locator('feDropShadow')
		await expect(drop).toHaveCount(1)
		// 4 to the right and 4 down: the light comes from the top left (change `shadow-direction`).
		await expect(drop).toHaveAttribute('dx', '4')
		await expect(drop).toHaveAttribute('dy', '4')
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

	test('Every kind of the palette casts the shadow', async ({ page }) => {
		await seed(page, { shapes: [] })
		await setCamera(page, { x: 0, y: 0, zoom: 0.2 })
		const kinds = await page.evaluate(() =>
			(window.__e2e?.definitions() ?? []).filter((d) => d.inPalette && !d.frame).map((d) => d.key),
		)
		// 32 kinds of the palette since `shapes-core` (spec `shape-shadows` changed), the frame
		// left out since `frames`: it is a marker that casts no shadow (spec `frames`).
		expect(kinds).toHaveLength(32)
		const made: string[] = []
		for (const [i, kind] of kinds.entries()) {
			// Seven columns and five rows, 500 units apart: no shape is created on another.
			const id = await make(page, kind, {
				x: 800 + (i % 7) * 500,
				y: 500 + Math.floor(i / 7) * 500,
			})
			// A free text and a Post-it open for editing at their creation: the free text takes a word.
			if (kind === 'text') await page.keyboard.type('Plan')
			await page.keyboard.press('Escape')
			made.push(id)
		}
		expect(await readShapes(page)).toHaveLength(32)
		for (const id of made) {
			await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
			// The body is a drawing, never an empty group.
			expect(await surface(page, id).locator('*').count(), id).toBeGreaterThan(0)
		}
		expect(await page.locator('filter').count()).toBe(1)
	})

	test('A free text casts the shadow of its text', async ({ page }) => {
		await seed(page, { shapes: [freeText('T', 300, 200, { text: 'Plan' })] })
		await expect(surface(page, 'T')).toHaveAttribute('filter', FILTER)
		await expect(surface(page, 'T').locator('[data-part="label"]')).toHaveCount(1)
		const letters = await lettersOf(page, 'T')
		if (!letters) throw new Error('no letters drawn')
		// The glyphs are still drawn, dark, through the filter.
		const glyphs = await darkest(page, await toScreen(page, letters), letters.w, letters.h)
		expect(glyphs).toBeLessThan(120)
		// No rectangle is drawn or darkened around the text: the box right of the glyphs and the
		// board just under the right part of the box stay the board colour.
		const aside = await pixelAt(page, await toScreen(page, { x: 480, y: 210 }))
		expect(isBoard(aside), JSON.stringify(aside)).toBe(true)
		const under = await pixelAt(page, await toScreen(page, { x: 480, y: 200 + 20.8 + 4 }))
		expect(isBoard(under), JSON.stringify(under)).toBe(true)
	})

	test('An image, a card and the legend cast the shadow', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 300, h: 44 }],
		})
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		const card = await addCard(page)
		await pressLegend(page)
		const legend = await theLegend(page)
		for (const id of ['C', image.id, card.id, legend.id])
			await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
		await expect(surface(page, image.id).locator('[data-part="picture"]')).toHaveCount(1)
		await expect(surface(page, card.id).locator('[data-part="picture"]')).toHaveCount(1)
		await expect(surface(page, card.id).locator('[data-part="card-banner"]')).toHaveCount(1)
		// The legend casts the shadow of its card: its rows are drawn outside the shadowed body.
		await expect(surface(page, legend.id).locator(':scope > [data-part="body"]')).toHaveCount(1)
		await expect(part(page, legend.id, 'legend-row')).toHaveCount(1)
		await expect(surface(page, legend.id).locator('[data-part="legend-row"]')).toHaveCount(0)
		expect(await page.locator('filter').count()).toBe(1)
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

	test('Every element casts its shadow down and to the right', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('A', 100, 80, 200, 200),
				{ id: 'C', kind: 'crewGovernance', x: 100, y: 460, w: 300, h: 44 },
				postIt('P', 900, 60, 160, 160),
				{ ...postIt('Q', 900, 400, 160, 160), angle: 30 },
			],
		})
		// The imported image lands in the middle of the view, apart from the four others.
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		await click(page, { x: 600, y: 650 })
		expect(await selectedIds(page)).toEqual([])
		expect((await readShape(page, 'A')).fill).toBeUndefined()
		for (const id of ['A', 'C', 'P', 'Q', image.id])
			expectRightDarker(id, await besideSides(page, id))
	})
})

test.describe('The shadow keeps its direction when the element turns', () => {
	test('The shadow of a turned Post-it falls down and to the right', async ({ page }) => {
		// A 200 by 200 Post-it turned by 90 degrees about (400, 300): its turned outline is the
		// square from (300, 200) to (500, 400).
		await seed(page, { shapes: [{ ...postIt('P', 500, 200, 200, 200), angle: 90 }] })
		const b = await turnedScreenBounds(page, 'P')
		const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
		const below = await pixelAt(page, { x: mid.x, y: b.y + b.h + 6 })
		const above = await pixelAt(page, { x: mid.x, y: b.y - 6 })
		const left = await pixelAt(page, { x: b.x - 6, y: mid.y })
		const right = await pixelAt(page, { x: b.x + b.w + 6, y: mid.y })
		expect(below.r, JSON.stringify({ below, above })).toBeLessThan(above.r)
		// Down and to the right: the board right of the turned paper is darker than left of it.
		expectRightDarker('P', { left, right })
	})

	test('The shadow of an image keeps its direction while it turns', async ({ page }) => {
		await importImages(page, [png200x100()])
		const image = (await images(page))[0] as Shape
		await rotateTo(page, image.id, 180, { shift: true })
		expect((await readShape(page, image.id)).angle).toBe(180)
		await click(page, { x: 100, y: 100 })
		const b = await turnedScreenBounds(page, image.id)
		const mid = b.x + b.w / 2
		const below = await pixelAt(page, { x: mid, y: b.y + b.h + 6 })
		const above = await pixelAt(page, { x: mid, y: b.y - 6 })
		expect(below.r, JSON.stringify({ below, above })).toBeLessThan(above.r)
		// And to the right, as for an upright image.
		expectRightDarker(image.id, await besideSides(page, image.id))
		// The element that carries the shadow is not turned on the screen.
		const matrix = await surface(page, image.id).evaluate((node) => {
			const m = (node as SVGGraphicsElement).getScreenCTM()
			return m ? { b: m.b, c: m.c } : null
		})
		expect(matrix).not.toBeNull()
		expect(Math.abs(matrix?.b ?? 1)).toBeLessThan(1e-6)
		expect(Math.abs(matrix?.c ?? 1)).toBeLessThan(1e-6)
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
		await cameraRested(page)
		const at200 = await shadowBandUnder(page, await screenBox(page, 'P'))
		// Twice as large on the screen, so the shadow reaches twice as far under the shape.
		expect(Math.abs(at200 - 2 * at100)).toBeLessThanOrEqual(3)
		// It still falls down and to the right: at the same distance from the edge, the shadow is
		// much darker under the shape than above it, and right of it than left of it.
		const box = await screenBox(page, 'P')
		const below = await pixelAt(page, { x: box.x + box.w / 2, y: box.y + box.h + 6 })
		const above = await pixelAt(page, { x: box.x + box.w / 2, y: box.y - 6 })
		expect(below.r).toBeLessThan(above.r)
		expectRightDarker('P', await besideSides(page, 'P'))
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

test.describe('Every element casts the same soft shadow, lit from the top left', () => {
	test('A free shape casts the shadow of its figure', async ({ page }) => {
		await armTool(page, 'shapeDiamond')
		await click(page, { x: 370, y: 350 })
		const [diamond] = await readShapes(page)
		const id = diamond?.id ?? ''
		expect(diamond).toMatchObject({ x: 300, y: 300, w: 140, h: 100 })
		await click(page, { x: 1000, y: 650 })
		await expect(surface(page, id)).toHaveAttribute('filter', FILTER)
		await expect(surface(page, id).locator('[data-part="body"]')).toHaveCount(1)
		// 6 screen pixels under the bottom vertex (370, 400), the board is darkened.
		const vertex = await toScreen(page, { x: 370, y: 400 })
		const under = await pixelAt(page, { x: vertex.x, y: vertex.y + 6 })
		expect(isDarker(under), JSON.stringify(under)).toBe(true)
		// The top left corner of its box, away from its sides, is the board colour.
		const corner = await pixelAt(page, await toScreen(page, { x: 306, y: 306 }))
		expect(isBoard(corner), JSON.stringify(corner)).toBe(true)
	})

	test('The label of a free shape casts no shadow of its own', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'R', kind: 'shapeRect', x: 300, y: 300, w: 160, h: 100, text: '::center:: Plan' },
			],
		})
		await expect(surface(page, 'R')).toHaveAttribute('filter', FILTER)
		await expect(surface(page, 'R').locator('[data-part="body"]')).toHaveCount(1)
		await expect(surface(page, 'R').locator('[data-part="label"]')).toHaveCount(0)
		await expect(part(page, 'R', 'label')).toHaveCount(1)
	})
})

test.describe('A connector casts no shadow', () => {
	test('A connector has no shadow on the board', async ({ page }) => {
		await openEditor(page)
		await seed(page, {
			shapes: [
				box160('A', 100, 100),
				box160('B', 400, 300),
				joint('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			],
		})
		expect((await readDocument(page)).settings?.shadows).toBe(true)
		for (const id of ['A', 'B']) {
			await expect(
				page.locator(`[data-shape-id="${id}"] [data-part="surface"][filter]`),
			).toHaveCount(1)
		}
		await expect(page.locator('[data-shape-id="k"] [filter]')).toHaveCount(0)
		await expect(page.locator('[data-shape-id="k"][filter]')).toHaveCount(0)
	})
})

/** The shadow filter as `getComputedStyle` gives it. */
const COMPUTED = 'url("#shape-shadow")'

/** The filter each body of the board is drawn with now, as the engine computes it. */
const computedFilters = (page: Page, ids: readonly string[]) =>
	page.evaluate(
		(ids) =>
			ids.map((id) => {
				const body = document.querySelector(`[data-testid="shape-${id}"] [data-part="surface"]`)
				return body ? getComputedStyle(body).filter : 'missing'
			}),
		ids,
	)

/**
 * Moves the camera with `steps` wheel steps over the middle of the board, one every 16 ms, with
 * the control key held for a zoom; `before` runs before the last step and returns what it read.
 */
async function wheelSteps<T>(
	page: Page,
	steps: number,
	options: { zoom?: boolean; before?: () => Promise<T> } = {},
): Promise<T | undefined> {
	const box = await page.getByTestId('board').boundingBox()
	if (!box) throw new Error('no board')
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	if (options.zoom) await page.keyboard.down('Control')
	let read: T | undefined
	for (let i = 0; i < steps; i++) {
		if (i === steps - 1 && options.before) read = await options.before()
		await page.mouse.wheel(options.zoom ? 0 : 12, options.zoom ? -10 : 8)
		await page.waitForTimeout(16)
	}
	if (options.zoom) await page.keyboard.up('Control')
	return read
}

test.describe('The shadows rest while the camera moves', () => {
	test('The shadows rest during a wheel pan', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 400, 200),
				{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 200, h: 44 },
			],
		})
		const during = await wheelSteps(page, 20, { before: () => computedFilters(page, ['P', 'C']) })
		expect(during).toEqual(['none', 'none'])
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
	})

	test('The shadows rest during a wheel zoom', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		const during = await wheelSteps(page, 20, {
			zoom: true,
			before: () => computedFilters(page, ['P']),
		})
		expect(during).toEqual(['none'])
	})

	test('The shadows come back when the camera rests', async ({ page }) => {
		await seed(page, {
			shapes: [
				postIt('P', 400, 200),
				{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 200, h: 44 },
			],
		})
		// The page keeps the time of each wheel step and samples the filters at every frame, so that
		// the delays are read in the page and a slow test runner cannot shift them.
		await page.evaluate(() => {
			const board = document.querySelector('[data-testid="board"]') as Element
			const timeline = { wheel: 0, samples: [] as { t: number; filters: string[] }[] }
			;(window as unknown as { timeline: typeof timeline }).timeline = timeline
			board.addEventListener('wheel', () => (timeline.wheel = performance.now()), true)
			const sample = () => {
				timeline.samples.push({
					t: performance.now(),
					filters: ['P', 'C'].map((id) => {
						const body = document.querySelector(`[data-testid="shape-${id}"] [data-part="surface"]`)
						return body ? getComputedStyle(body).filter : 'missing'
					}),
				})
				requestAnimationFrame(sample)
			}
			requestAnimationFrame(sample)
		})
		await wheelSteps(page, 20)
		await page.waitForTimeout(600)
		const { wheel, samples } = await page.evaluate(
			() =>
				(
					window as unknown as {
						timeline: { wheel: number; samples: { t: number; filters: string[] }[] }
					}
				).timeline,
		)
		const after = samples.filter((s) => s.t > wheel)
		// No shadow during the first 100 ms after the last step.
		const first100 = after.filter((s) => s.t <= wheel + 100)
		expect(first100.length).toBeGreaterThan(0)
		for (const s of first100) expect(s.filters).toEqual(['none', 'none'])
		// Within 500 ms of it, each body refers to the shadow filter again.
		const back = after.find((s) => s.filters.every((f) => f === COMPUTED))
		expect(back).toBeDefined()
		expect((back?.t ?? Number.POSITIVE_INFINITY) - wheel).toBeLessThanOrEqual(500)
		expect(await computedFilters(page, ['P', 'C'])).toEqual([COMPUTED, COMPUTED])
		// And draws the shadow down and to the right: right of the Post-it is darker than left of it.
		const box = await screenBox(page, 'P')
		const right = await pixelAt(page, { x: box.x + box.w + 6, y: box.y + box.h / 2 })
		const left = await pixelAt(page, { x: box.x - 6, y: box.y + box.h / 2 })
		expect(right.r).toBeLessThan(left.r)
	})

	test('A single camera step keeps the shadows', async ({ page }) => {
		// The page keeps the time of the last camera step it drew, the time of the click and a sample
		// of the filter at every frame (change `flaky-tests-batch7`, design D2): a slow test runner
		// can neither make the click the second step of a motion nor thin out the samples.
		await page.evaluate(() => {
			const board = document.querySelector('[data-testid="board"]') as Element
			const timeline = {
				camera: performance.now(),
				click: Number.POSITIVE_INFINITY,
				samples: [] as { t: number; filters: string[] }[],
			}
			;(window as unknown as { timeline: typeof timeline }).timeline = timeline
			new MutationObserver((records) => {
				for (const r of records)
					if ((r.target as Element).getAttribute('transform')?.startsWith('scale('))
						timeline.camera = performance.now()
			}).observe(board, { attributes: true, subtree: true, attributeFilter: ['transform'] })
			board.ownerDocument.addEventListener(
				'click',
				() => {
					timeline.click = performance.now()
				},
				true,
			)
			const sample = () => {
				const body = document.querySelector('[data-testid="shape-P"] [data-part="surface"]')
				timeline.samples.push({
					t: performance.now(),
					filters: [body ? getComputedStyle(body).filter : 'missing'],
				})
				requestAnimationFrame(sample)
			}
			requestAnimationFrame(sample)
		})
		await seed(page, { shapes: [postIt('P', 400, 200)] })
		// The camera has rested longer than the rest delay (150 ms): the click is a single step.
		await expect
			.poll(() =>
				page.evaluate(() => {
					const { camera } = (window as unknown as { timeline: { camera: number } }).timeline
					return performance.now() - camera
				}),
			)
			.toBeGreaterThan(200)
		await page.getByTestId('zoom-in').click()
		await expect
			.poll(() =>
				page.evaluate(() => {
					const { click } = (window as unknown as { timeline: { click: number } }).timeline
					return performance.now() - click
				}),
			)
			.toBeGreaterThan(300)
		const samples = await page.evaluate(() => {
			const { click, samples } = (
				window as unknown as {
					timeline: { click: number; samples: { t: number; filters: string[] }[] }
				}
			).timeline
			return samples.filter((s) => s.t >= click && s.t <= click + 300).map((s) => s.filters)
		})
		expect(samples.length).toBeGreaterThan(5)
		for (const sample of samples) expect(sample).toEqual([COMPUTED])
	})

	test('A drag keeps its shadows', async ({ page }) => {
		await seed(page, { shapes: [postIt('A', 100, 100), postIt('B', 400, 100)] })
		const from = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.move(from.x, from.y)
		await page.mouse.down()
		const samples: string[][] = []
		for (let i = 1; i <= 30; i++) {
			await page.mouse.move(from.x + (200 * i) / 30, from.y)
			await page.waitForTimeout(16)
			samples.push(await computedFilters(page, ['A', 'B']))
		}
		await page.mouse.up()
		expect((await readShape(page, 'A')).x).toBeGreaterThan(250)
		for (const sample of samples) expect(sample).toEqual([COMPUTED, COMPUTED])
	})

	test('Resting shadows change nothing else', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		// One step in the history: the Post-it moved by a drag, which leaves it selected.
		await drag(page, { x: 200, y: 200 }, { x: 260, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		const history = await readHistory(page)
		expect(history.undo).toBe(1)
		const before = await readDocument(page)
		await wheelSteps(page, 20)
		await expect.poll(() => computedFilters(page, ['P'])).toEqual([COMPUTED])
		expect(await readDocument(page)).toEqual(before)
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await readHistory(page)).toEqual(history)
		await expect(shadowsSwitch(page)).toHaveAttribute('aria-checked', 'true')
	})
})
