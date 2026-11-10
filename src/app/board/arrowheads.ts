/**
 * The arrowheads of a connector (spec `connectors`, change `connector-style`, design D5).
 */

/** A point in document units. */
export interface Pt {
	x: number
	y: number
}

export type HeadKind = 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond'

export const ARROWHEADS = {
	arrow: { length: 0, half: 0 },
	triangle: { length: 0, half: 0 },
	circle: { radius: 0 },
	diamond: { length: 0, half: 0 },
} as const

export const DEFAULT_HEADS = { start: 'none', end: 'none' } as const

/** A head as it is drawn. */
export interface Head {
	shape: Exclude<HeadKind, 'none'>
	filled: boolean
	points: Pt[]
	radius?: number
}

export function headAt(_kind: HeadKind, _tip: Pt, _from: Pt, _width: number): Head | null {
	throw new Error('not implemented')
}

export function headDirections(
	_route: string,
	_points: readonly (readonly [number, number])[],
): { start: [Pt, Pt]; end: [Pt, Pt] } | null {
	throw new Error('not implemented')
}
