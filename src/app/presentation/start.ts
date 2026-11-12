import type { Box } from './fit'

/** Stub (change `presentation-mode`, design D3). */
export interface StartSlide {
	id: string
	page: string
	x: number
	y: number
	w: number
	h: number
}

export function startSlide(
	_slides: readonly StartSlide[],
	_from: 'first' | 'here',
	_page: string,
	_selection: readonly string[],
	_visible: Box,
): number | null {
	throw new Error('not implemented')
}
