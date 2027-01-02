import type { Key } from '../../i18n'

/**
 * The fonts a shape may take (spec `text-style`, design D3). The system font is the default and has
 * no key: an absent font, or a key this page does not know (a file written by a newer version),
 * gives `SYSTEM_STACK`. The catalogue is the one table the drawing, the editor and the measure read,
 * so the three cannot disagree.
 */

/** The exact stack of `.rich-text`: the default font of a shape that holds no font. */
export const SYSTEM_STACK =
	'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

export interface FontChoice {
	/** The key stored in the shape: `inter`, `lora`, `caveat` or `jetbrains-mono`. */
	key: string
	/** The name shown in the font menu, translated like every other word of the interface. */
	nameKey: Key
	/** The CSS family, and the Latin name the browser reports. */
	family: string
	/** The family first, backed by the system stack of the text. */
	stack: string
}

const choice = (key: string, nameKey: Key, family: string): FontChoice => ({
	key,
	nameKey,
	family,
	stack: `"${family}", ${SYSTEM_STACK}`,
})

export const FONTS: readonly FontChoice[] = [
	choice('inter', 'font.inter', 'Inter'),
	choice('lora', 'font.lora', 'Lora'),
	choice('caveat', 'font.caveat', 'Caveat'),
	choice('jetbrains-mono', 'font.jetBrainsMono', 'JetBrains Mono'),
]

/** The family of a key, or `undefined` for the system font and for a key the page does not know. */
export function fontFamily(key: string | undefined): string | undefined {
	return FONTS.find((font) => font.key === key)?.family
}

/** The stack to draw and measure a font with; an absent or unknown key gives the system stack. */
export function fontStack(key: string | undefined): string {
	return FONTS.find((font) => font.key === key)?.stack ?? SYSTEM_STACK
}

/** The faces to load, as `document.fonts.load` writes them. Caveat has no italic face. */
const FACES: readonly { family: string; weight: string; style: string }[] = FONTS.flatMap(
	(font) => {
		const faces = [
			{ family: font.family, weight: '400', style: 'normal' },
			{ family: font.family, weight: '700', style: 'normal' },
		]
		if (font.key !== 'caveat') {
			faces.push(
				{ family: font.family, weight: '400', style: 'italic' },
				{ family: font.family, weight: '700', style: 'italic' },
			)
		}
		return faces
	},
)

/**
 * Loads every face of the four fonts and waits for the browser to be done. Called before the first
 * measure, so that a text named in a file is fitted in its real font and not in a fallback.
 *
 * It never rejects: a woff2 that is missing, blocked or cut makes `document.fonts.load` reject with
 * a `NetworkError`, and the board must still start (spec `text-style`, design D3). The system stack
 * draws the text, and the `loadingdone` listener of the gateway refits it if a face arrives later.
 */
export async function loadFonts(): Promise<void> {
	if (typeof document === 'undefined' || !document.fonts) return
	await Promise.all(
		FACES.map((face) =>
			document.fonts
				.load(`${face.style} ${face.weight} 16px "${face.family}"`)
				.catch(() => undefined),
		),
	)
	await document.fonts.ready.catch(() => undefined)
}
