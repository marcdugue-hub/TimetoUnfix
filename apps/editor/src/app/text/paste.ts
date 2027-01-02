/**
 * The choice of the source of a pasted text (paste-markdown, design D1), shared by the paste on
 * the board and the paste into an open text, so that both give the same text. Pure; types only
 * from `apps/editor/src/core-pkg`, the plain text is read by the codec the caller gives.
 */
import type { RichText } from '../../core-pkg/board'
import type { TextCodec } from './layout'
import { htmlToRichText } from './paste-html'

/** The structure of a paste, and whether it was read from the HTML of the clipboard. */
export interface PastedStructure {
	text: RichText
	html: boolean
}

const blank = (text: RichText): boolean =>
	text.paragraphs.every((p) => p.runs.every((r) => r.text.trim() === ''))

/**
 * The HTML when the clipboard has one that is not a copy of code and gives a text that is not
 * blank; otherwise the plain text, read by the core (Markdown when it holds a construct, as typed
 * otherwise); nothing when what is left is blank.
 */
export function pastedStructure(
	text: string,
	html: string,
	codec: Pick<TextCodec, 'pastedPlain'>,
): PastedStructure | undefined {
	if (html !== '') {
		const converted = htmlToRichText(html)
		if (!converted.code && !blank(converted.text)) return { text: converted.text, html: true }
	}
	if (text.trim() === '') return undefined
	return { text: codec.pastedPlain(text), html: false }
}
