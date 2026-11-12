import type { Box } from './fit'

/**
 * Where the presentation starts (change `presentation-mode`, design D3): a pure function, so that
 * the rule is tested without a browser.
 */

/** What the rule reads of a slide: the id of its frame, its page and its box in document units. */
export interface StartSlide {
	id: string
	page: string
	x: number
	y: number
	w: number
	h: number
}

/** The area of the part of `box` that lies in `visible`, 0 when they do not meet. */
function shownArea(box: StartSlide, visible: Box): number {
	const w = Math.min(box.x + box.w, visible.x + visible.w) - Math.max(box.x, visible.x)
	const h = Math.min(box.y + box.h, visible.y + visible.h) - Math.max(box.y, visible.y)
	return w > 0 && h > 0 ? w * h : 0
}

/**
 * The index of the slide the presentation starts at, or `null` when the sequence is empty.
 * `first` starts at the first slide. `here` starts at the first slide, in the order of the
 * sequence, whose frame is selected; else at the slide of the current page whose frame shows the
 * largest area in `visible` (the visible part of the board, in document units), the earlier one on
 * a tie; else at the first slide of the current page; else at the first slide.
 */
export function startSlide(
	slides: readonly StartSlide[],
	from: 'first' | 'here',
	page: string,
	selection: readonly string[],
	visible: Box,
): number | null {
	if (slides.length === 0) return null
	if (from === 'first') return 0
	const selected = new Set(selection)
	const chosen = slides.findIndex((s) => selected.has(s.id))
	if (chosen >= 0) return chosen
	let best = -1
	let bestArea = 0
	slides.forEach((s, index) => {
		if (s.page !== page) return
		const area = shownArea(s, visible)
		if (area > bestArea) {
			best = index
			bestArea = area
		}
	})
	if (best >= 0) return best
	const onPage = slides.findIndex((s) => s.page === page)
	return onPage >= 0 ? onPage : 0
}
