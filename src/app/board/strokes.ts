/**
 * The stroke styles of the outlines the user draws (spec `shapes`, change `shape-style`, design
 * D7): solid, dashed and dotted, in one constant that the free shapes read and that the connectors
 * of `connector-style` will read too, so that both offer the same three styles. The lengths are
 * multiples of the stroke width, so that a pattern scales with the thickness (the convention of
 * draw.io, whose dotted line is `1 4` in widths). Pure, so that a unit test reads it.
 */

export type StrokeStyle = 'solid' | 'dashed' | 'dotted'

export interface StrokePattern {
	/** The length of a dash, in stroke widths. */
	on: number
	/** The length of a gap, in stroke widths. */
	off: number
	/** The line ends: a dotted line has round ends, which draw a short dash as a round dot. */
	cap: 'butt' | 'round'
}

export const STROKE_STYLES: Record<StrokeStyle, StrokePattern | null> = {
	solid: null,
	dashed: { on: 10, off: 6, cap: 'butt' },
	dotted: { on: 1, off: 4, cap: 'round' },
}

/** The SVG attributes of a stroke style, as the values of `stroke-dasharray` and `stroke-linecap`. */
export interface DashAttributes {
	dasharray?: string
	linecap?: 'butt' | 'round'
}

/** The dash pattern and the line ends of `style` for an outline `width` wide; none for solid. */
export function dashArray(style: StrokeStyle | undefined, width: number): DashAttributes {
	const pattern = style === undefined ? null : STROKE_STYLES[style]
	if (!pattern) return {}
	return { dasharray: `${pattern.on * width} ${pattern.off * width}`, linecap: pattern.cap }
}
