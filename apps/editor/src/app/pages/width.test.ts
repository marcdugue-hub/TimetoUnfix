import { describe, expect, it } from 'vitest'
import { controlMaxWidth, listMaxWidth } from './width'

/**
 * The widths of the page control and of its list (change `pages-ui`, design D2, spec `pages`, "The
 * page control fits a narrow window"): the control at most 200 px and 12 px inside each side of the
 * board area, the list at most 320 px and 12 px inside each side of the window.
 */
describe('The widths of the page control', () => {
	it('keeps the control at most 200 px and inside the board area', () => {
		expect(controlMaxWidth(1200)).toBe(200)
		expect(controlMaxWidth(224)).toBe(200)
		expect(controlMaxWidth(200)).toBe(176)
		expect(controlMaxWidth(100)).toBe(76)
	})

	it('keeps the list at most 320 px and inside the window', () => {
		expect(listMaxWidth(1280)).toBe(320)
		expect(listMaxWidth(344)).toBe(320)
		expect(listMaxWidth(320)).toBe(296)
	})

	it('is never negative', () => {
		expect(controlMaxWidth(10)).toBe(0)
		expect(controlMaxWidth(0)).toBe(0)
		expect(listMaxWidth(-5)).toBe(0)
	})
})
