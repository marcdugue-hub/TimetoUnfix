/**
 * The drawing of a connector (spec `connectors`, change `connectors-model`, design D12, and change
 * `connector-style`, design D5 and D6): an open line through the points of its route, or one cubic
 * curve for a curve route, with no fill, sharp corners, in the stroke colour, the width in document
 * units and the dash style of the shape over the defaults of its kind (black, 2, solid), read from
 * the same fields as a free shape, and the arrowhead of each end drawn over the line, in the line
 * colour and always solid. Pure functions, so that a unit test checks them without a browser.
 */

import type { Route, Shape, ShapeDef } from '../../core-pkg/board'
import { DEFAULT_HEADS, type HeadKind, headAt, headDirections, type Pt } from './arrowheads'
import type { ShapeStyle } from './shapes'
import { dashArray } from './strokes'

/**
 * The `d` of the path of the line through `points` (document units), relative to `origin`, the
 * corner of the box of the route, where the group of the shape is placed. A curve route is one
 * cubic curve from its start to its end through its two control points, and an edited curve one
 * cubic curve per pair of consecutive knots.
 */
export function connectorPath(
	points: readonly (readonly [number, number])[],
	origin: { x: number; y: number },
	route?: Route,
): string {
	const at = ([x, y]: readonly [number, number]) => `${x - origin.x} ${y - origin.y}`
	const [p0] = points
	if (route === 'curve' && p0 && points.length >= 4 && (points.length - 1) % 3 === 0) {
		// One cubic segment per pair of knots (change `edit-bezier-connectors`, design D2).
		const segments: string[] = []
		for (let i = 1; i + 2 < points.length; i += 3) {
			const [c1, c2, p] = [points[i], points[i + 1], points[i + 2]]
			if (c1 && c2 && p) segments.push(`C ${at(c1)} ${at(c2)} ${at(p)}`)
		}
		return `M ${at(p0)} ${segments.join(' ')}`
	}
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

/**
 * One arrowhead of a connector as it is drawn: the end it is at, its kind, its element and its
 * attributes relative to the corner of the box of the route, and its vertices in document units
 * (the centre of a circle), which the board writes for a test to read.
 */
export interface HeadPart {
	end: 'start' | 'end'
	kind: HeadKind
	tag: 'path' | 'polygon' | 'circle'
	attrs: Record<string, string | number>
	points: Pt[]
}

/**
 * The arrowheads of a connector (design D5): the one it holds at each end, or the default one (no
 * head at the start, the open arrow at the end), with its tip on the end point and pointing along
 * the line there, sized by the width of the line, in its colour and never dashed. The open arrow
 * is two strokes with round ends and joins; a filled head is filled and outlined in the line colour
 * with round joins, so that the end of the line is hidden under it. None at an end of a route with
 * no length.
 */
export function connectorHeads(
	def: ShapeDef,
	shape: Pick<Shape, 'x' | 'y' | 'stroke' | 'strokeWidth' | 'connector'>,
): HeadPart[] {
	const c = shape.connector
	if (!c) return []
	const directions = headDirections(c.route, c.points ?? [])
	if (!directions) return []
	const width = shape.strokeWidth ?? def.style.strokeWidth
	const color = shape.stroke ?? def.style.stroke
	const rel = (p: Pt) => `${p.x - shape.x} ${p.y - shape.y}`
	const parts: HeadPart[] = []
	for (const end of ['start', 'end'] as const) {
		const kind: HeadKind = (end === 'start' ? c.startHead : c.endHead) ?? DEFAULT_HEADS[end]
		const [tip, from] = directions[end]
		const head = headAt(kind, tip, from, width)
		if (!head) continue
		const paint = { stroke: color, 'stroke-width': width }
		if (head.shape === 'arrow') {
			const [a, b, d] = head.points as [Pt, Pt, Pt]
			parts.push({
				end,
				kind,
				tag: 'path',
				attrs: {
					d: `M ${rel(a)} L ${rel(b)} L ${rel(d)}`,
					...paint,
					fill: 'none',
					'stroke-linecap': 'round',
					'stroke-linejoin': 'round',
				},
				points: head.points,
			})
		} else if (head.shape === 'circle') {
			const [centre] = head.points as [Pt]
			parts.push({
				end,
				kind,
				tag: 'circle',
				attrs: {
					cx: centre.x - shape.x,
					cy: centre.y - shape.y,
					r: head.radius ?? 0,
					...paint,
					fill: color,
				},
				points: head.points,
			})
		} else {
			parts.push({
				end,
				kind,
				tag: 'polygon',
				attrs: {
					points: head.points.map((p) => `${p.x - shape.x},${p.y - shape.y}`).join(' '),
					...paint,
					fill: color,
					'stroke-linejoin': 'round',
				},
				points: head.points,
			})
		}
	}
	return parts
}

/** A rectangle in document units. */
export interface Box {
	x: number
	y: number
	w: number
	h: number
}

/** The margin of the cut of the line around the field of its label, in document units. */
export const LABEL_CUT = 4

/** The field of the label of a connector, the hole of its cut and the rectangle the mask covers. */
export interface LabelCut {
	field: Box
	hole: Box
	outer: Box
}

/**
 * The field of a label centred on `point`, the hole of the cut of its line (the field grown by 4
 * document units) and the outer rectangle of the mask (the box of the route grown by `reach`), or
 * null for a connector with no measured label (connector-label, design D7).
 */
export function labelCut(
	point: Pt,
	extent: { w: number; h: number } | null,
	routeBox: Box,
	reach: number,
): LabelCut | null {
	if (!extent) return null
	const field = { x: point.x - extent.w / 2, y: point.y - extent.h / 2, w: extent.w, h: extent.h }
	const hole = {
		x: field.x - LABEL_CUT,
		y: field.y - LABEL_CUT,
		w: field.w + 2 * LABEL_CUT,
		h: field.h + 2 * LABEL_CUT,
	}
	const outer = {
		x: routeBox.x - reach,
		y: routeBox.y - reach,
		w: routeBox.w + 2 * reach,
		h: routeBox.h + 2 * reach,
	}
	return { field, hole, outer }
}

/** The width of a laid out label: its widest line, at most `max` (connector-label, design D7). */
export function labelWidth(lineWidths: readonly number[], max = 200): number {
	return Math.min(max, Math.max(0, ...lineWidths))
}
