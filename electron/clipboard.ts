import { MAX_FILE_BYTES } from './ipc'

/** One entry of the clipboard of the system, as Electron's `clipboard.read()` gives it. */
export interface ClipboardEntry {
	readonly types: readonly string[]
	getType(type: string): Promise<unknown>
}

/** What the page gets from a read of the clipboard (change `board-context-menu`, design D5). */
export interface ClipboardContents {
	text: string
	html: string
	pictures: { name: string; type: string; bytes: Uint8Array }[]
}

/**
 * Keeps the first text, the first HTML and every picture of the entries of the clipboard, at most
 * `MAX_FILE_BYTES` in all: an item that would go over is dropped before its bytes are read.
 */
export async function readClipboardItems(
	items: readonly ClipboardEntry[],
): Promise<ClipboardContents> {
	const read: ClipboardContents = { text: '', html: '', pictures: [] }
	let budget = MAX_FILE_BYTES
	for (const item of items)
		for (const type of item.types) {
			const blob = await item.getType(type)
			if (!(blob instanceof Blob) || blob.size > budget) continue
			if (type === 'text/plain' && read.text === '') read.text = await blob.text()
			else if (type === 'text/html' && read.html === '') read.html = await blob.text()
			else if (type.toLowerCase().startsWith('image/'))
				read.pictures.push({ name: '', type, bytes: new Uint8Array(await blob.arrayBuffer()) })
			else continue
			budget -= blob.size
		}
	return read
}
