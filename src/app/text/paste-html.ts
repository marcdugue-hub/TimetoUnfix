/**
 * The HTML converter of a paste (paste-markdown, design D3): the HTML of the clipboard read into
 * an inert document and converted to the text format of the core. Pure; types only from
 * `src/core-pkg`.
 */
import type { RichText } from '../../core-pkg/board'

/** The structure an HTML gives, and whether the HTML is a copy of code. */
export function htmlToRichText(
	_html: string,
	_parse?: (html: string) => Document,
): { text: RichText; code: boolean } {
	throw new Error('not implemented')
}
