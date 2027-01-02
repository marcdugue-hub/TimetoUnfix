import type { Rect } from './box'
import { type ExportSnapshot, pngLayers } from './build'
import { rasterize } from './png'

/**
 * The preview of the first page of a board on the documents page (change `board-thumbnails`,
 * design D1): the size of its PNG, twice the 64 by 40 CSS pixels of a row.
 */
export const THUMBNAIL_SIZE = { w: 320, h: 200 } as const

/** The padding around the content, as a share of its larger side. */
const PADDING = 0.08

/**
 * The box of board units the preview draws for the content box `content`, `null` for a blank
 * page (design D1): the content padded by 8% of its larger side, grown to the 16:10 ratio of the
 * preview around its centre, and to at least 320 by 200 units, so that a tiny drawing is not
 * magnified beyond the scale 1.
 */
export function thumbnailBox(content: Rect | null): Rect | null {
	if (!content) return null
	const pad = PADDING * Math.max(content.w, content.h)
	const ratio = THUMBNAIL_SIZE.w / THUMBNAIL_SIZE.h
	let w = content.w + 2 * pad
	let h = content.h + 2 * pad
	if (w / h > ratio) h = w / ratio
	else w = h * ratio
	w = Math.max(w, THUMBNAIL_SIZE.w)
	h = Math.max(h, THUMBNAIL_SIZE.h)
	const cx = content.x + content.w / 2
	const cy = content.y + content.h / 2
	return { x: cx - w / 2, y: cy - h / 2, w, h }
}

/**
 * The PNG of the preview from a snapshot of the first page taken on its preview box (design D1):
 * the layers of a PNG export, with the page's background and without the grid, at 320 by 200.
 */
export async function buildThumbnail(snapshot: ExportSnapshot): Promise<Uint8Array> {
	const layers = await pngLayers(snapshot, { background: true, grid: false })
	return rasterize(layers, snapshot.box, THUMBNAIL_SIZE)
}
