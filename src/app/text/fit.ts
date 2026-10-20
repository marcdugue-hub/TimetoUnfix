import type { ShapeDef } from '../../core-pkg/board'

/**
 * Fitting the font to the box (rich-post-it, design D5). The font size is derived from the text
 * and the size of the box: it is a view computation, never stored and never in the core, which has
 * no layout. The layout itself is the browser's, behind `ContentMeasure`.
 */

/** How a kind fits its text: the `text` part of its definition. */
export type TextSpec = NonNullable<ShapeDef['text']>

export interface ContentMeasure {
	/** Height of the text laid out at `fontSize` in a content `width`, in document units. */
	height(fontSize: number, width: number): number
	/** Width of the widest word of the text at `fontSize`: the line it needs to stay whole. */
	wordWidth(fontSize: number): number
}

/** The tolerance of a comparison between heights that come from a layout engine. */
const EPSILON = 0.01

/**
 * The largest whole font size, from `minFont` to `maxFont`, at which the text fits the box less
 * the padding. A size at which a word would have to be broken to fit the width does not count,
 * unless the word is broken at the smallest size too (then nothing can keep it whole and only the
 * height decides). When even the smallest does not fit, the smallest. A bisection: the height and
 * the width of a word grow with the font size, so about seven measures are enough.
 */
export function fitFontSize(measure: ContentMeasure, spec: TextSpec, w: number, h: number): number {
	const width = w - 2 * spec.padding
	const height = h - 2 * spec.padding
	let low = Math.round(spec.minFont)
	let high = Math.round(spec.maxFont)
	const wordsCanStayWhole = measure.wordWidth(low) <= width + EPSILON
	const fits = (size: number) =>
		measure.height(size, width) <= height + EPSILON &&
		(!wordsCanStayWhole || measure.wordWidth(size) <= width + EPSILON)
	if (!fits(low)) return low
	if (fits(high)) return high
	// Invariant: `low` fits and `high` does not.
	while (high - low > 1) {
		const mid = Math.floor((low + high) / 2)
		if (fits(mid)) low = mid
		else high = mid
	}
	return low
}

/** The height of a box of width `w` that holds the text at the smallest font size. */
export function neededHeight(measure: ContentMeasure, spec: TextSpec, w: number): number {
	return measure.height(Math.round(spec.minFont), w - 2 * spec.padding) + 2 * spec.padding
}

/** Results of the fit by text and box, so that a text that did not change is not laid out again. */
export class FitCache {
	private readonly entries = new Map<string, number>()

	constructor(private readonly limit = 500) {}

	/** The key of a fit: the text and both sides of the box. The text is last, so it cannot be mistaken for a size. */
	static key(text: string, w: number, h: number): string {
		return `${w}x${h}|${text}`
	}

	get(key: string, compute: () => number): number {
		const known = this.entries.get(key)
		if (known !== undefined) return known
		const value = compute()
		this.entries.set(key, value)
		if (this.entries.size > this.limit) {
			const oldest = this.entries.keys().next().value
			if (oldest !== undefined) this.entries.delete(oldest)
		}
		return value
	}
}
