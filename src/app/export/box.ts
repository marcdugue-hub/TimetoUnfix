import { headReach } from '../board/arrowheads'
import { SHADOW } from '../board/shadow'

/** A rectangle in document units. */
export interface Rect {
	x: number
	y: number
	w: number
	h: number
}

/**
 * One shape as the export measures it: the box of what its group draws, in document coordinates
 * (turned shapes by their turned outline), and whether it casts the shadow.
 */
export interface Part {
	rect: Rect
	shadow: boolean
	/** The width of the line of a connector, whose arrowheads reach beyond its route. */
	line?: number
	/** The field of the label of a connector, in document coordinates (connector-label, D10). */
	label?: Rect
}

/** The margin around the drawing, in document units (spec `export`, "The file holds the whole drawing"). */
export const MARGIN = 32

/**
 * How far the shadow of a shape reaches beyond it (design D2): three standard deviations of the
 * blur plus the larger of the two offsets, from the constants of the filter the board draws
 * (change `shadow-direction`, design D2: the shadow falls to the right as well as down). One
 * distance on the four sides, which also covers a turned shape (its shadow keeps the direction of
 * the board, design D3 of change `image-shadow-rotation`).
 */
export function shadowExtent(shadow = SHADOW): number {
	return 3 * shadow.stdDeviation + Math.max(Math.abs(shadow.dx), Math.abs(shadow.dy))
}

/**
 * The box of the export: the union of the boxes of all the shapes, each widened by the extent of
 * its shadow or, for a connector, the reach of its arrowheads, plus the margin. `null` for a document with no shape (nothing to export).
 */
export function exportBox(parts: readonly Part[]): Rect | null {
	if (parts.length === 0) return null
	let left = Number.POSITIVE_INFINITY
	let top = Number.POSITIVE_INFINITY
	let right = Number.NEGATIVE_INFINITY
	let bottom = Number.NEGATIVE_INFINITY
	for (const { rect, shadow, line, label } of parts) {
		// The arrowheads of a connector reach beyond its route (connector-style, design D5).
		const reach = Math.max(shadow ? shadowExtent() : 0, line === undefined ? 0 : headReach(line))
		left = Math.min(left, rect.x - reach)
		top = Math.min(top, rect.y - reach)
		right = Math.max(right, rect.x + rect.w + reach)
		bottom = Math.max(bottom, rect.y + rect.h + reach)
		// The label of a connector may reach beyond its route and its heads (connector-label, D10).
		if (label) {
			left = Math.min(left, label.x)
			top = Math.min(top, label.y)
			right = Math.max(right, label.x + label.w)
			bottom = Math.max(bottom, label.y + label.h)
		}
	}
	return {
		x: left - MARGIN,
		y: top - MARGIN,
		w: right - left + 2 * MARGIN,
		h: bottom - top + 2 * MARGIN,
	}
}
