/** `text` in lower case without its accents (combining marks removed after NFD). */
function folded(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * The search of the documents page (change `documents-page`, design D8): every word of the query
 * is held by the title, ignoring case and accents; a blank query keeps every board.
 */
export function matches(title: string, query: string): boolean {
	const words = folded(query).split(/\s+/).filter(Boolean)
	const held = folded(title)
	return words.every((word) => held.includes(word))
}
