import { expect, type Locator, type Page, type Response } from '@playwright/test'
import type { Shape } from '../../../apps/editor/src/core-pkg/board'
import { callServer } from './documents'
import { buildTtufxV2, type TtufxPage } from './files'
import { boardFromFile } from './templates'

/**
 * The previews of the boards on the documents page (change `board-thumbnails`, design D6): a board
 * made from a file of pages with their backgrounds, the send of its preview awaited, and the
 * pixels of the preview of a row read in the page.
 */

/** A page of a test board: its id, name, background and shapes. */
export interface PreviewPage {
	id: string
	name: string
	background?: string
	shapes: Shape[]
}

/** Makes a board of the owner of `page` titled `title` holding `pages`, through an import. */
export async function boardOfPages(
	page: Page,
	title: string,
	pages: PreviewPage[],
): Promise<string> {
	const filePages: TtufxPage[] = pages.map((p) => ({
		id: p.id,
		name: p.name,
		shapes: p.shapes,
		...(p.background ? { background: p.background } : {}),
	}))
	const name = await boardFromFile(page, buildTtufxV2(filePages))
	expect((await callServer(page, 'PUT', `/board/${name}/title`, { title })).status).toBe(200)
	return name
}

/** True for a request of `method` to the preview route of `board` (any board when omitted). */
export function isThumbnailRequest(url: string, method: string, wanted: string, board?: string) {
	const path = new URL(url).pathname
	const route =
		board === undefined ? /^\/board\/[^/]+\/thumbnail$/ : new RegExp(`^/board/${board}/thumbnail$`)
	return method === wanted && route.test(path)
}

/** The next answer to a `PUT` of the preview of `board` seen by `page`. */
export function previewSent(page: Page, board: string, timeout = 15_000): Promise<Response> {
	return page.waitForResponse(
		(response) => isThumbnailRequest(response.url(), response.request().method(), 'PUT', board),
		{ timeout },
	)
}

/** The preview link of a board row. */
export function previewOf(row: Locator): Locator {
	return row.getByTestId('board-preview')
}

/** What the picture of the preview of `row` holds: its corner pixels and colours. */
export interface PreviewPixels {
	width: number
	height: number
	natural: { w: number; h: number }
	/** The four corner pixels, `#rrggbb`. */
	corners: string[]
	/** True when a pixel differs clearly from the top-left corner (a shape on the background). */
	distinct: boolean
	/** For each colour asked, whether a pixel has it (within 6 per channel). */
	found: Record<string, boolean>
}

/** Reads the picture of the preview of `row` on a canvas of the page (design D6). */
export async function previewPixels(row: Locator, look: string[] = []): Promise<PreviewPixels> {
	const image = previewOf(row).locator('img')
	await expect(image).toBeVisible()
	await expect
		.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
		.toBeGreaterThan(0)
	return image.evaluate((img: HTMLImageElement, colors: string[]) => {
		const canvas = document.createElement('canvas')
		canvas.width = img.naturalWidth
		canvas.height = img.naturalHeight
		const context = canvas.getContext('2d') as CanvasRenderingContext2D
		context.drawImage(img, 0, 0)
		const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
		const at = (x: number, y: number) => {
			const i = (y * width + x) * 4
			return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0]
		}
		const hex = (rgb: number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
		const parse = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16))
		const corner = at(1, 1)
		let distinct = false
		const found: Record<string, boolean> = Object.fromEntries(colors.map((c) => [c, false]))
		const wanted = colors.map((c) => [c, parse(c)] as const)
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const p = at(x, y)
				if (Math.max(...p.map((v, k) => Math.abs(v - (corner[k] ?? 0)))) > 40) distinct = true
				for (const [name, rgb] of wanted) {
					if (Math.max(...p.map((v, k) => Math.abs(v - (rgb[k] ?? 0)))) <= 6) found[name] = true
				}
			}
		}
		const rect = img.getBoundingClientRect()
		return {
			width: Math.round(rect.width),
			height: Math.round(rect.height),
			natural: { w: img.naturalWidth, h: img.naturalHeight },
			corners: [at(1, 1), at(width - 2, 1), at(1, height - 2), at(width - 2, height - 2)].map(hex),
			distinct,
			found,
		}
	}, look)
}
