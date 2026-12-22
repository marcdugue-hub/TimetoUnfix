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

/** Keeps the first text, the first HTML and every picture of the entries of the clipboard. */
export async function readClipboardItems(
	items: readonly ClipboardEntry[],
): Promise<ClipboardContents> {
	const read: ClipboardContents = { text: '', html: '', pictures: [] }
	for (const item of items)
		for (const type of item.types) {
			const blob = await item.getType(type)
			if (!(blob instanceof Blob)) continue
			if (type === 'text/plain' && read.text === '') read.text = await blob.text()
			else if (type === 'text/html' && read.html === '') read.html = await blob.text()
			else if (type.toLowerCase().startsWith('image/'))
				read.pictures.push({ name: '', type, bytes: new Uint8Array(await blob.arrayBuffer()) })
		}
	return read
}
