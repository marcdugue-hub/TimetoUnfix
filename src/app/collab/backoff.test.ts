import { describe, expect, it } from 'vitest'
import { retryDelay } from './backoff'

describe('The delay before joining again', () => {
	it('starts at half a second and doubles up to ten seconds', () => {
		expect([0, 1, 2, 3, 4, 5, 6].map(retryDelay)).toEqual([
			500, 1000, 2000, 4000, 8000, 10000, 10000,
		])
	})
})
