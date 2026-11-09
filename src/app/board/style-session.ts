/**
 * The values the shape style bar marks for the selected free shapes (shape-style, design D8, D9).
 */

import type { Shape, ShapeDef } from '../../core-pkg/board'
import type { StrokeStyle } from './strokes'

/** A value every selected shape shares, or `mixed` when they differ. */
export type Shared<T> = T | 'mixed'

export interface ShapeStyleValues {
	stroke: Shared<string>
	fill: Shared<string>
	noFill: boolean
	width: Shared<number>
	dash: Shared<StrokeStyle>
	strokeShown: string
	fillShown: string
	radius: number | undefined
}

export function shapeStyleValues(
	_shapes: readonly Shape[],
	_definitions: readonly ShapeDef[],
): ShapeStyleValues {
	throw new Error('not implemented')
}
