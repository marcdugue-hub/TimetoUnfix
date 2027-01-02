/**
 * Reads a hex field of the Document colors section (spec `document-properties`, change
 * `document-colors`, design D5): `#` and six hexadecimal digits once the surrounding spaces are
 * removed, given back in lower case; an empty field is an empty slot (`''`); anything else is
 * refused (`null`).
 */
export function parseHex(value: string): string | null {
	const trimmed = value.trim()
	if (trimmed === '') return ''
	return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : null
}
