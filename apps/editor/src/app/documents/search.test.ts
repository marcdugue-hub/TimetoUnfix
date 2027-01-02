import { describe, expect, it } from 'vitest'
import { matches } from './search'

describe('The search of the documents page (change documents-page, design D8)', () => {
	it('ignores case', () => {
		expect(matches('Plan', 'plan')).toBe(true)
		expect(matches('Planning crew', 'PLAN')).toBe(true)
		expect(matches('Target', 'plan')).toBe(false)
	})

	it('ignores accents on both sides', () => {
		expect(matches('Équipe produit', 'equipe')).toBe(true)
		expect(matches('Equipe produit', 'équipe')).toBe(true)
	})

	it('needs every word of the query, in any order', () => {
		expect(matches('Planning crew', 'crew plan')).toBe(true)
		expect(matches('Planning crew', 'plan forum')).toBe(false)
	})

	it('keeps every board for a blank query', () => {
		expect(matches('Target', '')).toBe(true)
		expect(matches('', '   ')).toBe(true)
	})
})
