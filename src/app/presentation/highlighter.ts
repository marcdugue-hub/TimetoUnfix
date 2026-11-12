import type { View } from './fit'

/** Stub (change `presentation-mode`, design D8). */
export const HIGHLIGHTER_COLOR = '#ffe14d'
export const HIGHLIGHTER_OPACITY = 0.45
export const HIGHLIGHTER_WIDTH = 18

export interface Stroke {
	pageId: string
	width: number
	points: { x: number; y: number }[]
}

export function strokePath(_stroke: Stroke): string {
	throw new Error('not implemented')
}

export class Highlighter {
	begin(_pageId: string, _screen: { x: number; y: number }, _view: View): void {
		throw new Error('not implemented')
	}

	extend(_screen: { x: number; y: number }, _view: View): void {
		throw new Error('not implemented')
	}

	end(): void {
		throw new Error('not implemented')
	}

	erase(): void {
		throw new Error('not implemented')
	}

	strokesOn(_pageId: string): Stroke[] {
		throw new Error('not implemented')
	}

	count(): number {
		throw new Error('not implemented')
	}
}
