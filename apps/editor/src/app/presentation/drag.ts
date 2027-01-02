/**
 * The drag of a slide in the list (change `presentation-sequence`, design D8): where a row dropped
 * at a pointer lands. A pure function, so that the rule is tested without a browser.
 */

/**
 * The place of the slide in the sequence once the row that started at `from` is dropped at
 * `pointerY`, given the vertical middles of the rows in order: the number of the other rows whose
 * middle is above the pointer. A drop at its own place gives `from`.
 */
export function dropIndex(middles: readonly number[], pointerY: number, from: number): number {
	return middles.filter((middle, i) => i !== from && middle < pointerY).length
}
