import { describe, expect, it } from 'vitest'
import { type WheelFacts, wheelInput } from './navigation'

/**
 * The wheel rule of the navigation modes (change `mouse-wheel-zoom`, design D1): a pure function of
 * the mode and of the event, so that the mode alone decides and no device is guessed.
 */

const NO_MODS = { shift: false, alt: false, ctrl: false, meta: false, accel: false }

function facts(over: Partial<WheelFacts> = {}): WheelFacts {
	return { x: 40, y: 30, deltaX: 0, deltaY: 0, deltaMode: 0, mods: NO_MODS, t: 12, ...over }
}

describe('wheelInput', () => {
	it('Trackpad gives the input of both axes with the recorded modifiers', () => {
		const mods = { ...NO_MODS, shift: true }
		expect(wheelInput('trackpad', facts({ deltaX: 60, deltaY: 100, mods }))).toEqual({
			type: 'wheel',
			x: 40,
			y: 30,
			dx: 60,
			dy: 100,
			mods,
			t: 12,
		})
	})

	it('Trackpad keeps Ctrl as recorded, for a pinch', () => {
		const mods = { ...NO_MODS, ctrl: true, accel: true }
		expect(wheelInput('trackpad', facts({ deltaY: -5, mods }))).toMatchObject({
			dx: 0,
			dy: -5,
			mods,
		})
	})

	it('Trackpad multiplies a line delta by 16', () => {
		expect(wheelInput('trackpad', facts({ deltaX: 1, deltaY: -3, deltaMode: 1 }))).toMatchObject({
			dx: 16,
			dy: -48,
		})
	})

	it('Mouse zooms a vertical delta as a Ctrl wheel input', () => {
		expect(wheelInput('mouse', facts({ deltaX: 20, deltaY: -100 }))).toEqual({
			type: 'wheel',
			x: 40,
			y: 30,
			dx: 0,
			dy: -100,
			mods: { ...NO_MODS, ctrl: true },
			t: 12,
		})
	})

	it('Mouse keeps the other modifiers as recorded', () => {
		for (const held of ['shift', 'alt', 'meta'] as const) {
			const mods = { ...NO_MODS, [held]: true }
			expect(wheelInput('mouse', facts({ deltaY: 100, mods }))?.mods).toEqual({
				...mods,
				ctrl: true,
			})
		}
		const ctrl = { ...NO_MODS, ctrl: true, accel: true }
		expect(wheelInput('mouse', facts({ deltaY: 100, mods: ctrl }))?.mods).toEqual(ctrl)
	})

	it('Mouse gives nothing for a horizontal-only delta', () => {
		expect(wheelInput('mouse', facts({ deltaX: 100 }))).toBeNull()
	})

	it('Mouse gives nothing for a zero delta', () => {
		expect(wheelInput('mouse', facts())).toBeNull()
	})

	it('Mouse multiplies a line delta by 16', () => {
		expect(wheelInput('mouse', facts({ deltaY: 3, deltaMode: 1 }))).toMatchObject({
			dx: 0,
			dy: 48,
		})
	})
})
