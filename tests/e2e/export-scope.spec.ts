import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	click,
	exportScoped,
	frame,
	NO_SHADOWS,
	openEditor,
	pagedWithBackgrounds,
	pixelsOf,
	pngSize,
	postIt,
	readCamera,
	readDocument,
	readHistory,
	seed,
	selectedIds,
	setCamera,
	setProperties,
	svgFacts,
	svgQuery,
	svgText,
} from './helpers'

/**
 * The scopes of the Export dialog (spec `export`, change `frames`): the selection and a frame as
 * well as the whole drawing.
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** A click with Shift held, released after. */
async function shiftClick(page: import('@playwright/test').Page, at: { x: number; y: number }) {
	await page.keyboard.down('Shift')
	await click(page, at)
	await page.keyboard.up('Shift')
}

/** The ids of the shape groups a file draws, in order. */
async function drawnIds(page: import('@playwright/test').Page, text: string): Promise<string[]> {
	return (await svgQuery(page, text, 'svg [data-shape-id]')).map(
		(g) => g.attrs['data-shape-id'] ?? '',
	)
}

test.describe('The Selection scope exports the selected elements', () => {
	test('The selection is exported alone', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 200, 300, 44), postIt('P', 600, 600)],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: 0, zoom: 1 })
		await click(page, { x: 250, y: 222 })
		const text = svgText(await exportScoped(page, 'selection', { format: 'svg' }))
		expect(await drawnIds(page, text)).toEqual(['C'])
		expect((await svgFacts(page, text)).viewBox).toBe('68 168 364 108')
	})

	test('A selected Base brings its members', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 100, 100, 600, 400),
				bar('C', 'B', 200, 200, 300, 44),
				{ id: 'A', kind: 'avatar', parent: 'C', x: 300, y: 205, w: 32, h: 32 },
				postIt('P', 900, 100),
			],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: 0, zoom: 1 })
		await click(page, { x: 100, y: 300 })
		expect(await selectedIds(page)).toEqual(['B'])
		const text = svgText(await exportScoped(page, 'selection', { format: 'svg' }))
		expect(await drawnIds(page, text)).toEqual(['B', 'C', 'A'])
	})

	test('A selected group is exported whole', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...postIt('P', 100, 100), group: 'g' },
				{ ...postIt('Q', 400, 100), group: 'g' },
			],
			groups: [{ id: 'g' }],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: 0, zoom: 1 })
		await click(page, { x: 200, y: 200 })
		const text = svgText(await exportScoped(page, 'selection', { format: 'svg' }))
		expect((await drawnIds(page, text)).sort()).toEqual(['P', 'Q'])
	})

	test('A shape inside the box that is not selected is not drawn', async ({ page }) => {
		await seed(page, {
			shapes: [
				bar('C', undefined, 100, 100, 300, 44),
				postIt('P', 200, 250, 100, 100),
				bar('D', undefined, 100, 450, 300, 44),
			],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: 0, zoom: 1 })
		await click(page, { x: 250, y: 122 })
		await shiftClick(page, { x: 250, y: 472 })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'D'])
		const text = svgText(await exportScoped(page, 'selection', { format: 'svg' }))
		expect((await drawnIds(page, text)).sort()).toEqual(['C', 'D'])
	})

	test('A selected frame is not drawn in a selection export', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 300, 300, 200, 200)],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 200 })
		await shiftClick(page, { x: 400, y: 400 })
		expect((await selectedIds(page)).sort()).toEqual(['F', 'P'])
		const text = svgText(await exportScoped(page, 'selection', { format: 'svg' }))
		expect(await drawnIds(page, text)).toEqual(['P'])
		expect(text).not.toContain('Intro')
		expect((await svgFacts(page, text)).viewBox).toBe('268 268 264 264')
	})

	test('The selection export is named after the document', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await setProperties(page, { title: 'Plan' })
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 400, y: 400 })
		const file = await exportScoped(page, 'selection', { format: 'png' })
		expect(file.name).toBe('Plan.png')
	})

	test('The selection is kept after the export', async ({ page }) => {
		await seed(page, {
			shapes: [bar('C', undefined, 100, 100, 300, 44), bar('D', undefined, 100, 450, 300, 44)],
		})
		await setCamera(page, { x: -200, y: 0, zoom: 1 })
		await click(page, { x: 250, y: 122 })
		await shiftClick(page, { x: 250, y: 472 })
		const before = {
			doc: await readDocument(page),
			camera: await readCamera(page),
			history: await readHistory(page),
		}
		await exportScoped(page, 'selection', { format: 'svg' })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'D'])
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
	})
})

test.describe('The Frame scope exports the rectangle of a frame, clipped at its edge', () => {
	test('The view box is the rectangle of the frame', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 100, 200, 300, 44),
			],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportScoped(page, 'frame', { format: 'svg' }))
		const facts = await svgFacts(page, text)
		expect(facts.viewBox).toBe('0 0 1280 720')
		expect(facts.width).toBe('1280')
		expect(facts.height).toBe('720')
	})

	test('A shape across the edge is cut at the edge', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 1100, 300, 452, 44),
			],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportScoped(page, 'frame', { format: 'svg' }))
		expect(text).toContain(
			'<clipPath id="ttufx-frame-clip"><rect x="0" y="0" width="1280" height="720"/></clipPath>',
		)
		expect(
			await svgQuery(page, text, 'g[clip-path="url(#ttufx-frame-clip)"] [data-shape-id="C"]'),
		).toHaveLength(1)
	})

	test('The PNG of a frame is cut at its edge', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				{ id: 'G', kind: 'crewGovernance', x: 1100, y: 300, w: 452, h: 44 },
			],
			settings: NO_SHADOWS,
		})
		const file = await exportScoped(page, 'frame', { format: 'png', scale: 1, background: true })
		expect(pngSize(file.bytes)).toEqual({ w: 1280, h: 720 })
		const [right] = await pixelsOf(page, file.bytes, [{ x: 1279, y: 322 }])
		expect(right).toEqual({ r: 0x5a, g: 0xbd, b: 0xfa, a: 255 })
	})

	test('A shape outside the frame is not in the file', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				postIt('P', 300, 300),
				postIt('Q', 3000, 3000, 200, 200, 'Away'),
			],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportScoped(page, 'frame', { format: 'svg' }))
		expect(await drawnIds(page, text)).toEqual(['P'])
		expect(text).not.toContain('Away')
	})

	test('The frames are not drawn in the file of a frame', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				frame({ id: 'G', x: 100, y: 100, w: 320, h: 180, name: 'Detail' }),
				postIt('P', 600, 300),
			],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportScoped(page, 'frame', { format: 'svg' }, 'F'))
		expect(await drawnIds(page, text)).toEqual(['P'])
		expect(text).not.toContain('Intro')
		expect(text).not.toContain('Detail')
		expect(text).not.toContain('stroke-dasharray="6 4"')
	})

	test('A shape inside the frame is exported whatever the selection', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('C', undefined, 100, 100, 300, 44),
				postIt('P', 600, 300),
			],
			settings: NO_SHADOWS,
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 700, y: 400 })
		expect(await selectedIds(page)).toEqual(['P'])
		const text = svgText(await exportScoped(page, 'frame', { format: 'svg' }))
		expect(await drawnIds(page, text)).toEqual(['C', 'P'])
	})

	test('The PNG of a frame has the size of the frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 600, 300)],
		})
		const file = await exportScoped(page, 'frame', { format: 'png', scale: 2 })
		expect(pngSize(file.bytes)).toEqual({ w: 2560, h: 1440 })
	})

	test('The background fills the frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 540, 260)],
		})
		const file = await exportScoped(page, 'frame', { format: 'png', scale: 1, background: true })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner).toEqual({ r: 0xf2, g: 0xf2, b: 0xf2, a: 255 })
	})

	test('Exporting a frame changes nothing', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 600, 300)],
		})
		await setCamera(page, { x: -200, y: -50, zoom: 1 })
		await click(page, { x: 2, y: 200 })
		const before = {
			doc: await readDocument(page),
			camera: await readCamera(page),
			history: await readHistory(page),
			title: await page.title(),
		}
		await exportScoped(page, 'frame', { format: 'svg' })
		expect(await selectedIds(page)).toEqual(['F'])
		expect(await readDocument(page)).toEqual(before.doc)
		expect(await readCamera(page)).toEqual(before.camera)
		expect(await readHistory(page)).toEqual(before.history)
		expect(await page.title()).toBe(before.title)
	})
})

test.describe('The file of a frame is named after the document and the frame', () => {
	test('The file of a frame is named after the document and the frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 600, 300)],
		})
		await setProperties(page, { title: 'Plan' })
		expect((await exportScoped(page, 'frame', { format: 'svg' })).name).toBe('Plan-Intro.svg')
		expect((await exportScoped(page, 'frame', { format: 'png' })).name).toBe('Plan-Intro.png')
	})

	test('The name of the frame is cleaned', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Q1/Q2: plan?' }), postIt('P', 600, 300)],
		})
		await setProperties(page, { title: 'Plan' })
		expect((await exportScoped(page, 'frame', { format: 'png' })).name).toBe(
			'Plan-Q1-Q2- plan-.png',
		)
	})

	test('An untitled new document names the file of a frame', async ({ page }) => {
		await seed(page, {
			shapes: [frame({ id: 'F', x: 0, y: 0, name: 'Frame 1' }), postIt('P', 600, 300)],
		})
		expect((await exportScoped(page, 'frame', { format: 'svg' })).name).toBe(
			'TimeToUnfix-Frame 1.svg',
		)
	})
})

test.describe('The Background of a file is the background color of its page', () => {
	test('A frame export takes the color of its page', async ({ page }) => {
		await seed(
			page,
			pagedWithBackgrounds(
				[frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), postIt('P', 540, 260, 200, 200)],
				[],
				['#ece5fe'],
				{ settings: NO_SHADOWS },
			),
		)
		const file = await exportScoped(page, 'frame', {
			format: 'png',
			scale: 1,
			background: true,
			grid: false,
		})
		expect(pngSize(file.bytes)).toEqual({ w: 1280, h: 720 })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner).toEqual({ r: 0xec, g: 0xe5, b: 0xfe, a: 255 })
	})
})
