/**
 * The colour of the pictogram from the colour of the disc behind it (icon-discs, design D4). Two
 * pure functions: the relative luminance of a colour and the rule that turns the pictogram white on
 * a dark disc. The page draws with them and nothing else reads the disc colour.
 */

/** The relative luminance under which a disc counts as dark: the threshold of the brief. */
export const DARK_DISC = 0.4

/** The white that a pictogram takes on a dark disc. */
const WHITE = '#ffffff'

/** A six-digit hexadecimal colour (`#7a487c`), as the application writes them. */
const HEX = /^#([0-9a-f]{6})$/i

/**
 * The relative luminance of a colour, in the sRGB space (the WCAG formula): the three linear
 * channels weighted 0.2126, 0.7152 and 0.0722. A colour that cannot be read is taken as dark
 * (luminance 0), so that its pictogram stays legible; the application only writes six-digit
 * colours, so this concerns a file written by hand.
 */
export function relativeLuminance(color: string): number {
	const hex = HEX.exec(color.trim())?.[1]
	if (!hex) return 0
	const channel = (at: number): number => {
		const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
	}
	return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

/**
 * The colour a pictogram is drawn in: white when the disc is dark, the colour its definition gives
 * it otherwise. A pure function of the two colours, with no state and no drawing.
 */
export function pictogramColor(definitionColor: string, discColor: string): string {
	return relativeLuminance(discColor) < DARK_DISC ? WHITE : definitionColor
}

/**
 * The contrast ratio of two colours (WCAG 2): `(L1 + 0.05) / (L2 + 0.05)` with L1 the lighter
 * relative luminance, so that the result lies between 1 and 21 whatever the order of the arguments
 * (colors-palette, design D2).
 */
export function contrastRatio(a: string, b: string): number {
	const [la, lb] = [relativeLuminance(a), relativeLuminance(b)]
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** The three linear sRGB channels of a six-digit colour, black for a colour that cannot be read. */
function linearChannels(color: string): [number, number, number] {
	const hex = HEX.exec(color.trim())?.[1]
	if (!hex) return [0, 0, 0]
	const channel = (at: number): number => {
		const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
	}
	return [channel(0), channel(2), channel(4)]
}

/** A colour in the OKLab space, with the matrices of Björn Ottosson's reference implementation. */
function oklab(color: string): [number, number, number] {
	const [r, g, b] = linearChannels(color)
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	]
}

/**
 * The Euclidean distance of two colours in the OKLab space (L, a, b): 0 for a colour and itself,
 * 1 between black and white (colors-palette, design D2).
 */
export function oklabDistance(a: string, b: string): number {
	const [pa, pb] = [oklab(a), oklab(b)]
	return Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2])
}
