import { describe, expect, it } from 'vitest'
import { readNavigation, type WheelFacts, wheelInput, writeNavigation } from './navigation'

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

/** A storage held in a map, as `localStorage` is, that can be made to throw. */
function memory(initial: Record<string, string> = {}, throws = false): Storage {
	const items = new Map(Object.entries(initial))
	const guard = () => {
		if (throws) throw new Error('blocked')
	}
	return {
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		key: (i: number) => [...items.keys()][i] ?? null,
		getItem: (k: string) => {
			guard()
			return items.get(k) ?? null
		},
		setItem: (k: string, v: string) => {
			guard()
			items.set(k, v)
		},
		removeItem: (k: string) => {
			items.delete(k)
		},
	}
}

describe('readNavigation', () => {
	it('reads trackpad when nothing is stored', () => {
		expect(readNavigation(memory())).toBe('trackpad')
	})

	it('reads a stored mouse', () => {
		expect(readNavigation(memory({ 'ttufx.navigation': 'mouse' }))).toBe('mouse')
	})

	it('reads a stored trackpad', () => {
		expect(readNavigation(memory({ 'ttufx.navigation': 'trackpad' }))).toBe('trackpad')
	})

	it('reads trackpad for a value that is not a mode', () => {
		expect(readNavigation(memory({ 'ttufx.navigation': 'wheel' }))).toBe('trackpad')
	})

	it('reads trackpad from a storage that throws', () => {
		expect(readNavigation(memory({ 'ttufx.navigation': 'mouse' }, true))).toBe('trackpad')
	})

	it('reads trackpad with no storage', () => {
		expect(readNavigation(null)).toBe('trackpad')
	})
})

describe('writeNavigation', () => {
	it('stores the mode under ttufx.navigation', () => {
		const storage = memory()
		writeNavigation(storage, 'mouse')
		expect(storage.getItem('ttufx.navigation')).toBe('mouse')
	})

	it('does not throw when the storage throws', () => {
		expect(() => writeNavigation(memory({}, true), 'mouse')).not.toThrow()
	})

	it('does not throw with no storage', () => {
		expect(() => writeNavigation(null, 'mouse')).not.toThrow()
	})
})
