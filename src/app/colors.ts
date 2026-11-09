import type { Key } from '../i18n'

/** One swatch of the disc palette: its colour and the key of its name in the dictionaries. */
export interface ColorSwatch {
	hex: string
	nameKey: Key
}

/**
 * One colour of the six a Post-it takes (spec `post-it`, postit-colors design D3): its fill and
 * the key of its name in the dictionaries. The first one, Yellow, carries no hex: it is the
 * default of the kind, written once in `crates/board-model/src/definitions.rs`, and the palette
 * draws its swatch with the colour the definition gives.
 */
export interface PostItColor {
	/** The end of its `data-testid`: `yellow`, `pink`, and so on. */
	key: string
	hex?: string
	nameKey: Key
}

/**
 * The six pastel colours of a Post-it, in the order of the palette (spec `post-it`, design D3):
 * yellow, pink, green, blue, orange and grey. Every one leaves the text of the note, `#1f1f1f`,
 * at a contrast of at least 11.6:1, well above the 7:1 the requirement asks for. They stay much
 * lighter and less saturated than the solid fills of the six Crew types, so that a note is never
 * mistaken for a Crew type, which is how a type is read (V2, `unfix/02-lire-le-schema.md`).
 */
export const POST_IT_COLORS: readonly PostItColor[] = [
	{ key: 'yellow', nameKey: 'postIt.yellow' },
	{ key: 'pink', hex: '#ffd1dc', nameKey: 'postIt.pink' },
	{ key: 'green', hex: '#c7e9b8', nameKey: 'postIt.green' },
	{ key: 'blue', hex: '#bfdcf5', nameKey: 'postIt.blue' },
	{ key: 'orange', hex: '#ffd8a8', nameKey: 'postIt.orange' },
	{ key: 'grey', hex: '#dcdcdc', nameKey: 'postIt.grey' },
]

/** How much of each channel of a fill the border of a Post-it keeps (design D4). */
const DARKER = 0.8
const SIX_DIGIT_HEX = /^#[0-9a-f]{6}$/i

/**
 * The border of a Post-it drawn in `fill` (spec `post-it`, postit-colors design D4): each channel
 * of a `#rrggbb` multiplied by 0.8 and rounded, the same step as the placeholder pair of the kind
 * (1.58:1 between the border and its fill). A value the page cannot read as a six-digit hex (a
 * named CSS colour written by hand) has no tone: the drawing then keeps the border of the kind.
 */
export function darkerTone(fill: string): string | undefined {
	if (!SIX_DIGIT_HEX.test(fill)) return undefined
	const channels = [1, 3, 5].map((i) =>
		Math.round(Number.parseInt(fill.slice(i, i + 2), 16) * DARKER),
	)
	return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/** The white a disc defaults to, and what a pick of White clears the field to (icon-discs, design D1). */
export const WHITE = '#ffffff'

/**
 * The twelve colours of the disc behind a pictogram (spec `shape-toolbar`), four neutrals then
 * eight deep, muted hues, in the order of the table: four columns by three rows.
 *
 * The hues stay in the hue families of the unFIX palette (`unfix/02-lire-le-schema.md`, section 2:
 * ochre for the Value Stream family, olive and forest for the Partnership and Platform families,
 * teal and steel for the Governance family, indigo for the Facilitation family, plum for the
 * Experience family, brick for the Capability family) but much darker and less saturated, so that
 * a disc never reads as the fill of a Crew type, which is how a type is read (V2). The four
 * neutrals are the greys of the kit, in the family of the Turf and of the Lead avatar. The reason
 * is recorded in `design.md` (D9).
 */
export const ICON_COLORS: readonly ColorSwatch[] = [
	{ hex: WHITE, nameKey: 'color.white' },
	{ hex: '#d0d0d0', nameKey: 'color.lightGrey' },
	{ hex: '#757575', nameKey: 'color.grey' },
	{ hex: '#000000', nameKey: 'color.black' },
	{ hex: '#8d4540', nameKey: 'color.brick' },
	{ hex: '#7e5403', nameKey: 'color.ochre' },
	{ hex: '#5c6413', nameKey: 'color.olive' },
	{ hex: '#236e44', nameKey: 'color.forest' },
	{ hex: '#006e6f', nameKey: 'color.teal' },
	{ hex: '#176490', nameKey: 'color.steel' },
	{ hex: '#4e5895', nameKey: 'color.indigo' },
	{ hex: '#7a487c', nameKey: 'color.plum' },
]

/** One hue of the shared palette: a strong tone and a light tone, each with the key of its name. */
export interface Hue {
	key: string
	strong: string
	light: string
	nameKey: Key
	lightNameKey: Key
}

export const NEUTRALS: readonly ColorSwatch[] = []
export const HUES: readonly Hue[] = []
export const PICKER_COLORS: readonly ColorSwatch[] = []
export const LIGHT_COLORS: readonly ColorSwatch[] = []
