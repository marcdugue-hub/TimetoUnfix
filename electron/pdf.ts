/** A page to print: an SVG document as text and its size in points. */
export interface PrintPage {
	svg: string
	width: number
	height: number
}

export const PRINT_CSP = ''

export const PRINT_OPTIONS = {}

export function printHtml(_pages: readonly PrintPage[]): string {
	throw new Error('not implemented')
}
