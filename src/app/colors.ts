import type { Key } from '../i18n'

/** One swatch of the disc palette: its colour and the key of its name in the dictionaries. */
export interface ColorSwatch {
	hex: string
	nameKey: Key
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
