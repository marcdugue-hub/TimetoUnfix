import { describe, expect, it } from 'vitest'
import { starterRequested } from './e2e-hook'

describe('The production start under the test hook', () => {
	it('is requested only with both query flags', () => {
		expect(starterRequested('?e2e=1&starter=1')).toBe(true)
		expect(starterRequested('?starter=1&e2e=1')).toBe(true)
	})

	it('leaves the hook alone empty without the opt-in', () => {
		expect(starterRequested('?e2e=1')).toBe(false)
		expect(starterRequested('')).toBe(false)
	})

	it('has no effect outside the test hook', () => {
		expect(starterRequested('?starter=1')).toBe(false)
	})
})
