import { describe, expect, it } from 'vitest'
import { screenLanguage } from './language'

describe('The language of the sign-in screens (change owner-auth, design D8)', () => {
	it('is French when the browser language starts with fr', () => {
		expect(screenLanguage('fr-FR')).toBe('fr')
		expect(screenLanguage('fr')).toBe('fr')
	})

	it('is English otherwise', () => {
		expect(screenLanguage('en-US')).toBe('en')
		expect(screenLanguage('de-DE')).toBe('en')
		expect(screenLanguage(undefined)).toBe('en')
	})
})
