import type { ShapeDef } from '../../core-pkg/board'
import type { ShapeStyle } from './shapes'

/** The path of the line of a connector through `points`, relative to the box origin. */
export function connectorPath(
	_points: readonly (readonly [number, number])[],
	_origin: { x: number; y: number },
): string {
	return ''
}

/** The attributes of the line of a connector. */
export function connectorAttributes(
	_def: ShapeDef,
	_style: Pick<ShapeStyle, 'stroke' | 'strokeWidth' | 'dash'>,
): Record<string, string | number> {
	return {}
}
