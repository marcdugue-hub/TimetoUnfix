import { describe, expect, it } from 'vitest'
import { relativeLuminance } from '../icons/contrast'
import { PAGE_COLORS } from './colors'

/**
 * The colors of the page control and of its list against their backgrounds (change `pages-ui`,
 * design D10): scenario "The page control and its list are accessible › The colors meet WCAG AA" at
 * the unit level. 4.5:1 for every enabled text, the highlighted row included; 3:1 for the focus
 * ring and the pictograms.
 */
function ratio(a: string, b: string): number {
	const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	]
	return (hi + 0.05) / (lo + 0.05)
}

describe('The colors of the page control', () => {
	const c = PAGE_COLORS

	it('writes every enabled text at 4.5:1 at least', () => {
		expect(ratio(c.text, c.background)).toBeGreaterThanOrEqual(4.5)
		expect(ratio(c.text, c.hover)).toBeGreaterThanOrEqual(4.5)
		expect(ratio(c.currentText, c.current)).toBeGreaterThanOrEqual(4.5)
	})

	it('highlights the current row with a background of its own', () => {
		expect(c.current).not.toBe(c.background)
	})

	it('draws the focus ring and the pictograms at 3:1 at least', () => {
		expect(ratio(c.focus, c.background)).toBeGreaterThanOrEqual(3)
		expect(ratio(c.focus, c.current)).toBeGreaterThanOrEqual(3)
		expect(ratio(c.icon, c.background)).toBeGreaterThanOrEqual(3)
		expect(ratio(c.icon, c.current)).toBeGreaterThanOrEqual(3)
	})

	it('writes a disabled action apart from the enabled ones, still legible', () => {
		expect(c.disabled).not.toBe(c.text)
		expect(ratio(c.disabled, c.background)).toBeGreaterThanOrEqual(3)
	})
})
