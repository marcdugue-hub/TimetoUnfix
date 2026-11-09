import type { ShapeDef } from '../../core-pkg/board'

/**
 * The one filter that draws every shadow of the board (`shape-shadows`, design D4): black at 15 %,
 * blurred with a standard deviation of 5 document units and offset 3 document units down. The
 * primitives are in the user space of the shape, so the shadow follows the zoom; the region is
 * generous enough that a thin bar does not clip its own blur.
 */
export const SHADOW_ID = 'shape-shadow'
export const SHADOW_FILTER = `url(#${SHADOW_ID})`
export const SHADOW = {
	dx: 0,
	dy: 3,
	stdDeviation: 5,
	'flood-color': '#000',
	'flood-opacity': 0.15,
}

/** What a shape casts its shadow with: the part of its drawing the filter wraps (design D2). */
export type Body = 'figure' | 'marker' | 'avatar' | 'text' | 'image' | 'legend'

/** The body of a shape of the kind `def`, drawn as a marker or not. */
export function bodyOf(_def: ShapeDef, _marker: boolean): Body {
	throw new Error('not implemented')
}
