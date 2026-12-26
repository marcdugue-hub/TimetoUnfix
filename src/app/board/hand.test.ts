import { describe, expect, it } from 'vitest'
import {
	blur,
	cancel,
	HAND_OFF,
	type Hand,
	handCursor,
	press,
	release,
	type SpaceDown,
	spaceDown,
	spaceUp,
	toolOff,
	toolOn,
} from './hand'

/**
 * The temporary Hand and the middle-button pan as a state machine (change `mouse-wheel-zoom`,
 * design D4; spec `board-interaction`, "Space and a drag pan the board with a temporary Hand" and
 * "A middle-button drag pans the board").
 */

const KEY: SpaceDown = { repeat: false, eligible: true, gestureRunning: false }
const IDLE = { gestureRunning: false }
const PRIMARY = 0
const MIDDLE = 1

const armed = (): Hand => spaceDown(HAND_OFF, KEY)

describe('Space and a drag pan the board with a temporary Hand', () => {
	it('Space on the board arms the Hand', () => {
		expect(armed().mode).toBe('armed')
		expect(handCursor(armed())).toBe('grab')
	})

	it('Space with the focus elsewhere does not arm the Hand', () => {
		const h = spaceDown(HAND_OFF, { ...KEY, eligible: false })
		expect(h.mode).toBe('off')
		expect(handCursor(h)).toBeNull()
	})

	it('Space during a gesture does not arm the Hand until it is pressed again', () => {
		let h = spaceDown(HAND_OFF, { ...KEY, gestureRunning: true })
		expect(h.mode).toBe('off')
		// The gesture ends, Space is still held: the Hand stays off.
		h = press(h, PRIMARY, IDLE).hand
		expect(h.mode).toBe('off')
		h = spaceDown(h, { ...KEY, repeat: true })
		expect(h.mode).toBe('off')
		h = spaceUp(h)
		expect(spaceDown(h, KEY).mode).toBe('armed')
	})

	it('A repeat of Space changes nothing', () => {
		expect(spaceDown(armed(), { ...KEY, repeat: true })).toEqual(armed())
		const off = spaceDown(HAND_OFF, { ...KEY, repeat: true })
		expect(off.mode).toBe('off')
	})

	it('A primary press while armed starts a pan and is taken', () => {
		const { hand, taken } = press(armed(), PRIMARY, IDLE)
		expect(taken).toBe(true)
		expect(hand.mode).toBe('panning')
		expect(hand.button).toBe(PRIMARY)
		expect(handCursor(hand)).toBe('grabbing')
	})

	it('A primary press without Space is not taken', () => {
		const { hand, taken } = press(HAND_OFF, PRIMARY, IDLE)
		expect(taken).toBe(false)
		expect(hand.mode).toBe('off')
	})

	it('Releasing Space while armed turns the Hand off', () => {
		const h = spaceUp(armed())
		expect(h.mode).toBe('off')
		expect(handCursor(h)).toBeNull()
	})

	it('Releasing Space during a pan keeps the pan until the release, then turns off', () => {
		let h = press(armed(), PRIMARY, IDLE).hand
		h = spaceUp(h)
		expect(h.mode).toBe('panning')
		expect(handCursor(h)).toBe('grabbing')
		h = release(h, PRIMARY)
		expect(h.mode).toBe('off')
		expect(handCursor(h)).toBeNull()
	})

	it('A release with Space held goes back to armed', () => {
		const h = release(press(armed(), PRIMARY, IDLE).hand, PRIMARY)
		expect(h.mode).toBe('armed')
		expect(handCursor(h)).toBe('grab')
	})

	it('A press while panning is taken and changes nothing', () => {
		const panning = press(armed(), PRIMARY, IDLE).hand
		const { hand, taken } = press(panning, 2, IDLE)
		expect(taken).toBe(true)
		expect(hand).toEqual(panning)
	})

	it('Focus loss ends the pan and turns the Hand off, Space up', () => {
		const h = blur(press(armed(), PRIMARY, IDLE).hand)
		expect(h).toEqual(HAND_OFF)
		expect(blur(armed())).toEqual(HAND_OFF)
	})

	it('A canceled pointer ends the pan and turns the Hand off until Space is pressed again', () => {
		let h = cancel(press(armed(), PRIMARY, IDLE).hand)
		expect(h.mode).toBe('off')
		expect(handCursor(h)).toBeNull()
		expect(press(h, PRIMARY, IDLE).taken).toBe(false)
		h = spaceUp(h)
		expect(spaceDown(h, KEY).mode).toBe('armed')
	})
})

describe('A middle-button drag pans the board', () => {
	it('A middle press starts a pan without Space', () => {
		const { hand, taken } = press(HAND_OFF, MIDDLE, IDLE)
		expect(taken).toBe(true)
		expect(hand.mode).toBe('panning')
		expect(hand.button).toBe(MIDDLE)
		expect(handCursor(hand)).toBe('grabbing')
	})

	it('A middle press while armed starts a pan', () => {
		expect(press(armed(), MIDDLE, IDLE).hand.mode).toBe('panning')
	})

	it('A middle press during another gesture is not taken', () => {
		const { hand, taken } = press(HAND_OFF, MIDDLE, { gestureRunning: true })
		expect(taken).toBe(false)
		expect(hand.mode).toBe('off')
	})

	it('The middle release ends the pan', () => {
		const h = release(press(HAND_OFF, MIDDLE, IDLE).hand, MIDDLE)
		expect(h).toEqual(HAND_OFF)
	})

	it('A release of another button does not end the pan', () => {
		const panning = press(HAND_OFF, MIDDLE, IDLE).hand
		expect(release(panning, PRIMARY)).toEqual(panning)
	})

	it('Space pressed during a middle pan is ignored', () => {
		let h = press(HAND_OFF, MIDDLE, IDLE).hand
		h = spaceDown(h, { ...KEY, gestureRunning: true })
		h = release(h, MIDDLE)
		expect(h.mode).toBe('off')
	})

	it('A right press is never taken by the Hand off', () => {
		expect(press(HAND_OFF, 2, IDLE).taken).toBe(false)
	})
})

/** The permanent Hand (change `hand-tool`, design D1): the same machine with a `tool` flag. */
describe('The Hand tool', () => {
	const on = (): Hand => ({ ...HAND_OFF, tool: true, mode: 'armed' })

	it('toolOn turns the Hand off into armed with the tool on', () => {
		const h = toolOn(HAND_OFF)
		expect(h.mode).toBe('armed')
		expect(h.tool).toBe(true)
		expect(h.space).toBe('up')
	})

	it('toolOn keeps a running pan', () => {
		const panning = press(HAND_OFF, MIDDLE, IDLE).hand
		const h = toolOn(panning)
		expect(h.mode).toBe('panning')
		expect(h.button).toBe(MIDDLE)
		expect(h.tool).toBe(true)
	})

	it('toolOff turns armed into off', () => {
		const h = toolOff(on())
		expect(h.mode).toBe('off')
		expect(h.tool).toBe(false)
		expect(handCursor(h)).toBeNull()
	})

	it('toolOff keeps armed while Space is held', () => {
		const h = toolOff({ ...on(), space: 'held' })
		expect(h.mode).toBe('armed')
		expect(h.tool).toBe(false)
	})

	it('toolOff lets a running pan go on until the release', () => {
		let h = toolOff(press(on(), PRIMARY, IDLE).hand)
		expect(h.mode).toBe('panning')
		expect(h.tool).toBe(false)
		h = release(h, PRIMARY)
		expect(h.mode).toBe('off')
	})

	it('Space down then up with the tool on stays armed', () => {
		let h = spaceDown(on(), KEY)
		expect(h.mode).toBe('armed')
		expect(h.space).toBe('held')
		h = spaceUp(h)
		expect(h.mode).toBe('armed')
		expect(h.tool).toBe(true)
	})

	it('A release with the tool on goes back to armed', () => {
		const h = release(press(on(), PRIMARY, IDLE).hand, PRIMARY)
		expect(h.mode).toBe('armed')
		expect(h.tool).toBe(true)
		expect(handCursor(h)).toBe('grab')
	})

	it('A canceled pointer keeps the tool on, Space up', () => {
		const h = cancel(press({ ...on(), space: 'held' }, PRIMARY, IDLE).hand)
		expect(h.mode).toBe('armed')
		expect(h.space).toBe('up')
		expect(h.tool).toBe(true)
	})

	it('Focus loss ends the pan and keeps the tool on, Space up', () => {
		const h = blur(press({ ...on(), space: 'held' }, PRIMARY, IDLE).hand)
		expect(h.mode).toBe('armed')
		expect(h.space).toBe('up')
		expect(h.button).toBeNull()
		expect(h.tool).toBe(true)
	})

	it('The cursor of the Hand tool is an open hand', () => {
		expect(handCursor(toolOn(HAND_OFF))).toBe('grab')
	})
})
