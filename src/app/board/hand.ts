/**
 * The temporary Hand and the middle-button pan (change `mouse-wheel-zoom`, design D4): a pure state
 * machine of the page, with no DOM. The gateway feeds it the keys and the presses and reads back
 * whether a press is taken, which cursor to show, and when the pan ends.
 */

/** Space up, held (it armed or may arm the Hand), or held but ignored until it is pressed again. */
export type HandSpace = 'up' | 'held' | 'ignored'

export interface Hand {
	mode: 'off' | 'armed' | 'panning'
	space: HandSpace
	/** The button that started the running pan, `null` when no pan runs. */
	button: number | null
}

/** No Hand, Space up. */
export const HAND_OFF: Hand = { mode: 'off', space: 'up', button: null }

export interface SpaceDown {
	/** A repeat of the key held down. */
	repeat: boolean
	/** The focus is on the board, not in a text, a field, a dialog, a menu or a control. */
	eligible: boolean
	/** Another gesture of the board runs (a drag, a rectangle, a finger). */
	gestureRunning: boolean
}

export function spaceDown(_hand: Hand, _key: SpaceDown): Hand {
	throw new Error('not implemented')
}

export function spaceUp(_hand: Hand): Hand {
	throw new Error('not implemented')
}

/** A press of `button` over the board: whether the Hand takes it, and its new state. */
export function press(
	_hand: Hand,
	_button: number,
	_opts: { gestureRunning: boolean },
): { hand: Hand; taken: boolean } {
	throw new Error('not implemented')
}

export function release(_hand: Hand, _button: number): Hand {
	throw new Error('not implemented')
}

/** The browser canceled the pointer. */
export function cancel(_hand: Hand): Hand {
	throw new Error('not implemented')
}

/** The window lost the focus: a `keyup` may never come. */
export function blur(_hand: Hand): Hand {
	throw new Error('not implemented')
}

/** The cursor over the board: an open hand, a closed hand, or the cursor of before. */
export function handCursor(_hand: Hand): 'grab' | 'grabbing' | null {
	throw new Error('not implemented')
}
