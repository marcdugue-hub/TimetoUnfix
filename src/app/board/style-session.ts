/**
 * The values the shape style bar marks for the selected free shapes (shape-style, design D8 and
 * D9): each control shows a value only when every selected shape shares it (the default of its
 * kind when it holds none), a colour button shows the colour of the first selected shape, and the
 * slider the radius of the first selected rectangle, or nothing when the selection holds none.
 * Pure: it reads the fields of the shapes and the defaults of their definitions, never a key.
 */

import type { Route, Shape, ShapeDef } from '../../core-pkg/board'
import { DEFAULT_HEADS, type HeadKind } from './arrowheads'
import type { StrokeStyle } from './strokes'

/** A value every selected shape shares, or `mixed` when they differ. */
export type Shared<T> = T | 'mixed'

export interface ShapeStyleValues {
	stroke: Shared<string>
	fill: Shared<string>
	/** True when every selected shape has no fill. */
	noFill: boolean
	width: Shared<number>
	dash: Shared<StrokeStyle>
	/** The stroke of the first selected shape, which the stroke button shows. */
	strokeShown: string
	/** The fill of the first selected shape, which the fill button shows. */
	fillShown: string
	/** The radius of the first selected rectangle, or none when the selection holds none. */
	radius: number | undefined
	/**
	 * The slot of the document colours every selected stroke references, or none when they
	 * reference different slots or some none (change `document-colors`, design D7).
	 */
	strokeSlot?: number
	/** The slot every selected fill references, under the same rule. */
	fillSlot?: number
}

/**
 * The slot of the document colours that every shape references for one field, or none when they
 * reference different slots or some none (change `document-colors`, design D7).
 */
export function commonSlot(
	shapes: readonly Shape[],
	field: 'textColor' | 'iconFill' | 'stroke' | 'fill',
): number | undefined {
	const first = shapes[0]?.colorRefs?.[field] ?? undefined
	if (first === undefined) return undefined
	return shapes.every((s) => s.colorRefs?.[field] === first) ? first : undefined
}

function shared<T>(values: readonly T[]): Shared<T> {
	const [first] = values
	return values.every((v) => v === first) ? (first as T) : 'mixed'
}

export function shapeStyleValues(
	shapes: readonly Shape[],
	definitions: readonly ShapeDef[],
): ShapeStyleValues {
	const resolved = shapes.map((s) => {
		const def = definitions.find((d) => d.key === s.kind)
		return {
			stroke: s.stroke ?? def?.style.stroke ?? '#000000',
			fill: s.fill ?? def?.style.fill ?? '#ffffff',
			width: s.strokeWidth ?? def?.style.strokeWidth ?? 3,
			dash: s.dash ?? 'solid',
			noFill: s.noFill === true,
			radius: def?.draw?.cornerRadius ? (s.radius ?? def.draw.radius) : undefined,
		}
	})
	const first = resolved[0]
	return {
		stroke: shared(resolved.map((r) => r.stroke)),
		fill: shared(resolved.map((r) => r.fill)),
		noFill: resolved.length > 0 && resolved.every((r) => r.noFill),
		width: shared(resolved.map((r) => r.width)),
		dash: shared(resolved.map((r) => r.dash)),
		strokeShown: first?.stroke ?? '#000000',
		fillShown: first?.fill ?? '#ffffff',
		radius: resolved.find((r) => r.radius !== undefined)?.radius,
		strokeSlot: commonSlot(shapes, 'stroke'),
		fillSlot: commonSlot(shapes, 'fill'),
	}
}

/**
 * The values the connector style bar marks for the selected connectors (connector-style, design D7
 * and D8): each shared by every selected connector or `mixed`, the default when a connector holds
 * none (Black, solid, no head at the start, the open arrow at the end, the elbow route), and the
 * colour of the first selected connector, which the line color button shows.
 */
export interface ConnectorStyleValues {
	stroke: Shared<string>
	dash: Shared<StrokeStyle>
	startHead: Shared<HeadKind>
	endHead: Shared<HeadKind>
	route: Shared<Route>
	strokeShown: string
	/** The slot every selected line references, under the rule of `strokeSlot`. */
	lineSlot?: number
	/** Set when a selected connector holds a manual path (change `edit-bezier-connectors`, D7). */
	hasPath?: true
}

export function connectorStyleValues(
	shapes: readonly Shape[],
	definitions: readonly ShapeDef[],
): ConnectorStyleValues {
	const resolved = shapes.map((s) => {
		const def = definitions.find((d) => d.key === s.kind)
		return {
			stroke: s.stroke ?? def?.style.stroke ?? '#000000',
			dash: s.dash ?? 'solid',
			startHead: s.connector?.startHead ?? DEFAULT_HEADS.start,
			endHead: s.connector?.endHead ?? DEFAULT_HEADS.end,
			route: s.connector?.route ?? 'elbow',
		}
	})
	return {
		stroke: shared(resolved.map((r) => r.stroke)),
		dash: shared(resolved.map((r) => r.dash)),
		startHead: shared<HeadKind>(resolved.map((r) => r.startHead)),
		endHead: shared<HeadKind>(resolved.map((r) => r.endHead)),
		route: shared<Route>(resolved.map((r) => r.route)),
		strokeShown: resolved[0]?.stroke ?? '#000000',
		lineSlot: commonSlot(shapes, 'stroke'),
		...(shapes.some(
			(s) => s.connector?.path !== undefined || s.connector?.waypoints !== undefined,
		) && { hasPath: true }),
	}
}
