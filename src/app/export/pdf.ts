import type { FrameRatio } from '../../core-pkg/board'

/** The largest side of a page of a PDF, in points (200 inches). */
export const PDF_MAX_POINTS = 14_400

/** The size of a page of a PDF, in points. */
export interface PageSize {
	width: number
	height: number
}

/** The points of one document unit: a unit is a CSS pixel (96 per inch), a point is 1/72 inch. */
const POINTS_PER_UNIT = 0.75

/**
 * The page of a frame (spec `export`, "The pages of a PDF have the size of their scope", design
 * D4): 960 points wide, its height set by the frame ratio of the document, so that every frame
 * fills its page exactly.
 */
export function framePageSize(ratio: FrameRatio): PageSize {
	return ratio === '4:3' ? { width: 960, height: 720 } : { width: 960, height: 540 }
}

/**
 * The page of the whole drawing or of the selection: the box of the export at 0.75 point per
 * unit, scaled down with its ratio kept when its larger side passes `PDF_MAX_POINTS`.
 */
export function boxPageSize(box: { w: number; h: number }): PageSize {
	const width = box.w * POINTS_PER_UNIT
	const height = box.h * POINTS_PER_UNIT
	const larger = Math.max(width, height)
	const factor = larger > PDF_MAX_POINTS ? PDF_MAX_POINTS / larger : 1
	return { width: width * factor, height: height * factor }
}
