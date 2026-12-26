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

/** The recorded `wheel` input of the core. */
export type WheelInput = Extract<Input, { type: 'wheel' }>

/** The `wheel` input to send for a wheel event in a mode, or `null` when it does nothing. */
export function wheelInput(mode: NavigationMode, e: WheelFacts): WheelInput | null {
	const lines = e.deltaMode === 1 ? 16 : 1
	const dx = e.deltaX * lines
	const dy = e.deltaY * lines
	const at = { type: 'wheel' as const, x: e.x, y: e.y, t: e.t }
	if (mode === 'trackpad') return { ...at, dx, dy, mods: e.mods }
	// Mouse: the vertical delta zooms as Ctrl with the wheel does, the horizontal one is ignored.
	if (dy === 0) return null
	return { ...at, dx: 0, dy, mods: { ...e.mods, ctrl: true } }
}

/** The key of the mode in the storage of the local profile. */
const NAVIGATION_KEY = 'ttufx.navigation'

/** The mode stored in the local profile, Trackpad when none can be read (design D2). */
export function readNavigation(storage: Storage | null): NavigationMode {
	try {
		return storage?.getItem(NAVIGATION_KEY) === 'mouse' ? 'mouse' : 'trackpad'
	} catch {
		return 'trackpad'
	}
}

/** Stores the mode in the local profile; a storage that refuses is ignored (design D2). */
export function writeNavigation(storage: Storage | null, mode: NavigationMode): void {
	try {
		storage?.setItem(NAVIGATION_KEY, mode)
	} catch {
		// A blocked storage: the mode still holds for the open page.
	}
}
