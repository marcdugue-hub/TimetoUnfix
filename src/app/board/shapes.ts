/**
 * The figures of the free shapes that are polygons, the diamond and the triangle (spec `shapes`,
 * change `shapes-core`, design D2), as points in the box of the shape, from its top-left corner.
 * Pure functions, so that a unit test checks the geometry without a browser.
 */

import type { ShapeDef } from '../../core-pkg/board'
import { dashArray, type StrokeStyle } from './strokes'

export interface Point {
	x: number
	y: number
}

/** The points of the polygon of `primitive` in a box of `w` by `h`. */
export function polygonPoints(primitive: 'diamond' | 'triangle', w: number, h: number): Point[] {
	// The diamond: the middles of the four sides, from the top, clockwise.
	if (primitive === 'diamond')
		return [
			{ x: w / 2, y: 0 },
			{ x: w, y: h / 2 },
			{ x: w / 2, y: h },
			{ x: 0, y: h / 2 },
		]
	// The triangle: the apex at the middle of the top side, the base along the bottom side.
	return [
		{ x: w / 2, y: 0 },
		{ x: w, y: h },
		{ x: 0, y: h },
	]
}

/** The points of a polygon as the `points` attribute of an SVG polygon. */
export function pointsAttribute(points: readonly Point[]): string {
	return points.map((p) => `${p.x},${p.y}`).join(' ')
}

/** The style fields a free shape may hold (spec `shapes`, design D4). Absent is the default. */
export interface ShapeStyle {
	stroke?: string
	strokeWidth?: number
	dash?: StrokeStyle
	radius?: number
	noFill?: boolean
}

/**
 * The attributes of the figure of a free shape (a kind with a `draw` part) in a box of `w` by `h`:
 * its outline, its width in document units, its dash from the one constant of the stroke styles,
 * its inside (none with no fill) and the corner radius of a rectangle, capped at half of the
 * smaller side, from the fields of the shape and the defaults of its kind (spec `shapes`, "A free
 * shape is drawn black on white by default"; shape-style, design D4, D6 and D7).
 */
export function freeShapeAttributes(
	def: ShapeDef,
	fill: string | undefined,
	style: ShapeStyle,
	w: number,
	h: number,
): Record<string, string | number> {
	const width = style.strokeWidth ?? def.style.strokeWidth
	const inside = fill !== undefined && fill !== '' ? fill : (def.style.fill ?? 'none')
	const attrs: Record<string, string | number> = {
		// The fill never changes the outline, unlike the border of a Post-it.
		stroke: style.stroke ?? def.style.stroke,
		// No fill keeps the fill of the shape for when it is turned back on, and paints nothing.
		fill: style.noFill === true ? 'none' : inside,
		'stroke-width': width,
	}
	const { dasharray, linecap } = dashArray(style.dash, width)
	if (dasharray) attrs['stroke-dasharray'] = dasharray
	if (linecap === 'round') attrs['stroke-linecap'] = linecap
	// Only a kind that takes a corner radius draws it (the rectangle), capped when drawn.
	if (def.draw?.cornerRadius) {
		const radius = Math.min(style.radius ?? def.draw.radius, w / 2, h / 2)
		if (radius > 0) {
			attrs.rx = radius
			attrs.ry = radius
		}
	}
	return attrs
}
