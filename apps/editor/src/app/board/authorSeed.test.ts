import { describe, expect, it } from 'vitest'
import { authorSeed } from './authorSeed'

/**
 * Spec `board-core`, requirement "New ids carry the author seed of the session" (change
 * `author-scoped-ids`, design D3): the page turns random bytes into the seed of a local session.
 */
describe('New ids carry the author seed of the session', () => {
	it('New ids carry the author seed of the session › A local session draws its own seed', () => {
		const samples = [
			[0, 0, 0, 0],
			[255, 255, 255, 255],
			[25, 26, 35, 36],
			[26, 1, 2, 3],
			[7, 200, 100, 50],
		]
		for (const bytes of samples) {
			expect(authorSeed(Uint8Array.from(bytes))).toMatch(/^[a-z][a-z0-9]{3}$/)
		}
		const seeds = new Set<string>()
		for (let i = 0; i < 256; i += 1) {
			seeds.add(authorSeed(Uint8Array.from([i, i, i, i])))
		}
		expect(seeds.size).toBeGreaterThan(1)
		expect(authorSeed(Uint8Array.from([1, 2, 3, 4]))).not.toBe(
			authorSeed(Uint8Array.from([4, 3, 2, 1])),
		)
		expect(authorSeed(Uint8Array.from([1, 2, 3, 4]))).toBe(
			authorSeed(Uint8Array.from([1, 2, 3, 4])),
		)
	})
})
