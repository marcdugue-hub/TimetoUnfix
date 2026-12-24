import type { Rect } from './box'

/**
 * The preview of the first page of a board on the documents page (change `board-thumbnails`,
 * design D1): the size of its PNG, twice the 64 by 40 CSS pixels of a row.
 */
export const THUMBNAIL_SIZE = { w: 320, h: 200 } as const

/** The box of board units the preview draws for the content box `content`; `null` for none. */
export function thumbnailBox(_content: Rect | null): Rect | null {
	return null
}
