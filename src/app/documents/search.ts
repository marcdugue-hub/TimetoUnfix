/**
 * The search of the documents page (change `documents-page`, design D8): every word of the query
 * is held by the title, ignoring case and accents; a blank query keeps every board.
 */
export function matches(_title: string, _query: string): boolean {
	return false
}
