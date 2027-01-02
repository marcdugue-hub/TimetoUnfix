import type { Key } from '../i18n'

/** One swatch of the shared colour palette: its colour and the key of its name in the dictionaries. */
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
 * mistaken for a Crew type, which is how a type is read (V2, `docs/business_needs/unfix/02-lire-le-schema.md`).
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

/** One hue of the shared palette: a strong tone and a light tone, each with the key of its name. */
export interface Hue {
	key: string
	/** For a text, a stroke, a connector and a disc. */
	strong: string
	/** For a fill. */
	light: string
	nameKey: Key
	lightNameKey: Key
}

/**
 * The three neutrals of the shared palette (spec `shape-toolbar`, colors-palette design D1), in
 * the order of the pickers: Black, Grey and White.
 */
export const NEUTRALS: readonly ColorSwatch[] = [
	{ hex: '#000000', nameKey: 'color.black' },
	{ hex: '#6b6b6b', nameKey: 'color.grey' },
	{ hex: WHITE, nameKey: 'color.white' },
]

/**
 * The twelve hues of the shared palette, validated by the owner on 2026-11-04 (issue #138), in the
 * order of the table (colors-palette design D1 and D2). Every strong tone reads at 5.4:1 or more on
 * white and 4.8:1 or more on the board (Indigo and Violet at 7:1), and lies at an OKLab distance of
 * at least 0.12 from each Crew fill, so that a coloured text, stroke or disc is never read as a
 * Crew type (V2, `docs/business_needs/unfix/02-lire-le-schema.md`). `colors.test.ts` guards the three properties.
 */
export const HUES: readonly Hue[] = [
	{
		key: 'red',
		strong: '#bf3a39',
		light: '#ffe2df',
		nameKey: 'color.red',
		lightNameKey: 'color.lightRed',
	},
	{
		key: 'orange',
		strong: '#a85104',
		light: '#fee3d4',
		nameKey: 'color.orange',
		lightNameKey: 'color.lightOrange',
	},
	{
		key: 'ochre',
		strong: '#896301',
		light: '#fbe7c4',
		nameKey: 'color.ochre',
		lightNameKey: 'color.lightOchre',
	},
	{
		key: 'olive',
		strong: '#6a6d00',
		light: '#eaeec8',
		nameKey: 'color.olive',
		lightNameKey: 'color.lightOlive',
	},
	{
		key: 'green',
		strong: '#227901',
		light: '#d9f2d3',
		nameKey: 'color.green',
		lightNameKey: 'color.lightGreen',
	},
	{
		key: 'emerald',
		strong: '#057957',
		light: '#ccf5e1',
		nameKey: 'color.emerald',
		lightNameKey: 'color.lightEmerald',
	},
	{
		key: 'turquoise',
		strong: '#087679',
		light: '#c3f4f6',
		nameKey: 'color.turquoise',
		lightNameKey: 'color.lightTurquoise',
	},
	{
		key: 'blue',
		strong: '#0470a5',
		light: '#d6edfe',
		nameKey: 'color.blue',
		lightNameKey: 'color.lightBlue',
	},
	{
		key: 'indigo',
		strong: '#334fb8',
		light: '#e1e9fe',
		nameKey: 'color.indigo',
		lightNameKey: 'color.lightIndigo',
	},
	{
		key: 'violet',
		strong: '#6c3faf',
		light: '#ece5fe',
		nameKey: 'color.violet',
		lightNameKey: 'color.lightViolet',
	},
	{
		key: 'magenta',
		strong: '#a243a1',
		light: '#fddefb',
		nameKey: 'color.magenta',
		lightNameKey: 'color.lightMagenta',
	},
	{
		key: 'pink',
		strong: '#b63a79',
		light: '#fee0eb',
		nameKey: 'color.pink',
		lightNameKey: 'color.lightPink',
	},
]

/** The fifteen swatches of a colour picker: the three neutrals, then the twelve strong tones. */
export const PICKER_COLORS: readonly ColorSwatch[] = [
	...NEUTRALS,
	...HUES.map((hue) => ({ hex: hue.strong, nameKey: hue.nameKey })),
]

/** The twelve light tones, offered after the fifteen by a picker that asks for a fill (design D4). */
export const LIGHT_COLORS: readonly ColorSwatch[] = HUES.map((hue) => ({
	hex: hue.light,
	nameKey: hue.lightNameKey,
}))
