import type { FrameRatio } from '../../core-pkg/board'

/** The largest side of a page of a PDF, in points (200 inches). */
export const PDF_MAX_POINTS = 14_400

/** The size of a page of a PDF, in points. */
export interface PageSize {
	width: number
	height: number
}

export function framePageSize(_ratio: FrameRatio): PageSize {
	throw new Error('not implemented')
}

export function boxPageSize(_box: { w: number; h: number }): PageSize {
	throw new Error('not implemented')
}
