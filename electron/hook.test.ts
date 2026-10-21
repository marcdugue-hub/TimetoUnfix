import { describe, expect, it } from 'vitest'
import { hookAllowed, startUrl } from './hook'

describe('The test hook is allowed only to an unpackaged test launch', () => {
	it('allows it when the launch asks and the app is not packaged', () => {
		expect(hookAllowed({ TTUFX_E2E: '1' }, false)).toBe(true)
	})

	it('never allows it in a packaged app, whatever the environment says', () => {
		expect(hookAllowed({ TTUFX_E2E: '1' }, true)).toBe(false)
	})

	it('does not allow it to a normal start', () => {
		expect(hookAllowed({}, false)).toBe(false)
		expect(hookAllowed({ TTUFX_E2E: '0' }, false)).toBe(false)
		expect(hookAllowed({ TTUFX_E2E: 'true' }, false)).toBe(false)
		expect(hookAllowed({ TTUFX_E2E: '' }, false)).toBe(false)
	})

	it('adds the page query only when allowed', () => {
		expect(startUrl(true)).toBe('app://ttufx/index.html?e2e=1')
		expect(startUrl(false)).toBe('app://ttufx/index.html')
	})
})
