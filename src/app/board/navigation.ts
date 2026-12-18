import type { Input, Mods } from '../../core-pkg/board'

/** The navigation mode of the wheel (change `mouse-wheel-zoom`, design D1). */
export type NavigationMode = 'trackpad' | 'mouse'

/** What the page reads of a wheel event: its place on the board, its deltas and its keys. */
export interface WheelFacts {
	x: number
	y: number
	deltaX: number
	deltaY: number
	/** 0 for pixels, 1 for lines (a line is 16 pixels). */
	deltaMode: number
	mods: Mods
	t: number
}

/** The `wheel` input to send for a wheel event in a mode, or `null` when it does nothing. */
export function wheelInput(_mode: NavigationMode, _e: WheelFacts): Input | null {
	throw new Error('not implemented')
}
