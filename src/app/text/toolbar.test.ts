import { describe, expect, it } from 'vitest'
import { formattingControls } from './controls'

/** Spec `rich-text` (change `connector-label`, design D9): which controls the formatting row holds. */
describe('The label of a connector has a short formatting toolbar', () => {
	it('The label toolbar holds the short set of controls', () => {
		expect(formattingControls(true)).toEqual([
			'bold',
			'italic',
			'underline',
			'left',
			'center',
			'right',
		])
		// The row of every other text is unchanged.
		expect(formattingControls(false)).toEqual([
			'bold',
			'italic',
			'underline',
			'h1',
			'h2',
			'h3',
			'bullet',
			'link',
			'left',
			'center',
			'right',
		])
	})
})
