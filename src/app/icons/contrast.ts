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

export function contrastRatio(_a: string, _b: string): number {
	throw new Error('not implemented')
}

export function oklabDistance(_a: string, _b: string): number {
	throw new Error('not implemented')
}
