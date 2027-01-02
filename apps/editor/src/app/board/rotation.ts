/**
 * The trigonometry of a turned box, for the page (spec `rotation`, design D3): the one place the
 * page agrees with the core. It holds no rule: which kinds turn, where the handle sits and what a
 * gesture does are decided by the core. A box is placed at `(x, y)`, turned about that point by
 * `angle` degrees, clockwise on the screen, and its local point `(u, v)` lives in `0..w × 0..h`.
 */
export interface TurnedBox {
	x: number
	y: number
	w: number
	h: number
	/** The angle in degrees, clockwise, absent meaning 0. */
	angle?: number
}

export interface TurnedPoint {
	x: number
	y: number
}

const DEGREES = 180 / Math.PI

/** The radians of an angle in degrees, clockwise on the screen (y pointing down). */
export function radiansOf(degrees: number): number {
	return degrees / DEGREES
}

/** The world centre of the drawn box: the point a rotation keeps fixed. */
export function centerOf(b: TurnedBox): TurnedPoint {
	const t = radiansOf(b.angle ?? 0)
	const cos = Math.cos(t)
	const sin = Math.sin(t)
	const hw = b.w / 2
	const hh = b.h / 2
	return { x: b.x + hw * cos - hh * sin, y: b.y + hw * sin + hh * cos }
}

/** A point of the shape's own frame, measured from its origin, in the world. */
export function turnedPoint(b: TurnedBox, local: TurnedPoint): TurnedPoint {
	const t = radiansOf(b.angle ?? 0)
	const cos = Math.cos(t)
	const sin = Math.sin(t)
	return {
		x: b.x + local.x * cos - local.y * sin,
		y: b.y + local.x * sin + local.y * cos,
	}
}

/** The four corners of the turned box, from the top-left one and clockwise on the screen. */
export function cornersOf(b: TurnedBox): TurnedPoint[] {
	return [
		turnedPoint(b, { x: 0, y: 0 }),
		turnedPoint(b, { x: b.w, y: 0 }),
		turnedPoint(b, { x: b.w, y: b.h }),
		turnedPoint(b, { x: 0, y: b.h }),
	]
}

/** The axis-aligned box of the turned outline: what a toolbar, a guide and a magnet read. */
export function boundsOf(b: TurnedBox): { x: number; y: number; w: number; h: number } {
	let left = Number.POSITIVE_INFINITY
	let top = Number.POSITIVE_INFINITY
	let right = Number.NEGATIVE_INFINITY
	let bottom = Number.NEGATIVE_INFINITY
	for (const p of cornersOf(b)) {
		left = Math.min(left, p.x)
		top = Math.min(top, p.y)
		right = Math.max(right, p.x)
		bottom = Math.max(bottom, p.y)
	}
	return { x: left, y: top, w: right - left, h: bottom - top }
}
