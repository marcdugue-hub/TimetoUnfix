/**
 * The Teaming Option stamp (cards 111 to 114, section 3 of `docs/business_needs/unfix/07-annotations-du-schema.md`;
 * spec `teaming-options`, design D2): a circle, plain or dashed, four dots inside it and an arrow
 * on each side, long or short. The proportions are editor choices where `docs/business_needs/unfix/` is silent. This
 * module is pure, so that a unit test checks the geometry without a browser; which kind has which
 * axis comes from the table (`Primitive.team`), never from here.
 */

/** The diameter of the circle over the height of the box. */
export const CIRCLE_SHARE = 0.75
/** The diameter of a dot over the diameter of the circle. */
export const DOT_SHARE = 0.16
/** The distance of a dot from the centre over the radius of the circle. */
export const DOT_REACH = 0.5
/** The angle of the first dot, in degrees: the square of the four dots is turned by about 20. */
export const DOT_TURN = 20
/** The length of a dash and of a gap of a dashed circle over the diameter of the circle. */
export const DASH_SHARE = 0.1
/** The width of the outline of the circle over the height of the box. */
export const OUTLINE_SHARE = 0.06
/** A short arrow over a long one. */
export const SHORT_RATIO = 0.4
/** The thickness of the shaft of an arrow over the height of the box. */
export const SHAFT_SHARE = 0.08
/** The length of the head over the height of the box, and at most this share of its arrow. */
export const HEAD_LENGTH_SHARE = 0.3
export const HEAD_MAX_SHARE = 0.6
/** The width of the base of the head over the height of the box. */
export const HEAD_BASE_SHARE = 0.3

export interface Point {
	x: number
	y: number
}

export interface TeamCircle {
	cx: number
	cy: number
	r: number
	/** The length of a dash and of a gap, or `undefined` for a plain outline. */
	dash?: number
	/** The width of the outline. */
	width: number
}

export interface TeamDot {
	cx: number
	cy: number
	r: number
}

export interface TeamArrow {
	side: 'left' | 'right'
	/** Where the arrow leaves the circle, and its point. */
	tail: Point
	tip: Point
	/** The length from the tail to the point. */
	length: number
	/** The thickness of the shaft, the length of the head and the width of its base. */
	shaft: number
	head: number
	headBase: number
}

export interface TeamGeometry {
	circle: TeamCircle
	dots: TeamDot[]
	arrows: TeamArrow[]
}

/**
 * The parts of a stamp in a box of `w` by `h`. The circle is centred, its diameter 0.75 of the
 * height; a long arrow runs from the circle to the edge of the box, a short one is 0.4 of that.
 */
export function teamGeometry(
	w: number,
	h: number,
	dashed: boolean,
	longArrows: boolean,
): TeamGeometry {
	const cx = w / 2
	const cy = h / 2
	const diameter = Math.min(CIRCLE_SHARE * h, w)
	const r = diameter / 2
	const circle: TeamCircle = {
		cx,
		cy,
		r,
		width: OUTLINE_SHARE * h,
		...(dashed && { dash: DASH_SHARE * diameter }),
	}
	const dots = Array.from({ length: 4 }, (_, i) => {
		const angle = ((DOT_TURN + 90 * i) * Math.PI) / 180
		return {
			cx: cx + DOT_REACH * r * Math.cos(angle),
			cy: cy + DOT_REACH * r * Math.sin(angle),
			r: (DOT_SHARE * diameter) / 2,
		}
	})
	const free = Math.max(0, (w - diameter) / 2)
	const length = longArrows ? free : SHORT_RATIO * free
	const head = Math.min(HEAD_LENGTH_SHARE * h, HEAD_MAX_SHARE * length)
	const arrow = (side: 'left' | 'right'): TeamArrow => {
		const sign = side === 'left' ? -1 : 1
		return {
			side,
			tail: { x: cx + sign * r, y: cy },
			tip: { x: cx + sign * (r + length), y: cy },
			length,
			shaft: SHAFT_SHARE * h,
			head,
			headBase: Math.min(HEAD_BASE_SHARE * h, 2 * head),
		}
	}
	return { circle, dots, arrows: [arrow('left'), arrow('right')] }
}
