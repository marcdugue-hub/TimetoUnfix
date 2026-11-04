/**
 * What a paste holds, decided from a minimal view of the clipboard data (spec `clipboard`,
 * "Pasting what this application did not copy"). Pure and free of the core: whether a text is a
 * marked copy is a question the caller answers (the core owns the format), so this module imports
 * nothing from `src/core-pkg`.
 */

/** The part of a file of the clipboard that decides whether it is a picture. */
export interface PasteFile {
	name: string
	/** The declared media type; the content decides later, in the import pipeline. */
	type: string
	size: number
}

/** A minimal view of the `DataTransfer` of a `paste` event. */
export interface PasteData<F extends PasteFile = PasteFile> {
	/** The `text/plain` content, or an empty string. */
	text: string
	/** The clipboard carries `text/html`. Read as its plain text only, so this decides nothing. */
	html: boolean
	files: readonly F[]
}

/** What the paste does: the order of priority is the order of these cases. */
export type PastePlan<F extends PasteFile = PasteFile> =
	| { kind: 'copy'; text: string }
	| { kind: 'pictures'; files: F[] }
	| { kind: 'text'; text: string }
	| { kind: 'none' }

/**
 * Decides in the order of the brief: the application's own marked copy (a marked text that cannot
 * be read is still `copy`, so it is never pasted as a text), then the pictures, then a text that
 * is not blank, otherwise nothing. HTML is never read: its plain text, when the clipboard has
 * one, is the text.
 */
export function planPaste<F extends PasteFile>(
	data: PasteData<F>,
	isMarkedCopy: (text: string) => boolean,
): PastePlan<F> {
	if (isMarkedCopy(data.text)) return { kind: 'copy', text: data.text }
	const pictures = data.files.filter((f) => f.type.toLowerCase().startsWith('image/'))
	if (pictures.length > 0) return { kind: 'pictures', files: pictures }
	if (data.text.trim() !== '') return { kind: 'text', text: data.text }
	return { kind: 'none' }
}
