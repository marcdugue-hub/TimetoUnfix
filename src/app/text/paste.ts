/**
 * The choice of the source of a pasted text (paste-markdown, design D1), shared by the paste on
 * the board and the paste into an open text. Pure; types only from `src/core-pkg`.
 */
import type { RichText } from '../../core-pkg/board'

/** The structure of a paste, and whether it was read from the HTML of the clipboard. */
export interface PastedStructure {
	text: RichText
	html: boolean
}

export function pastedStructure(
	_text: string,
	_html: string,
	_codec: { pastedPlain(text: string): RichText },
): PastedStructure | undefined {
	throw new Error('not implemented')
}
