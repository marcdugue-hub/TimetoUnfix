import type { Document, Size } from '../core-pkg/board'
import { ZOOM_MAX, ZOOM_MIN } from './zoom'

/**
 * The document and the view of a window opened without a file (change `starter-board`, design D1
 * and D2). Pure functions: no React and no value from the core, so that the starting document and
 * the framing arithmetic are tested alone.
 */

/** The margin, in screen pixels, that the starting Base keeps from the edge of the board area. */
export const STARTER_MARGIN = 32

/** The identity of the only shape of the starting document. */
const STARTER_ID = 'base-0'

/**
 * One Fully Integrated Base (the `base` row of the table) at the document origin, with the size
 * of its kind. Its history is empty: it is initial state, not a gesture (design D6).
 */
export function starterDocument(size: Size): Document {
	return {
		shapes: [{ id: STARTER_ID, kind: 'base', x: 0, y: 0, w: size.w, h: size.h }],
		// The next Base created by the id issuer is `base-1`, as after any other first shape.
		nextId: 1,
	}
}

/** The `setCamera` input that frames the starting Base: the document point at the centre, zoom. */
export interface StarterFrame {
	centerX: number
	centerY: number
	zoom: number
}

/**
 * Frames the Base of `size` in a board area of the given size, in screen pixels: 100 % when it
 * fits with the margin on each side, otherwise the largest zoom that fits, and never more than
 * 100 %. The camera bounds win when the area is too small for the margin (design D2).
 */
export function starterFrame(areaWidth: number, areaHeight: number, size: Size): StarterFrame {
	const fit = Math.min(
		1,
		(areaWidth - 2 * STARTER_MARGIN) / size.w,
		(areaHeight - 2 * STARTER_MARGIN) / size.h,
	)
	return {
		centerX: size.w / 2,
		centerY: size.h / 2,
		zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fit)),
	}
}
