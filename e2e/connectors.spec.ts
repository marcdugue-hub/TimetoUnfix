import { expect, type Page, test } from '@playwright/test'
import {
	buildTtufx,
	click,
	connector,
	openEditor,
	openFile,
	readShape,
	rect,
	seed,
	selectedIds,
} from './helpers'

/** The line of the connector `id` as the board draws it. */
const line = (page: Page, id: string) => page.locator(`[data-shape-id="${id}"] [data-part="line"]`)

/** The point where the connector `id` starts, as the core holds it. */
async function startOf(page: Page, id: string): Promise<{ x: number; y: number }> {
	const s = (await readShape(page, id)) as { connector?: { from: { x: number; y: number } } }
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return { x: s.connector.from.x, y: s.connector.from.y }
}

/** Four connectors from the four anchors of `shape` to free points far away. */
function fromEachAnchor(shape: string) {
	return (['top', 'right', 'bottom', 'left'] as const).map((anchor, i) =>
		connector(`k${i}`, { shape, anchor }, { x: 900 + 40 * i, y: 600 }),
	)
}

async function expectStarts(page: Page, expected: [number, number][]): Promise<void> {
	for (const [i, [x, y]] of expected.entries()) {
		const p = await startOf(page, `k${i}`)
		expect(p.x, `k${i}`).toBeCloseTo(x, 2)
		expect(p.y, `k${i}`).toBeCloseTo(y, 2)
	}
}

/**
 * Spec `connectors` (change `connectors-model`): the connector kind, its ends and anchors, its two
 * routes, its look, how it follows its elements and how it moves. There is no gesture to draw one
 * yet: the tests seed a document (`connector()` of `helpers/fixtures.ts`) or open a file.
 */

test.describe('The connector is a free element of the table', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('The table holds the connector', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const d = kinds.find((x) => x.key === 'connector')
		expect(d).toBeDefined()
		expect(d?.inPalette).toBe(false)
		expect(d?.layer).toBe(100)
		expect(d?.role).toMatchObject({ contained: false, contains: false, hit: 'line' })
		expect(d?.style.shadow).toBe(false)
		expect(d?.rotatable).toBe(false)
		expect(d?.resize).toBeUndefined()
		expect(d?.text).toBeUndefined()
		expect(d?.legendHeading).toBeUndefined()
	})

	test('The connectable kinds are marked in the table', async ({ page }) => {
		const kinds = await page.evaluate(() => window.__e2e?.definitions() ?? [])
		const connectable = (key: string) => kinds.find((d) => d.key === key)?.connectable
		for (const d of kinds.filter((x) =>
			['base', 'turf', 'crew', 'forum', 'shape'].includes(x.family),
		)) {
			expect(d.connectable, d.key).toBe(true)
		}
		for (const key of ['image', 'postIt', 'text', 'card']) expect(connectable(key), key).toBe(true)
		for (const d of kinds.filter((x) => ['person', 'annotation', 'teaming'].includes(x.family))) {
			expect(d.connectable, d.key).toBe(false)
		}
		for (const key of ['legend', 'connector']) expect(connectable(key), key).toBe(false)
	})

	test('The palette offers no connector', async ({ page }) => {
		await expect(page.getByTestId('palette')).toBeVisible()
		await expect(page.getByTestId('palette-connector')).toHaveCount(0)
		const tiles = await page
			.getByTestId('palette')
			.locator('button[data-testid^="palette-"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? ''))
		expect(tiles.some((t) => t.includes('connector'))).toBe(false)
	})
})

test.describe('A connector is drawn black, 2 wide and solid by default', () => {
	test('A new connector is black, 2 wide and solid', async ({ page }) => {
		await openEditor(page)
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		const path = line(page, 'k')
		await expect(path).toHaveCount(1)
		await expect(path).toHaveAttribute('stroke', '#000000')
		await expect(path).toHaveAttribute('stroke-width', '2')
		await expect(path).toHaveAttribute('fill', 'none')
		expect(await path.getAttribute('stroke-dasharray')).toBeNull()
		expect(await path.getAttribute('marker-start')).toBeNull()
		expect(await path.getAttribute('marker-end')).toBeNull()
		// The line passes through the points of the route, from the box of the route.
		await expect(path).toHaveAttribute('d', 'M 0 0 L 200 0 L 200 100')
	})

	test('A style read from a file is drawn on a connector', async ({ page }) => {
		await openEditor(page)
		const k = {
			...connector('k', { x: 300, y: 300 }, { x: 500, y: 400 }),
			stroke: '#bf3a39',
			strokeWidth: 4,
			dash: 'dashed' as const,
		}
		const opened = await openFile(page, buildTtufx({ document: { shapes: [k] } }))
		const path = line(opened, 'k')
		await expect(path).toHaveAttribute('stroke', '#bf3a39')
		await expect(path).toHaveAttribute('stroke-width', '4')
		await expect(path).toHaveAttribute('stroke-dasharray', '40 24')
	})
})

test.describe('Each end of a connector is free or attached at an anchor', () => {
	test.beforeEach(async ({ page }) => {
		await openEditor(page)
	})

	test('A connector may have two free ends', async ({ page }) => {
		await seed(page, { shapes: [connector('k', { x: 300, y: 300 }, { x: 500, y: 400 })] })
		// Drawn between its two points: the line starts at the corner of its box, which is the box
		// of the route from (300, 300) to (500, 400).
		await expect(line(page, 'k')).toHaveAttribute('d', 'M 0 0 L 200 0 L 200 100')
		const k = await readShape(page, 'k')
		expect([k.x, k.y, k.w, k.h]).toEqual([300, 300, 200, 100])
		await click(page, { x: 500, y: 350 })
		expect(await selectedIds(page)).toEqual(['k'])
	})

	test('The anchors are the middles of the sides of the box', async ({ page }) => {
		await seed(page, { shapes: [rect('R', 100, 100), ...fromEachAnchor('R')] })
		await expectStarts(page, [
			[180, 100],
			[260, 150],
			[180, 200],
			[100, 150],
		])
	})

	test('The anchors turn with the shape', async ({ page }) => {
		// The rectangle of 160 by 100 at (100, 100) turned by 90 about its centre (180, 150): the
		// document holds the turned origin (230, 70), about which the box turns.
		await seed(page, {
			shapes: [{ ...rect('R', 230, 70), angle: 90 }, ...fromEachAnchor('R').slice(0, 2)],
		})
		await expectStarts(page, [
			[230, 150],
			[180, 230],
		])
	})

	test('The anchors of a diamond are its vertices', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'D', kind: 'shapeDiamond', x: 100, y: 100, w: 140, h: 100 },
				...fromEachAnchor('D'),
			],
		})
		await expectStarts(page, [
			[170, 100],
			[240, 150],
			[170, 200],
			[100, 150],
		])
	})

	test('The anchors of a triangle are on its outline', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'T', kind: 'shapeTriangle', x: 100, y: 100, w: 120, h: 104 },
				...fromEachAnchor('T'),
			],
		})
		// Top, right, bottom, left: the apex, the middle of the right side, the middle of the base,
		// the middle of the left side.
		await expectStarts(page, [
			[160, 100],
			[190, 152],
			[160, 204],
			[130, 152],
		])
	})
})
