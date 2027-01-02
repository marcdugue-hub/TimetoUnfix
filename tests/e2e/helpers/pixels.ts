import type { Page } from '@playwright/test'

/**
 * Reads rendered pixels of the page, for the two scenarios of `shape-shadows` that no attribute
 * can tell: "The shadow falls on what is behind the shape" and "The shadow follows the zoom".
 *
 * The screenshot is taken in CSS pixels (`scale: 'css'`) and decoded in the page with
 * `createImageBitmap` into a canvas, so no image library is involved and no golden image is
 * compared: the assertions are about darkness only.
 */

export interface Rgb {
	r: number
	g: number
	b: number
}

export interface Box {
	x: number
	y: number
	w: number
	h: number
}

interface Clip {
	x: number
	y: number
	width: number
	height: number
}

interface Pixels {
	width: number
	height: number
	/** RGBA, row by row. */
	data: number[]
}

/** The board colour (V1): what a point reads when nothing is drawn over it. */
export const BOARD: Rgb = { r: 242, g: 242, b: 242 }

/** A channel must fall this far below the board to count as darkened (a very light shadow does not). */
const DARK = 2

async function readPixels(page: Page, clip: Clip): Promise<Pixels> {
	const shot = await page.screenshot({ clip, scale: 'css' })
	const base64 = Buffer.from(shot).toString('base64')
	return page.evaluate(async (data) => {
		const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
		const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
		const canvas = document.createElement('canvas')
		canvas.width = bitmap.width
		canvas.height = bitmap.height
		const context = canvas.getContext('2d')
		if (!context) throw new Error('no 2d context')
		context.drawImage(bitmap, 0, 0)
		const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data
		return { width: bitmap.width, height: bitmap.height, data: Array.from(pixels) }
	}, base64)
}

/** The colour of one CSS pixel of the page, in client coordinates. */
export async function pixelAt(page: Page, point: { x: number; y: number }): Promise<Rgb> {
	const { data } = await readPixels(page, {
		x: Math.round(point.x),
		y: Math.round(point.y),
		width: 1,
		height: 1,
	})
	return { r: data[0] ?? 0, g: data[1] ?? 0, b: data[2] ?? 0 }
}

/**
 * How far the shadow of a shape reaches under it, in CSS pixels: the last row of a 48 pixel strip
 * under `box` that is darker than the board. The strip starts at the bottom edge of the box, so
 * the outline of the shape counts in the measure, and the shadow is read where it falls.
 */
export async function shadowBandUnder(page: Page, box: Box): Promise<number> {
	const width = 4
	const height = 48
	const pixels = await readPixels(page, {
		x: Math.round(box.x + box.w / 2 - width / 2),
		y: Math.round(box.y + box.h),
		width,
		height,
	})
	let band = 0
	for (let row = 0; row < pixels.height; row++) {
		let dark = false
		for (let col = 0; col < pixels.width; col++) {
			const i = (row * pixels.width + col) * 4
			if (
				(pixels.data[i] ?? 0) < BOARD.r - DARK ||
				(pixels.data[i + 1] ?? 0) < BOARD.g - DARK ||
				(pixels.data[i + 2] ?? 0) < BOARD.b - DARK
			) {
				dark = true
			}
		}
		if (dark) band = row + 1
		else if (band > 0) break
	}
	return band
}
