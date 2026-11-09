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
}

/** The SVG dash pattern of a dash style for an outline `width` wide, or none for a solid line. */
export function dashPattern(_dash: ShapeStyle['dash'], _width: number): string | undefined {
	throw new Error('not implemented')
}

/**
 * The attributes of the figure of a free shape (a kind with a `draw` part): its outline, its
 * width, its dash, its inside and the corner radius of a rectangle, from the fields of the shape
 * and the defaults of its kind (spec `shapes`, "A free shape is drawn black on white by default").
 */
export function freeShapeAttributes(
	_def: ShapeDef,
	_fill: string | undefined,
	_style: ShapeStyle,
): Record<string, string | number> {
	throw new Error('not implemented')
}
