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
	/** The permanent Hand tool is on (change `hand-tool`, design D1). */
	tool: boolean
}

/** No Hand, Space up. */
export const HAND_OFF: Hand = { mode: 'off', space: 'up', button: null, tool: false }

export interface SpaceDown {
	/** A repeat of the key held down. */
	repeat: boolean
	/** The focus is on the board, not in a text, a field, a dialog, a menu or a control. */
	eligible: boolean
	/** Another gesture of the board runs (a drag, a rectangle, a finger). */
	gestureRunning: boolean
}

export function spaceDown(hand: Hand, key: SpaceDown): Hand {
	// A repeat, or a Space already down, changes nothing.
	if (key.repeat || hand.space !== 'up') return hand
	// With the tool on, Space is held but changes nothing: its release never turns the tool off.
	if (hand.tool && hand.mode === 'armed') return { ...hand, space: 'held' }
	// Space during another gesture, or with the focus elsewhere, is ignored until pressed again.
	if (!key.eligible || key.gestureRunning || hand.mode !== 'off')
		return { ...hand, space: 'ignored' }
	return { mode: 'armed', space: 'held', button: null, tool: hand.tool }
}

export function spaceUp(hand: Hand): Hand {
	if (hand.mode === 'armed' && !hand.tool) return HAND_OFF
	return { ...hand, space: 'up' }
}

/** A press of `button` over the board: whether the Hand takes it, and its new state. */
export function press(
	hand: Hand,
	button: number,
	opts: { gestureRunning: boolean },
): { hand: Hand; taken: boolean } {
	// While a pan runs, no other press reaches the board.
	if (hand.mode === 'panning') return { hand, taken: true }
	const startsPan =
		(button === 0 && hand.mode === 'armed') || (button === 1 && !opts.gestureRunning)
	if (!startsPan) return { hand, taken: false }
	return { hand: { ...hand, mode: 'panning', button }, taken: true }
}

export function release(hand: Hand, button: number): Hand {
	if (hand.mode !== 'panning' || hand.button !== button) return hand
	// Space still held (and not ignored), or the tool on, keeps the Hand for another drag.
	return hand.space === 'held' || hand.tool
		? { mode: 'armed', space: hand.space, button: null, tool: hand.tool }
		: { mode: 'off', space: hand.space, button: null, tool: false }
}

/** The browser canceled the pointer. */
export function cancel(hand: Hand): Hand {
	// The tool was chosen, not held: it stays on, Space up.
	if (hand.tool) return { mode: 'armed', space: 'up', button: null, tool: true }
	return { mode: 'off', space: hand.space === 'up' ? 'up' : 'ignored', button: null, tool: false }
}

/** The window lost the focus: a `keyup` may never come. */
export function blur(hand: Hand): Hand {
	if (hand.tool) return { mode: 'armed', space: 'up', button: null, tool: true }
	return HAND_OFF
}

/** The cursor over the board: an open hand, a closed hand, or the cursor of before. */
export function handCursor(hand: Hand): 'grab' | 'grabbing' | null {
	if (hand.mode === 'armed') return 'grab'
	if (hand.mode === 'panning') return 'grabbing'
	return null
}

/** Turn the permanent Hand tool on (change `hand-tool`, design D1). */
export function toolOn(hand: Hand): Hand {
	return { ...hand, tool: true, mode: hand.mode === 'off' ? 'armed' : hand.mode }
}

/** Turn the permanent Hand tool off (change `hand-tool`, design D1). */
export function toolOff(hand: Hand): Hand {
	if (hand.mode === 'armed' && hand.space !== 'held') return { ...hand, mode: 'off', tool: false }
	return { ...hand, tool: false }
}
