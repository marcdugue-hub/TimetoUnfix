import { describe, expect, it } from 'vitest'
import { parseHex } from './hex'

describe('An invalid hex code is refused', () => {
	it('A short hex is refused', () => {
		for (const invalid of ['#fff', '#12345g', 'blue', '336699', '#3366999', '# 336699']) {
			expect(parseHex(invalid), invalid).toBeNull()
		}
		expect(parseHex('#ABCDEF')).toBe('#abcdef')
		expect(parseHex(' #336699 ')).toBe('#336699')
		// An empty field is an empty slot, not an error.
		expect(parseHex('')).toBe('')
		expect(parseHex('   ')).toBe('')
	})
})
