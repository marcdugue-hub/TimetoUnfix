/**
 * The 8-point star of the Investment Horizon annotations (A1, `docs/business_needs/unfix/02-lire-le-schema.md`; spec
 * `investment-stars`, design D2). The figure is a drawing choice where the norm is silent: eight
 * points, the notches between them at `INNER_RATIO` of the outer radius, one point straight up.
 * The letter is not drawn here: it is data of the kind (`ShapeDef.letter`).
 */

/** The radius of the notches over the radius of the points. */
export const INNER_RATIO = 0.7
/** The height of the letter over the height of the box (design D2). */
export const LETTER_SHARE = 0.55

export interface Point {
	x: number
	y: number
}

/**
 * The sixteen vertices of the star inscribed in a box of `w` by `h`, from the top point and
 * clockwise: eight points and the eight notches between them. The star is round in the smaller
 * side, centered in the box.
 */
export function starPoints(w: number, h: number): Point[] {
	const radius = Math.min(w, h) / 2
	const cx = w / 2
	const cy = h / 2
	return Array.from({ length: 16 }, (_, i) => {
		const r = i % 2 === 0 ? radius : radius * INNER_RATIO
		const angle = -Math.PI / 2 + (i * Math.PI) / 8
		return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }
	})
}

/** The `points` attribute of an SVG polygon for the star of a box. */
export function starAttribute(w: number, h: number): string {
	return starPoints(w, h)
		.map((p) => `${p.x},${p.y}`)
		.join(' ')
}

/** The pictogram of the annotations: one star, tinted with the colour of the kind (design D7). */
export const ANNOTATION_ICON = 'star'
