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
 * height decides). When even the smallest does not fit, the smallest.
 *
 * What fits shrinks as the size grows, so a bisection finds it in about seven measures. `hint` is
 * a size that was the answer for the same text a moment ago (the box of a shape being resized
 * changes a little at each move): the search starts there and doubles its step, which takes two
 * or three measures when the answer is the hint or next to it. The answer is the same with any
 * hint or none.
 */
export function fitFontSize(
	measure: ContentMeasure,
	spec: TextSpec,
	w: number,
	h: number,
	hint?: number,
): number {
	const width = w - 2 * spec.padding
	const height = h - 2 * spec.padding
	const low = Math.round(spec.minFont)
	const high = Math.round(spec.maxFont)
	const wordsCanStayWhole = measure.wordWidth(low) <= width + EPSILON
	const fits = (size: number) =>
		measure.height(size, width) <= height + EPSILON &&
		(!wordsCanStayWhole || measure.wordWidth(size) <= width + EPSILON)
	// Invariant: `lo` fits and `hi` does not (`hi` may be one past the largest size).
	let lo = low
	let hi = high + 1
	const start = hint === undefined ? undefined : Math.min(high, Math.max(low, Math.round(hint)))
	if (start !== undefined && start > low) {
		if (fits(start)) {
			lo = start
			for (let step = 1; ; step *= 2) {
				const next = lo + step
				if (next >= high) {
					if (fits(high)) return high
					hi = high
					break
				}
				if (!fits(next)) {
					hi = next
					break
				}
				lo = next
			}
		} else {
			hi = start
			for (let step = 1; ; step *= 2) {
				const next = hi - step
				if (next <= low) {
					if (!fits(low)) return low
					break
				}
				if (fits(next)) {
					lo = next
					break
				}
				hi = next
			}
		}
	} else {
		if (!fits(low)) return low
		if (fits(high)) return high
		hi = high
	}
	while (hi - lo > 1) {
		const mid = Math.floor((lo + hi) / 2)
		if (fits(mid)) lo = mid
		else hi = mid
	}
	return lo
}

/** The height of a box of width `w` that holds the text at the smallest font size. */
export function neededHeight(measure: ContentMeasure, spec: TextSpec, w: number): number {
	return measure.height(Math.round(spec.minFont), w - 2 * spec.padding) + 2 * spec.padding
}

/** Results of the fit by text and box, so that a text that did not change is not laid out again. */
export class FitCache {
	private readonly entries = new Map<string, number>()

	constructor(private readonly limit = 500) {}

	/**
	 * The key of a fit: both sides of the box, the font and the text. The text is last, so it cannot
	 * be mistaken for a size; the font comes before it, so the same text in two fonts is fitted
	 * apart (spec `text-style`, "The measure and the fit follow the font").
	 */
	static key(text: string, w: number, h: number, font?: string): string {
		return `${w}x${h}|${font ?? ''}|${text}`
	}

	/** Forgets every entry: a font finished loading, so every fit may have used a fallback. */
	clear(): void {
		this.entries.clear()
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
