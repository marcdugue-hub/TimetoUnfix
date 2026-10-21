import { describe, expect, it } from 'vitest'
import { checkReleaseTag } from './release-tag'

describe('A release is built from a version tag', () => {
	it('The tag and the version agree', () => {
		const result = checkReleaseTag('v0.1.0', '0.1.0')
		expect(result).toEqual({ ok: true, prerelease: false })
	})

	it('The tag and the version disagree', () => {
		const result = checkReleaseTag('v0.2.0', '0.1.0')
		expect(result.ok).toBe(false)
		if (result.ok) return
		// The message names both, so that the log says what to fix.
		expect(result.message).toContain('v0.2.0')
		expect(result.message).toContain('0.1.0')
	})

	it('A pre-release tag', () => {
		const result = checkReleaseTag('v0.2.0-rc.1', '0.2.0-rc.1')
		expect(result).toEqual({ ok: true, prerelease: true })
	})

	it('A tag without the v prefix is refused', () => {
		expect(checkReleaseTag('0.1.0', '0.1.0').ok).toBe(false)
	})

	it('A branch ref is refused', () => {
		expect(checkReleaseTag('main', '0.1.0').ok).toBe(false)
	})
})
