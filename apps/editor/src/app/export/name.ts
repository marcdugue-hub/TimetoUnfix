import type { ExportFormat } from '../../core-pkg/board'
import type { DialogFormat } from './choices'

/** The characters a file name cannot hold on the three systems, and the control characters. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: the control characters are the point
const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f\u007f]/g

/** The longest base taken into a name, in characters. */
const MAX_BASE = 120

/** The name used when the document has neither a title nor a saved file. */
export const DEFAULT_NAME = 'TimeToUnfix'

/**
 * The part a PDF of the presentation adds to the name (design D8): the same in every language, as
 * no file name is translated.
 */
export const PRESENTATION_PART = 'presentation'

/** What a suggested name is made of. */
export interface NameSources {
	/** The title of the document (Properties). */
	title?: string
	/** The name of the file the document was saved in or opened from, `undefined` if never saved. */
	file?: string
	/** A part appended with a hyphen (the page name that `pages-export` will give). */
	extra?: string
}

/** A text cleaned of what a file name cannot hold, trimmed. */
const clean = (text: string): string => text.replace(FORBIDDEN, '-').trim()

/** A file name without its last extension; a leading dot is not an extension (`.hidden`). */
function withoutExtension(file: string): string {
	const dot = file.lastIndexOf('.')
	return dot > 0 ? file.slice(0, dot) : file
}

/**
 * The name an export suggests (spec `export`, "The suggested name of an export follows the
 * document"): the title of the document, else the name of its file without the extension, else
 * `TimeToUnfix`; cleaned of what a file name cannot hold, trimmed, cut to 120 characters, then
 * `-<extra>` when there is an extra part (cleaned the same way, not counted in the 120), and the
 * extension of the format.
 */
export function exportFileName({ title, file, extra }: NameSources, format: DialogFormat): string {
	const candidates = [title ?? '', withoutExtension(file ?? '')]
	let base = DEFAULT_NAME
	for (const candidate of candidates) {
		const cleaned = clean(candidate)
		if (cleaned !== '' && candidate.trim() !== '') {
			base = cleaned
			break
		}
	}
	const cut = [...base].slice(0, MAX_BASE).join('')
	const tail = clean(extra ?? '')
	return `${cut}${tail === '' ? '' : `-${tail}`}.${format}`
}

/**
 * The names of the files of an export of all pages (spec `export`, "The files of all pages are
 * named after the document and the page"; change `pages-export`, design D4): for each page that
 * gives a file, in order, the name of `exportFileName` with the page name as its extra part; a
 * name equal, without regard to case, to one already given gets `-N` before its extension, with
 * the smallest N from 2 that makes it free.
 */
export function exportFileNames(
	sources: Omit<NameSources, 'extra'>,
	pageNames: readonly string[],
	format: ExportFormat,
): string[] {
	const taken = new Set<string>()
	return pageNames.map((pageName) => {
		const name = exportFileName({ ...sources, extra: pageName }, format)
		let free = name
		const stem = name.slice(0, -(format.length + 1))
		for (let n = 2; taken.has(free.toLowerCase()); n += 1) free = `${stem}-${n}.${format}`
		taken.add(free.toLowerCase())
		return free
	})
}
