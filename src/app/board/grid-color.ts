/**
 * The color of the dots of the grid on a background (spec `grid-snap`, "The color of the dots
 * follows the background of the page"; change `page-background`, design D6). Pure, shared by the
 * board and the export: a grey whose WCAG contrast ratio with the background is the ratio of the
 * grid grey `#c4c4c4` on the board grey `#f2f2f2`, darker on a light background and lighter on a
 * dark one.
 */

/** The relative luminance of a color `#rrggbb` (WCAG 2.1). */
function luminance(hex: string): number {
	const channel = (i: number) => {
		const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
	}
	return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** A channel of sRGB from a linear value, as a whole number from 0 to 255. */
function encode(linear: number): number {
	const y = Math.min(1, Math.max(0, linear))
	const c = y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055
	return Math.round(c * 255)
}

/** The contrast ratio of the grid on the default board, about 1.558. */
const RATIO = (luminance('#f2f2f2') + 0.05) / (luminance('#c4c4c4') + 0.05)

/** The luminance at which black and white have the same contrast: a darker grey from there up. */
const PIVOT = Math.sqrt(0.05 * 1.05) - 0.05

export function gridDotColor(background: string): string {
	const y = luminance(background)
	const target = y >= PIVOT ? (y + 0.05) / RATIO - 0.05 : RATIO * (y + 0.05) - 0.05
	const channel = encode(target).toString(16).padStart(2, '0')
	return `#${channel}${channel}${channel}`
}
