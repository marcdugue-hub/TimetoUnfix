/**
 * The banner under a card (change `unfix-cards`, design D5): the font size of its one line of
 * text, as a pure function of the text, the width and the height of the strip, so that the board
 * and the export, which draw off screen, give the same line. It is an estimate and not a measure:
 * the average advance of the system fonts the strip is drawn with is taken as 0.6 em, which is
 * wider than the real line of this text, so the line stays inside the strip.
 */

/** The average width of a character, in em. */
export const ADVANCE = 0.6

/** The share of the strip height the text takes. */
const HEIGHT_SHARE = 0.6

/** The empty space kept at each end of the line: 2 percent of the width, 4 units on a default card. */
export function bannerPadding(width: number): number {
	return width * 0.02
}

/** The font size, in document units, of `text` on a strip of `width` by `height`. */
export function bannerFontSize(text: string, width: number, height: number): number {
	const byHeight = height * HEIGHT_SHARE
	const byWidth = (width - 2 * bannerPadding(width)) / (Math.max(1, text.length) * ADVANCE)
	return Math.max(0.05, Math.min(byHeight, byWidth))
}
