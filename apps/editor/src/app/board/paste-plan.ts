import type { ClipboardRead } from '../../host'

/**
 * What a paste holds, decided from a minimal view of the clipboard data (spec `clipboard`,
 * "Pasting what this application did not copy"). Pure and free of the core: whether a text is a
 * marked copy is a question the caller answers (the core owns the format), so this module imports
 * nothing from `apps/editor/src/core-pkg`.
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
	/** The `text/html` content, or an empty string. */
	html: string
	files: readonly F[]
}

/** What the paste does: the order of priority is the order of these cases. */
export type PastePlan<F extends PasteFile = PasteFile> =
	| { kind: 'copy'; text: string }
	| { kind: 'pictures'; files: F[] }
	| { kind: 'text'; text: string; html: string }
	| { kind: 'none' }

/**
 * Decides in the order of the brief: the application's own marked copy (a marked text that cannot
 * be read is still `copy`, so it is never pasted as a text), then the pictures, then a text (a
 * plain text that is not blank, or any HTML: its conversion decides later whether it gives a
 * text, paste-markdown design D1), otherwise nothing.
 */
export function planPaste<F extends PasteFile>(
	data: PasteData<F>,
	isMarkedCopy: (text: string) => boolean,
): PastePlan<F> {
	if (isMarkedCopy(data.text)) return { kind: 'copy', text: data.text }
	const pictures = data.files.filter((f) => f.type.toLowerCase().startsWith('image/'))
	if (pictures.length > 0) return { kind: 'pictures', files: pictures }
	if (data.text.trim() !== '' || data.html !== '')
		return { kind: 'text', text: data.text, html: data.html }
	return { kind: 'none' }
}

/**
 * What a paste chosen in a menu holds (change `board-context-menu`, design D5): the read of the
 * clipboard through the host, the pictures as files with their name and type.
 */
export function pasteDataOfRead(read: ClipboardRead): PasteData<File & PasteFile> {
	return {
		text: read.text,
		html: read.html,
		files: read.pictures.map(
			(picture) =>
				new File([picture.bytes as BlobPart], picture.name, { type: picture.type }) as File &
					PasteFile,
		),
	}
}
