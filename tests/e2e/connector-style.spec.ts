import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	buildTtufx,
	click,
	connectionPoint,
	connector,
	connectorIds,
	copyShortcut,
	curveAB,
	drawFrom,
	duplicateShortcut,
	elbowAB,
	type HeadWord,
	moveTo,
	openEditor,
	openFile,
	pasteShortcut,
	press,
	readCamera,
	readHead,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	rect,
	redo,
	release,
	SPEC_PATH,
	saveFile,
	screenBox,
	seed,
	selectedIds,
	undo,
	watchClipboard,
} from './helpers'
import { setDocumentColors } from './helpers/document-colors'

/**
 * Spec `connectors` (change `connector-style`): the connector style bar of the selected connectors,
 * its controls, the line color, the dash style, the arrowheads, the path, the selection of several
 * connectors, undo, and the style kept by copy, duplicate and the file.
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A document with the guides and the non-overlap rule off. */
function free(shapes: Document['shapes']): Document {
	return { shapes, settings: { nonOverlap: false, guides: false } } as Document
}

/** A connector `id` with two free ends from (300, y) to (500, y), with the fields given. */
function line(
	id: string,
	y: number,
	fields: Partial<Shape> = {},
	heads: { startHead?: HeadWord; endHead?: HeadWord } = {},
): Shape {
	return { ...connector(id, { x: 300, y }, { x: 500, y }, 'elbow', heads), ...fields }
}

const styleBar = (page: Page): Locator => page.getByTestId('connector-style-toolbar')

/** The test ids of the controls of the bar, in order. */
async function controls(page: Page): Promise<(string | null)[]> {
	return styleBar(page)
		.locator('button, input')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

async function barBox(page: Page) {
	const box = await styleBar(page).boundingBox()
	if (!box) throw new Error('the connector style bar is not drawn')
	return box
}

/** The test id of the element that has the keyboard focus. */
async function focused(page: Page): Promise<string> {
	return page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
}

/** Presses Tab until the element of the test id has the focus. */
async function tabTo(page: Page, testId: string): Promise<void> {
	for (let i = 0; i < 40; i++) {
		if ((await focused(page)) === testId) return
		await page.keyboard.press('Tab')
	}
	expect(await focused(page)).toBe(testId)
}

/** The two ends of the connector `id`, as the core holds them. */
async function endsOf(page: Page, id: string) {
	const s = (await readShape(page, id)) as Shape & {
		connector?: { from: { x: number; y: number }; to: { x: number; y: number } }
	}
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return { from: s.connector.from, to: s.connector.to }
}

const CONTROLS = [
	'connector-stroke',
	'connector-dash',
	'connector-start-head',
	'connector-end-head',
	'connector-route',
]

test.describe('Selecting connectors shows the connector style bar', () => {
	test('The style bar appears for a selected connector', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		// The Lock button ends every formatting bar (change lock-button-placement).
		expect(await controls(page)).toEqual([...CONTROLS, 'lock-button'])
		await expect(styleBar(page).getByTestId('shape-thickness')).toHaveCount(0)
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(page.locator('[data-part="end-handle"]')).toHaveCount(2)
		const anchor = await screenBox(page, 'k')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
		expect(Math.abs(box.x + box.width / 2 - (anchor.x + anchor.w / 2))).toBeLessThanOrEqual(1)
	})

	test('The style bar appears for several connectors', async ({ page }) => {
		await seed(page, free([line('a', 300), line('b', 400)]))
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['a', 'b'])
		await expect(styleBar(page)).toBeVisible()
		const palette = await page.getByTestId('composition-palette').boundingBox()
		if (palette) {
			const box = await barBox(page)
			const overlap =
				box.x < palette.x + palette.width &&
				palette.x < box.x + box.width &&
				box.y < palette.y + palette.height &&
				palette.y < box.y + box.height
			expect(overlap).toBe(false)
		}
	})

	test('The style bar is not shown for a connector and another shape', async ({ page }) => {
		await seed(page, free([line('k', 300), rect('R', 600, 500)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		await click(page, { x: 680, y: 550 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['k', 'R'])
		await expect(styleBar(page)).toHaveCount(0)
		await expect(page.getByTestId('shape-style-toolbar')).toHaveCount(0)
	})

	test('The style bar hides while a connector is drawn', async ({ page }) => {
		await seed(page, free([rect('R', 300, 300)]))
		await click(page, { x: 380, y: 350 })
		expect(await selectedIds(page)).toEqual(['R'])
		const handle = connectionPoint({ x: 300, y: 300, w: 160, h: 100 }, 'right')
		await drawFrom(page, handle, { x: 700, y: 500 }, { release: false })
		expect(await connectorIds(page)).toHaveLength(1)
		await expect(styleBar(page)).toHaveCount(0)
		await release(page)
		const [k] = await connectorIds(page)
		expect(await selectedIds(page)).toEqual([k])
		await expect(styleBar(page)).toBeVisible()
	})

	test('The style bar hides while an end is dragged', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		await press(page, { x: 500, y: 300 })
		await moveTo(page, { x: 500, y: 400 })
		expect((await endsOf(page, 'k')).to).toMatchObject({ x: 500, y: 400 })
		await expect(styleBar(page)).toHaveCount(0)
		await release(page)
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'k')
		const box = await barBox(page)
		expect(Math.abs(box.y + box.height - (anchor.y - 12))).toBeLessThanOrEqual(1)
	})

	test('The style bar goes under the connector when there is no room', async ({ page }) => {
		await seed(page, free([line('k', 5)]))
		await click(page, { x: 400, y: 5 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(styleBar(page)).toBeVisible()
		const anchor = await screenBox(page, 'k')
		const box = await barBox(page)
		expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.h + 12 - 1)
		const board = await page.getByTestId('board').boundingBox()
		expect(box.y + box.height).toBeLessThanOrEqual((board?.y ?? 0) + (board?.height ?? 0))
	})

	test('A press on the connector style bar keeps the selection', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		const box = await barBox(page)
		// The padding of the bar, left of its first button.
		await page.mouse.move(box.x + 2, box.y + box.height / 2)
		await page.mouse.down()
		await page.mouse.move(box.x + 42, box.y + box.height / 2, { steps: 8 })
		await page.mouse.up()
		expect(await selectedIds(page)).toEqual(['k'])
		expect(await endsOf(page, 'k')).toEqual({ from: { x: 300, y: 300 }, to: { x: 500, y: 300 } })
		await expect(styleBar(page)).toBeVisible()
	})

	test('The connector style bar works with the keyboard', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		await tabTo(page, 'connector-stroke')
		await page.keyboard.press('Enter')
		await expect(page.getByTestId('color-palette')).toBeVisible()
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute('aria-expanded', 'true')
	})

	test('The connector style bar has no visible word', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await expect(styleBar(page)).toBeVisible()
		const all = styleBar(page).locator('button, input')
		const n = await all.count()
		// Five sub-menus and the Lock button (change lock-button-placement).
		expect(n).toBe(6)
		for (let i = 0; i < n; i++) {
			const control = all.nth(i)
			const label = ((await control.getAttribute('aria-label')) ?? '').trim()
			expect(label, `${i}`).not.toBe('')
			await control.hover()
			await expect(page.getByRole('tooltip')).toHaveText(label)
		}
		await page.mouse.move(5, 5)
		await expect(page.getByRole('tooltip')).toHaveCount(0)
		expect((await styleBar(page).innerText()).trim()).toBe('')
	})
})

/** The fifteen swatches of the shared palette, three neutrals then the strong tones. */
const SWATCHES = [
	'000000',
	'6b6b6b',
	'ffffff',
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
]

const colorPalette = (page: Page): Locator => page.getByTestId('color-palette')

/** The test ids of the entries of an open palette, in order, and of the pressed ones. */
async function entries(palette: Locator): Promise<(string | null)[]> {
	return palette
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

async function pressedEntries(palette: Locator): Promise<(string | null)[]> {
	return palette
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

/** Opens a palette of the bar and presses one of its entries. */
async function choose(page: Page, trigger: string, entry: string): Promise<void> {
	await page.getByTestId(trigger).click()
	await page.getByTestId(entry).click()
}

/** The line of the connector `id` as the board draws it. */
const lineOf = (page: Page, id: string) =>
	page.locator(`[data-shape-id="${id}"] [data-part="line"]`)

/** A `.ttufx` file of version 1 holding the shapes given. */
function fileOf(shapes: Shape[]): Uint8Array {
	return buildTtufx({ document: free(shapes) })
}

test.describe('The line color of a connector is chosen among the fifteen swatches', () => {
	test('The line color palette shows the fifteen swatches', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('connector-stroke').click()
		await expect(colorPalette(page)).toBeVisible()
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute('aria-expanded', 'true')
		expect(await entries(colorPalette(page))).toEqual(SWATCHES.map((hex) => `color-${hex}`))
		expect(await pressedEntries(colorPalette(page))).toEqual(['color-000000'])
	})

	test('Choosing a line color colors the line and its heads', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-stroke', 'color-bf3a39')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#bf3a39')
		expect(await readHead(page, 'k', 'end')).toMatchObject({ kind: 'arrow', stroke: '#bf3a39' })
		expect((await readShape(page, 'k')).stroke).toBe('#bf3a39')
		await expect(colorPalette(page)).toHaveCount(0)
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute('data-color', '#bf3a39')
	})

	test('Black gives the default line color', async ({ page }) => {
		await seed(page, free([line('k', 300, { stroke: '#0470a5' })]))
		await click(page, { x: 400, y: 300 })
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#0470a5')
		await choose(page, 'connector-stroke', 'color-000000')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#000000')
		expect(await readShape(page, 'k')).not.toHaveProperty('stroke')
	})

	test('A line color outside the palette keeps no swatch pressed', async ({ page }) => {
		const opened = await openFile(page, fileOf([line('k', 300, { stroke: '#123456' })]))
		await click(opened, { x: 400, y: 300 })
		await opened.getByTestId('connector-stroke').click()
		await expect(colorPalette(opened)).toBeVisible()
		await expect(lineOf(opened, 'k')).toHaveAttribute('stroke', '#123456')
		expect(await pressedEntries(colorPalette(opened))).toEqual([])
	})
})

const dashPalette = (page: Page): Locator => page.getByTestId('dash-palette')

test.describe('The dash style of a connector is solid, dashed or dotted', () => {
	test('The three dash styles of a connector are in order', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('connector-dash').click()
		await expect(page.getByTestId('dash-solid')).toBeVisible()
		await expect(page.getByTestId('connector-dash')).toHaveAttribute('aria-expanded', 'true')
		expect(await entries(dashPalette(page))).toEqual(['dash-solid', 'dash-dashed', 'dash-dotted'])
		expect(await pressedEntries(dashPalette(page))).toEqual(['dash-solid'])
	})

	test('Dashed draws the dashes of the shared constant', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-dash', 'dash-dashed')
		const path = lineOf(page, 'k')
		await expect(path).toHaveAttribute('stroke-dasharray', '20 12')
		expect(await path.getAttribute('stroke-linecap')).toBeNull()
		const head = await readHead(page, 'k', 'end')
		expect(head?.kind).toBe('arrow')
		expect(head?.dasharray).toBeNull()
		expect((await readShape(page, 'k')).dash).toBe('dashed')
		await expect(dashPalette(page)).toHaveCount(0)
	})

	test('Dotted draws round dots on a connector', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-dash', 'dash-dotted')
		const path = lineOf(page, 'k')
		await expect(path).toHaveAttribute('stroke-dasharray', '2 8')
		await expect(path).toHaveAttribute('stroke-linecap', 'round')
		expect((await readShape(page, 'k')).dash).toBe('dotted')
	})

	test('Solid gives the default dash style', async ({ page }) => {
		await seed(page, free([line('k', 300, { dash: 'dashed' })]))
		await click(page, { x: 400, y: 300 })
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke-dasharray', '20 12')
		await choose(page, 'connector-dash', 'dash-solid')
		await expect(lineOf(page, 'k')).not.toHaveAttribute('stroke-dasharray')
		expect(await readShape(page, 'k')).not.toHaveProperty('dash')
	})
})

const headPalette = (page: Page): Locator => page.getByTestId('head-palette')

const HEADS = ['head-none', 'head-arrow', 'head-triangle', 'head-circle', 'head-diamond']

/** The `connector` field of the connector `id`, as the document holds it. */
async function connectorField(page: Page, id: string): Promise<Record<string, unknown>> {
	const s = (await readShape(page, id)) as Shape & { connector?: Record<string, unknown> }
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return s.connector
}

test.describe('Each end of a connector takes an arrowhead', () => {
	test('The five heads are in order', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('connector-end-head').click()
		await expect(page.getByTestId('head-none')).toBeVisible()
		await expect(page.getByTestId('connector-end-head')).toHaveAttribute('aria-expanded', 'true')
		expect(await entries(headPalette(page))).toEqual(HEADS)
		expect(await pressedEntries(headPalette(page))).toEqual(['head-arrow'])
		await page.getByTestId('connector-start-head').click()
		await expect(page.getByTestId('connector-end-head')).toHaveAttribute('aria-expanded', 'false')
		await expect(headPalette(page)).toHaveCount(1)
		expect(await entries(headPalette(page))).toEqual(HEADS)
		expect(await pressedEntries(headPalette(page))).toEqual(['head-none'])
	})

	test('Each head can be put at the end', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		for (const kind of ['triangle', 'circle', 'diamond', 'arrow'] as const) {
			await choose(page, 'connector-end-head', `head-${kind}`)
			await expect(headPalette(page)).toHaveCount(0)
			expect((await readHead(page, 'k', 'end'))?.kind, kind).toBe(kind)
			expect(await readHead(page, 'k', 'start'), kind).toBeNull()
			const c = await connectorField(page, 'k')
			if (kind === 'arrow') expect(c).not.toHaveProperty('endHead')
			else expect(c.endHead).toBe(kind)
		}
	})

	test('Each head can be put at the start', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		for (const kind of ['arrow', 'triangle', 'circle', 'diamond'] as const) {
			await choose(page, 'connector-start-head', `head-${kind}`)
			expect((await readHead(page, 'k', 'start'))?.kind, kind).toBe(kind)
			expect((await readHead(page, 'k', 'end'))?.kind, kind).toBe('arrow')
			expect((await connectorField(page, 'k')).startHead).toBe(kind)
		}
	})

	test('None leaves the end bare', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-end-head', 'head-none')
		await expect(page.locator('[data-shape-id="k"] [data-part^="head-"]')).toHaveCount(0)
		expect((await connectorField(page, 'k')).endHead).toBe('none')
	})

	test('The default heads remove the fields', async ({ page }) => {
		await seed(page, free([line('k', 300, {}, { startHead: 'circle', endHead: 'none' })]))
		await click(page, { x: 400, y: 300 })
		expect((await readHead(page, 'k', 'start'))?.kind).toBe('circle')
		await choose(page, 'connector-start-head', 'head-none')
		await choose(page, 'connector-end-head', 'head-arrow')
		expect(await readHead(page, 'k', 'start')).toBeNull()
		expect((await readHead(page, 'k', 'end'))?.kind).toBe('arrow')
		const c = await connectorField(page, 'k')
		expect(c).not.toHaveProperty('startHead')
		expect(c).not.toHaveProperty('endHead')
	})
})

const routePalette = (page: Page): Locator => page.getByTestId('route-palette')

type P = [number, number]

/** The route of the connector `id`, its points to a hundredth. */
async function routeOf(page: Page, id: string): Promise<P[]> {
	const round = (v: number) => Math.round(v * 100) / 100
	return ((await connectorField(page, id)).points as P[]).map(([x, y]): P => [round(x), round(y)])
}

/** A and B at (100, 100) and `b`, both 160 by 100, joined from the right of A to the left of B. */
function joined(b: P, route: 'elbow' | 'straight' | 'curve' = 'elbow'): Document {
	return free([
		rect('A', 100, 100),
		rect('B', b[0], b[1]),
		connector('k', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }, route),
	])
}

const ELBOW: P[] = [
	[260, 150],
	[320, 150],
	[320, 310],
	[380, 310],
]

const CURVE: P[] = [
	[260, 150],
	[360, 150],
	[280, 310],
	[380, 310],
]

test.describe('The path of a connector is right angle, straight or curve', () => {
	test('The three paths are in order', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await page.getByTestId('connector-route').click()
		await expect(page.getByTestId('route-elbow')).toBeVisible()
		await expect(page.getByTestId('connector-route')).toHaveAttribute('aria-expanded', 'true')
		expect(await entries(routePalette(page))).toEqual([
			'route-elbow',
			'route-straight',
			'route-curve',
		])
		expect(await pressedEntries(routePalette(page))).toEqual(['route-elbow'])
	})

	test('Straight draws one segment', async ({ page }) => {
		await seed(page, joined([400, 300]))
		await click(page, { x: 330, y: 250 })
		expect(await selectedIds(page)).toEqual(['k'])
		await choose(page, 'connector-route', 'route-straight')
		await expect(routePalette(page)).toHaveCount(0)
		expect(await routeOf(page, 'k')).toEqual([
			[260, 150],
			[400, 350],
		])
		const c = await connectorField(page, 'k')
		expect(c.route).toBe('straight')
		expect([(c.from as { shape?: string }).shape, (c.to as { shape?: string }).shape]).toEqual([
			'A',
			'B',
		])
	})

	test('Curve draws a curve', async ({ page }) => {
		await seed(page, joined([380, 260]))
		expect(await routeOf(page, 'k')).toEqual(ELBOW)
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await choose(page, 'connector-route', 'route-curve')
		expect(await routeOf(page, 'k')).toEqual(CURVE)
		expect((await connectorField(page, 'k')).route).toBe('curve')
		const s = await readShape(page, 'k')
		await expect(lineOf(page, 'k')).toHaveAttribute(
			'd',
			`M ${260 - s.x} ${150 - s.y} C ${360 - s.x} ${150 - s.y} ${280 - s.x} ${310 - s.y} ${380 - s.x} ${310 - s.y}`,
		)
	})

	test('Right angle gives the elbow back', async ({ page }) => {
		await seed(page, joined([380, 260], 'curve'))
		expect(await routeOf(page, 'k')).toEqual(CURVE)
		await click(page, { x: 307, y: 175 })
		expect(await selectedIds(page)).toEqual(['k'])
		await choose(page, 'connector-route', 'route-elbow')
		expect(await routeOf(page, 'k')).toEqual(ELBOW)
		expect((await connectorField(page, 'k')).route).toBe('elbow')
	})
})

test.describe('Selecting connectors shows the connector style bar', () => {
	test('The style bar marks the defaults of a new connector', async ({ page }) => {
		await seed(page, free([rect('R', 300, 300)]))
		await click(page, { x: 380, y: 350 })
		const handle = connectionPoint({ x: 300, y: 300, w: 160, h: 100 }, 'right')
		await drawFrom(page, handle, { x: 700, y: 500 })
		const [k] = await connectorIds(page)
		expect(await selectedIds(page)).toEqual([k])
		await expect(styleBar(page)).toBeVisible()
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute('data-color', '#000000')
		await page.getByTestId('connector-stroke').click()
		expect(await pressedEntries(colorPalette(page))).toEqual(['color-000000'])
		await page.getByTestId('connector-dash').click()
		expect(await pressedEntries(dashPalette(page))).toEqual(['dash-solid'])
		await page.getByTestId('connector-start-head').click()
		expect(await pressedEntries(headPalette(page))).toEqual(['head-none'])
		await page.getByTestId('connector-end-head').click()
		expect(await pressedEntries(headPalette(page))).toEqual(['head-arrow'])
		await page.getByTestId('connector-route').click()
		await expect(routePalette(page)).toBeVisible()
		expect(await pressedEntries(routePalette(page))).toEqual(['route-elbow'])
	})
})

test.describe('Every connector style choice is one undo step', () => {
	test('Choosing a line color is one undo step', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		const before = await readHistory(page)
		await choose(page, 'connector-stroke', 'color-6c3faf')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#6c3faf')
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#000000')
		await expect(page.getByTestId('connector-stroke')).toHaveAttribute('data-color', '#000000')
		await redo(page)
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#6c3faf')
	})

	test('Choosing a dash style is one undo step', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-dash', 'dash-dotted')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke-dasharray', '2 8')
		await undo(page)
		await expect(lineOf(page, 'k')).not.toHaveAttribute('stroke-dasharray')
		await redo(page)
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke-dasharray', '2 8')
	})

	test('Choosing a start arrowhead is one undo step', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-start-head', 'head-circle')
		expect((await readHead(page, 'k', 'start'))?.kind).toBe('circle')
		await undo(page)
		await expect(page.locator('[data-shape-id="k"] [data-part="head-start"]')).toHaveCount(0)
		await redo(page)
		expect((await readHead(page, 'k', 'start'))?.kind).toBe('circle')
	})

	test('Choosing an end arrowhead is one undo step', async ({ page }) => {
		await seed(page, free([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-end-head', 'head-diamond')
		expect((await readHead(page, 'k', 'end'))?.kind).toBe('diamond')
		await undo(page)
		await expect(
			page.locator('[data-shape-id="k"] [data-part="head-end"][data-head="arrow"]'),
		).toHaveCount(1)
		await redo(page)
		expect((await readHead(page, 'k', 'end'))?.kind).toBe('diamond')
	})

	test('Choosing a path is one undo step', async ({ page }) => {
		await seed(page, joined([380, 260]))
		await click(page, { x: 320, y: 230 })
		const before = await readHistory(page)
		await choose(page, 'connector-route', 'route-curve')
		expect((await readHistory(page)).undo).toBe(before.undo + 1)
		await undo(page)
		expect((await connectorField(page, 'k')).route).toBe('elbow')
		expect(await routeOf(page, 'k')).toEqual(ELBOW)
		await redo(page)
		expect((await connectorField(page, 'k')).route).toBe('curve')
		expect(await routeOf(page, 'k')).toEqual(CURVE)
	})

	test('Opening and closing a palette of the connector style bar adds no step', async ({
		page,
	}) => {
		await seed(page, free([rect('R', 300, 300)]))
		await click(page, { x: 380, y: 350 })
		const handle = connectionPoint({ x: 300, y: 300, w: 160, h: 100 }, 'right')
		await drawFrom(page, handle, { x: 700, y: 500 })
		expect(await connectorIds(page)).toHaveLength(1)
		await expect(styleBar(page)).toBeVisible()
		for (const button of CONTROLS) {
			await page.getByTestId(button).click()
			await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'true')
			await page.keyboard.press('Escape')
			await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'false')
		}
		await undo(page)
		expect(await connectorIds(page)).toEqual([])
	})
})

test.describe('The connector style bar applies to every connector of the selection', () => {
	test('A line color applies to every selected connector', async ({ page }) => {
		await seed(page, free([line('a', 300), line('b', 400), line('c', 500)]))
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		await click(page, { x: 400, y: 500 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['a', 'b', 'c'])
		await choose(page, 'connector-stroke', 'color-bf3a39')
		for (const id of ['a', 'b', 'c'])
			await expect(lineOf(page, id), id).toHaveAttribute('stroke', '#bf3a39')
		expect(await selectedIds(page)).toEqual(['a', 'b', 'c'])
	})

	test('Mixed heads press no entry', async ({ page }) => {
		await seed(
			page,
			free([
				line('a', 300, {}, { endHead: 'triangle' }),
				line('b', 400, {}, { endHead: 'circle' }),
			]),
		)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		await page.getByTestId('connector-end-head').click()
		await expect(page.getByTestId('head-none')).toBeVisible()
		expect(await pressedEntries(headPalette(page))).toEqual([])
	})

	test('One undo gives every connector its own style back', async ({ page }) => {
		await seed(
			page,
			free([line('a', 300, { stroke: '#bf3a39' }), line('b', 400, { stroke: '#0470a5' })]),
		)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		await choose(page, 'connector-stroke', 'color-227901')
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#227901')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#227901')
		await undo(page)
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#bf3a39')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#0470a5')
		await redo(page)
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#227901')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#227901')
	})

	test('A selected group of connectors takes the style', async ({ page }) => {
		await seed(page, {
			...free([
				{ ...line('a', 300), group: 'g' },
				{ ...line('b', 400), group: 'g' },
			]),
			groups: [{ id: 'g' }],
		} as Document)
		await click(page, { x: 400, y: 300 })
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
		await expect(styleBar(page)).toBeVisible()
		await choose(page, 'connector-route', 'route-curve')
		expect((await connectorField(page, 'a')).route).toBe('curve')
		expect((await connectorField(page, 'b')).route).toBe('curve')
		expect((await selectedIds(page)).sort()).toEqual(['a', 'b'])
	})

	test('Choosing the head every connector holds adds no step', async ({ page }) => {
		await seed(
			page,
			free([
				line('a', 300, {}, { endHead: 'diamond' }),
				line('b', 400, {}, { endHead: 'diamond' }),
			]),
		)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		// The step before the choice: a line color.
		await choose(page, 'connector-stroke', 'color-bf3a39')
		const before = await readHistory(page)
		await choose(page, 'connector-end-head', 'head-diamond')
		expect((await readHistory(page)).undo).toBe(before.undo)
		await undo(page)
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#000000')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#000000')
		expect((await connectorField(page, 'a')).endHead).toBe('diamond')
	})
})

test.describe('The style of a connector is copied, saved and opened with it', () => {
	/** The shapes that are not in `before`, in paint order. */
	async function added(page: Page, before: string[]): Promise<Shape[]> {
		const known = new Set(before)
		return (await readShapes(page)).filter((s) => !known.has(s.id))
	}

	test('Copy and paste keep the style of a connector', async ({ page }) => {
		await watchClipboard(page)
		await seed(
			page,
			free([
				{
					...connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }, 'curve', {
						startHead: 'triangle',
						endHead: 'circle',
					}),
					stroke: '#bf3a39',
					dash: 'dotted',
				},
			]),
		)
		const s = await readShape(page, 'k')
		// A point of the curve: the middle of the straight curve between two free ends.
		await click(page, { x: 400, y: 350 })
		expect(await selectedIds(page)).toEqual(['k'])
		expect(s.connector?.route).toBe('curve')
		const before = (await readShapes(page)).map((x) => x.id)
		await copyShortcut(page)
		await pasteShortcut(page)
		const [copy] = await added(page, before)
		if (!copy) throw new Error('nothing was pasted')
		expect(copy.kind).toBe('connector')
		expect(copy.stroke).toBe('#bf3a39')
		expect(copy.dash).toBe('dotted')
		expect(copy.connector?.route).toBe('curve')
		expect(copy.connector?.startHead).toBe('triangle')
		expect(copy.connector?.endHead).toBe('circle')
		expect((await readHead(page, copy.id, 'start'))?.kind).toBe('triangle')
		expect((await readHead(page, copy.id, 'end'))?.kind).toBe('circle')
	})

	test('Duplicate keeps the style of a connector', async ({ page }) => {
		await seed(
			page,
			free([
				connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }, 'straight', { endHead: 'diamond' }),
			]),
		)
		await click(page, { x: 400, y: 350 })
		expect(await selectedIds(page)).toEqual(['k'])
		const before = (await readShapes(page)).map((x) => x.id)
		await duplicateShortcut(page)
		const [copy] = await added(page, before)
		if (!copy) throw new Error('nothing was duplicated')
		expect(copy.connector?.route).toBe('straight')
		expect(copy.connector?.endHead).toBe('diamond')
		expect(copy.connector?.startHead).toBeUndefined()
		expect((await readHead(page, copy.id, 'end'))?.kind).toBe('diamond')
		expect(await readHead(page, copy.id, 'start')).toBeNull()
	})

	test('The style of a connector survives a save and an open', async ({ page }) => {
		await seed(page, joined([380, 260]))
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await choose(page, 'connector-stroke', 'color-0470a5')
		await choose(page, 'connector-dash', 'dash-dashed')
		await choose(page, 'connector-start-head', 'head-arrow')
		await choose(page, 'connector-end-head', 'head-none')
		await choose(page, 'connector-route', 'route-curve')
		const saved = await saveFile(page)
		const written = readTtufx(saved.bytes).document.shapes.find((s) => s.id === 'k') as Shape
		expect(written.stroke).toBe('#0470a5')
		expect(written.dash).toBe('dashed')
		expect(written.connector?.route).toBe('curve')
		expect(written.connector?.startHead).toBe('arrow')
		expect(written.connector?.endHead).toBe('none')
		const opened = await openFile(page, saved.bytes, saved.name)
		const path = lineOf(opened, 'k')
		await expect(path).toHaveAttribute('stroke', '#0470a5')
		await expect(path).toHaveAttribute('stroke-dasharray', '20 12')
		expect((await path.getAttribute('d')) ?? '').toContain(' C ')
		expect((await readHead(opened, 'k', 'start'))?.kind).toBe('arrow')
		expect(await readHead(opened, 'k', 'end')).toBeNull()
	})
})

test.describe('The line color of a connector can be a document color', () => {
	const SKY = [{ slot: 2, hex: '#336699' }]
	const withColors = (shapes: Shape[]): Document => ({ ...free(shapes), documentColors: SKY })

	test('Choosing a document color colors the line and its heads', async ({ page }) => {
		await seed(page, withColors([line('k', 300)]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-stroke', 'doc-color-2')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#336699')
		expect(await readHead(page, 'k', 'end')).toMatchObject({ kind: 'arrow', stroke: '#336699' })
		expect(await readShape(page, 'k')).toMatchObject({
			stroke: '#336699',
			colorRefs: { stroke: 2 },
		})
		await expect(colorPalette(page)).toHaveCount(0)
		await page.getByTestId('connector-stroke').click()
		expect(await pressedEntries(colorPalette(page))).toEqual(['doc-color-2'])
	})

	test('Choosing a document color for a line is one undo step', async ({ page }) => {
		await seed(
			page,
			withColors([line('a', 300, { stroke: '#bf3a39' }), line('b', 400, { stroke: '#0470a5' })]),
		)
		await click(page, { x: 400, y: 300 })
		await click(page, { x: 400, y: 400 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['a', 'b'])
		await choose(page, 'connector-stroke', 'doc-color-2')
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#336699')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#336699')
		await undo(page)
		await expect(lineOf(page, 'a')).toHaveAttribute('stroke', '#bf3a39')
		await expect(lineOf(page, 'b')).toHaveAttribute('stroke', '#0470a5')
		for (const id of ['a', 'b']) expect(await readShape(page, id)).not.toHaveProperty('colorRefs')
		await redo(page)
		for (const id of ['a', 'b']) {
			await expect(lineOf(page, id)).toHaveAttribute('stroke', '#336699')
			expect(await readShape(page, id)).toMatchObject({ colorRefs: { stroke: 2 } })
		}
	})

	test('A palette line color drops the reference', async ({ page }) => {
		await seed(page, withColors([line('k', 300, { stroke: '#336699', colorRefs: { stroke: 2 } })]))
		await click(page, { x: 400, y: 300 })
		await choose(page, 'connector-stroke', 'color-227901')
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#227901')
		await setDocumentColors(page, [{ slot: 2, hex: '#aa3300' }])
		await expect(lineOf(page, 'k')).toHaveAttribute('stroke', '#227901')
		expect(await readShape(page, 'k')).not.toHaveProperty('colorRefs')
	})
})

// ------------------------------------------------------------- change `edit-bezier-connectors`

/** A point of the first segment of the edited curve of `SPEC_PATH`, away from its handles. */
const ON_FIRST = { x: 289.77, y: 156.88 }

/** The window of an opened file holding A, B and the edited curve `k` of `SPEC_PATH`, selected. */
async function selectedEditedCurve(
	page: Page,
	label?: { at: number },
	language?: 'fr',
): Promise<Page> {
	const k = curveAB('k', SPEC_PATH)
	if (label) {
		k.connector.labelAt = label.at
		k.text = '::center:: Yes'
	}
	const doc = free([rect('A', 100, 100), rect('B', 380, 260), k])
	const opened = await openFile(
		page,
		buildTtufx({ document: { ...doc, ...(language && { language }) } }),
	)
	await click(opened, ON_FIRST)
	expect(await selectedIds(opened)).toEqual(['k'])
	expect(await routeOf(opened, 'k')).toHaveLength(7)
	return opened
}

/** The route of the edited curve of `SPEC_PATH`. */
const EDITED: P[] = [
	[260, 150],
	[310, 150],
	[315, 190],
	[320, 230],
	[325, 270],
	[330, 310],
	[380, 310],
]

test.describe('Reset path gives the automatic curve back', () => {
	test('Reset path gives the automatic curve back', async ({ page }) => {
		const opened = await selectedEditedCurve(page)
		expect(await controls(opened)).toEqual([...CONTROLS, 'connector-reset-path', 'lock-button'])
		await opened.getByTestId('connector-reset-path').click()
		expect(await routeOf(opened, 'k')).toEqual(CURVE)
		await expect(opened.locator('[data-part="path-knot"]')).toHaveCount(0)
		expect(await connectorField(opened, 'k')).not.toHaveProperty('path')
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.getByTestId('connector-reset-path')).toHaveCount(0)
	})

	test('Reset path is not shown for an automatic curve', async ({ page }) => {
		await seed(page, joined([380, 260], 'curve'))
		await click(page, { x: 320, y: 230 })
		expect(await selectedIds(page)).toEqual(['k'])
		await expect(styleBar(page)).toBeVisible()
		await expect(page.getByTestId('connector-reset-path')).toHaveCount(0)
	})

	test.describe('in French', () => {
		test('Reset path is named in French', async ({ page }) => {
			// The language is the document's (a French locale starts in English).
			const opened = await selectedEditedCurve(page, undefined, 'fr')
			const button = opened.getByTestId('connector-reset-path')
			await expect(button).toHaveAttribute('aria-label', 'Réinitialiser le tracé')
			expect((await button.innerText()).trim()).toBe('')
			await button.hover()
			await expect(opened.getByRole('tooltip')).toHaveText('Réinitialiser le tracé')
		})
	})
})

test.describe('Choosing a path drops the manual path', () => {
	test('Choosing straight drops the manual path', async ({ page }) => {
		const opened = await selectedEditedCurve(page)
		await choose(opened, 'connector-route', 'route-straight')
		expect(await routeOf(opened, 'k')).toEqual([
			[260, 150],
			[380, 310],
		])
		const c = await connectorField(opened, 'k')
		expect(c.route).toBe('straight')
		expect(c).not.toHaveProperty('path')
	})

	test('Back to curve gives the automatic curve', async ({ page }) => {
		const opened = await selectedEditedCurve(page)
		await choose(opened, 'connector-route', 'route-straight')
		await choose(opened, 'connector-route', 'route-curve')
		expect(await routeOf(opened, 'k')).toEqual(CURVE)
		expect(await connectorField(opened, 'k')).not.toHaveProperty('path')
	})

	test('The label keeps its fraction when the path is dropped', async ({ page }) => {
		const opened = await selectedEditedCurve(page, { at: 0.25 })
		await choose(opened, 'connector-route', 'route-straight')
		expect((await connectorField(opened, 'k')).labelAt).toBe(0.25)
		const label = opened.locator('[data-shape-id="k"] [data-part="label"]')
		await expect(label).toHaveCount(1)
		const box = await label.boundingBox()
		if (!box) throw new Error('no label drawn')
		const camera = await readCamera(opened)
		const board = await opened.getByTestId('board').boundingBox()
		if (!board) throw new Error('no board')
		const cx = (box.x + box.width / 2 - board.x) / camera.zoom + camera.x
		const cy = (box.y + box.height / 2 - board.y) / camera.zoom + camera.y
		expect(Math.abs(cx - 290)).toBeLessThanOrEqual(0.5)
		expect(Math.abs(cy - 190)).toBeLessThanOrEqual(0.5)
	})

	test('Choosing curve for an edited curve changes nothing', async ({ page }) => {
		const opened = await selectedEditedCurve(page)
		const before = await readHistory(opened)
		const path = (await connectorField(opened, 'k')).path
		await choose(opened, 'connector-route', 'route-curve')
		expect(await routeOf(opened, 'k')).toEqual(EDITED)
		expect((await connectorField(opened, 'k')).path).toEqual(path)
		expect(await readHistory(opened)).toEqual(before)
	})
})

// ------------------------------------------------------------- change `edit-orthogonal-connectors`

/**
 * The window of an opened file holding A at (100, 100), B at (400, 300) and the right-angle
 * connector `k` between them, holding the manual route (260, 150), (370, 150), (370, 350),
 * (400, 350) unless `automatic`, drawn red and dashed with the label "Yes" at 0.25 when `styled`;
 * `k` selected by a click on its middle segment, away from its handle.
 */
async function selectedElbow(
	page: Page,
	{ automatic = false, styled = false }: { automatic?: boolean; styled?: boolean } = {},
): Promise<Page> {
	const k = elbowAB(
		'k',
		automatic
			? undefined
			: [
					[370, 150],
					[370, 350],
				],
	)
	if (styled) {
		k.connector.labelAt = 0.25
		k.text = '::center:: Yes'
		k.stroke = '#bf3a39'
		k.dash = 'dashed'
	}
	const opened = await openFile(
		page,
		buildTtufx({ document: free([rect('A', 100, 100), rect('B', 400, 300), k]) }),
	)
	await click(opened, automatic ? { x: 330, y: 320 } : { x: 370, y: 320 })
	expect(await selectedIds(opened)).toEqual(['k'])
	return opened
}

/** The manual right-angle route of `selectedElbow`. */
const EDITED_ELBOW: P[] = [
	[260, 150],
	[370, 150],
	[370, 350],
	[400, 350],
]

/** The automatic right-angle route from A to B at (400, 300). */
const AUTOMATIC_ELBOW: P[] = [
	[260, 150],
	[330, 150],
	[330, 350],
	[400, 350],
]

test.describe('Reset path gives the automatic curve back', () => {
	test('Reset path gives the automatic right-angle route back', async ({ page }) => {
		const opened = await selectedElbow(page, { styled: true })
		expect(await routeOf(opened, 'k')).toEqual(EDITED_ELBOW)
		await opened.getByTestId('connector-reset-path').click()
		expect(await routeOf(opened, 'k')).toEqual(AUTOMATIC_ELBOW)
		const c = await connectorField(opened, 'k')
		expect(c).not.toHaveProperty('waypoints')
		expect(c.route).toBe('elbow')
		expect(c.labelAt).toBe(0.25)
		const k = await readShape(opened, 'k')
		expect(k.stroke).toBe('#bf3a39')
		expect(k.dash).toBe('dashed')
		await expect(lineOf(opened, 'k')).toHaveAttribute('stroke', '#bf3a39')
		expect(await selectedIds(opened)).toEqual(['k'])
		await expect(opened.getByTestId('connector-reset-path')).toHaveCount(0)
	})

	test('Reset path is not shown for an automatic right-angle route', async ({ page }) => {
		const opened = await selectedElbow(page, { automatic: true })
		await expect(styleBar(opened)).toBeVisible()
		await expect(opened.getByTestId('connector-reset-path')).toHaveCount(0)
	})
})

test.describe('Choosing a path drops the manual path', () => {
	test('Choosing straight drops the manual right-angle route', async ({ page }) => {
		const opened = await selectedElbow(page)
		await choose(opened, 'connector-route', 'route-straight')
		expect(await routeOf(opened, 'k')).toEqual([
			[260, 150],
			[400, 350],
		])
		const c = await connectorField(opened, 'k')
		expect(c.route).toBe('straight')
		expect(c).not.toHaveProperty('waypoints')
	})

	test('Back to right angle gives the automatic right-angle route', async ({ page }) => {
		const opened = await selectedElbow(page)
		await choose(opened, 'connector-route', 'route-straight')
		await choose(opened, 'connector-route', 'route-elbow')
		expect(await routeOf(opened, 'k')).toEqual(AUTOMATIC_ELBOW)
		expect(await connectorField(opened, 'k')).not.toHaveProperty('waypoints')
	})

	test('Choosing right angle for an edited right-angle route changes nothing', async ({ page }) => {
		const opened = await selectedElbow(page)
		const before = await readHistory(opened)
		const waypoints = (await connectorField(opened, 'k')).waypoints
		expect(waypoints).toBeDefined()
		await choose(opened, 'connector-route', 'route-elbow')
		expect(await routeOf(opened, 'k')).toEqual(EDITED_ELBOW)
		expect((await connectorField(opened, 'k')).waypoints).toEqual(waypoints)
		expect(await readHistory(opened)).toEqual(before)
	})
})
