/**
 * The drawing of a connector (spec `connectors`, change `connectors-model`, design D12): an open
 * line through the points of its route, with no fill and no arrowhead, sharp corners, in the stroke
 * colour, the width in document units and the dash style of the shape over the defaults of its
 * kind (black, 2, solid), read from the same fields as a free shape. Pure functions, so that a
 * unit test checks them without a browser.
 */

import type { Route, Shape, ShapeDef } from '../../core-pkg/board'
import type { HeadKind } from './arrowheads'
import type { ShapeStyle } from './shapes'
import { dashArray } from './strokes'

/**
 * The `d` of the path of the line through `points` (document units), relative to `origin`, the
 * corner of the box of the route, where the group of the shape is placed.
 */
export function connectorPath(
	points: readonly (readonly [number, number])[],
	origin: { x: number; y: number },
	_route?: Route,
): string {
	return points
		.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x - origin.x} ${y - origin.y}`)
		.join(' ')
}

/** The attributes of the line of a connector, from the fields of its shape and its kind. */
export function connectorAttributes(
	def: ShapeDef,
	style: Pick<ShapeStyle, 'stroke' | 'strokeWidth' | 'dash'>,
): Record<string, string | number> {
	const width = style.strokeWidth ?? def.style.strokeWidth
	const attrs: Record<string, string | number> = {
		stroke: style.stroke ?? def.style.stroke,
		'stroke-width': width,
		fill: 'none',
		'stroke-linejoin': 'miter',
	}
	const { dasharray, linecap } = dashArray(style.dash, width)
	if (dasharray) attrs['stroke-dasharray'] = dasharray
	if (linecap === 'round') attrs['stroke-linecap'] = linecap
	return attrs
}

/** One arrowhead of a connector as it is drawn. */
export interface HeadPart {
	end: 'start' | 'end'
	kind: HeadKind
	tag: 'path' | 'polygon' | 'circle'
	attrs: Record<string, string | number>
}

/** The arrowheads of a connector. */
export function connectorHeads(
	_def: ShapeDef,
	_shape: Pick<Shape, 'x' | 'y' | 'stroke' | 'strokeWidth' | 'connector'>,
): HeadPart[] {
	throw new Error('not implemented')
}
