import { expect, type Page, test } from '@playwright/test'
import type { Settings, Shape } from '../src/core-pkg/board'
import {
	addCard,
	buildTtufx,
	cardBanner,
	cardPicture,
	decodePng,
	exportAs,
	NO_SHADOWS,
	openEditor,
	openFile,
	pictureOf,
	pixelReader,
	pngOfHalves,
	readShape,
	seed,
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

test.describe('A turned picture is drawn turned in a PNG', () => {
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
