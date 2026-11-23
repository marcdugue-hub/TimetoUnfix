import type { ShapeDef } from '../../core-pkg/board'

/**
 * The one filter that draws every shadow of the board (`shape-shadows`, design D4): black at 15 %,
 * blurred with a standard deviation of 5 document units and offset 4 document units to the right
 * and 4 down, the light from the top left (`shape-shadows`, "Every element casts the same soft
 * shadow, lit from the top left"; change `shadow-direction`). The primitives are in the user
 * space of the shape, so the shadow follows the zoom; the region is generous enough that a thin bar
 * does not clip its own blur.
 */
export const SHADOW_ID = 'shape-shadow'
export const SHADOW_FILTER = `url(#${SHADOW_ID})`
export const SHADOW = {
	dx: 4,
	dy: 4,
	stdDeviation: 5,
	'flood-color': '#000',
	'flood-opacity': 0.15,
}

/** What a shape casts its shadow with: the part of its drawing the filter wraps (design D2). */
export type Body = 'figure' | 'marker' | 'avatar' | 'text' | 'image' | 'legend'

/**
 * The body of a shape of the kind `def`, drawn as a marker or not (design D2), read from the
 * definition and the mode, never from the key: the card of a legend, the picture of a kind that
 * shows an asset, the disc of an avatar, the ring of a marker, the text of a kind whose figure
 * paints nothing (no fill, no outline, no rim: the free text), and the figure of every other kind.
 */
export function bodyOf(def: ShapeDef, marker: boolean): Body {
	if (def.layout) return 'legend'
	if (def.image) return 'image'
	if (def.avatar) return 'avatar'
	if (marker) return 'marker'
	const { style, primitive } = def
	const paintsNothing =
		style.fill === undefined &&
		style.stroke === 'none' &&
		!style.rim &&
		primitive.type !== 'badge' &&
		primitive.type !== 'team'
	return paintsNothing ? 'text' : 'figure'
}

/**
 * The transforms that keep the shadow of a shape turned by `angle` degrees falling down and to the
 * right (`shape-shadows`, "The shadow keeps its direction when the element turns"; design D3 of
 * change `image-shadow-rotation`). A filter works in the user space of the element that refers to
 * it, and the group of a shape is turned: the group that carries the filter is turned back by the
 * angle (`outer`), so that its offset is down and to the right on the board, and holds the body
 * turned by it again (`inner`), so that the body is drawn where it was. An upright shape gets none,
 * and its drawing is the one it had before.
 */
export function shadowTransforms(angle: number): { outer: string; inner: string } | undefined {
	if (angle === 0) return undefined
	return { outer: `rotate(${-angle})`, inner: `rotate(${angle})` }
}
