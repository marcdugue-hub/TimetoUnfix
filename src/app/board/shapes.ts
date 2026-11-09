/**
 * The figures of the free shapes that are polygons, the diamond and the triangle (spec `shapes`,
 * change `shapes-core`, design D2), as points in the box of the shape, from its top-left corner.
 * Pure functions, so that a unit test checks the geometry without a browser.
 */

import type { ShapeDef } from '../../core-pkg/board'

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
	dash?: 'solid' | 'dashed' | 'dotted'
	radius?: number
	noFill?: boolean
}

/** The SVG dash pattern of a dash style for an outline `width` wide, or none for a solid line. */
export function dashPattern(dash: ShapeStyle['dash'], width: number): string | undefined {
	// Editor choices in multiples of the width (design D4): a dash of three widths and a gap of
	// two; a dot (a round cap on a dash of 0) every two widths.
	if (dash === 'dashed') return `${3 * width} ${2 * width}`
	if (dash === 'dotted') return `0 ${2 * width}`
	return undefined
}

/**
 * The attributes of the figure of a free shape (a kind with a `draw` part): its outline, its
 * width, its dash, its inside and the corner radius of a rectangle, from the fields of the shape
 * and the defaults of its kind (spec `shapes`, "A free shape is drawn black on white by default").
 */
export function freeShapeAttributes(
	def: ShapeDef,
	fill: string | undefined,
	style: ShapeStyle,
	_w: number,
	_h: number,
): Record<string, string | number> {
	const width = style.strokeWidth ?? def.style.strokeWidth
	const attrs: Record<string, string | number> = {
		// The fill never changes the outline, unlike the border of a Post-it.
		stroke: style.stroke ?? def.style.stroke,
		fill: fill !== undefined && fill !== '' ? fill : (def.style.fill ?? 'none'),
		'stroke-width': width,
	}
	const dash = dashPattern(style.dash, width)
	if (dash) attrs['stroke-dasharray'] = dash
	if (style.dash === 'dotted') attrs['stroke-linecap'] = 'round'
	// Only a kind that takes a corner radius draws it (the rectangle).
	if (def.draw?.cornerRadius && style.radius !== undefined && style.radius > 0) {
		attrs.rx = style.radius
		attrs.ry = style.radius
	}
	return attrs
}
