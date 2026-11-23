import { expect, test } from '@playwright/test'
import {
	avatar,
	badge,
	bar,
	base,
	buildTtufx,
	chooseLanguage,
	click,
	confirmExport,
	createShape,
	decodePng,
	exportAs,
	exportConfirm,
	exportDialog,
	exportMessage,
	exportShortcut,
	exportSize,
	fixture,
	formatOption,
	frame,
	freeText,
	importImages,
	jpeg300x200,
	legendButton,
	manifestOf,
	NO_SHADOWS,
	openEditor,
	openExport,
	openFile,
	PNG_SIGNATURE,
	pixelsOf,
	png200x100,
	pngSize,
	postIt,
	readDocument,
	readHistory,
	readShapes,
	redo,
	scaleOption,
	seed,
	setCamera,
	setExportChoices,
	setProperties,
	sha256,
	star,
	svgFacts,
	svgFile,
	svgQuery,
	svgText,
	team,
	toScreen,
	turnedBounds,
	undo,
	wheel,
} from './helpers'

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

/** The view box of the file, as four numbers. */
async function viewBoxOf(
	page: import('@playwright/test').Page,
	file: { name: string; bytes: Uint8Array },
) {
	const facts = await svgFacts(page, svgText(file))
	return (facts.viewBox ?? '').split(' ').map(Number)
}

test.describe('The file holds the whole drawing and nothing else', () => {
	test('The view box is the bounding box plus 32 units', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const file = await exportAs(page, { format: 'svg' })
		const facts = await svgFacts(page, svgText(file))
		expect(facts.viewBox).toBe('68 168 364 108')
		expect(facts.width).toBe('364')
		expect(facts.height).toBe('108')
		expect(file.name).toBe('TimeToUnfix.svg')
	})

	test('Frames are not drawn and do not widen the box', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
				bar('A', undefined, 100, 200, 300, 44),
			],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const facts = await svgFacts(page, text)
		expect(facts.viewBox).toBe('68 168 364 108')
		expect(text).not.toContain('Intro')
		expect(text).not.toContain('stroke-dasharray="6 4"')
		expect(await svgQuery(page, text, '[data-part="frame"]')).toHaveLength(0)
		expect(await svgQuery(page, text, '[data-shape-id="F"]')).toHaveLength(0)
	})

	test('The shadows widen the box', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const plain = await viewBoxOf(page, await exportAs(page, { format: 'svg' }))
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const shadowed = await viewBoxOf(page, await exportAs(page, { format: 'svg' }))
		const [x, y, w, h] = plain as [number, number, number, number]
		const [sx, sy, sw, sh] = shadowed as [number, number, number, number]
		// Larger on each side, by the extent of the shadow, and the bar keeps its 32 units.
		expect(sx).toBeLessThan(x)
		expect(sy).toBeLessThan(y)
		expect(sx + sw).toBeGreaterThan(x + w)
		expect(sy + sh).toBeGreaterThan(y + h)
		expect(100 - sx).toBeGreaterThanOrEqual(32)
		expect(sx + sw - 400).toBeGreaterThanOrEqual(32)
		expect(200 - sy).toBeGreaterThanOrEqual(32)
		expect(sy + sh - 244).toBeGreaterThanOrEqual(32)
	})

	test('The name of an avatar counts in the box', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 300, 300, { text: 'Alice Martin' })],
			settings: NO_SHADOWS,
		})
		// The lowest point of the drawn name on the board, in document coordinates.
		const lowest = await page.evaluate(() => {
			const group = document.querySelector('[data-shape-id="V"]') as SVGGElement
			const label = group.querySelector('foreignObject[data-part="label"]') as SVGGraphicsElement
			const bottom = label.getBBox()
			return 300 + bottom.y + bottom.height
		})
		const [, y, , h] = await viewBoxOf(page, await exportAs(page, { format: 'svg' }))
		expect((y as number) + (h as number)).toBeCloseTo(lowest + 32, 0)
	})

	test('The camera does not change the file', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
		const first = svgText(await exportAs(page, { format: 'svg' }))
		await setCamera(page, { x: 50, y: 30, zoom: 1 })
		await wheel(page, { x: 250, y: 220 }, { y: -300 }, { ctrl: true })
		const second = svgText(await exportAs(page, { format: 'svg' }))
		expect(second).toBe(first)
	})

	test('Nothing of the interface is drawn', async ({ page }) => {
		await seed(page, {
			shapes: [bar('A', undefined, 100, 400, 300, 44), postIt('P', 100, 100, 200, 200)],
		})
		const point = await toScreen(page, { x: 250, y: 420 })
		await click(page, point)
		const edit = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(edit.x, edit.y)
		await page.keyboard.type('Alpha')
		await page.keyboard.press('Escape')
		const file = await exportAs(page, { format: 'svg' })
		const text = svgText(file)
		const groups = await svgQuery(page, text, 'svg > g')
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(['A', 'P'])
		expect(await svgQuery(page, text, '[data-testid]')).toEqual([])
		expect(await svgQuery(page, text, '[data-outline-for], [data-text-box], .ProseMirror')).toEqual(
			[],
		)
		expect(text).not.toContain('#2f80ed')
		expect(text).not.toContain('#ff2d95')
	})

	test('Shapes are drawn in the paint order of the board', async ({ page }) => {
		await seed(page, {
			shapes: [
				base('B', 50, 50),
				bar('C', 'B', 100, 120, 300, 44),
				postIt('P', 150, 130, 120, 120),
			],
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const groups = await svgQuery(page, text, 'svg > g')
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(
			(await readShapes(page)).map((s) => s.id),
		)
		expect(groups.map((g) => g.attrs['data-kind'])).toEqual(['base', 'crewBar', 'postIt'])
	})

	test('Stars, badges and Teaming Options are exported', async ({ page }) => {
		await seed(page, {
			shapes: [
				star('S', 'starImprovement', 100, 100),
				badge('G', 200, 100, { number: 4 }),
				team('T', 'teamDynamic', 300, 100),
			],
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(
			(await svgQuery(page, text, '[data-shape-id="S"] [fill="#c29506"]')).length,
		).toBeGreaterThan(0)
		expect(
			(await svgQuery(page, text, '[data-shape-id="G"] [fill="#033d61"]')).length,
		).toBeGreaterThan(0)
		const four = await svgQuery(page, text, '[data-shape-id="G"] text')
		expect(four.map((t) => t.text)).toContain('4')
		expect(
			(await svgQuery(page, text, '[data-shape-id="T"] [stroke-dasharray]')).length,
		).toBeGreaterThan(0)
	})

	test('A new kind needs no change to the export', async ({ page }) => {
		const kinds = (
			await page.evaluate(() =>
				(window.__e2e?.definitions() ?? []).filter((d) => !d.legacy && d.key !== 'image'),
			)
		).map((d) => ({ key: d.key, w: d.defaultSize.w, h: d.defaultSize.h }))
		expect(kinds.length).toBeGreaterThan(20)
		// The frame is in the table and is never drawn in a file (spec `export` changed by `frames`).
		expect(kinds.map((k) => k.key)).toContain('frame')
		const shapes = kinds.map((k, i) => ({
			id: `K${i}`,
			kind: k.key,
			x: (i % 6) * 700,
			y: Math.floor(i / 6) * 500,
			w: k.w,
			h: k.h,
		}))
		await seed(page, { shapes })
		// The image kind comes through the real import, which stores its picture.
		await importImages(page, [png200x100()])
		// The board's own groups, reduced to their structure, in paint order.
		const board = await page.evaluate(() =>
			[...document.querySelectorAll('[data-testid="board"] [data-shape-id]')].map((g) => ({
				id: g.getAttribute('data-shape-id'),
				kind: g.getAttribute('data-kind'),
				elements: g.querySelectorAll('*').length,
			})),
		)
		expect(board.map((b) => b.kind)).toContain('image')
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const groups = await svgQuery(page, text, 'svg > g')
		// One group for each shape of the document but the frame.
		const documentIds = (await readShapes(page))
			.filter((shape) => shape.kind !== 'frame')
			.map((shape) => shape.id)
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(documentIds)
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(board.map((b) => b.id))
		expect(groups.map((g) => g.attrs['data-kind'])).toEqual(board.map((b) => b.kind))
		const counts = await page.evaluate((source) => {
			const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
			return [...doc.querySelectorAll('svg > g')].map((g) => g.querySelectorAll('*').length)
		}, text)
		// Each group is the copy of the one the board draws: the same number of parts.
		expect(counts).toEqual(board.map((b) => b.elements))
	})

	test('An export changes nothing in the document', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 400, 300, 44)] })
		const at = await toScreen(page, { x: 250, y: 420 })
		await click(page, at)
		const before = {
			document: await readDocument(page),
			selection: await page.evaluate(() => window.__e2e?.readSelection()),
			camera: await page.evaluate(() => window.__e2e?.readCamera()),
			history: await page.evaluate(() => window.__e2e?.readHistory()),
		}
		await exportAs(page, { format: 'svg' })
		expect(await readDocument(page)).toEqual(before.document)
		expect(await page.evaluate(() => window.__e2e?.readSelection())).toEqual(before.selection)
		expect(await page.evaluate(() => window.__e2e?.readCamera())).toEqual(before.camera)
		expect(await page.evaluate(() => window.__e2e?.readHistory())).toEqual(before.history)
		expect(before.selection).toEqual(['A'])
		expect(await page.title()).not.toContain('•')
	})
})

test.describe('The SVG file is self-contained', () => {
	test('The SVG parses as XML and has the expected view box', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const facts = await svgFacts(page, svgText(await exportAs(page, { format: 'svg' })))
		expect(facts.parsed).toBe(true)
		expect(facts.root).toBe('svg')
		expect(facts.viewBox).toBe('68 168 364 108')
	})

	test('The SVG holds no script and no external reference', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha'), avatar('V', 400, 100)] })
		await importImages(page, [
			svgFile(
				'dot.svg',
				'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="red"/></svg>',
			),
		])
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(await svgQuery(page, text, 'script')).toEqual([])
		expect(text).not.toMatch(/\son[a-z]+\s*=/)
		expect(text.replace(/xmlns(:\w+)?="[^"]*"/g, '')).not.toMatch(/https?:\/\/|file:/)
		const hrefs = await svgQuery(page, text, '[href]')
		for (const node of hrefs) {
			const href = node.attrs.href ?? ''
			expect(href.startsWith('#') || href.startsWith('data:'), href).toBe(true)
		}
	})

	test('A robot avatar is drawn in the export', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 300, 300, { face: 'robot-04' }), avatar('W', 400, 300)],
			settings: NO_SHADOWS,
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const glyphs = (await svgQuery(page, text, '[data-glyph]')).map((n) => n.attrs['data-glyph'])
		expect(glyphs.sort()).toEqual(['grinning-face', 'robot-04'])
	})

	test('The fonts actually used are embedded', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ ...postIt('P', 100, 100, 200, 200, 'Alpha'), font: 'lora' },
				{ ...freeText('T', 400, 100, { text: 'Beta' }), font: 'jetbrains-mono' },
			],
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const families = [...text.matchAll(/@font-face \{ font-family: "([^"]+)"/g)].map((m) => m[1])
		expect(new Set(families)).toEqual(new Set(['Lora', 'JetBrains Mono']))
		expect(text).toMatch(/src: url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/)
		expect(text).not.toContain('"Inter"')
		expect(text).not.toContain('"Caveat"')
	})

	test('A document that uses no bundled font embeds none', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(text).not.toContain('@font-face')
	})

	test('The text stays text', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Alpha')] })
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const node = await svgQuery(page, text, '[data-shape-id="P"] .rich-text')
		expect(node).toHaveLength(1)
		expect(node[0]?.text).toBe('Alpha')
		const board = await page.evaluate(() => {
			const el = document.querySelector('[data-testid="text-P"]') as HTMLElement
			return { size: el.getAttribute('data-fontsize'), style: el.getAttribute('style') }
		})
		expect(node[0]?.attrs['data-fontsize']).toBe(board.size)
		expect(node[0]?.attrs.style).toMatch(new RegExp(`font-size:\\s*${board.size}px`))
		// The rules of the text travel with the file.
		expect(text).toMatch(/<style>[\s\S]*\.rich-text/)
	})

	test('The background is one rectangle of the color of the board', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const text = svgText(await exportAs(page, { format: 'svg', background: true }))
		const drawn = await svgQuery(page, text, 'svg > :not(defs):not(style)')
		expect(drawn[0]?.tag).toBe('rect')
		expect(drawn[0]?.attrs.fill).toBe('#f2f2f2')
		expect([drawn[0]?.attrs.x, drawn[0]?.attrs.y]).toEqual(['68', '168'])
		expect([drawn[0]?.attrs.width, drawn[0]?.attrs.height]).toEqual(['364', '108'])
	})

	test('A transparent SVG has no background', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const text = svgText(await exportAs(page, { format: 'svg', background: false }))
		expect(text).not.toContain('#f2f2f2')
		const drawn = await svgQuery(page, text, 'svg > :not(defs):not(style)')
		expect(drawn.map((n) => n.attrs['data-shape-id'])).toEqual(['A'])
	})

	test('The grid adds the dot pattern', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const on = svgText(await exportAs(page, { format: 'svg', grid: true }))
		const pattern = await svgQuery(page, on, 'pattern')
		expect(pattern).toHaveLength(1)
		expect([pattern[0]?.attrs.width, pattern[0]?.attrs.height]).toEqual(['20', '20'])
		const user = await svgQuery(page, on, `rect[fill="url(#${pattern[0]?.attrs.id})"]`)
		expect(user).toHaveLength(1)
		expect([user[0]?.attrs.width, user[0]?.attrs.height]).toEqual(['364', '108'])
		const off = svgText(await exportAs(page, { format: 'svg', grid: false }))
		expect(await svgQuery(page, off, 'pattern')).toEqual([])
		expect(off).not.toContain('url(#export-grid)')
	})

	test('The grid and the background are under the shapes', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const text = svgText(await exportAs(page, { format: 'svg', background: true, grid: true }))
		const drawn = await svgQuery(page, text, 'svg > :not(defs):not(style)')
		expect(drawn.map((n) => n.attrs['data-part'] ?? n.attrs['data-shape-id'])).toEqual([
			'export-background',
			'export-grid',
			'A',
		])
	})
})

test.describe('The bundled fonts used are embedded', () => {
	test('Only the used families are embedded', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Alpha'), font: 'caveat' }] })
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const families = [...text.matchAll(/@font-face \{ font-family: "([^"]+)"/g)].map((m) => m[1])
		expect(families.length).toBeGreaterThan(0)
		expect(new Set(families)).toEqual(new Set(['Caveat']))
		// Every face of the family: the regular and the bold, which is all Caveat bundles.
		expect(families).toHaveLength(2)
	})

	test('A deleted shape embeds nothing', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100, 200, 200, 'Alpha'), font: 'lora' }] })
		await click(page, await toScreen(page, { x: 200, y: 200 }))
		await page.keyboard.press('Delete')
		await seed(page, { shapes: [postIt('Q', 100, 100, 200, 200, 'Beta')] })
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(text).not.toContain('Lora')
	})
})

test.describe('The legend is exported like the other shapes', () => {
	test('The exported legend lists the symbols used', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'G', kind: 'crewGovernance', x: 200, y: 100, w: 303, h: 44 },
				{ id: 'B', kind: 'baseStronglyAligned', x: 100, y: 300, w: 300, h: 290 },
			],
		})
		await legendButton(page).click()
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const legend = (await readShapes(page)).find((s) => s.kind === 'legend')
		expect(legend).toBeTruthy()
		const header = await svgQuery(page, text, '[data-part="legend-header"]')
		expect(header[0]?.text).toBe('Legend')
		const names = (await svgQuery(page, text, '[data-part="legend-name"]')).map((n) => n.text)
		expect(names).toContain('Governance Crew')
		expect(names).toContain('Strongly Aligned Base')
		const row = await svgQuery(
			page,
			text,
			`[data-shape-id="${legend?.id}"] [data-part="legend-row"] [fill="#5abdfa"]`,
		)
		expect(row.length).toBeGreaterThan(0)
	})

	test('The exported legend is in the language of the document', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 200, y: 100, w: 303, h: 44 }],
		})
		await chooseLanguage(page, 'fr')
		await legendButton(page).click()
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const header = await svgQuery(page, text, '[data-part="legend-header"]')
		expect(header[0]?.text).toBe('Légende')
		const names = (await svgQuery(page, text, '[data-part="legend-name"]')).map((n) => n.text)
		expect(names).toContain('Crew gouvernance')
		expect(text).not.toContain('>Legend<')
	})

	test('The exported legend casts the shadow under its card', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'G', kind: 'crewGovernance', x: 200, y: 100, w: 303, h: 44 }],
		})
		await legendButton(page).click()
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const legend = (await readShapes(page)).find((s) => s.kind === 'legend')
		// Since `image-shadow-rotation` the legend casts the shadow of every element under its card
		// (the name of the scenario is kept, which the validator requires).
		const group = `[data-shape-id="${legend?.id}"]`
		expect(await svgQuery(page, text, `${group} [filter]`)).toHaveLength(1)
		expect(await svgQuery(page, text, `${group} [filter] > [data-part="body"]`)).toHaveLength(1)
		expect(await svgQuery(page, text, `${group} [data-part="legend-row"]`)).toHaveLength(1)
		expect(await svgQuery(page, text, `${group} [filter] [data-part="legend-row"]`)).toEqual([])
		expect(await svgQuery(page, text, `${group} [filter] [data-part="legend-name"]`)).toEqual([])
	})

	test('The legend counts in the box of the export', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'L', kind: 'legend', x: 0, y: 0, w: 300, h: 84 }],
			settings: NO_SHADOWS,
		})
		const facts = await svgFacts(page, svgText(await exportAs(page, { format: 'svg' })))
		expect(facts.viewBox).toBe('-32 -32 364 148')
	})

	test('A selected legend is exported without its outline', async ({ page }) => {
		await seed(page, { shapes: [{ id: 'L', kind: 'legend', x: 100, y: 100, w: 300, h: 84 }] })
		await click(page, await toScreen(page, { x: 250, y: 140 }))
		expect(await page.evaluate(() => window.__e2e?.readSelection())).toEqual(['L'])
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(await svgQuery(page, text, 'svg > g[data-shape-id="L"]')).toHaveLength(1)
		expect(await svgQuery(page, text, '[data-outline-for]')).toEqual([])
		expect(text).not.toContain('#2f80ed')
	})
})

test.describe('Every shadow of the board is in the file', () => {
	const FILTER = 'url(#shape-shadow)'
	const png = () => new Uint8Array(fixture('red-200x100.png'))

	test('Every shape of the file refers to the one shadow', async ({ page }) => {
		// The frame of the palette is never drawn in a file (spec `export` changed by `frames`).
		const kinds = await page.evaluate(() =>
			(window.__e2e?.definitions() ?? []).filter((d) => d.inPalette && !d.frame).map((d) => d.key),
		)
		const picture = png()
		const id = sha256(picture)
		const shapes = kinds.map((kind, i) => ({
			id: `K${i}`,
			kind,
			x: (i % 7) * 500,
			y: Math.floor(i / 7) * 500,
			w: 120,
			h: 60,
			...(kind === 'text' && { text: 'Plan' }),
		}))
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						...shapes,
						{ id: 'I', kind: 'image', x: 0, y: 2000, w: 200, h: 100, asset: id },
						{ id: 'D', kind: 'card', x: 500, y: 2000, w: 200, h: 214, asset: id },
						{ id: 'L', kind: 'legend', x: 1000, y: 2000, w: 300, h: 84 },
					],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			}),
		)
		const text = svgText(await exportAs(opened, { format: 'svg' }))
		expect(await svgQuery(opened, text, 'filter')).toHaveLength(1)
		const groups = await svgQuery(opened, text, 'svg > g[data-shape-id]')
		expect(groups).toHaveLength(kinds.length + 3)
		for (const g of groups) {
			const own = `svg > g[data-shape-id="${g.attrs['data-shape-id']}"]`
			const bodies = await svgQuery(opened, text, `${own} [filter]`)
			expect(
				bodies.map((b) => b.attrs.filter),
				g.attrs['data-kind'],
			).toEqual([FILTER])
			expect(
				(await svgQuery(opened, text, `${own} [filter] *`)).length,
				g.attrs['data-kind'],
			).toBeGreaterThan(0)
		}
	})

	test('The shadow of an image and of a free text is in the file', async ({ page }) => {
		const picture = png()
		const id = sha256(picture)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						{ id: 'I', kind: 'image', x: 100, y: 100, w: 200, h: 100, asset: id },
						freeText('T', 400, 100, { text: 'Plan' }),
					],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			}),
		)
		const text = svgText(await exportAs(opened, { format: 'svg' }))
		expect(await svgQuery(opened, text, '[data-shape-id="I"] [filter] image')).toHaveLength(1)
		const label = await svgQuery(opened, text, '[data-shape-id="T"] [filter] [data-part="label"]')
		expect(label).toHaveLength(1)
		expect(label[0]?.text).toContain('Plan')
		expect((await svgQuery(opened, text, '[filter]')).every((n) => n.attrs.filter === FILTER)).toBe(
			true,
		)
	})

	test('The PNG shows the shadow', async ({ page }) => {
		await seed(page, { shapes: [star('S', 'starMaintenance', 400, 300)] })
		const [x0, y0] = (await viewBoxOf(page, await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
		]
		const file = await exportAs(page, { format: 'png', scale: 2, background: true })
		// The bottom tip of the star is the middle of the bottom of its box (414, 328); the shadow
		// is offset 4 to the right and 4 down, so its tip lies at (418, 332).
		const [under, corner] = await pixelsOf(page, file.bytes, [
			{ x: Math.round((414 + 4 - x0) * 2), y: Math.round((328 + 4 - y0) * 2) },
			{ x: 0, y: 0 },
		])
		expect((under?.r ?? 255) < 0xf2 - 2, JSON.stringify(under)).toBe(true)
		expect(corner).toMatchObject({ r: 0xf2, g: 0xf2, b: 0xf2 })
	})

	test('The shadow of a turned shape falls downwards in the file', async ({ page }) => {
		// A 200 by 200 Post-it turned by 90 degrees about (300, 300): its turned outline is the
		// square from (200, 200) to (400, 400).
		await seed(page, { shapes: [{ ...postIt('P', 400, 200, 200, 200), angle: 90 }] })
		const [x0, y0] = (await viewBoxOf(page, await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
		]
		const file = await exportAs(page, { format: 'png', scale: 1, background: true })
		const [below, above] = await pixelsOf(page, file.bytes, [
			{ x: Math.round(300 - x0), y: Math.round(400 + 6 - y0) },
			{ x: Math.round(300 - x0), y: Math.round(200 - 6 - y0) },
		])
		expect(below?.r ?? 255, JSON.stringify({ below, above })).toBeLessThan(above?.r ?? 0)
	})

	test('No shadow is exported with the switch off', async ({ page }) => {
		const picture = png()
		const id = sha256(picture)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						bar('C', undefined, 100, 100, 300, 44),
						{ id: 'I', kind: 'image', x: 100, y: 300, w: 200, h: 100, asset: id },
						freeText('T', 400, 300, { text: 'Plan' }),
					],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					settings: NO_SHADOWS,
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			}),
		)
		const text = svgText(await exportAs(opened, { format: 'svg' }))
		expect(await svgQuery(opened, text, 'filter')).toEqual([])
		expect(await svgQuery(opened, text, '[filter]')).toEqual([])
	})

	test('The SVG writes the shadow down and to the right', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewGovernance', x: 100, y: 100, w: 300, h: 44 }],
		})
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(await svgQuery(page, text, 'filter')).toHaveLength(1)
		const drops = await svgQuery(page, text, 'filter feDropShadow')
		expect(drops).toHaveLength(1)
		expect(drops[0]?.attrs).toMatchObject({
			dx: '4',
			dy: '4',
			stdDeviation: '5',
			'flood-color': '#000',
			'flood-opacity': '0.15',
		})
	})

	test('The PNG shows every shadow down and to the right', async ({ page }) => {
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
		const [x0, y0] = (await viewBoxOf(page, await exportAs(page, { format: 'svg' }))) as [
			number,
			number,
		]
		const file = await exportAs(page, { format: 'png', scale: 1, background: true })
		const shapes = await readShapes(page)
		expect(shapes.map((s) => s.kind).sort()).toEqual(
			['base', 'crewGovernance', 'image', 'postIt', 'postIt'].sort(),
		)
		for (const s of shapes) {
			// The middles of the sides of its outline (turned by its angle about its origin) that
			// face left and right; 6 units beyond each, in the pixels of the file at x1.
			const t = ((s.angle ?? 0) * Math.PI) / 180
			const turn = (u: number, v: number) => ({
				x: s.x + u * Math.cos(t) - v * Math.sin(t),
				y: s.y + u * Math.sin(t) + v * Math.cos(t),
			})
			const middles = [
				turn(0, s.h / 2),
				turn(s.w, s.h / 2),
				turn(s.w / 2, 0),
				turn(s.w / 2, s.h),
			].sort((a, b) => a.x - b.x)
			const l = middles[0] as { x: number; y: number }
			const r = middles[3] as { x: number; y: number }
			const [left, right] = await pixelsOf(page, file.bytes, [
				{ x: Math.round(l.x - 6 - x0), y: Math.round(l.y - y0) },
				{ x: Math.round(r.x + 6 - x0), y: Math.round(r.y - y0) },
			])
			expect(right?.r ?? 255, `${s.id} ${JSON.stringify({ left, right })}`).toBeLessThan(
				(left?.r ?? 0) - 2,
			)
		}
		// No shadow reaches the edge of the file: its outer rows and columns are the background.
		const { w, h, data } = await decodePng(page, file.bytes)
		const off: string[] = []
		for (let x = 0; x < w; x++)
			for (let y = 0; y < h; y++) {
				if (x !== 0 && y !== 0 && x !== w - 1 && y !== h - 1) continue
				const i = (y * w + x) * 4
				if (data[i] !== 0xf2 || data[i + 1] !== 0xf2 || data[i + 2] !== 0xf2) off.push(`${x},${y}`)
			}
		expect(off).toEqual([])
	})
})

test.describe('An image is exported with its picture embedded', () => {
	test('A PNG image is embedded as a data address', async ({ page }) => {
		await importImages(page, [png200x100()])
		const id = (await readShapes(page))[0]?.id as string
		const assets = await page.evaluate(() => window.__e2e?.readAssets() ?? [])
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const pictures = await svgQuery(page, text, 'image')
		expect(pictures).toHaveLength(1)
		const href = pictures[0]?.attrs.href ?? ''
		expect(href.startsWith('data:image/png;base64,')).toBe(true)
		const shape = (await readShapes(page)).find((s) => s.id === id)
		expect([pictures[0]?.attrs.width, pictures[0]?.attrs.height]).toEqual([
			String(shape?.w),
			String(shape?.h),
		])
		const bytes = Buffer.from(href.split(',')[1] ?? '', 'base64')
		expect([...bytes]).toEqual(assets[0]?.bytes)
		expect(text).not.toContain('blob:')
	})
})

test.describe('An image is exported with its picture embedded (more)', () => {
	test('A JPEG image is embedded as a data address', async ({ page }) => {
		await importImages(page, [jpeg300x200()])
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const pictures = await svgQuery(page, text, 'image')
		expect(pictures).toHaveLength(1)
		expect(pictures[0]?.attrs.href?.startsWith('data:image/jpeg;base64,')).toBe(true)
	})

	test('An SVG image is embedded and stays sanitized', async ({ page }) => {
		await importImages(page, [
			svgFile(
				'script.svg',
				'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><script>alert(1)</script><rect width="40" height="40" fill="green"/></svg>',
			),
		])
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const pictures = await svgQuery(page, text, 'image')
		expect(pictures).toHaveLength(1)
		const href = pictures[0]?.attrs.href ?? ''
		expect(href.startsWith('data:image/svg+xml;base64,')).toBe(true)
		const decoded = Buffer.from(href.split(',')[1] ?? '', 'base64').toString('utf8')
		expect(decoded).not.toContain('script')
		expect(decoded).toContain('rect')
	})

	test('Two images of one asset are two pictures', async ({ page }) => {
		await importImages(page, [png200x100(), png200x100()])
		const shapes = (await readShapes(page)).filter((s) => s.kind === 'image')
		expect(shapes).toHaveLength(2)
		const text = svgText(await exportAs(page, { format: 'svg' }))
		const pictures = await svgQuery(page, text, 'svg > g[data-kind="image"]')
		expect(pictures).toHaveLength(2)
		expect(await svgQuery(page, text, 'image')).toHaveLength(2)
		expect(pictures.map((g) => g.attrs['data-shape-id'])).toEqual(shapes.map((s) => s.id))
		expect(pictures[0]?.attrs.transform).not.toBe(pictures[1]?.attrs.transform)
	})

	test('An image is exported in the paint order of the board', async ({ page }) => {
		// A file whose image lies over the Post-it. The file carries the marker of the free stack, so
		// that its order is kept as written (an older file is sorted by the ranks of before, which put
		// an image under a Post-it, spec `stacking-order`).
		const png = new Uint8Array(fixture('red-200x100.png'))
		const id = sha256(png)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [
						postIt('P', 100, 100, 200, 200, 'Alpha'),
						{ id: 'I', kind: 'image', x: 150, y: 150, w: 200, h: 100, asset: id },
					],
					assets: [{ id, mime: 'image/png', size: png.length }],
					stack: 1,
				},
				assets: { [`${id}.png`]: png },
			}),
		)
		const text = svgText(await exportAs(opened, { format: 'svg' }))
		const groups = await svgQuery(opened, text, 'svg > g')
		expect(groups.map((g) => g.attrs['data-shape-id'])).toEqual(['P', 'I'])
		expect(await svgQuery(opened, text, 'svg > g[data-shape-id="I"] image')).toHaveLength(1)
	})
})

test.describe('The box of the export follows the turned outline', () => {
	test('A turned Post-it widens the box', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200)], settings: NO_SHADOWS })
		const [x0, y0, w0, h0] = (await viewBoxOf(
			page,
			await exportAs(page, { format: 'svg' }),
		)) as number[]
		// Turned to 45 degrees about its centre (200, 200), as the rotation handle does: the origin of
		// the box moves so that the centre stays.
		const half = 100 * Math.SQRT1_2
		await seed(page, {
			shapes: [{ ...postIt('P', 200, 200 - 2 * half, 200, 200), angle: 45 }],
			settings: NO_SHADOWS,
		})
		const [x1, y1, w1, h1] = (await viewBoxOf(
			page,
			await exportAs(page, { format: 'svg' }),
		)) as number[]
		const grown = (Math.SQRT2 - 1) * 200
		expect((w1 as number) - (w0 as number)).toBeCloseTo(grown, 0)
		expect((h1 as number) - (h0 as number)).toBeCloseTo(grown, 0)
		// The same centre.
		expect((x1 as number) + (w1 as number) / 2).toBeCloseTo((x0 as number) + (w0 as number) / 2, 0)
		expect((y1 as number) + (h1 as number) / 2).toBeCloseTo((y0 as number) + (h0 as number) / 2, 0)
	})

	test('A turned Post-it is not cut by the box', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 300, 300, 200, 120), angle: 30 }],
			settings: NO_SHADOWS,
		})
		const [x, y, w, h] = (await viewBoxOf(
			page,
			await exportAs(page, { format: 'svg' }),
		)) as number[]
		const turned = await turnedBounds(page, 'P')
		expect(turned.x - (x as number)).toBeGreaterThanOrEqual(32 - 0.01)
		expect(turned.y - (y as number)).toBeGreaterThanOrEqual(32 - 0.01)
		expect((x as number) + (w as number) - (turned.x + turned.w)).toBeGreaterThanOrEqual(32 - 0.01)
		expect((y as number) + (h as number) - (turned.y + turned.h)).toBeGreaterThanOrEqual(32 - 0.01)
	})

	test('An angle on a Crew does not change the box', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...bar('A', undefined, 100, 200, 300, 44), kind: 'crewGovernance', angle: 30 }],
			settings: NO_SHADOWS,
		})
		const facts = await svgFacts(page, svgText(await exportAs(page, { format: 'svg' })))
		expect(facts.viewBox).toBe('68 168 364 108')
	})

	test('A turned image widens the box and is exported turned', async ({ page }) => {
		const picture = new Uint8Array(fixture('red-200x100.png'))
		const id = sha256(picture)
		const fileOf = (angle: number) => {
			// A 200 by 200 image about the centre (200, 200), turned as the rotation handle does.
			const t = (angle * Math.PI) / 180
			const x = 200 - (100 * Math.cos(t) - 100 * Math.sin(t))
			const y = 200 - (100 * Math.sin(t) + 100 * Math.cos(t))
			return buildTtufx({
				document: {
					shapes: [
						{ id: 'I', kind: 'image', x, y, w: 200, h: 200, asset: id, ...(angle && { angle }) },
					],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					settings: NO_SHADOWS,
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			})
		}
		const upright = await openFile(page, fileOf(0))
		const [x0, y0, w0, h0] = (await viewBoxOf(
			upright,
			await exportAs(upright, { format: 'svg' }),
		)) as number[]
		const turned = await openFile(page, fileOf(45))
		const text = svgText(await exportAs(turned, { format: 'svg' }))
		const [x1, y1, w1, h1] = ((await svgFacts(turned, text)).viewBox ?? '').split(' ').map(Number)
		const grown = (Math.SQRT2 - 1) * 200
		expect((w1 as number) - (w0 as number)).toBeCloseTo(grown, 0)
		expect((h1 as number) - (h0 as number)).toBeCloseTo(grown, 0)
		expect((x1 as number) + (w1 as number) / 2).toBeCloseTo((x0 as number) + (w0 as number) / 2, 0)
		expect((y1 as number) + (h1 as number) / 2).toBeCloseTo((y0 as number) + (h0 as number) / 2, 0)
		const group = await svgQuery(turned, text, 'svg > g[data-shape-id="I"]')
		expect(group[0]?.attrs.transform).toMatch(/rotate\(45\)/)
		expect(await svgQuery(turned, text, 'svg > g[data-shape-id="I"] image')).toHaveLength(1)
	})

	test('A turned card is exported turned with its banner', async ({ page }) => {
		const picture = new Uint8Array(fixture('red-200x100.png'))
		const id = sha256(picture)
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [{ id: 'K', kind: 'card', x: 300, y: 200, w: 200, h: 214, asset: id, angle: 30 }],
					assets: [{ id, mime: 'image/png', size: picture.length }],
					stack: 1,
				},
				assets: { [`${id}.png`]: picture },
			}),
		)
		const text = svgText(await exportAs(opened, { format: 'svg' }))
		const group = await svgQuery(opened, text, 'svg > g[data-shape-id="K"]')
		expect(group[0]?.attrs.transform).toMatch(/rotate\(30\)/)
		expect(await svgQuery(opened, text, 'svg > g[data-shape-id="K"] image')).toHaveLength(1)
		expect(
			await svgQuery(opened, text, 'svg > g[data-shape-id="K"] [data-part="card-banner"]'),
		).toHaveLength(1)
		const [x, y, w, h] = ((await svgFacts(opened, text)).viewBox ?? '').split(' ').map(Number)
		const turned = await turnedBounds(opened, 'K')
		expect(turned.x - (x as number)).toBeGreaterThanOrEqual(32 - 0.01)
		expect(turned.y - (y as number)).toBeGreaterThanOrEqual(32 - 0.01)
		expect((x as number) + (w as number) - (turned.x + turned.w)).toBeGreaterThanOrEqual(32 - 0.01)
		expect((y as number) + (h as number) - (turned.y + turned.h)).toBeGreaterThanOrEqual(32 - 0.01)
	})
})

// ------------------------------------------------------------------------------------ the PNG

/** Whether the first eight bytes of a file are the PNG signature. */
const hasPngSignature = (bytes: Uint8Array) => PNG_SIGNATURE.every((b, i) => bytes[i] === b)

const GOVERNANCE = { ...bar('A', undefined, 100, 200, 300, 44), kind: 'crewGovernance' }

test.describe('A PNG is rasterized from the same SVG at the chosen scale', () => {
	test('The PNG has the signature and the size at x1', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const file = await exportAs(page, { format: 'png', scale: 1 })
		expect(file.name).toBe('TimeToUnfix.png')
		expect(hasPngSignature(file.bytes)).toBe(true)
		expect(pngSize(file.bytes)).toEqual({ w: 364, h: 108 })
	})

	test('The PNG has twice the size at x2', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const file = await exportAs(page, { format: 'png', scale: 2 })
		expect(pngSize(file.bytes)).toEqual({ w: 728, h: 216 })
	})

	test('A transparent PNG has alpha zero at a corner', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const file = await exportAs(page, { format: 'png', scale: 1, background: false })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner?.a).toBe(0)
	})

	test('An opaque PNG has the board color at a corner', async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)], settings: NO_SHADOWS })
		const file = await exportAs(page, { format: 'png', scale: 1, background: true })
		const [corner] = await pixelsOf(page, file.bytes, [{ x: 0, y: 0 }])
		expect(corner).toEqual({ r: 0xf2, g: 0xf2, b: 0xf2, a: 255 })
	})

	test('The PNG draws the shapes and their text', async ({ page }) => {
		await seed(page, {
			shapes: [GOVERNANCE, { ...postIt('P', 100, 300, 200, 200, 'Alpha'), textColor: '#000000' }],
			settings: NO_SHADOWS,
		})
		const file = await exportAs(page, { format: 'png', scale: 2 })
		// The box is 364 by 364 units from (68, 168): the bar is read in its blank left part.
		const [bar] = await pixelsOf(page, file.bytes, [{ x: (130 - 68) * 2, y: (222 - 168) * 2 }])
		expect(bar).toEqual({ r: 0x5a, g: 0xbd, b: 0xfa, a: 255 })
		// The Post-it holds dark pixels where the text is, darker than its fill.
		const image = await decodePng(page, file.bytes)
		const x0 = (100 - 68) * 2
		const y0 = (300 - 168) * 2
		let darkest = 255
		for (let y = y0; y < y0 + 400; y++) {
			for (let x = x0; x < x0 + 400; x++) {
				const at = (y * image.w + x) * 4
				darkest = Math.min(darkest, image.data[at] ?? 255, image.data[at + 1] ?? 255)
			}
		}
		expect(darkest).toBeLessThan(80)
	})

	test('The PNG draws the text in the typeface of the shape', async ({ page }) => {
		// The same Post-it in the system font and in Caveat: the text pixels differ, so the font of the
		// shape is the one drawn and not a fallback.
		const note = (font?: string) => ({
			...postIt('P', 100, 100, 200, 200, 'Alpha'),
			textColor: '#000000',
			...(font && { font }),
		})
		const dark = async (font?: string) => {
			await seed(page, { shapes: [note(font)], settings: NO_SHADOWS })
			const file = await exportAs(page, { format: 'png', scale: 1 })
			const image = await decodePng(page, file.bytes)
			const rows: number[] = []
			for (let y = 0; y < image.h; y++) {
				let count = 0
				for (let x = 0; x < image.w; x++)
					if ((image.data[(y * image.w + x) * 4] ?? 255) < 90) count++
				rows.push(count)
			}
			return rows.join(',')
		}
		const system = await dark()
		const caveat = await dark('caveat')
		expect(system).toContain('1')
		expect(caveat).not.toBe(system)
	})

	test('The PNG draws an imported picture', async ({ page }) => {
		await importImages(page, [png200x100()])
		const picture = (await readShapes(page))[0]
		if (!picture) throw new Error('no image')
		const file = await exportAs(page, { format: 'png', scale: 1, background: false })
		const [middle] = await pixelsOf(page, file.bytes, [
			{ x: 32 + picture.w / 2, y: 32 + picture.h / 2 },
		])
		// The fixture is entirely red.
		expect(middle?.r).toBeGreaterThan(180)
		expect(middle?.g).toBeLessThan(80)
		expect(middle?.b).toBeLessThan(80)
	})
})

test.describe('A PNG that would be too large is refused', () => {
	/** A bar whose export box is exactly w by h units (the shadows off, the margin of 32). */
	const barOfBox = async (page: import('@playwright/test').Page, w: number, h: number) =>
		seed(page, { shapes: [bar('A', undefined, 0, 0, w - 64, h - 64)], settings: NO_SHADOWS })

	test('A scale that is too large is refused with a message', async ({ page }) => {
		await barOfBox(page, 5000, 3000)
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 4 })
		await expect(exportSize(page)).toContainText('20000 × 12000 px')
		await expect(exportMessage(page)).toContainText('This size is too large for a PNG')
		await expect(exportConfirm(page)).toBeDisabled()
	})

	test('A smaller scale clears the message', async ({ page }) => {
		await barOfBox(page, 5000, 3000)
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 4 })
		await expect(exportMessage(page)).toBeVisible()
		await scaleOption(page, 2).check()
		await expect(exportMessage(page)).toHaveCount(0)
		await expect(exportSize(page)).toContainText('10000 × 6000 px')
		await expect(exportConfirm(page)).toBeEnabled()
	})

	test('The megapixel limit is checked too', async ({ page }) => {
		await barOfBox(page, 12000, 9000)
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 1 })
		await expect(exportSize(page)).toContainText('12000 × 9000 px')
		await expect(exportMessage(page)).toBeVisible()
		await expect(exportConfirm(page)).toBeDisabled()
	})

	test('The SVG has no limit', async ({ page }) => {
		await barOfBox(page, 12000, 9000)
		await openExport(page)
		await setExportChoices(page, { format: 'png', scale: 1 })
		await expect(exportMessage(page)).toBeVisible()
		await formatOption(page, 'svg').check()
		await expect(exportMessage(page)).toHaveCount(0)
		await expect(exportConfirm(page)).toBeEnabled()
		const file = await confirmExport(page)
		expect(file.name).toBe('TimeToUnfix.svg')
	})
})

// ------------------------------------------------------------------- giving the file to the host

/** A built archive with one bar, opened in a new window under the given file name. */
async function openNamed(
	page: import('@playwright/test').Page,
	name: string,
	title?: string,
): Promise<import('@playwright/test').Page> {
	return openFile(
		page,
		buildTtufx({
			manifest: manifestOf(title === undefined ? {} : { title }),
			document: { shapes: [bar('A', undefined, 100, 200, 300, 44)] },
		}),
		name,
	)
}

test.describe('The suggested name of an export follows the document', () => {
	test.beforeEach(async ({ page }) => {
		await seed(page, { shapes: [bar('A', undefined, 100, 200, 300, 44)] })
	})

	test('The name is the title and the extension', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027' })
		expect((await exportAs(page, { format: 'svg' })).name).toBe('Plan 2027.svg')
		expect((await exportAs(page, { format: 'png' })).name).toBe('Plan 2027.png')
	})

	test('A document never saved and untitled is named TimeToUnfix', async ({ page }) => {
		expect((await exportAs(page, { format: 'svg' })).name).toBe('TimeToUnfix.svg')
	})

	test('A document without a title takes the name of its saved file', async ({ page }) => {
		const opened = await openNamed(page, 'workshop.ttufx')
		expect((await exportAs(opened, { format: 'svg' })).name).toBe('workshop.svg')
	})

	test('A document opened from a file takes its name', async ({ page }) => {
		const opened = await openNamed(page, 'team.ttufx')
		expect((await exportAs(opened, { format: 'png' })).name).toBe('team.png')
	})

	test('The title wins over the file name', async ({ page }) => {
		const opened = await openNamed(page, 'workshop.ttufx', 'Plan 2027')
		expect((await exportAs(opened, { format: 'svg' })).name).toBe('Plan 2027.svg')
	})

	test('A title of spaces counts as no title', async ({ page }) => {
		const opened = await openNamed(page, 'team.ttufx')
		await setProperties(opened, { title: '   ' })
		expect((await exportAs(opened, { format: 'svg' })).name).toBe('team.svg')
		await setProperties(page, { title: '   ' })
		expect((await exportAs(page, { format: 'svg' })).name).toBe('TimeToUnfix.svg')
	})

	test('A file name with several dots loses only its last extension', async ({ page }) => {
		const opened = await openNamed(page, 'plan.v2.ttufx')
		expect((await exportAs(opened, { format: 'svg' })).name).toBe('plan.v2.svg')
	})

	test('A long title is cut', async ({ page }) => {
		const long = 'abcdefghij'.repeat(15)
		await setProperties(page, { title: long })
		expect((await exportAs(page, { format: 'svg' })).name).toBe(`${long.slice(0, 120)}.svg`)
	})

	test('A title with forbidden characters is cleaned', async ({ page }) => {
		await setProperties(page, { title: 'Q1/Q2: plan?' })
		expect((await exportAs(page, { format: 'png' })).name).toBe('Q1-Q2- plan-.png')
	})

	test('A file that cannot be written is reported', async ({ page }) => {
		await setProperties(page, { title: 'Plan 2027' })
		// The web host downloads through a blob address: make it fail for the SVG file only.
		await page.evaluate(() => {
			const original = URL.createObjectURL.bind(URL)
			URL.createObjectURL = (object: Blob | MediaSource) => {
				if (object instanceof Blob && object.type === 'image/svg+xml') throw new Error('no space')
				return original(object)
			}
		})
		const before = await readDocument(page)
		await openExport(page)
		await setExportChoices(page, { format: 'svg' })
		await exportConfirm(page).click()
		await expect(exportDialog(page)).toBeHidden()
		await expect(page.getByRole('alert')).toHaveText(
			'Plan 2027.svg: The export could not be written.',
		)
		expect(await readDocument(page)).toEqual(before)
	})
})

// ---------------------------------------------------------------------- no change, and undo

test.describe('An export is not an undo step', () => {
	test('An export adds no undo step', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		await exportAs(page, { format: 'svg' })
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		expect((await readHistory(page)).undo).toBe(0)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
	})

	test('An export keeps the redo steps', async ({ page }) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 300, y: 300 })
		await createShape(page, 'crewBar', { x: 500, y: 500 })
		expect(await readShapes(page)).toHaveLength(2)
		await undo(page)
		expect(await readShapes(page)).toHaveLength(1)
		expect((await readHistory(page)).redo).toBe(1)
		await exportAs(page, { format: 'svg' })
		expect((await readHistory(page)).redo).toBe(1)
		await redo(page)
		expect(await readShapes(page)).toHaveLength(2)
	})

	test('The shortcut and the confirm are undoable-neutral steps of one gesture', async ({
		page,
	}) => {
		await seed(page, { shapes: [] })
		await createShape(page, 'crewBar', { x: 400, y: 300 })
		const history = await readHistory(page)
		await exportShortcut(page)
		await setExportChoices(page, { format: 'png', scale: 1 })
		await confirmExport(page)
		expect(await readHistory(page)).toEqual(history)
		await undo(page)
		expect(await readShapes(page)).toEqual([])
		await redo(page)
		expect(await readShapes(page)).toHaveLength(1)
	})
})
