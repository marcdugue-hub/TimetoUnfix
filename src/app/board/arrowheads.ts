/**
 * The arrowheads of a connector (spec `connectors`, change `connector-style`, design D5): none, an
 * open arrow of two strokes, a filled triangle, a filled circle and a filled diamond, sized in
 * multiples of the width of the line so that a head scales with it, its tip on the end point and
 * pointing along the line where it reaches that end. One constant read by the board, the exports
 * and the samples of the bar. Pure, so that a unit test reads the geometry without a browser.
 */

/** A point in document units. */
export interface Pt {
	x: number
	y: number
}

export type HeadKind = 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond'

/**
 * The sizes of the heads, in widths `w` of the line: `length` back along the line from the tip,
 * `half` on each side of it. The circle has its centre `radius` back, so that it touches the end
 * point; the diamond has its side vertices at half its length.
 */
export const ARROWHEADS = {
	arrow: { length: 5, half: 2.5 },
	triangle: { length: 5, half: 2.5 },
	circle: { radius: 2 },
	diamond: { length: 6, half: 2.5 },
} as const

/** The heads of a connector that holds none: no head at the start, the open arrow at the end. */
export const DEFAULT_HEADS = { start: 'none', end: 'arrow' } as const satisfies Record<
	'start' | 'end',
	HeadKind
>

/**
 * A head as it is drawn, in document units: its vertices (the open arrow: one end of a stroke, the
 * tip, the other end; the triangle and the diamond: from the tip around), or the centre and the
 * radius of the circle.
 */
export interface Head {
	shape: Exclude<HeadKind, 'none'>
	filled: boolean
	points: Pt[]
	radius?: number
}

/** Below this, two coordinates are the same point. */
const SAME = 1e-9

/**
 * The head `kind` with its tip on `tip`, pointing along the line that comes from `from`, for a
 * line `width` wide. None for `none` and when the two points are the same (no direction).
 */
export function headAt(kind: HeadKind, tip: Pt, from: Pt, width: number): Head | null {
	if (kind === 'none') return null
	const dx = tip.x - from.x
	const dy = tip.y - from.y
	const length = Math.hypot(dx, dy)
	if (length <= SAME) return null
	// The unit vector along the line towards the tip, and its normal.
	const u = { x: dx / length, y: dy / length }
	const n = { x: -u.y, y: u.x }
	const at = (back: number, side: number): Pt => ({
		x: tip.x - back * width * u.x + side * width * n.x,
		y: tip.y - back * width * u.y + side * width * n.y,
	})
	switch (kind) {
		case 'arrow': {
			const { length: l, half } = ARROWHEADS.arrow
			return { shape: 'arrow', filled: false, points: [at(l, -half), tip, at(l, half)] }
		}
		case 'triangle': {
			const { length: l, half } = ARROWHEADS.triangle
			return { shape: 'triangle', filled: true, points: [tip, at(l, -half), at(l, half)] }
		}
		case 'circle': {
			const { radius } = ARROWHEADS.circle
			return { shape: 'circle', filled: true, points: [at(radius, 0)], radius: radius * width }
		}
		case 'diamond': {
			const { length: l, half } = ARROWHEADS.diamond
			return {
				shape: 'diamond',
				filled: true,
				points: [tip, at(l / 2, -half), at(l, 0), at(l / 2, half)],
			}
		}
	}
}

const same = (a: Pt, b: Pt) => Math.abs(a.x - b.x) <= SAME && Math.abs(a.y - b.y) <= SAME

/**
 * The tip and the point the line comes from at each end of a route: the first and the last segment
 * of nonzero length of an elbow or a straight route, and for a curve its tangent at each end (from
 * the first control point to the start, from the second control point to the end), the chord when
 * a control point lies on its end. None when the route has no length.
 */
export function headDirections(
	route: string | undefined,
	points: readonly (readonly [number, number])[],
): { start: [Pt, Pt]; end: [Pt, Pt] } | null {
	const p = points.map(([x, y]) => ({ x, y }))
	const first = p[0]
	const last = p[p.length - 1]
	if (!first || !last) return null
	if (route === 'curve' && p.length === 4) {
		const [p0, c1, c2, p3] = p as [Pt, Pt, Pt, Pt]
		if (same(p0, p3)) return null
		return {
			start: [p0, same(c1, p0) ? p3 : c1],
			end: [p3, same(c2, p3) ? p0 : c2],
		}
	}
	const after = p.find((q) => !same(q, first))
	const before = [...p].reverse().find((q) => !same(q, last))
	if (!after || !before) return null
	return { start: [first, after], end: [last, before] }
}

/**
 * How far a head reaches beyond the route of a line `width` wide, in document units (design D5): the
 * widest head is 2.5 widths on each side of the line, and its outline adds half a width.
 */
export function headReach(width: number): number {
	const half = Math.max(ARROWHEADS.arrow.half, ARROWHEADS.triangle.half, ARROWHEADS.diamond.half)
	return (half + 0.5) * width
}
