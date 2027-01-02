import { expect, type Page, test } from '@playwright/test'
import type { Settings, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	addCard,
	allPagesCheckbox,
	bar,
	buildTtufx,
	buildTtufxV2,
	cardBanner,
	cardPicture,
	click,
	confirmExportAll,
	decodePng,
	exportAs,
	exportScoped,
	frame,
	NO_SHADOWS,
	openEditor,
	openExport,
	openFile,
	pictureOf,
	pixelReader,
	pngOfHalves,
	readShape,
	rotateTo,
	seed,
	selectedIds,
	setExportChoices,
	setProperties,
	sha256,
	viewBoxOfFile,
} from './helpers'

/**
 * The PNG draws a turned picture turned (change `png-turned-image`, spec `export`, "A turned
 * picture is drawn turned in a PNG"). The pictures are flat red, or red on the left and blue on
 * the right, so that each probe reads an exact color: the board color where nothing is drawn, red
 * or blue inside the picture (design D9).
 */

test.use({ locale: 'en-US' })

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

type Rgb = { r: number; g: number; b: number }
type Pt = { x: number; y: number }

const RED: Rgb = { r: 255, g: 0, b: 0 }
const BLUE: Rgb = { r: 0, g: 0, b: 255 }

/** Whether a color is within `tolerance` of another on each channel. */
const near = (c: Rgb, to: Rgb, tolerance = 24) =>
	Math.abs(c.r - to.r) <= tolerance &&
	Math.abs(c.g - to.g) <= tolerance &&
	Math.abs(c.b - to.b) <= tolerance
const isBoard = (c: Rgb) => c.r === 0xf2 && c.g === 0xf2 && c.b === 0xf2
const hex = (c: Rgb) => `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
/** Expects a color near another (the resampling of a turned picture may move a level or two). */
const expectNear = (c: Rgb, to: Rgb, message: string) =>
	expect(hex(c), message).toBe(hex(near(c, to) ? c : to))
const rgbOf = (color: string): Rgb => ({
	r: Number.parseInt(color.slice(1, 3), 16),
	g: Number.parseInt(color.slice(3, 5), 16),
	b: Number.parseInt(color.slice(5, 7), 16),
})

/**
 * Opens a file whose document holds these shapes, every image carrying the picture, and waits for
 * the pictures; returns the window the file opens in. A seed would drop the store of assets, so
 * the picture comes in a real file.
 */
async function openWithPicture(
	page: Page,
	shapes: Shape[],
	picture: Uint8Array,
	settings: Settings = NO_SHADOWS,
): Promise<Page> {
	const asset = sha256(picture)
	const opened = await openFile(
		page,
		buildTtufx({
			document: {
				shapes: shapes.map((s) => (s.kind === 'image' ? { ...s, asset } : s)),
				assets: [{ id: asset, mime: 'image/png', size: picture.length }],
				settings,
				stack: 1,
			},
			assets: { [`${asset}.png`]: picture },
		}),
	)
	for (const s of shapes)
		if (s.kind === 'image')
			await expect(pictureOf(opened, s.id)).toHaveAttribute('data-state', 'loaded')
	return opened
}

/** Exports the whole drawing as an SVG (for its view box) and as a PNG; reads the PNG in document units. */
async function exportPng(page: Page, scale: 1 | 2) {
	const box = await viewBoxOfFile(page, await exportAs(page, { format: 'svg' }))
	const file = await exportAs(page, { format: 'png', scale, background: true })
	const image = await decodePng(page, file.bytes)
	return { box, image, at: pixelReader(image, box) }
}

/** An image of `w` by `h` turned by `angle` about the point `centre`: its origin is its turned top-left corner. */
function turnedImage(id: string, centre: Pt, w: number, h: number, angle: number): Shape {
	const t = (angle * Math.PI) / 180
	const x = centre.x - ((w / 2) * Math.cos(t) - (h / 2) * Math.sin(t))
	const y = centre.y - ((w / 2) * Math.sin(t) + (h / 2) * Math.cos(t))
	return { id, kind: 'image', x, y, w, h, angle } as Shape
}

/** A point of the frame of a shape (before the turn), in document units: the board turns about the origin. */
function turn(s: Shape, u: number, v: number): Pt {
	const t = ((s.angle ?? 0) * Math.PI) / 180
	return { x: s.x + u * Math.cos(t) - v * Math.sin(t), y: s.y + u * Math.sin(t) + v * Math.cos(t) }
}

const centreOf = (s: Shape): Pt => turn(s, s.w / 2, s.h / 2)

/** `d` units from `p` towards `to`. */
function towards(p: Pt, to: Pt, d: number): Pt {
	const l = Math.hypot(to.x - p.x, to.y - p.y)
	return { x: p.x + ((to.x - p.x) * d) / l, y: p.y + ((to.y - p.y) * d) / l }
}

/** The middles of the four sides of the turned outline, by the way each faces on the page. */
function sideMiddles(s: Shape): { top: Pt; bottom: Pt; left: Pt; right: Pt } {
	const middles = [
		turn(s, 0, s.h / 2),
		turn(s, s.w, s.h / 2),
		turn(s, s.w / 2, 0),
		turn(s, s.w / 2, s.h),
	]
	const byX = [...middles].sort((a, b) => a.x - b.x)
	const byY = [...middles].sort((a, b) => a.y - b.y)
	return {
		left: byX[0] as Pt,
		right: byX[3] as Pt,
		top: byY[0] as Pt,
		bottom: byY[3] as Pt,
	}
}

/** The four corners of the turned outline, and of its axis-aligned box. */
function cornersOf(s: Shape): { outline: Pt[]; box: Pt[] } {
	const outline = [turn(s, 0, 0), turn(s, s.w, 0), turn(s, s.w, s.h), turn(s, 0, s.h)]
	const xs = outline.map((p) => p.x)
	const ys = outline.map((p) => p.y)
	const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
	return {
		outline,
		box: [
			{ x: l, y: t },
			{ x: r, y: t },
			{ x: r, y: b },
			{ x: l, y: b },
		],
	}
}

/** Darkness of a pixel: the sum of its channels (lower is darker). */
const level = (c: Rgb) => c.r + c.g + c.b

/**
 * The probes of a picture with a red left half and a blue right half, turned by 90 degrees about
 * the centre `c` (spec `export`): red above and to the right, blue below and to the left.
 */
function expectTurnedHalves(at: (p: Pt) => Rgb, c: Pt, label = ''): void {
	const above = at({ x: c.x + 25, y: c.y - 50 })
	const below = at({ x: c.x - 25, y: c.y + 50 })
	expectNear(above, RED, `${label} 50 above, 25 right`)
	expectNear(below, BLUE, `${label} 50 below, 25 left`)
}

test.describe('A turned picture is drawn turned in a PNG', () => {
	test('A picture turned by 30 degrees is drawn turned and whole', async ({ page }) => {
		const img = turnedImage('I', { x: 500, y: 400 }, 200, 100, 30)
		const opened = await openWithPicture(
			page,
			[img],
			new Uint8Array(pngOfHalves(200, 100, [255, 0, 0], [255, 0, 0])),
		)
		const { image, at } = await exportPng(opened, 1)
		const c = centreOf(img)
		expectNear(at(c), RED, 'centre')
		const { outline, box } = cornersOf(img)
		for (const corner of outline) {
			const p = towards(corner, c, 6)
			expectNear(at(p), RED, `inside the outline ${JSON.stringify(p)}`)
		}
		for (const corner of box) {
			const p = towards(corner, c, 6)
			expect(hex(at(p)), `inside the box ${JSON.stringify(p)}`).toBe('#f2f2f2')
		}
		const edge: string[] = []
		for (let x = 0; x < image.w; x++)
			for (let y = 0; y < image.h; y++) {
				if (x !== 0 && y !== 0 && x !== image.w - 1 && y !== image.h - 1) continue
				const i = (y * image.w + x) * 4
				const rgb = { r: image.data[i] ?? 0, g: image.data[i + 1] ?? 0, b: image.data[i + 2] ?? 0 }
				if (!isBoard(rgb)) edge.push(`${x},${y} ${hex(rgb)}`)
			}
		expect(edge.slice(0, 10), `${edge.length} pixels of the edge`).toEqual([])
	})

	test('A picture turned by 90 degrees keeps its ratio', async ({ page }) => {
		const img = turnedImage('I', { x: 500, y: 400 }, 200, 100, 90)
		const opened = await openWithPicture(page, [img], new Uint8Array(pngOfHalves(200, 100)))
		const c = centreOf(img)
		for (const scale of [1, 2] as const) {
			const { at } = await exportPng(opened, scale)
			expectTurnedHalves(at, c, `x${scale}`)
			for (const p of [
				{ x: c.x, y: c.y - 95 },
				{ x: c.x, y: c.y + 95 },
				{ x: c.x - 40, y: c.y },
				{ x: c.x + 40, y: c.y },
			])
				expect(isBoard(at(p)), `x${scale} picture at ${JSON.stringify(p)}`).toBe(false)
			for (const p of [
				{ x: c.x - 60, y: c.y },
				{ x: c.x + 60, y: c.y },
			])
				expect(hex(at(p)), `x${scale} board at ${JSON.stringify(p)}`).toBe('#f2f2f2')
		}
	})

	test('The shadow of a turned picture falls down and to the right', async ({ page }) => {
		const a = turnedImage('A', { x: 400, y: 400 }, 200, 100, 30)
		const b = turnedImage('B', { x: 900, y: 400 }, 200, 100, 180)
		const opened = await openWithPicture(
			page,
			[a, b],
			new Uint8Array(pngOfHalves(200, 100, [255, 0, 0], [255, 0, 0])),
			{ ...NO_SHADOWS, shadows: true },
		)
		const { at } = await exportPng(opened, 1)
		for (const corner of cornersOf(a).box) {
			const p = towards(corner, centreOf(a), 6)
			expect(hex(at(p)), `A inside the box ${JSON.stringify(p)}`).toBe('#f2f2f2')
		}
		for (const s of [a, b]) {
			const m = sideMiddles(s)
			const right = at({ x: m.right.x + 6, y: m.right.y })
			const left = at({ x: m.left.x - 6, y: m.left.y })
			const below = at({ x: m.bottom.x, y: m.bottom.y + 6 })
			const above = at({ x: m.top.x, y: m.top.y - 6 })
			expect(level(right), `${s.id} right ${hex(right)}, left ${hex(left)}`).toBeLessThan(
				level(left) - 6,
			)
			expect(level(below), `${s.id} below ${hex(below)}, above ${hex(above)}`).toBeLessThan(
				level(above) - 6,
			)
		}
	})

	test('A turned card is drawn turned in a PNG', async ({ page }) => {
		await seed(page, { shapes: [], settings: NO_SHADOWS })
		const card = await addCard(page)
		await expect(cardPicture(page, card.id)).toHaveAttribute('data-state', 'loaded')
		await click(page, centreOf(await readShape(page, card.id)))
		expect(await selectedIds(page)).toEqual([card.id])
		await rotateTo(page, card.id, 90, { shift: true })
		const s = await readShape(page, card.id)
		expect(s.angle).toBe(90)
		const { at } = await exportPng(page, 1)
		const c = centreOf(s)
		const m = sideMiddles(s)
		for (const [side, p] of [
			['top', m.top],
			['bottom', m.bottom],
			['right', m.right],
		] as const) {
			const q = towards(p, c, 5)
			expect(isBoard(at(q)), `${side} ${JSON.stringify(q)} ${hex(at(q))}`).toBe(false)
		}
	})

	test('The PNG of a frame draws a turned picture turned', async ({ page }) => {
		const img = turnedImage('I', { x: 640, y: 360 }, 200, 100, 90)
		const opened = await openWithPicture(
			page,
			[frame({ id: 'F', x: 0, y: 0, name: 'Intro' }), img],
			new Uint8Array(pngOfHalves(200, 100)),
		)
		const file = await exportScoped(opened, 'frame', { format: 'png', scale: 1, background: true })
		const image = await decodePng(opened, file.bytes)
		const at = pixelReader(image, { x: 0, y: 0, w: 1280, h: 720 })
		const c = { x: 640, y: 360 }
		expectTurnedHalves(at, c)
		for (const p of [
			{ x: c.x - 60, y: c.y },
			{ x: c.x + 60, y: c.y },
		])
			expect(hex(at(p)), `board at ${JSON.stringify(p)}`).toBe('#f2f2f2')
	})

	test('The PNG of a selection draws a turned picture turned', async ({ page }) => {
		const img = turnedImage('I', { x: 600, y: 400 }, 200, 100, 90)
		const opened = await openWithPicture(
			page,
			[bar('C', undefined, 100, 100, 300, 44), img],
			new Uint8Array(pngOfHalves(200, 100)),
		)
		await click(opened, { x: 600, y: 400 })
		expect(await selectedIds(opened)).toEqual(['I'])
		const file = await exportScoped(opened, 'selection', {
			format: 'png',
			scale: 1,
			background: true,
		})
		const image = await decodePng(opened, file.bytes)
		expect({ w: image.w, h: image.h }).toEqual({ w: 164, h: 264 })
		const c = { x: 600, y: 400 }
		const at = pixelReader(image, { x: c.x - 82, y: c.y - 132, w: 164, h: 264 })
		expectTurnedHalves(at, c)
	})

	test('Every file of all pages draws a turned picture turned', async ({ page }) => {
		const picture = new Uint8Array(pngOfHalves(200, 100))
		const asset = sha256(picture)
		const c = { x: 600, y: 400 }
		const opened = await openFile(
			page,
			buildTtufxV2(
				[
					{ id: 'p1', name: 'A', shapes: [bar('C', undefined, 100, 100, 300, 44)] },
					{ id: 'p2', name: 'B', shapes: [{ ...turnedImage('I', c, 200, 100, 90), asset }] },
				],
				{
					assets: [{ id: asset, mime: 'image/png', size: picture.length }],
					settings: NO_SHADOWS,
				},
				{ assets: { [`${asset}.png`]: picture } },
			),
		)
		await setProperties(opened, { title: 'Plan' })
		await openExport(opened)
		await setExportChoices(opened, { format: 'png', scale: 1, background: true })
		await allPagesCheckbox(opened).check()
		const files = await confirmExportAll(opened, 2)
		expect(files.map((f) => f.name)).toEqual(['Plan-A.png', 'Plan-B.png'])
		const image = await decodePng(opened, (files[1] as { bytes: Uint8Array }).bytes)
		const at = pixelReader(image, {
			x: c.x - image.w / 2,
			y: c.y - image.h / 2,
			w: image.w,
			h: image.h,
		})
		expectTurnedHalves(at, c)
	})

	test('An unturned image is drawn as before', async ({ page }) => {
		const img = { id: 'I', kind: 'image', x: 400, y: 300, w: 200, h: 100, angle: 0 } as Shape
		const opened = await openWithPicture(page, [img], new Uint8Array(pngOfHalves(200, 100)))
		for (const scale of [1, 2] as const) {
			const { box, image, at } = await exportPng(opened, scale)
			const wrong: string[] = []
			for (let py = 0; py < image.h; py++)
				for (let px = 0; px < image.w; px++) {
					const q = {
						x: box.x + ((px + 0.5) * box.w) / image.w,
						y: box.y + ((py + 0.5) * box.h) / image.h,
					}
					const c = at(q)
					const inRows = q.y > 301 && q.y < 399
					const left = inRows && q.x > 401 && q.x < 499
					const right = inRows && q.x > 501 && q.x < 599
					const outside = q.x < 399 || q.x > 601 || q.y < 299 || q.y > 401
					if (left && !near(c, RED)) wrong.push(`left ${px},${py} ${hex(c)}`)
					if (right && !near(c, BLUE)) wrong.push(`right ${px},${py} ${hex(c)}`)
					if (outside && !isBoard(c)) wrong.push(`outside ${px},${py} ${hex(c)}`)
				}
			expect(wrong.slice(0, 10), `x${scale}: ${wrong.length} wrong pixels`).toEqual([])
		}
	})

	test('An unturned card is drawn as before', async ({ page }) => {
		await seed(page, { shapes: [], settings: NO_SHADOWS })
		const card = await addCard(page)
		await expect(cardPicture(page, card.id)).toHaveAttribute('data-state', 'loaded')
		const s = await readShape(page, card.id)
		expect(s.angle ?? 0).toBe(0)
		const pictureHeight = Number(await cardPicture(page, card.id).getAttribute('height'))
		const strip = cardBanner(page, card.id)
		const stripFill = rgbOf((await strip.getAttribute('fill')) ?? '')
		const { at } = await exportPng(page, 1)
		const middle = { x: s.x + s.w / 2, y: s.y + pictureHeight / 2 }
		const inside: Pt[] = [
			{ x: middle.x, y: s.y + 5 },
			{ x: s.x + 5, y: middle.y },
			{ x: s.x + s.w - 5, y: middle.y },
		]
		const outside: Pt[] = [
			{ x: middle.x, y: s.y - 5 },
			{ x: s.x - 5, y: middle.y },
			{ x: s.x + s.w + 5, y: middle.y },
		]
		for (const p of inside) expect(isBoard(at(p)), `inside ${JSON.stringify(p)}`).toBe(false)
		for (const p of outside) expect(hex(at(p)), `outside ${JSON.stringify(p)}`).toBe('#f2f2f2')
		// The strip, under the picture: its two bottom corners, clear of the centred text.
		for (const p of [
			{ x: s.x + 1.5, y: s.y + s.h - 1.5 },
			{ x: s.x + s.w - 1.5, y: s.y + s.h - 1.5 },
		])
			expect(near(at(p), stripFill, 6), `strip ${JSON.stringify(p)} ${hex(at(p))}`).toBe(true)
	})
})
