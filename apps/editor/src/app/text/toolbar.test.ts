import { describe, expect, it } from 'vitest'
import { controlGroup, formattingControls } from './controls'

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
		// The row of every other text is unchanged, but for the strikethrough of text-marks.
		expect(formattingControls(false)).toEqual([
			'bold',
			'italic',
			'underline',
			'strike',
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

/** Spec `rich-text` (change `text-marks`, design D7): the strikethrough button of the full row. */
describe('A formatting toolbar while editing', () => {
	it('The strikethrough button follows the underline button', () => {
		expect(formattingControls(false).slice(0, 5)).toEqual([
			'bold',
			'italic',
			'underline',
			'strike',
			'h1',
		])
		expect(controlGroup('strike')).toBe('marks')
		// The short row of a connector label keeps the set the owner fixed (design D7).
		expect(formattingControls(true)).not.toContain('strike')
	})
})
