import type { Box, View } from './fit'

/** Stub (change `presentation-mode`, design D5). */
export const TRANSITION_MS = 700

/** A running transition: the views and the frame boxes it goes between, and when it started. */
export interface Glide {
	from: View
	to: View
	fromBox: Box
	toBox: Box
	start: number
}

export function ease(_t: number): number {
	throw new Error('not implemented')
}

export function transitionView(
	_from: View,
	_to: View,
	_elapsed: number,
	_screen: { w: number; h: number },
): View {
	throw new Error('not implemented')
}

export function transitionBox(_from: Box, _to: Box, _elapsed: number): Box {
	throw new Error('not implemented')
}

export function jumpToEnd(_glide: Glide): View {
	throw new Error('not implemented')
}
