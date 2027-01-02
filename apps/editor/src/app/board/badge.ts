import type { Stage } from '../../core-pkg/board'

/**
 * The lifecycle badge (A3 to A5, `docs/business_needs/unfix/02-lire-le-schema.md`; spec `lifecycle-badges`, design D4):
 * a dark disc with its number in white and, for the first ten stages, a small round icon touching
 * its edge. The proportions are drawing choices where the norm is silent; this module is pure, so
 * that a unit test checks the geometry without a browser. The colours and icons are the stage
 * table of the model, never written here.
 */

/** The diameter of the disc over the side of the box. */
export const DISC_SHARE = 0.8
/** The diameter of the white disc of the icon over the side of the box. */
export const ICON_SHARE = 0.36
/** The pictogram inside the white disc of the icon, over its diameter. */
export const ICON_GLYPH_SHARE = 0.62
/** The neutral colour of a badge above the last stage (design D1). */
export const NEUTRAL_COLOR = '#333333'
/** The tint of the number. */
export const NUMBER_COLOR = '#ffffff'

export interface Circle {
	cx: number
	cy: number
	r: number
}

export interface BadgeGeometry {
	/** The dark disc. */
	disc: Circle
	/** The white disc of the icon: its centre is the point of the edge of the dark disc at 225 degrees. */
	icon: Circle
}

/**
 * The two circles of a badge in a box of `w` by `h`. The box is a square for a badge; a box that
 * is not keeps the disc round in its smaller side, centred.
 */
export function badgeGeometry(w: number, h: number): BadgeGeometry {
	const side = Math.min(w, h)
	const cx = w / 2
	const cy = h / 2
	const r = (side * DISC_SHARE) / 2
	// Bottom left, on the edge of the dark disc (225 degrees, the y axis down).
	const k = Math.SQRT1_2
	return {
		disc: { cx, cy, r },
		icon: { cx: cx - r * k, cy: cy + r * k, r: (side * ICON_SHARE) / 2 },
	}
}

/**
 * The font size of the number in a disc of radius `r`: 0.5 of the diameter for one or two digits,
 * 0.4 for three, 0.3 for four or more, so that a number of any length stays readable; and never
 * wider than the disc, even for a very long one.
 */
export function numberFontSize(r: number, digits: number): number {
	const diameter = 2 * r
	const share = digits <= 2 ? 0.5 : digits === 3 ? 0.4 : 0.3
	// A bold figure is about 0.62 of its font size wide.
	const fits = (0.9 * diameter) / (Math.max(digits, 1) * 0.62)
	return Math.min(diameter * share, fits)
}

/** The colour of the disc of a number: the stage's, or the neutral one above the last stage. */
export function badgeColor(number: number, stages: readonly Stage[]): string {
	return stageOf(number, stages)?.color ?? NEUTRAL_COLOR
}

/** The stage of a number, or `undefined` above the last stage. */
export function stageOf(number: number, stages: readonly Stage[]): Stage | undefined {
	return stages.find((s) => s.number === number)
}

/** The number a badge shows: the one it stores, or 1 when it stores none. */
export function badgeNumber(stored: number | undefined): number {
	return stored !== undefined && Number.isInteger(stored) && stored >= 1 ? stored : 1
}

/** The two pieces of the name of a badge, for the dictionary: a stage name key and the number. */
export function badgeNameKey(
	number: number,
	stages: readonly Stage[],
): { key: 'badge.name' | 'badge.nameAbove'; stage?: Stage } {
	const stage = stageOf(number, stages)
	return stage ? { key: 'badge.name', stage } : { key: 'badge.nameAbove' }
}

/**
 * Reads what the user typed in the field of the badge toolbar: an integer of 1 or more, of at most
 * four digits (leading zeros allowed: "007" is 7), or `null` for an empty, null or not valid text
 * (spec `lifecycle-badges`, "The toolbar changes the number").
 */
export function parseBadgeNumber(text: string): number | null {
	const trimmed = text.trim()
	if (!/^\d{1,4}$/.test(trimmed)) return null
	const n = Number(trimmed)
	return n >= 1 ? n : null
}
