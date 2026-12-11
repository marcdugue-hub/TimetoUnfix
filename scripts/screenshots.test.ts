import { describe, expect, it } from 'vitest'
import { SCREENS } from '../e2e/screens/screens'
import { changeName, expectedShots, selectScreens } from './screenshots'

/** The review screenshots (change `provider-assets-and-screenshots`, spec `review-screenshots`). */
describe('The screenshot command captures the declared screens', () => {
	it('The names given restrict the run', () => {
		const selection = selectScreens(SCREENS, ['sign-in'])
		expect(selection.map((s) => s.name)).toEqual(['sign-in'])
		expect(expectedShots(selection)).toEqual(['sign-in.png', 'sign-in--themed.png'])
	})

	it('The change folder can be named', () => {
		expect(changeName({ TTUFX_SCREENS_CHANGE: 'review-test' }, 'change/x')).toBe('review-test')
		expect(changeName({}, 'change/x')).toBe('x')
		expect(changeName({}, 'main')).toBe('main')
	})

	it('An unknown screen name is refused', () => {
		expect(() => selectScreens(SCREENS, ['no-such-screen'])).toThrow(/no-such-screen/)
		let message = ''
		try {
			selectScreens(SCREENS, ['no-such-screen'])
		} catch (error) {
			message = String(error)
		}
		for (const name of [
			'sign-in',
			'owner-screen',
			'documents',
			'share-dialog',
			'account-menu',
			'privacy',
		])
			expect(message).toContain(name)
	})
})
