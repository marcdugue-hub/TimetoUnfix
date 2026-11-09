/**
 * The stroke styles of the outlines the user draws (spec `shapes`, change `shape-style`, design
 * D7): solid, dashed and dotted.
 */

export type StrokeStyle = 'solid' | 'dashed' | 'dotted'

export interface StrokePattern {
	on: number
	off: number
	cap: 'butt' | 'round'
}

export const STROKE_STYLES: Record<StrokeStyle, StrokePattern | null> = {
	solid: null,
	dashed: null,
	dotted: null,
}

export interface DashAttributes {
	dasharray?: string
	linecap?: 'butt' | 'round'
}

export function dashArray(_style: StrokeStyle | undefined, _width: number): DashAttributes {
	throw new Error('not implemented')
}
