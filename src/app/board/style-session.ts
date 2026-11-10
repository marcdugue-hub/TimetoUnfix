/**
 * The values the shape style bar marks for the selected free shapes (shape-style, design D8 and
 * D9): each control shows a value only when every selected shape shares it (the default of its
 * kind when it holds none), a colour button shows the colour of the first selected shape, and the
 * slider the radius of the first selected rectangle, or nothing when the selection holds none.
 * Pure: it reads the fields of the shapes and the defaults of their definitions, never a key.
 */

import type { Route, Shape, ShapeDef } from '../../core-pkg/board'
import type { HeadKind } from './arrowheads'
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
	}
}

export interface ConnectorStyleValues {
	stroke: Shared<string>
	dash: Shared<StrokeStyle>
	startHead: Shared<HeadKind>
	endHead: Shared<HeadKind>
	route: Shared<Route>
	strokeShown: string
}

export function connectorStyleValues(
	_shapes: readonly Shape[],
	_definitions: readonly ShapeDef[],
): ConnectorStyleValues {
	throw new Error('not implemented')
}
