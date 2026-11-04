import type { ExportFormat } from '../../core-pkg/board'

/** The characters a file name cannot hold on the three systems, and the control characters. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: the control characters are the point
const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f\u007f]/g

/** The longest title taken into a name, in characters. */
const MAX_TITLE = 120

/** The name used when the document has no title. */
export const DEFAULT_NAME = 'diagram'

/**
 * The name an export suggests (spec `export`, "The file is given to the host with a suggested
 * name"): the title of the document, or `diagram`, cleaned of what a file name cannot hold, cut to
 * 120 characters, and the extension of the format.
 */
export function exportFileName(title: string | undefined, format: ExportFormat): string {
	const clean = (title ?? '').trim() === '' ? DEFAULT_NAME : (title ?? '')
	const name = [...clean.replace(FORBIDDEN, '-')].slice(0, MAX_TITLE).join('')
	return `${name}.${format}`
}
